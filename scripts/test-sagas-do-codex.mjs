#!/usr/bin/env node
// Moldes de saga do códex no jogo (0.22.0): os 30 moldes de docs/lore/codex/sagas viram sagas, vindas do mar do
// bando, com as etapas do meio como notícia e um desfecho que mexe com as facções ligadas e deixa pedaço de
// mistério. Regras em 02 (SAGA_CODEX_RULES); motor no diretor dos arcos (UVP_ARCS, módulo 11).
// SC_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.SC_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

const AFTER_ARC5 = (home) => `
  H.start(SEED);
  H.go('${home || 'GL-100'}');
  UVP_ARCS.status();
  const A = H.A();
  ['arc2', 'arc3', 'arc4', 'arc5'].forEach(id => { A.arcs[id] = { status: 'concluido', startedDay: state.worldDay, completedDay: state.worldDay, late: false }; });
  A.current = 'arc5'; A.phase = null;
  ARC5_MILESTONES.forEach(m => { A.milestones[m.id] = { day: state.worldDay, text: 'teste', causeId: null }; });
  const untilOpen = (n) => { for (let i = 0; i < 300 && !((H.A().sagas || {}).current && H.A().sagas.current.n >= n); i++) { H.days(3); H.scene(); } return H.A().sagas.current; };
  const untilClosed = (n) => { const notes = []; for (let i = 0; i < 400 && (((H.A().sagas || {}).history || []).length < n); i++) { H.days(3); notes.push(...H.scene()); } return notes; };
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

await t('SC-01 os 30 moldes do códex viram moldes de saga, com texto de cada fim, etapas e ligações que existem', () => {
  const r = run(boot(), `(() => {
    const ids = UVP_LORE_MOTOR.sagaTemplates().map(x => x.id);
    return ids.map(id => {
      const src = UVP_LORE_MOTOR.sagaTemplateById(id);
      const m = UVP_ARCS.sagaMold(id);
      if (!m) return { id, falta: true };
      return { id, textos: ['hook', 'crisis', 'ajudou', 'piorou', 'semA', 'semB'].filter(k => !String(m[k] || '').includes('{ilha}')),
        etapas: m.steps.length === src.stages.length - 2, ruim: JSON.stringify(m).match(/undefined|null,"label"|NaN/) ? 1 : 0,
        atos: m.help.concat(m.harm).filter(k => !DEED_TYPES[k]), fama: Object.keys(m.paths).filter(p => !ARC_PATHS.some(x => x.id === p)),
        ligacoes: src.links.length - (m.facs.length + m.mys.length + m.places.length), mar: src.kind === 'geral' ? m.sea === null : m.sea === src.sea };
    });
  })()`);
  assert.equal(r.length, 30, 'os 30 moldes');
  for (const m of r) {
    assert.ok(!m.falta, m.id + ': molde não entrou');
    assert.deepEqual(m.textos, [], m.id + ': texto sem a ilha');
    assert.ok(m.etapas, m.id + ': etapas do meio');
    assert.equal(m.ruim, 0, m.id + ': texto quebrado');
    assert.deepEqual(m.atos, [], m.id + ': ato que não existe');
    assert.deepEqual(m.fama, [], m.id + ': fama que não existe');
    assert.equal(m.ligacoes, 0, m.id + ': ligação que não existe');
    assert.ok(m.mar, m.id + ': mar do molde');
  }
});

await t('SC-02 a saga vem do mar do bando, com molde do códex, e cai na ilha que o molde nomeia quando cabe', () => {
  const r = run(boot(), `(() => {
    const SEED = 'sc-02';
    ${AFTER_ARC5('GL-100')}
    untilClosed(8);
    const S = H.A().sagas;
    const codex = new Set(UVP_LORE_MOTOR.sagaTemplates().map(x => x.id));
    return S.history.slice().reverse().map(h => { const m = UVP_ARCS.sagaMold(h.moldId); return { id: h.moldId, codex: codex.has(h.moldId), sea: m.sea, places: m.places, code: h.code, isl: (ALL_ISLANDS.find(i => i.code === h.code) || {}).sea }; });
  })()`);
  assert.ok(r.length >= 8);
  assert.ok(r.every(x => x.codex), 'toda saga usa molde do códex: ' + r.map(x => x.id).join(', '));
  const same = r.filter(x => x.sea === null || x.sea === 'Grande Linha').length;
  assert.equal(same, r.length, 'toda saga é do mar do bando ou geral');
  assert.ok(r.every(x => x.isl === 'Grande Linha'), 'a ilha é do mesmo mar do bando');
  const named = r.filter(x => x.places.includes(x.code)).length;
  assert.ok(named >= 1, 'pelo menos uma saga caiu na ilha que o molde nomeia');
});

await t('SC-03 as etapas do meio chegam como notícia a quem está no mesmo mar', () => {
  const r = run(boot(), `(() => {
    const SEED = 'sc-03';
    ${AFTER_ARC5('GL-100')}
    const s = untilOpen(1);
    const m = UVP_ARCS.sagaMold(s.moldId);
    const notes = [];
    for (let i = 0; i < 80 && H.A().sagas.current && H.A().sagas.current.phase === 'comeco'; i++) { H.days(1); notes.push(...H.scene()); }
    const want = m.steps.map(x => x.replace('{ilha}', s.name).slice(0, 40));
    return { want, got: want.filter(w => notes.some(n => n.includes(w))).length, step: (H.A().sagas.current || {}).step };
  })()`);
  assert.ok(r.want.length >= 1);
  assert.equal(r.got, r.want.length, 'cada etapa do meio virou notícia: ' + JSON.stringify(r));
});

await t('SC-04 desfecho: o bando ajuda e guarda um pedaço do mistério, e a facção ligada perde força; sem o bando, nada de pista', () => {
  const r = run(boot(), `(() => {
    const SEED = 'sc-04';
    ${AFTER_ARC5('GL-100')}
    const heatOf = (id) => ((state.enginesV6.living.codexFactions || {})[id] || { heat: 0 }).heat;
    // Saga 1: o bando vai e ajuda. Começa com as facções ligadas quentes, para ver cair.
    const s1 = untilOpen(1);
    const m1 = UVP_ARCS.sagaMold(s1.moldId);
    m1.facs.forEach(id => { state.enginesV6.living.codexFactions[id] = { sea: 'Grande Linha', heat: 6, status: 'alerta', lastDay: 0, clashes: 0 }; });
    H.go(s1.code);
    UVP_LIVING_WORLD.recordDeed({ kind: m1.help[0], code: s1.code, key: 'sc-04' });
    const notes1 = untilClosed(1);
    const h1 = H.A().sagas.history[0];
    const mys = m1.mys[0] || null;
    const clues = mys ? ((state.enginesV6.mysteries[mys] || {}).discoveredClues || []).map(c => c.source) : [];
    // Saga 2: o bando fica longe.
    H.go('GL-100');
    const s2 = untilOpen(2);
    const m2 = UVP_ARCS.sagaMold(s2.moldId);
    const before2 = m2.facs.map(heatOf);
    untilClosed(2);
    const h2 = H.A().sagas.history[0];
    return { m1: { facs: m1.facs, mys }, h1: { ending: h1.ending, mys: h1.mys || null }, after1: m1.facs.map(heatOf), clues, piece: notes1.some(n => /pedaço de um mistério antigo/.test(n)),
      m2: m2.facs, before2, after2: m2.facs.map(heatOf), h2: { ending: h2.ending, mys: h2.mys || null } };
  })()`);
  assert.equal(r.h1.ending, 'ajudou', 'o bando ajudou quem sofria');
  assert.ok(r.after1.every(h => h < 6), 'as facções ligadas perderam força: ' + JSON.stringify(r.after1));
  if (r.m1.mys) {
    assert.equal(r.h1.mys, r.m1.mys, 'a saga guarda o mistério que ganhou pedaço');
    assert.ok(r.clues.some(x => /^Saga 1, em /.test(x)), 'a pista entrou no mistério com a saga como fonte: ' + JSON.stringify(r.clues));
    assert.ok(r.piece, 'a cena conta o pedaço do mistério');
  }
  assert.ok(['semA', 'semB'].includes(r.h2.ending), 'sem o bando a saga acaba sozinha');
  assert.equal(r.h2.mys, null, 'sem o bando, nenhum pedaço de mistério');
  const delta = r.h2.ending === 'semB' ? 1 : -1;
  assert.ok(r.after2.every((h, i) => delta > 0 ? h >= r.before2[i] : h <= r.before2[i]), 'a tensão das facções segue o fim: ' + JSON.stringify(r));
});

await t('SC-05 sem o bando, outro bando do códex daquele mar fica com a saga: jornal, nome na saga e no diário', () => {
  const r = run(boot(), `(() => {
    const SEED = 'sc-05';
    ${AFTER_ARC5('GL-100')}
    untilClosed(2);
    const S = H.A().sagas;
    const h = S.history.find(x => ['semA', 'semB'].includes(x.ending));
    const crews = UVP_LORE_MOTOR.crewsView(state.enginesV6.living, 'Grande Linha').map(c => c.name);
    const news = JSON.stringify(state.morgansNews || []);
    const ch = UVP_ARCS.diary().find(c => c.id === 'saga-' + (h ? h.n : 0));
    return { h: h ? { ending: h.ending, rival: h.rival || null, name: h.name } : null, crews, inNews: h && h.rival ? news.includes(h.rival) : false, line: ch ? ch.lines[0] : null };
  })()`);
  assert.ok(r.h, 'uma saga acabou sem o bando');
  assert.ok(r.h.rival && r.crews.includes(r.h.rival), 'um bando do códex daquele mar ficou com a saga: ' + JSON.stringify(r.h));
  assert.ok(r.inNews, 'saiu no jornal');
  assert.equal(r.line, 'Quem ficou com a saga: ' + r.h.rival + '.');
});

console.log(`[test-sagas-do-codex] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
