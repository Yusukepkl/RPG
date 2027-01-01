#!/usr/bin/env node
// Conversa de verdade (ADR 0035): alguém puxa assunto do que acontece ali, o capitão responde com as palavras do botão e a pessoa reage.
// CV_ONLY=ID[,ID] roda só esses testes. CV_SHOTS=pasta grava as telas (CV-12).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.CV_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

// P = uma pessoa comum da ilha, conhecida do capitão. talk(assunto) abre a conversa com ela sobre aquele assunto.
const DRIVER = `H.start('conversa'); const N = UVP_NPC_ENGINE; const W = () => N.ensureState(); const tx = (fn) => UVP_TRANSACTION_ENGINE.run({ name: 'teste', engines: ['TEST'], derived: true, execute: fn });
  const play = (o) => { const r = advanceScene(o.label, o.outcome || '', { engineAction: o.engineAction, silentRender: true }); if (!r.ok) throw new Error(JSON.stringify(r)); return state.currentScene; };
  const e = NPC_BANK.find(x => x.kind === 'civil' && x.ageGroup === 'adulto' && !x.strawHat && !N.findKnown(x.id)); N.meet(e.id); const P = N.findKnown(e.id);
  tx(() => { P.islandCode = state.islandCode; P.relationScore = 0; P.goal = { id: 'abrir_negocio', label: NPC_GOALS.abrir_negocio.label, progress: 1, setbacks: 0, startDay: 1 }; state.enginesV6.living.islandLog = {}; return { ok: true }; });
  const now = () => state.meta.sceneNumber; const mystery = () => { const m = UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext(state).publicMysteries[0]; return m ? { id: m.id, title: m.title } : null; };
  const talk = (topic, rel) => { tx(() => { const w = W(); w.talk = null; w.talkSeen = {}; Object.keys(TALK_LINES).forEach(k => { if (k !== topic) w.talkSeen['t|' + k] = now(); }); if (rel !== undefined) P.relationScore = rel; return { ok: true }; }); return N.openTalk(now(), { ids: [P.id], mystery: mystery(), asked: true }); };
  const answer = (id) => { const v = N.talkView(now()); const re = v.replies.find(r => r.id === id); return N.replyTalk(now(), id, re.say[1]); };`;

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  return r.sandbox;
}
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${DRIVER} ${code} })()`, boot())) ?? 'null');
let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { await fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 20).join('\n') : e); }
}

await t('CV-01 todo assunto tem três começos, respostas em pares e uma reação para cada jeito de ser', () => {
  const o = run(`return Object.entries(TALK_LINES).flatMap(([k, d]) => { const bad = []; if (k !== 'meta' && d.open.length !== 3) bad.push(k + ': começos'); if (d.re.length !== 3) bad.push(k + ': respostas');
    d.re.forEach(r => { if (r.say.length !== 2 || r.a.length !== 3 || !TALK_RULES.effects[r.fx]) bad.push(k + '/' + r.id); }); return bad; }).concat(Object.keys(TALK_GOALS).filter(g => !NPC_GOALS[g]));`);
  assert.deepEqual(o, []);
});

await t('CV-02 o problema desta ilha vira assunto, e nenhuma fala sai com lugar vazio', () => {
  const o = run(`const conflict = state.currentIsland.currentConflict; const v = talk('problema'); const left = [];
    ['problema', 'chegada', 'boato', 'cartaz', 'misterio', 'meta'].forEach(k => { if (k === 'cartaz') return; const t = talk(k); if (!t || t.topic !== k) { left.push('sem ' + k); return; } t.lines.forEach(l => { if (/[{}]/.test(l)) left.push(l); }); t.replies.forEach(r => { talk(k); answer(r.id); const a = N.talkView(now()); if (!a.answer || /[{}]/.test(a.answer)) left.push(k + ' ' + r.id + ' ' + a.answer); }); });
    return { has: v.lines.every(l => l.includes(conflict)), left };`);
  assert.deepEqual(o, { has: true, left: [] });
});

await t('CV-03 na cena: a pessoa fala, o botão traz a fala do capitão, e a cena seguinte é a resposta dela', () => {
  const o = run(`let s = state.currentScene, n = 0; const isTalk = (x) => x.engineAction && x.engineAction.type === 'talk' && x.engineAction.reply;
    while (!s.options.some(isTalk) && n++ < 12) s = play({ label: 'Descansar', engineAction: { type: 'rest_respiro' } });
    const spoke = s.paragraphs[s.paragraphs.length - 1]; const pick = s.options[0]; const view = N.talkView(s.id); const next = play(pick);
    return { n, spoke: [spoke.speaker, spoke.text], name: view.name, label: pick.label, first: Boolean(isTalk(pick)), ps: next.paragraphs.slice(0, 3).map(p => [p.speaker, p.text]), count: next.paragraphs.length, left: next.ambientLeft };`);
  assert.ok(o.n <= 8, 'a primeira conversa demorou ' + o.n + ' cenas');
  assert.ok(o.spoke[0].startsWith(o.name) && /^".+"$/.test(o.spoke[1]), JSON.stringify(o.spoke));
  assert.equal(o.first, true);
  assert.equal(o.ps[1][1], o.label, 'o capitão diz exatamente o que o botão prometeu');
  assert.ok(o.ps[2][0].startsWith(o.name) && /^".+"$/.test(o.ps[2][1]), JSON.stringify(o.ps));
  assert.equal(o.left, 0);
});

await t('CV-04 provocar custa relação e encerra; perguntar duas vezes esgota o assunto', () => {
  const o = run(`talk('problema', 0); answer('frio'); const a = { rel: P.relationScore, open: N.talkView(now()).open, again: N.replyTalk(now(), 'quem').ok };
    talk('boato', 0); answer('viu'); const mid = N.talkView(now()); answer('quem-sabe'); const end = N.talkView(now()); return { a, rel: P.relationScore, mid: [mid.open, mid.replies.length], end: [end.open, end.replies.length] };`);
  assert.deepEqual(o, { a: { rel: -1, open: false, again: false }, rel: 1, mid: [true, 2], end: [false, 0] });
});

await t('CV-05 ajudar custa horas e comida, conta como favor e melhora a relação uma vez', () => {
  const o = run(`talk('problema', 0); const s0 = state.meta.supplies; const rep = () => UVP_LIVING_WORLD.islandHistory(state.islandCode).posture; const soc = state.enginesV6.social.records.length; const r = answer('ajudar'); return { hours: r.hours, food: s0 - state.meta.supplies, rel: P.relationScore, soc: state.enginesV6.social.records.length - soc, rep: typeof rep() };`);
  assert.equal(o.hours, 3);
  assert.equal(o.food, 2);
  assert.ok(o.rel >= 1, JSON.stringify(o));
  assert.equal(o.soc, 1);
});

await t('CV-06 dar uma mão na meta da pessoa anda a meta, sem nunca terminar por ela', () => {
  const o = run(`talk('meta', 0); answer('ajudar'); const one = P.goal.progress; tx(() => { P.goal.progress = NPC_GOALS.abrir_negocio.steps - 1; return { ok: true }; }); talk('meta', 0); answer('ajudar'); return [one, P.goal.progress, NPC_GOALS.abrir_negocio.steps];`);
  assert.equal(o[0], 2);
  assert.equal(o[1], o[2] - 1);
});

await t('CV-07 quem sabe do mistério entrega uma pista de verdade', () => {
  const o = run(`const m = mystery(); const before = UVP_MYSTERY_ENGINE.nextStep(m.id); talk('misterio', 0); answer('conta'); const after = UVP_MYSTERY_ENGINE.nextStep(m.id); return { b: before.step, a: after.step, said: N.talkView(now()).answer.includes(before.clue) };`);
  assert.ok(o.a > o.b, JSON.stringify(o));
  assert.equal(o.said, true);
});

await t('CV-08 o mesmo assunto da ilha não volta, e quem guarda mágoa fala de outro jeito', () => {
  const o = run(`const conflict = state.currentIsland.currentConflict; talk('problema'); const seen = W().talkSeen; tx(() => { Object.keys(seen).forEach(k => { if (k[0] === 't' || k[0] === 'p') delete seen[k]; }); W().talkSeen = seen; W().talk = null; return { ok: true }; });
    const topics = []; for (let i = 1; i < 9; i++) { tx(() => { W().talk = null; Object.keys(W().talkSeen).forEach(k => { if (k[0] === 't') delete W().talkSeen[k]; }); return { ok: true }; }); const v = N.openTalk(now() + i, { ids: [P.id], mystery: null, asked: true }); if (v) topics.push(v.topic); } const sore = talk('magoa', -3); return { topics, sore: sore.topic };`);
  assert.ok(!o.topics.includes('problema'), JSON.stringify(o.topics));
  assert.equal(o.sore, 'magoa');
});

await t('CV-09 a bordo: alguém do bando pergunta do rumo, e a resposta mexe com o ânimo', () => {
  const o = run(`const m = state.crew[1]; const sail = UVP_VOYAGE_ENGINE.startVoyage(state.islandCode, 'EB-002'); tx(() => { W().talk = null; W().talkSeen = { 't|noite': now(), 't|aperto': now(), 't|ferida': now() }; state.crewMorale.morale = 50; return { ok: true }; });
    const v = N.openTalk(now(), { ids: [], crewId: m.id, asked: true }); if (!v) return { sail }; N.replyTalk(now(), 'plano', ''); const up = state.crewMorale.morale; tx(() => { W().talk = null; W().talkSeen = { 't|noite': now(), 't|aperto': now(), 't|ferida': now() }; return { ok: true }; }); N.openTalk(now(), { ids: [], crewId: m.id, asked: true }); N.replyTalk(now(), 'cala', ''); return { topic: v.topic, up, down: state.crewMorale.morale, crew: v.crew };`);
  assert.deepEqual(o, { topic: 'rumo', up: 52, down: 50, crew: true });
});

await t('CV-10 save de antes das conversas abre sem nada, e a IA não troca a fala escolhida', () => {
  const o = run(`tx(() => { delete W().talk; delete W().talkSeen; return { ok: true }; }); const none = N.talkView(now()); const first = Boolean(N.openTalk(now() + 9, { ids: [P.id] }));
    talk('problema', 0); const v = N.talkView(now()); const s = play({ label: '"' + v.replies[0].say[0] + '"', engineAction: { type: 'talk', reply: v.replies[0].id, say: v.replies[0].say[0] } }); return { none, first, spoken: s.spoken.includes(v.replies[0].say[0]), cap: s.paragraphs[1].text };`);
  assert.equal(o.none, null);
  assert.equal(o.first, true);
  assert.equal(o.spoken, true);
  assert.equal(o.cap.length > 4, true);
});

await t('CV-11 em 60 cenas: conversa aparece várias vezes, com assuntos diferentes, e o ambiente nunca passa de dois parágrafos', () => {
  const o = run(`const topics = []; let most = 0, h = 11; const AMB = ['No cais', 'Quem olha', 'O corpo cobra', 'Coisa mal resolvida', 'Notícia do mar', 'Boato', 'Vida entre eles', 'A ilha', 'Na ilha', 'Conversa de velho'];
    for (let i = 0; i < 60; i++) { const s = state.currentScene; const t = W().talk; if (t && t.scene === s.id && !t.used.length) topics.push(t.topic); if (i) most = Math.max(most, s.paragraphs.filter(p => AMB.includes(p.emotion)).length); const os = s.options.filter(x => !(x.engineAction && ['combat', 'voyage_day'].includes(x.engineAction.type))); h = (h * 1103515245 + 12345) % 2147483648; play((os.length ? os : s.options)[h % (os.length || s.options.length)]); } return { topics, kinds: new Set(topics).size, most };`);
  assert.ok(o.topics.length >= 6, 'conversas: ' + o.topics.join(', '));
  assert.ok(o.kinds >= 4, 'assuntos: ' + o.topics.join(', '));
  assert.ok(o.most <= 2, 'ambiente: ' + o.most);
});

await t('CV-12 no celular: a fala aparece com o nome de quem fala, e as respostas cabem na tela', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    const o = await page.eval(`(async () => { ${DRIVER} let s = state.currentScene, n = 0; const isTalk = (x) => x.engineAction && x.engineAction.type === 'talk' && x.engineAction.reply; while (!s.options.some(isTalk) && n++ < 12) s = play({ label: 'Descansar', engineAction: { type: 'rest_respiro' } }); play(s.options[0]); renderAll(); jumpToTab('jogar'); await new Promise(ok => setTimeout(ok, 600)); const v = N.talkView(now()); const body = document.body.innerText; return { who: body.includes(v.name), said: body.includes(v.answer), wide: document.documentElement.scrollWidth }; })()`);
    if (process.env.CV_SHOTS) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.CV_SHOTS, 'conversa.png'), Buffer.from(shot.data, 'base64'));
    }
    assert.deepEqual([o.who, o.said], [true, true], JSON.stringify(o));
    assert.ok(o.wide <= 390, 'largura ' + o.wide);
  } finally { await browser.close(); }
});

console.log(`[test-conversa-de-verdade] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
