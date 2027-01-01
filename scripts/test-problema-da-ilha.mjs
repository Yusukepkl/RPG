#!/usr/bin/env node
// O problema de cada ilha (ADR 0036): o texto escrito da ilha vira pergunta, pista, três caminhos e três fins.
// PI_ONLY=ID[,ID] roda só esses testes. PI_SHOTS=pasta grava as telas (PI-11).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.PI_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

// kind(id) põe o capitão numa ilha com esse tipo de problema, com a pista no caminho pedido e o bando sem ofício que ajude.
const DRIVER = `H.start('problema'); const W = UVP_LIVING_WORLD; const V = () => state.enginesV6; const tx = (fn) => { const r = UVP_TRANSACTION_ENGINE.run({ name: 'teste', engines: ['TEST'], derived: true, execute: () => { fn(); return { ok: true }; } }); if (!r.ok) throw new Error(JSON.stringify(r)); };
  const play = (o) => { const r = advanceScene(o.label, o.outcome || '', { engineAction: o.engineAction, silentRender: true }); if (!r.ok) throw new Error(JSON.stringify(r)); return state.currentScene; };
  const rec = () => V().living.troubles[state.islandCode]; const day = () => V().worldSim.day;
  const kind = (id, cause) => { const isl = ALL_ISLANDS.find(i => i.currentConflict && troubleKindOf(i.currentConflict).id === id && i.sea === 'Mar do Leste') || ALL_ISLANDS.find(i => i.currentConflict && troubleKindOf(i.currentConflict).id === id);
    tx(() => { state.crew = []; state.currentIsland = isl; state.islandCode = isl.code; V().living.troubles = {}; }); W.troubleSceneTick(); tx(() => { rec().cause = cause || 0; }); return ISLAND_TROUBLES.find(k => k.id === id); };
  const go = (c) => W.troubleAct(c); const rep = () => islandReputationIn(state, state.currentIsland);`;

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

await t('PI-01 cada tipo tem duas perguntas, três caminhos com pista, um lucro e três fins', () => {
  const bad = run(`const classes = CREW_CLASSES.map(c => c.id); return ISLAND_TROUBLES.filter(k => k.ask.length !== 2 || k.ways.length !== 3 || !k.gain.label || !k.gain.text || !k.done || !k.worse || !k.alone
    || k.ways.some(w => !w.clue || !w.label || !w.aim || w.ok.length !== 2 || !(w.hours > 0) || !w.cls.length || w.cls.some(c => !classes.includes(c)))).map(k => k.id);`);
  assert.deepEqual(bad, []);
});

await t('PI-02 toda ilha com problema escrito cai num tipo, e nenhum tipo fica com mais de um quarto delas', () => {
  const o = run(`const n = {}; let all = 0; ALL_ISLANDS.forEach(i => { if (!i.currentConflict) return; all += 1; const k = troubleKindOf(i.currentConflict); n[k ? k.id : 'nada'] = (n[k ? k.id : 'nada'] || 0) + 1; }); return { n, all };`);
  assert.ok(!o.n.nada && Object.keys(o.n).length === 10, JSON.stringify(o));
  Object.entries(o.n).forEach(([k, n]) => assert.ok(n / o.all <= 0.25, k + ': ' + n + ' de ' + o.all));
});

await t('PI-03 na cena: a ilha conta o problema com as palavras dela e a pergunta aparece; perguntar traz a pista e os três caminhos', () => {
  const o = run(`kind('falta', 1); let s = state.currentScene, n = 0; const mine = (x) => x.engineAction && x.engineAction.type === 'island_trouble'; let said = false;
    const look = () => { said = said || s.paragraphs.some(p => p.text.includes(state.currentIsland.currentConflict.slice(0, 40))); }; s = play({ label: 'Olhar', engineAction: { type: 'rest_respiro' } }); look();
    while (!s.options.some(mine) && n++ < 8) { s = play({ label: 'Olhar', engineAction: { type: 'rest_respiro' } }); look(); }
    const ask = s.options.filter(mine); const next = play(ask[0]); return { said, n, ask: ask.map(a => a.label), clue: next.paragraphs[0].text, ways: next.options.filter(mine).map(a => a.label), top: next.options.slice(0, 5).filter(mine).length };`);
  assert.ok(o.said && o.n <= 6 && o.ask.length === 1, JSON.stringify(o));
  assert.ok(o.clue.includes('A carga existe, só que parou no meio do caminho.'), o.clue);
  assert.equal(o.ways.length, 4);
  assert.ok(o.top >= 3, 'os caminhos ficam à vista: ' + o.top);
});

await t('PI-04 o caminho que combina com a pista vale mais; com gente do ofício a bordo, resolve de uma vez', () => {
  const o = run(`kind('falta', 1); go('perguntar'); go('caminho-1'); const right = rec().points; kind('falta', 2); go('perguntar'); go('caminho-1'); const wrong = rec().points;
    kind('falta', 1); tx(() => { state.crew = [{ id: 'NAV', name: 'Lia Carta', role: 'Navegador', classId: 'navegador', subclass: 'Cartógrafo', alive: true, status: 'ativo', stamina: 100, loyalty: 70 }]; });
    go('perguntar'); const r = go('caminho-1'); return { right, wrong, status: rec().status, prose: r.prose, note: r.note };`);
  assert.deepEqual([o.right, o.wrong, o.status], [2, 1, 'done']);
  assert.match(o.prose, /A prateleira não tá cheia/);
  assert.doesNotMatch(o.prose, /\{\w+\}/);
});

await t('PI-05 resolver muda a ilha: reputação, lembrança para a Grande Linha, preço e o que se fala dela', () => {
  const o = run(`const k = kind('estrago', 0); tx(() => { state.meta.supplies = 50; }); const r0 = rep(); go('perguntar'); go('caminho-0'); const food = state.meta.supplies; go('caminho-1');
    return { up: rep() - r0, mark: Boolean(V().living.marks[state.islandCode]), text: W.troubleText(state.islandCode) === k.done, offers: W.troubleOffers().length, view: W.troubleView().status, food, after: state.meta.supplies, again: go('caminho-2').ok, log: W.islandHistory(state.islandCode).entries.some(e => /estrago/.test(e.text)) };`);
  assert.ok(o.up > 0, JSON.stringify(o));
  assert.deepEqual([o.mark, o.text, o.offers, o.view, o.food, o.after, o.again, o.log], [true, true, 0, 'done', 48, 54, false, true]);
});

await t('PI-06 tirar lucro dá dinheiro, piora a ilha, e a ilha guarda; depois de ajudar, não dá mais', () => {
  const o = run(`const k = kind('doenca', 0); go('perguntar'); const b = state.meta.berries, r0 = rep(); const r = go('lucro'); const a = { got: state.meta.berries - b, down: rep() - r0, text: W.troubleText(state.islandCode) === k.worse, mark: Boolean(V().living.marks[state.islandCode]), ok: r.ok };
    kind('falta', 0); go('perguntar'); go('caminho-1'); return Object.assign(a, { later: W.troubleOffers().some(x => x.id === 'lucro') });`);
  assert.ok(o.ok && o.got > 0 && o.down < 0 && o.text && o.mark && !o.later, JSON.stringify(o));
});

await t('PI-07 caminho de briga abre luta de verdade; vencer conta, fugir não, e a pessoa guarda mágoa', () => {
  const o = run(`kind('cobranca', 2); go('perguntar'); const s = play({ label: 'Responder', engineAction: { type: 'island_trouble', choice: 'caminho-2' } }); const id = rec().foeId; const on = s.combatState.active, foe = s.combatState.defenderId === id, before = rec().points; const grudge = UVP_NPC_ENGINE.findKnown(id).relationScore;
    tx(() => { UVP_COMBAT_RESOLVER.getActorVitals(id); Object.assign(V().combat.actorVitals[String(id).toUpperCase()], { hp: 0, status: 'derrotado' }); V().combat.fight = null; }); const said = W.troubleSceneTick(); const won = rec().points;
    kind('cobranca', 2); go('perguntar'); go('caminho-2'); tx(() => { V().combat.fight = null; }); const quiet = W.troubleSceneTick(); return { on, foe, before, grudge, said, won, quiet, lost: rec().points, left: W.troubleOffers().map(x => x.id), foeId: rec().foeId };`);
  assert.ok(o.on && o.foe && o.before === 0 && o.grudge < 0, JSON.stringify(o));
  assert.ok(o.said.length > 20 && o.won === 2 && !/\{\w+\}/.test(o.said), JSON.stringify(o));
  assert.deepEqual([o.quiet, o.lost, o.foeId, o.left.includes('caminho-2'), o.left.includes('caminho-0')], ['', 0, null, false, true]);
});

await t('PI-08 o mundo não espera: problema deixado para lá acaba sozinho, para melhor ou para pior, e a ilha conta', () => {
  const o = run(`const ends = {}; const kinds = ISLAND_TROUBLES.map(k => k.id); kinds.forEach(id => { kind(id, 0); const code = state.islandCode; const until = rec().untilDay, from = rec().day; tx(() => { rec().untilDay = day() + 1; }); const r = UVP_WORLD_SIM.advanceHours(48, 'espera'); if (!r.ok) throw new Error(JSON.stringify(r)); const k = ISLAND_TROUBLES.find(x => x.id === id); const st = V().living.troubles[code].status; ends[id] = [st, until - from >= 12 && until - from < 22, W.troubleText(code) === k[st]]; }); return ends;`);
  Object.entries(o).forEach(([k, [st, span, text]]) => assert.ok(['worse', 'alone'].includes(st) && span && text, k + ' ' + JSON.stringify([st, span, text])));
});

await t('PI-09 errar os três caminhos ou perder a briga não deixa a ilha aberta para sempre', () => {
  const o = run(`kind('briga', 2); go('perguntar'); go('caminho-2'); tx(() => { V().combat.fight = null; }); W.troubleSceneTick(); go('caminho-0'); const mid = rec().status; const r = go('caminho-1'); return { mid, end: rec().status, prose: r.prose, offers: W.troubleOffers().length, mark: Boolean(V().living.marks[state.islandCode]) };`);
  assert.equal(o.mid, 'aberto'); assert.equal(o.end, 'alone'); assert.equal(o.offers, 0); assert.equal(o.mark, true);
  assert.match(o.prose, /Não ficou resolvido|O resto vai ter de ser da ilha/);
});

await t('PI-10 save de antes abre sem nada, e quem se oferece na conversa já sai com a pista', () => {
  const o = run(`tx(() => { delete V().living.troubles; }); UVP_LIVING_WORLD.ensure(); const empty = Object.keys(V().living.troubles).length; kind('ordem', 1); const N = UVP_NPC_ENGINE; const e = NPC_BANK.find(x => x.kind === 'civil' && x.ageGroup === 'adulto' && !x.strawHat && !N.findKnown(x.id)); N.meet(e.id); const P = N.findKnown(e.id);
    tx(() => { P.islandCode = state.islandCode; P.relationScore = 0; const w = N.ensureState(); w.talk = null; w.talkSeen = {}; Object.keys(TALK_LINES).forEach(k => { if (k !== 'problema') w.talkSeen['t|' + k] = state.meta.sceneNumber; }); });
    N.openTalk(state.meta.sceneNumber, { ids: [P.id], asked: true }); const v = N.talkView(state.meta.sceneNumber); N.replyTalk(state.meta.sceneNumber, 'ajudar', v.replies.find(r => r.id === 'ajudar').say[0]); return { empty, topic: v.topic, asked: rec().asked, answer: N.talkView(state.meta.sceneNumber).answer };`);
  assert.deepEqual([o.empty, o.topic, o.asked], [0, 'problema', true]);
  assert.match(o.answer, /É medo, não é maldade/);
});

await t('PI-11 no celular: o problema e os caminhos aparecem na Aventura, e a aba A ilha conta como está', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    const shoot = async (name) => {
      if (!process.env.PI_SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.PI_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const wait = 'await new Promise(ok => setTimeout(ok, 500));';
    const a = await page.eval(`(async () => { ${DRIVER} kind('sumico', 1); play({ label: 'Perguntar por aí', outcome: '', engineAction: { type: 'island_trouble', choice: 'perguntar' } }); renderJogar(); jumpToTab('jogar'); ${wait} const el = document.getElementById('tab-jogar'); const btn = [...el.querySelectorAll('.opt-btn')].find(b => /Seguir o rastro/.test(b.textContent)); if (btn) btn.closest('#cena-decisao').scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy(0, -330);
      return { clue: /Tem marca fresca no chão/.test(el.innerText), btn: Boolean(btn && btn.checkVisibility() && btn.getBoundingClientRect().height >= 44), wide: document.documentElement.scrollWidth }; })()`);
    assert.deepEqual(a, { clue: true, btn: true, wide: 390 });
    await shoot('caminhos');
    const b = await page.eval(`(async () => { jumpToTab('local'); renderLocalV2(); ${wait} window.scrollTo(0, 0); const el = document.getElementById('tab-local'); const box = document.getElementById('loc-problema'); return { text: el.innerText.includes(state.currentIsland.currentConflict.slice(0, 30)), clue: box ? box.innerText : '', wide: document.documentElement.scrollWidth }; })()`);
    assert.ok(b.text && /Tem marca fresca/.test(b.clue) && b.wide <= 390, JSON.stringify(b));
    await shoot('aba');
  } finally { await browser.close(); }
});

console.log(`\n[test-problema-da-ilha] ${passed}/${total}`);
process.exit(passed === total ? 0 : 1);
