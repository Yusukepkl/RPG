#!/usr/bin/env node
// Porta da Grande Linha (ADR 0034): só entra bando com navegador, gente, casco, agulha e nome em três ilhas.
// PG_ONLY=ID[,ID] roda só esses testes. PG_SHOTS=pasta grava as telas (PG-07).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.PG_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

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

const READY = `const V = UVP_VOYAGE_ENGINE; const L = () => state.enginesV6.living; const ready = () => T.tx(() => { done(); state.crew = [person('N1', 'navegador', 'Cartógrafo'), person('M1', 'medico', 'Cirurgião'), person('K1', 'cozinheiro', 'Chef Nutricionista')]; state.meta.shipName = 'Teste'; state.meta.hull = 100; state.enginesV6.craft.wear.hull = 100; state.logPose = 'Ponteiro de Rota'; L().marks = { 'EB-001': 1, 'EB-002': 2, 'EB-003': 3 }; }); const why = () => { const b = V.planVoyage(null, 'GL-001').block; return b ? b.code + '|' + b.need : 'livre'; }; const lacks = () => (V.gateReport() || []).filter(n => !n.ok).map(n => n.id); if (!hasOwnShip()) throw new Error('sem navio'); ready();`;

await t('PG-01 com tudo pronto a porta abre; faltando uma coisa, só ela barra', () => {
  const o = run(boot(), `${CREW} ${READY} const out = { pronto: why() };
    const less = { navegador: () => { state.crew[0] = person('A1', 'artilheiro', 'Bombardeiro'); }, gente: () => { state.crew = state.crew.slice(0, 2); }, casco: () => { state.enginesV6.craft.wear.hull = NAV_RULES.gate.hullMin - 1; }, agulha: () => { state.logPose = 'Nenhum'; }, nome: () => { L().marks = { 'EB-001': 1, 'EB-002': 2 }; } };
    Object.keys(less).forEach(k => { ready(); T.tx(less[k]); out[k] = [why(), lacks()]; }); return out;`);
  assert.equal(o.pronto, 'livre');
  ['navegador', 'gente', 'casco', 'agulha', 'nome'].forEach(k => assert.deepEqual(o[k], ['GRAND_LINE_GATE|' + k, [k]], k));
});

await t('PG-02 a porta não atrapalha os quatro mares, e o recado diz tudo o que falta', () => {
  const o = run(boot(), `${CREW} ${READY} T.tx(() => { state.crew = []; L().marks = {}; }); const blue = V.planVoyage(null, 'WB-351'); const near = V.suggestDestinations(); const gl = V.planVoyage(null, 'GL-001'); const go = V.startVoyage(null, 'GL-001'); return { blue: blue.block, seas: near.every(d => HOME_SEAS.includes(d.region)), n: near.length, msg: gl.block.msg, go: go.code };`);
  assert.equal(o.blue, null);
  assert.ok(o.seas && o.n > 3);
  assert.equal(o.go, 'GRAND_LINE_GATE');
  ['navegador', 'gente para tocar', 'três|3 ilhas'].forEach(w => assert.ok(new RegExp(w).test(o.msg), o.msg));
  assert.ok(!/casco em/.test(o.msg), 'casco pronto não entra no recado: ' + o.msg);
});

await t('PG-03 quem já passou da porta entra e sai sem prova', () => {
  const o = run(boot('[]'), `${CREW} ${READY} T.tx(() => { state.crew = []; L().marks = {}; state.visitedIslands.push({ code: 'GL-010', name: 'x', sea: 'Grande Linha' }); }); return { gate: V.gateReport(), why: why() };`);
  assert.deepEqual(o, { gate: null, why: 'livre' });
});

await t('PG-04 ilha lembra de feito uma vez só; passar por ela não faz nome', () => {
  const o = run(boot(), `${CREW} ${READY} T.tx(() => { L().marks = {}; }); const W = UVP_LIVING_WORLD; const n = () => Object.keys(L().marks).length; W.noteIsland('EB-004', { text: 'O bando passou por aqui.', by: 'bando' }); const pass = n(); W.recordDeed({ kind: 'salvamento', code: 'EB-005', region: 'Mar do Leste', key: 'pg-a' }); W.recordDeed({ kind: 'salvamento', code: 'EB-005', region: 'Mar do Leste', key: 'pg-b' }); H.days(3); return { pass, codes: Object.keys(L().marks) };`);
  assert.equal(o.pass, 0);
  assert.ok(o.codes.includes('EB-005') && !o.codes.includes('EB-004'), JSON.stringify(o));
});

await t('PG-05 save de antes da porta: o nome feito sai dos feitos já conhecidos', () => {
  const o = run(boot(), `${CREW} ${READY} UVP_LIVING_WORLD.recordDeed({ kind: 'salvamento', code: 'EB-005', region: 'Mar do Leste', key: 'pg-c' }); H.days(3); T.tx(() => { delete L().marks; }); H.days(1); return Object.keys(L().marks);`);
  assert.ok(o.includes('EB-005'), JSON.stringify(o));
});

await t('PG-06 a ficha do mar mostra a lista, sem pedir a agulha duas vezes', () => {
  const o = run(boot(), `${CREW} ${READY} T.tx(() => { state.logPose = 'Nenhum'; }); const r = V.seaReport('Grande Linha').needs; const hell = V.seaReport('Portal do Inferno').needs; return { l: r.map(x => x.label), hell: hell.filter(x => /Ponteiro/.test(x.label)).length };`);
  assert.equal(o.l.filter(x => /Ponteiro/.test(x)).length, 1);
  assert.ok(o.l.includes('4 de 4 pessoas no bando') && o.l.includes('3 de 3 ilhas lembram do bando'), JSON.stringify(o.l));
  assert.equal(o.hell, 1);
});

await t('PG-07 no celular: a aba A ilha mostra o que falta, e o mapa explica por que não dá', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(FIGHT_SETUP());
    const o = await page.eval(`(async () => { ${DRIVER} ${CREW} ${READY} calm(); T.tx(() => { state.crew = state.crew.slice(0, 2); L().marks = { 'EB-001': 1 }; }); renderAll(); jumpToTab('local'); await new Promise(ok => setTimeout(ok, 500)); const el = document.getElementById('local-porta'); for (let p = el; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true; el.scrollIntoView({ block: 'center' }); return { chips: [...el.querySelectorAll('li')].map(x => x.textContent.trim()), h: el.getBoundingClientRect().height, wide: document.documentElement.scrollWidth }; })()`);
    if (process.env.PG_SHOTS) {
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(process.env.PG_SHOTS, 'porta.png'), Buffer.from(shot.data, 'base64'));
    }
    assert.ok(o.chips.includes('Falta: 3 de 4 pessoas no bando') && o.chips.includes('✓ Navegador a bordo') && o.chips.includes('Falta: 1 de 3 ilhas lembram do bando'), JSON.stringify(o.chips));
    assert.ok(o.h > 20, 'altura ' + o.h);
    assert.ok(o.wide <= 390, 'largura ' + o.wide);
  } finally { await browser.close(); }
});

console.log(`[test-porta-da-grande-linha] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
