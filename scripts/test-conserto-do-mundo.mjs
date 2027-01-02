#!/usr/bin/env node
// Conserto do mundo (ADR 0031): mistério que fecha, evento que vale, notícia do próprio mar, zarpar pelo mapa e aviso de peça gasta.
// CM_ONLY=ID[,ID] roda só esses testes. CM_SHOTS=pasta grava as telas (CM-10).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.CM_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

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

await t('CM-01 o mistério da ilha anda pista por pista, mostra a resposta no fim e não volta mais', () => {
  const o = run(boot(), `const my = M.islandMysteries()[0]; const steps = [];
    for (let i = 0; i < 6; i++) { const s = play({ type: 'clue', mysteryId: my.id, title: my.title }); steps.push({ prose: text(s), notes: s.mechanicalNotes.join(' | ') }); if (M.getPublicMysteryView(my.id).status === 'Confirmado') break; }
    const again = M.solveMystery(my.id); const view = M.getPublicMysteryView(my.id);
    return { need: my.cluesTotal, clue: my.publicKnowledge, truth: UVP_LORE_MOTOR.mysteryById(my.id).authorTruth, before: my.revealedTruth, steps, again, clues: view.discoveredClues.length, offered: state.currentScene.options.some(x => x.engineAction && x.engineAction.mysteryId === my.id) };`);
  assert.equal(o.steps.length, o.need + 1, 'uma cena por pista e uma para a resposta');
  assert.ok(o.steps[0].prose.includes(o.clue.slice(0, 30)), 'a pista aparece na prosa: ' + o.steps[0].prose);
  assert.ok(o.steps[0].notes.includes(`pista 1 de ${o.need}`), o.steps[0].notes);
  o.steps.slice(0, -1).forEach(s => assert.ok(!s.prose.includes(o.truth), 'a resposta não vaza antes'));
  assert.ok(o.steps.at(-1).prose.includes(o.truth.slice(0, 40)), 'a resposta aparece: ' + o.steps.at(-1).prose);
  assert.equal(o.before, null);
  assert.equal(o.clues, o.need, 'nenhuma pista além do total');
  assert.equal(o.again.ok, false);
  assert.equal(o.offered, false);
});

await t('CM-02 nenhuma escolha mostra contador solto do tipo (3/6), e save antigo com pista demais não trava a ilha', () => {
  const o = run(boot(), `T.tx(() => { v6().mysteries['MYS-001'] = { discoveredClues: Array.from({ length: 76 }, (_, i) => ({ text: 'Pista ' + i, source: 'x', day: 1 })), linkedInsights: [], status: 'Em andamento', crossReferenced: false }; });
    const labels = []; const ids = new Set(); for (let i = 0; i < 12; i++) { calm(); play({ type: 'rest_respiro' }); state.currentScene.options.forEach(x => { labels.push(x.label); if (x.engineAction && x.engineAction.mysteryId) ids.add(x.engineAction.mysteryId); }); }
    return { bad: labels.filter(l => /\\(\\d+\\/\\d+\\)/.test(l)), ids: [...ids], here: M.islandMysteries().map(m => m.id), share: labels.filter(l => /Investigar pistas/.test(l)).length };`);
  assert.deepEqual(o.bad, []);
  assert.ok(o.ids.length >= 1 && o.ids.every(id => o.here.includes(id)), JSON.stringify(o));
  assert.ok(o.share <= 6, 'a investigação descansa entre as cenas: ' + o.share + ' de 12');
});

await t('CM-03 evento de porto vale até na última cena em que aparece', () => {
  const o = run(boot(), `const e = CULTURE_EVENTS.find(x => x.scope !== 'festa' && x.t.c); const out = [];
    for (const wait of [0, 1]) {
      calm(); const n = state.meta.sceneNumber; T.tx(() => { cult().event = { id: e.id, code: state.islandCode, untilScene: n + wait }; cult().lastEventScene = n; });
      if (wait) play({ type: 'rest_respiro' });
      const here = C.eventHere(); const s = play({ type: 'culture_event', choice: here.options[0].choice }); out.push({ shown: Boolean(here), prose: text(s), notes: s.mechanicalNotes.join(' ') });
    } return out;`);
  o.forEach((x, i) => { assert.ok(x.shown); assert.ok(!/chance passou/i.test(x.prose + x.notes), i + ': ' + x.prose); });
});

await t('CM-04 os eventos do códex chegam ao porto, com escolhas que cobram, mudam a ilha e acontecem uma vez', () => {
  const o = run(boot(), `const isle = ALL_ISLANDS.filter(i => i.sea === 'Mar do Leste').map(i => ({ i, n: C.codexEvents({ sea: i.sea, island: i.name }).filter(e => e.culture === CULTURES[cultureIndexOf(i)]).length })).sort((a, b) => b.n - a.n)[0].i; H.go(isle.code); const own = CULTURES[cultureIndexOf(isle)]; const wrong = []; const seen = new Set(); let acted = null; const CODEX = (id) => UVP_LORE_MOTOR.eventById(id);
    for (let i = 0; i < 400 && !(acted && seen.size > 2); i++) {
      calm(); T.tx(() => { state.meta.sceneNumber += 5; cult().event = null; }); const id = C.sceneTick(state.meta.sceneNumber); if (!id || !CODEX(id)) continue;
      if (seen.has(id)) throw new Error('repetiu ' + id); seen.add(id); if (CODEX(id).culture !== own) wrong.push(id); const here = C.eventHere();
      if (!acted && here.options.some(x => x.choice === 'a')) { const r = C.actOnEvent('a'); acted = { here, r, left: C.eventHere(), sea: CODEX(id).sea, seen: cult().codexEventsSeen[id] }; }
    } return { acted, wrong, n: seen.size, region: 'Mar do Leste' };`);
  assert.ok(o.n >= 1 && o.acted, 'nenhum evento do códex apareceu');
  assert.equal(o.acted.sea, o.region);
  assert.deepEqual(o.wrong, [], 'só evento da cultura da ilha');
  assert.ok(o.acted.here.options.every(x => x.label && x.risco && x.preco), JSON.stringify(o.acted.here.options));
  assert.ok(!/\{|undefined/.test(o.acted.here.sign + o.acted.r.prose));
  assert.equal(o.acted.r.ok, true);
  assert.equal(o.acted.left, null);
  assert.ok(o.acted.seen > 0);
});

await t('CM-05 o rank do capitão abre eventos: na Grande Linha, quem é fraco e sem nome não os vê', () => {
  const o = run(boot(), `H.go('GL-010'); const now = C.codexEvents().length; return { now, weak: C.codexEvents({ rank: 'E', fame: 0 }).length, mine: C.codexEvents({ rank: actorRankFromScores(UVP_COMBAT_RESOLVER.getActorAxes('PLAYER').scores), fame: 10 * rankIndex(actorRankFromScores(UVP_COMBAT_RESOLVER.getActorAxes('PLAYER').scores)) }).length, strong: C.codexEvents({ rank: 'B', fame: 30 }).length, sea: [...new Set(C.codexEvents({ rank: 'B', fame: 30 }).map(e => e.sea))] };`);
  assert.equal(o.weak, 0);
  assert.equal(o.now, o.mine, 'sem parâmetro, vale o rank de verdade do capitão');
  assert.ok(o.strong > 20);
  assert.deepEqual(o.sea, ['Grande Linha']);
});

await t('CM-06 os eventos do relógio do mundo terminam', () => {
  const o = run(boot(), `H.days(60); return Object.values(v6().worldSim.events).map(e => [e.status, e.firedDay]);`);
  assert.equal(o.length, 10);
  o.forEach(x => assert.equal(x[0], 'concluido'));
});

await t('CM-07 a cena só conta notícia do mar do navio ou do próprio bando, e boato que chegou aqui', () => {
  const o = run(boot(), `H.go('EB-001'); const d = v6().worldSim.day; const news = (id, sea, headline, mine) => ({ id, day: d, deliveredDay: d, scope: 'entregue', originSea: sea, headline, source: 'x', peso: 9, lugar: 'manchete', aboutPlayer: Boolean(mine) });
    T.tx(() => { state.morgansNews = [news('a', 'Mar do Sul', 'Longe'), news('b', 'Mar do Leste', 'Perto'), news('c', 'Novo Mundo', 'Nosso', true)]; state.rumors = [{ day: d, spreadVersion: 'Boato de longe', region: 'Mar do Norte' }, { day: d, spreadVersion: 'Boato daqui', region: 'Mar do Leste' }]; });
    return { heads: UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext(state).headlines, rumors: UVP_LIVING_WORLD.rumorsHere().map(r => r.spreadVersion) };`);
  assert.deepEqual(o.heads.sort(), ['Nosso', 'Perto']);
  assert.deepEqual(o.rumors, ['Boato daqui']);
});

await t('CM-08 zarpar pelo mapa abre a cena do mar: nenhuma escolha de porto fica para trás', () => {
  const o = run(boot(), `calm(); H.go('EB-001'); play({ type: 'rest_respiro' }); calm(); state.currentScene.closeUp = false; const n = state.meta.sceneNumber;
    const to = ALL_ISLANDS.find(i => i.sea === 'Mar do Leste' && i.code !== 'EB-001' && (() => { const p = UVP_VOYAGE_ENGINE.planVoyage(null, i.code); return p.ok && !p.block && p.days > 1; })());
    sailByScene(to.code, 'contorno'); const s = state.currentScene; const active = Object.assign({}, v6().voyage.active);
    const day = state.worldDay; const moved = seaDayByScene();
    return { n, now: s.id, sea: s.liveContext.voyageActive, types: s.options.map(x => x.engineAction && (x.engineAction.type === 'port_act' ? x.engineAction.act : x.engineAction.type)), route: active.route, toCode: active.toCode, want: to.code, moved, days: state.worldDay - day, left: v6().voyage.active ? v6().voyage.active.daysRemaining : 0, total: active.totalDays };`);
  assert.equal(o.now, o.n + 1);
  assert.equal(o.sea, true);
  assert.equal(o.toCode, o.want);
  assert.equal(o.route, 'contorno');
  assert.ok(o.types.includes('voyage_day') && !o.types.some(x => ['culture_event', 'recruit', 'seek_companion', 'rival', 'clue', 'set_sail'].includes(x)), JSON.stringify(o.types));
  assert.ok(o.moved && o.days >= 1 && o.left < o.total);
});

await t('CM-09 peça avisa antes de quebrar: gasta, por um fio e quebrada, na prosa, no registro e no topo da Aventura', () => {
  const o = run(boot(), `const arm = UVP_EQUIPMENT_ENGINE.listInventory ? UVP_EQUIPMENT_ENGINE.codexItems({ limit: 400 }).find(x => x.slot === 'arma' && x.tier === 'E') : null; const got = UVP_EQUIPMENT_ENGINE.acquire(arm.id, { source: 'achado' }); UVP_EQUIPMENT_ENGINE.equip(got.instId);
    const inst = () => v6().gear.items[got.instId]; const max = inst().maxDurability; const out = [];
    for (const from of [Math.ceil(max * 0.25), Math.floor(max * 0.1) + 1, 1]) {
      T.tx(() => { inst().durability = from; v6().combat.fight = null; state.injuries = []; }); T.set('PLAYER', UVP_COMBAT_RESOLVER.getActorVitals('PLAYER').maxHp); T.set(T.foe.id, 900); T.breath(100);
      let s; for (let i = 0; i < 4; i++) { s = T.scene({ type: 'combat' }); if (inst().durability < from) break; }
      out.push({ label: gearWearLabel(inst().durability, max), notes: s.mechanicalNotes.join(' | '), prose: text(s), left: inst().durability });
    }
    return { name: UVP_EQUIPMENT_ENGINE.listInventory().find(e => e.equipped).item.name, max, out };`);
  assert.deepEqual(o.out.map(x => x.label), ['gasta', 'por um fio', 'quebrada'], JSON.stringify(o));
  assert.ok(o.out[0].notes.includes(`está gasta: ${o.out[0].left} de ${o.max}`), o.out[0].notes);
  assert.ok(/por um fio: \d+ de/.test(o.out[1].notes), o.out[1].notes);
  assert.ok(/quebrou/.test(o.out[2].notes), o.out[2].notes);
});

await t('CM-10 no celular: o aviso da peça aparece na Aventura e zarpar pelo mapa leva à cena do mar', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const shoot = async (name) => {
      if (!process.env.CM_SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; window.scrollTo(0, 0); setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.CM_SHOTS, name + '.png'), Buffer.from(shot.data, 'base64'));
    };
    const wait = 'await new Promise(ok => setTimeout(ok, 500));';
    const warn = await page.eval(`(async () => { ${DRIVER} calm(); H.go('EB-001'); const arm = UVP_EQUIPMENT_ENGINE.codexItems({ limit: 400 }).find(x => x.slot === 'arma' && x.tier === 'E'); const got = UVP_EQUIPMENT_ENGINE.acquire(arm.id, { source: 'achado' }); UVP_EQUIPMENT_ENGINE.equip(got.instId);
      T.tx(() => { v6().gear.items[got.instId].durability = 3; }); play({ type: 'rest_respiro' }); calm(); state.currentScene.closeUp = false; renderAll(); jumpToTab('jogar'); ${wait} const stats = document.querySelector('#cena-atual .uvp-hero-stats').getBoundingClientRect(); const day = document.querySelector('#cena-atual .uvp-hero-when').getBoundingClientRect(); return { text: document.getElementById('tab-jogar').innerText, free: Math.max(day.top - stats.bottom, stats.top - day.bottom), wide: document.documentElement.scrollWidth }; })()`);
    assert.ok(/por um fio,? 3 de \d+/i.test(warn.text) && warn.wide <= 390 && warn.free >= 4, JSON.stringify(warn).slice(0, 600));
    await shoot('peca-por-um-fio');
    const sea = await page.eval(`(async () => { ${DRIVER} const to = ALL_ISLANDS.find(i => i.sea === 'Mar do Leste' && i.code !== state.islandCode && (() => { const p = UVP_VOYAGE_ENGINE.planVoyage(null, i.code); return p.ok && !p.block && p.days > 1; })()); state.currentScene.closeUp = false; sailByScene(to.code); ${wait}
      const el = document.getElementById('tab-jogar'); return { shown: el.checkVisibility(), text: el.innerText, want: to.name, wide: document.documentElement.scrollWidth }; })()`);
    assert.ok(sea.shown && sea.text.includes('Mar aberto, rumo a') && sea.wide <= 390, JSON.stringify(sea).slice(0, 600));
    assert.ok(!/capitão do porto|Zarpar rumo/i.test(sea.text), sea.text.slice(0, 900));
    await shoot('zarpar-vira-cena');
  } finally { await browser.close(); }
});

console.log(`[test-conserto-do-mundo] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
