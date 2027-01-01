#!/usr/bin/env node
// Aba A ilha (ADR 0032): escolhas que jogam dali, lugares que se visitam em cena, gente nova e consequência.
// AI_ONLY=ID[,ID] roda só esses testes. AI_SHOTS=pasta grava as telas (AI-05).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.AI_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

const DRIVER = `const M = UVP_MYSTERY_ENGINE; const C = UVP_CULTURE_ENGINE; const v6 = () => state.enginesV6; const cult = () => v6().cultures;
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

await t('AI-01 andar até um lugar é uma cena: gasta horas, mostra o lugar e apresenta uma pessoa uma vez só', () => {
  const o = run(boot(), `calm(); H.go('EB-010'); const at = () => state.worldDay * 1440 + UVP_CLOCK.getMinute(); const p = islandPlacesView(state.currentIsland).all[2]; const n0 = state.npcs.length; const t0 = at();
    const a = play({ type: 'visit_place', placeId: p.id }); const t1 = at(); const n1 = state.npcs.length; calm(); const first = { prose: text(a), notes: a.mechanicalNotes.join(' ') }; const b = play({ type: 'visit_place', placeId: p.id }); const t2 = at();
    const rec = state.discoveredPlacesByIsland['EB-010'].find(x => x.placeId === p.id); return { name: p.name, first, second: b.mechanicalNotes.join(' '), met: n1 - n0, again: state.npcs.length - n1, h1: (t1 - t0) / 60, h2: (t2 - t1) / 60, visits: rec.visits, hook: state.currentIsland.rumorHook };`);
  assert.ok(o.first.prose.includes(o.hook), 'a taverna conta o boato desta ilha: ' + o.first.prose);
  assert.ok(/Conheceu /.test(o.first.notes) && !/Conheceu /.test(o.second), o.second);
  assert.equal(o.met, 1);
  assert.equal(o.again, 0);
  assert.deepEqual([o.h1, o.h2, o.visits], [2, 1, 2]);
});

await t('AI-02 cada tipo de lugar conta uma coisa, e duas ilhas não contam a mesma', () => {
  const o = run(boot(), `const tour = (code) => { H.go(code); return islandPlacesView(state.currentIsland).all.map(p => { calm(); return text(play({ type: 'visit_place', placeId: p.id })); }); }; const A = ALL_ISLANDS.filter(i => i.sea === 'Mar do Leste' && generateDistinctIslandPlaces(i).length === 7); return { a: tour(A[0].code), b: tour(A[5].code), ia: A[0], ib: A[5] };`);
  [[o.a, o.ia], [o.b, o.ib]].forEach(([list, isl]) => {
    assert.equal(list.length, 7);
    assert.ok(list[1].includes(isl.currentConflict), list[1]);
    assert.ok(list[3].includes(isl.authority), list[3]);
    list.forEach(x => assert.ok(!/undefined|null|\.\.|PROC|\//.test(x), x));
  });
  assert.notEqual(o.a[2], o.b[2]);
});

await t('AI-03 o beco pode levar dinheiro, com limite, e quem é procurado é notado onde mora a autoridade', () => {
  const o = run(boot(), `const V = UVP_VOYAGE_ENGINE; const lost = []; const isl = ALL_ISLANDS.filter(i => i.sea === 'Mar do Leste' && generateDistinctIslandPlaces(i).length === 7).slice(0, 40);
    isl.forEach(i => { H.go(i.code); T.tx(() => { state.meta.berries = 500000; }); const p = generateDistinctIslandPlaces(i)[6]; const r = V.visitPlace(p.id); lost.push([r.news.lost, 500000 - state.meta.berries]); });
    const rep = () => UVP_SOCIAL_MEMORY.getReputationView(state.islandCode).local; const lawP = () => islandPlacesView(state.currentIsland).all[3].id; H.go('EB-010'); T.tx(() => { state.marineHeat.level = 0; }); const r0 = rep(); const calmR = V.visitPlace(lawP()); const r1 = rep(); H.go('EB-012'); T.tx(() => { state.marineHeat.level = 4; }); const r2 = rep(); const hot = V.visitPlace(lawP()); return { lost, calm: [calmR.news.seen, r1 - r0], hot: [hot.news.seen, rep() - r2] };`);
  const hit = o.lost.filter(x => x[0] > 0);
  assert.ok(hit.length >= 3 && hit.length <= 20, 'roubos: ' + hit.length);
  o.lost.forEach(([said, real]) => { assert.equal(said, real); assert.ok(said <= 3000); });
  assert.deepEqual(o.calm, [false, 0]);
  assert.equal(o.hot[0], true);
  assert.ok(o.hot[1] < 0);
});

await t('AI-04 no mar ou num lugar que não existe, a ida é recusada e nada muda', () => {
  const o = run(boot(), `const V = UVP_VOYAGE_ENGINE; H.go('EB-001'); const p = islandPlacesView(state.currentIsland).all[1].id; const none = V.visitPlace('XX-P9'); const to = ALL_ISLANDS.find(i => i.sea === 'Mar do Leste' && i.code !== 'EB-001' && (() => { const q = V.planVoyage(null, i.code); return q.ok && !q.block && q.days > 1; })()); V.startVoyage(null, to.code, false); const before = JSON.stringify(state.discoveredPlacesByIsland); const sea = V.visitPlace(p); return { none: none.ok, sea: sea.ok, same: before === JSON.stringify(state.discoveredPlacesByIsland) };`);
  assert.deepEqual(o, { none: false, sea: false, same: true });
});

await t('AI-05 no celular: a escolha joga dali mesmo, procurar um lugar abre a cena, e a aba cabe na tela', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const shoot = async (name) => {
      if (!process.env.AI_SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.AI_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const wait = 'await new Promise(ok => setTimeout(ok, 600));';
    const ready = `calm(); play({ type: 'rest_respiro' }); calm(); state.currentScene.closeUp = false; renderAll(); jumpToTab('local'); ${wait}`;
    const a = await page.eval(`(async () => { ${DRIVER} calm(); H.go('EB-001'); ${ready} window.scrollTo({ top: 0, behavior: 'instant' }); const tab = document.getElementById('tab-local'); const small = [...tab.querySelectorAll('.card *')].filter(x => !x.children.length && x.textContent.trim() && x.checkVisibility() && parseFloat(getComputedStyle(x).fontSize) < 12).length;
      const low = [...tab.querySelectorAll('button')].filter(x => x.checkVisibility() && x.getBoundingClientRect().height < 40).map(x => x.textContent.trim()); return { small, low, wide: document.documentElement.scrollWidth, options: tab.querySelectorAll('.loc-opt-play').length, rows: tab.querySelectorAll('[data-visit]').length }; })()`);
    assert.ok(a.small === 0 && a.low.length === 0 && a.wide <= 390 && a.options >= 3 && a.rows >= 6, JSON.stringify(a));
    await shoot('aba-no-alto');
    await page.eval(`(document.getElementById('local-lugares').scrollIntoView({ block: 'start', behavior: 'instant' }), window.scrollBy(0, -130), 1)`);
    await shoot('lugares');
    const b = await page.eval(`(async () => { ${DRIVER} const n = state.meta.sceneNumber; document.querySelectorAll('#tab-local [data-visit]')[2].click(); ${wait} const v = document.getElementById('tab-jogar'); return { step: state.meta.sceneNumber - n, seen: v.checkVisibility(), met: /Conheceu/.test(state.currentScene.mechanicalNotes.join(' ')) }; })()`);
    assert.deepEqual(b, { step: 1, seen: true, met: true });
    await shoot('visita-vira-cena');
    const c = await page.eval(`(async () => { ${DRIVER} ${ready} const n = state.meta.sceneNumber; const btn = [...document.querySelectorAll('#tab-local .loc-opt-play')][1]; const label = btn.querySelector('.uvp-choice-label').textContent; btn.click(); ${wait} return { step: state.meta.sceneNumber - n, seen: document.getElementById('tab-jogar').checkVisibility(), label }; })()`);
    assert.ok(c.step === 1 && c.seen && c.label, JSON.stringify(c));
  } finally { await browser.close(); }
});

await t('AI-06 com luta aberta a aba não oferece passeio, e no mar ela fala do mar', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const o = await page.eval(`(async () => { ${DRIVER} calm(); H.go('EB-001'); play({ type: 'rest_respiro' }); calm(); const look = () => { jumpToTab('local'); renderLocalV2(); const el = document.getElementById('tab-local'); return { visit: el.querySelectorAll('[data-visit]').length, back: Boolean(el.querySelector('#loc-go-jogar')), sea: /No mar/.test(el.textContent), places: Boolean(el.querySelector('#local-lugares')) }; };
      state.currentScene.closeUp = true; const held = look(); state.currentScene.closeUp = false; const to = ALL_ISLANDS.find(i => i.sea === 'Mar do Leste' && i.code !== 'EB-001' && (() => { const p = UVP_VOYAGE_ENGINE.planVoyage(null, i.code); return p.ok && !p.block && p.days > 1; })()); sailByScene(to.code); return { held, sea: look() }; })()`);
    assert.deepEqual(o.held, { visit: 0, back: true, sea: false, places: true });
    assert.equal(o.sea.sea, true);
    assert.equal(o.sea.places, false);
  } finally { await browser.close(); }
});

console.log(`[test-aba-a-ilha] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
