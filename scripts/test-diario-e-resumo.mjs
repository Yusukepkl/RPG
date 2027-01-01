#!/usr/bin/env node
// Diário do capitão e resumo ao abrir (0.22.0, melhorias 7 e 34). Regras em 02 (DIARY_RULES); o motor está no
// diretor dos arcos (UVP_ARCS.diary e UVP_ARCS.recap, módulo 11), e a tela em 08 (Aventura e Diário).
// DR_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.DR_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

// Campanha com os arcos 2 a 5 fechados, como no teste das sagas.
const AFTER_ARC5 = `
  H.start(SEED);
  H.go('GL-100');
  UVP_ARCS.status();
  const A = H.A();
  const d0 = state.worldDay;
  ['arc2', 'arc3', 'arc4', 'arc5'].forEach((id, i) => { A.arcs[id] = { status: 'concluido', startedDay: d0 + i * 2, completedDay: d0 + i * 2 + 1, late: false }; });
  A.current = 'arc5'; A.phase = null;
  ARC5_MILESTONES.forEach(m => { A.milestones[m.id] = { day: state.worldDay, text: 'teste', causeId: null }; });
  H.days(10);
`;
// Anda até a saga n abrir (e devolve a aberta) ou até fechar as n primeiras.
const HELPERS = `
  const untilOpen = (n) => { for (let i = 0; i < 200 && !((H.A().sagas || {}).current && H.A().sagas.current.n >= n); i++) { H.days(3); H.scene(); } return H.A().sagas.current; };
  const untilClosed = (n) => { for (let i = 0; i < 300 && (((H.A().sagas || {}).history || []).length < n); i++) { H.days(3); H.scene(); } return H.A().sagas; };
  const living = () => state.enginesV6.living;
`;

let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e);
  }
}

await t('DR-01 regras: todo ato do mundo tem nome no diário, e o resumo cabe em quatro parágrafos', () => {
  const r = run(boot(), `({ atos: Object.keys(DEED_TYPES), nomes: Object.keys(DIARY_RULES.deedLabels), p: DIARY_RULES.recapParagraphs, c: DIARY_RULES.chapters })`);
  assert.deepEqual(r.atos.filter(k => !r.nomes.includes(k)), [], 'ato sem nome no diário');
  assert.deepEqual(r.nomes.filter(k => !r.atos.includes(k)), [], 'nome de ato que não existe');
  assert.equal(r.p, 4);
  assert.ok(r.c >= 6);
});

await t('DR-02 a saga guarda o capítulo dela ao fechar: feitos, perdas, dívida e promessa da janela', () => {
  const r = run(boot(), `(() => {
    const SEED = 'dr-02';
    ${AFTER_ARC5}
    ${HELPERS}
    const s = untilOpen(1);
    H.go(s.code);
    const mold = SAGA_MOLDS.find(m => m.id === s.moldId) || UVP_ARCS.status().saga && SAGA_MOLDS[0];
    const kind = (SAGA_MOLDS.find(m => m.id === s.moldId) || { help: ['salvamento'] }).help[0];
    const d = UVP_LIVING_WORLD.recordDeed({ kind, code: s.code, key: 'dr-02' });
    if (!d || d.ok === false) throw new Error('ato: ' + JSON.stringify(d));
    const day = state.worldDay;
    living().fallen.unshift({ id: 'X-1', name: 'Nina Sal', role: 'Médica', day, foe: 'alguém', place: s.name, buriedDay: day });
    state.debts = (state.debts || []).concat({ id: 'DIVIDA-T', title: 'Dívida de teste', amount: 100, principal: 100, day, dueDay: day + 90, lenderId: 'N-1', lender: 'Velho Tom', code: s.code });
    state.promises = [{ id: 'PALAVRA-T', npcId: 'N-2', npc: 'Dona Cida', code: s.code, title: 'Levar o remédio', madeDay: day, dueDay: day + 60, done: false, status: 'aberta' }].concat(state.promises || []);
    const S = untilClosed(1);
    const h = S.history[S.history.length - 1];
    const diary = UVP_ARCS.diary();
    const ch = diary.find(c => c.id === 'saga-' + h.n);
    return { ch: h.ch, kind, label: DIARY_RULES.deedLabels[kind], lines: ch ? ch.lines : null, ending: ch ? ch.ending : null, bytes: JSON.stringify(h).length };
  })()`);
  assert.ok(r.ch && Array.isArray(r.ch.f) && r.ch.f.some(([k]) => k === r.kind), 'o feito da saga ficou guardado: ' + JSON.stringify(r.ch));
  assert.deepEqual(r.ch.p, [['Nina Sal', 'morreu']]);
  assert.equal(r.ch.d, 1);
  assert.deepEqual(r.ch.w, [1, 0, 0]);
  assert.ok(r.lines.join(' ').includes(r.label), 'o diário conta o feito: ' + r.lines.join(' | '));
  assert.ok(r.lines.some(l => /Nina Sal morreu/.test(l)), 'o diário conta a perda');
  assert.ok(r.lines.some(l => /Uma dívida nova/.test(l)) && r.lines.some(l => /uma palavra dada/.test(l)), r.lines.join(' | '));
  assert.ok(r.ending && r.ending.length > 10, 'o capítulo da saga traz o desfecho');
  assert.ok(r.bytes < 600, 'a saga guardada continua pequena: ' + r.bytes);
});

await t('DR-03 diário: do mais novo ao mais velho, com os arcos e o começo; save antigo sem capítulo abre igual', () => {
  const r = run(boot(), `(() => {
    const SEED = 'dr-03';
    ${AFTER_ARC5}
    ${HELPERS}
    untilClosed(2);
    const S = H.A().sagas;
    S.history.forEach(h => { delete h.ch; });
    const d = UVP_ARCS.diary();
    return { ids: d.map(c => c.id), open: d.filter(c => c.open).map(c => c.id), n: d.length, max: DIARY_RULES.chapters, lines: d.every(c => Array.isArray(c.lines) && c.lines.length > 0), titles: d.map(c => c.title) };
  })()`);
  assert.ok(r.n <= r.max);
  assert.ok(r.lines, 'todo capítulo tem pelo menos uma linha');
  const sagas = r.ids.filter(id => /^saga-/.test(id));
  assert.ok(sagas.length >= 2, 'as sagas fechadas entram: ' + r.ids.join(', '));
  assert.ok(Number(sagas[0].slice(5)) > Number(sagas[sagas.length - 1].slice(5)), 'a saga mais nova vem primeiro');
  const iArc5 = r.ids.indexOf('arc5');
  assert.ok(iArc5 > r.ids.indexOf(sagas[sagas.length - 1]), 'os arcos vêm depois das sagas: ' + r.ids.join(', '));
  assert.ok(r.ids.indexOf('arc2') > iArc5 && r.ids[r.ids.length - 1] === 'arc1', 'o começo fecha a lista: ' + r.ids.join(', '));
  assert.ok(r.titles.includes('O começo'));
  assert.ok(!r.titles.some(x => /undefined|null/.test(x)), r.titles.join(' | '));
});

await t('DR-04 resumo ao abrir: onde o bando está, a saga de agora e o que falta, em até quatro parágrafos', () => {
  const r = run(boot(), `(() => {
    const SEED = 'dr-04';
    ${AFTER_ARC5}
    ${HELPERS}
    const s = untilOpen(1);
    H.go(s.code);
    const day = state.worldDay;
    state.promises = [{ id: 'PALAVRA-T', npcId: 'N-2', npc: 'Dona Cida', code: s.code, title: 'Levar o remédio', madeDay: day, dueDay: day + 5, done: false, status: 'aberta' }].concat(state.promises || []);
    const during = UVP_ARCS.recap();
    untilClosed(1);
    const after = UVP_ARCS.recap();
    return { during, after, place: s.name, n: s.n, day };
  })()`);
  for (const x of [r.during, r.after]) {
    assert.ok(x && x.title === 'Até aqui' && x.paragraphs.length >= 2 && x.paragraphs.length <= 4, JSON.stringify(x));
    assert.ok(/^Dia \d+\. O bando de /.test(x.paragraphs[0]), x.paragraphs[0]);
    assert.ok(x.paragraphs.every(p => !/undefined|null|NaN/.test(p)), JSON.stringify(x));
  }
  assert.ok(r.during.paragraphs[0].includes(r.place), 'diz onde o bando está');
  assert.ok(r.during.paragraphs.some(p => p.startsWith('Saga ' + r.n + ', ')), 'conta a saga aberta: ' + JSON.stringify(r.during));
  assert.ok(r.during.paragraphs.some(p => /cumprir a palavra com Dona Cida até o dia \d+/.test(p)), 'lembra o prazo: ' + JSON.stringify(r.during));
  assert.ok(r.after.paragraphs.some(p => /^A última saga, em .+, acabou assim: /.test(p)), 'depois do fim, conta como acabou: ' + JSON.stringify(r.after));
});

await t('DR-05 antes das sagas o resumo conta o arco; campanha sem começar não tem resumo', () => {
  const sb = boot();
  const none = run(sb, `UVP_ARCS.recap()`);
  assert.equal(none, null);
  const r = run(sb, `(() => { H.start('dr-05'); H.go('GL-100'); UVP_ARCS.status(); H.days(5); H.scene(); return UVP_ARCS.recap(); })()`);
  assert.ok(r && r.paragraphs.length >= 2 && r.paragraphs.length <= 4, JSON.stringify(r));
  assert.ok(r.paragraphs.every(p => !/undefined|null|NaN|Saga \d/.test(p)), JSON.stringify(r));
});

await t('DR-06 no celular: o resumo aparece uma vez em cima da cena, e o Diário mostra os capítulos', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    const wait = 'await new Promise(ok => setTimeout(ok, 400));';
    const a = await page.eval(`(async () => { const SEED = 'dr-06'; ${AFTER_ARC5} ${HELPERS} untilOpen(1); openingRecapShown = false;
      advanceScene('Teste', 'O capitão olha o porto.', { silentRender: true }); renderJogar(); jumpToTab('jogar'); ${wait}
      const box = document.getElementById('resumo-ao-abrir'); const hero = document.getElementById('cena-atual');
      const first = { shown: Boolean(box && box.checkVisibility()), text: box ? box.innerText : '', above: box && hero ? box.getBoundingClientRect().top < hero.getBoundingClientRect().top : false, wide: document.documentElement.scrollWidth };
      renderJogar(); ${wait}
      const again = Boolean(document.getElementById('resumo-ao-abrir'));
      renderMissoes(); jumpToTab('missoes'); ${wait}
      const diary = document.getElementById('diario-capitao');
      return { first, again, diary: diary ? diary.innerText : '', chapters: diary ? diary.querySelectorAll('[data-chapter]').length : 0, wide2: document.documentElement.scrollWidth }; })()`);
    assert.ok(a.first.shown && a.first.above && /Até aqui/.test(a.first.text) && /Saga 1/.test(a.first.text) && a.first.wide <= 390, JSON.stringify(a.first));
    assert.equal(a.again, false, 'na próxima cena o resumo não volta');
    assert.ok(a.chapters >= 5 && /Diário do capitão/.test(a.diary) && /O começo/.test(a.diary) && a.wide2 <= 390, JSON.stringify(a).slice(0, 800));
    assert.deepEqual(page.exceptions, []);
  } finally { await browser.close(); }
});

console.log(`[test-diario-e-resumo] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
