#!/usr/bin/env node
// Sagas sem fim (0.22.0): depois do arco 5, o diretor dos arcos (UVP_ARCS, módulo 11) abre uma saga atrás
// da outra, cada uma com gancho, crise e desfecho, numa ilha do mesmo mar. Regras em 02 (SAGA_TUNING e
// SAGA_MOLDS); a figura do centro vem do motor procedural (generateSagaFigure, módulo 12).
// SAG_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.SAG_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

// Campanha com os arcos 2 a 5 já contados como fechados (save que chegou ao fim do arco 5).
const AFTER_ARC5 = `
  H.start(SEED);
  H.go('GL-100');
  UVP_ARCS.status();
  const A = H.A();
  ['arc2', 'arc3', 'arc4', 'arc5'].forEach(id => { A.arcs[id] = { status: 'concluido', startedDay: state.worldDay, completedDay: state.worldDay, late: false }; });
  A.current = 'arc5'; A.phase = null;
  // O arco 5 só fecha depois da catástrofe e do eco: os marcos já estão lá.
  ARC5_MILESTONES.forEach(m => { A.milestones[m.id] = { day: state.worldDay, text: 'teste', causeId: null }; });
`;
// Anda o relógio de 5 em 5 dias, com uma cena a cada passo, até fechar N sagas (ou o teto de dias).
const RUN_SAGAS = `
  window.SAG_LOG = window.SAG_LOG || [];
  const runSagas = (n, onOpen) => {
    let seen = 0;
    for (let i = 0; i < 400 && (((H.A().sagas || {}).history || []).length < n || ((H.A().sagas || {}).n || 0) < n); i++) {
      H.days(5);
      SAG_LOG.push(...H.scene());
      const S = H.A().sagas;
      if (S && S.current && S.current.n > seen) { seen = S.current.n; if (onOpen) onOpen(S.current); }
    }
    return H.A().sagas;
  };
`;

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

t('SAG-01 regras: cada molde tem os cinco textos, atos que existem e nenhum escolhido nem profecia', () => {
  const r = run(boot(), `(() => {
    const words = /escolhid|profec|herdeir|destinad|predestin/i;
    return SAGA_MOLDS.map(m => ({
      id: m.id,
      textos: ['hook', 'crisis', 'ajudou', 'piorou', 'semA', 'semB'].filter(k => !String(m[k] || '').includes('{ilha}')),
      atos: m.help.concat(m.harm).filter(k => !DEED_TYPES[k]),
      fama: Object.keys(m.paths).filter(p => !ARC_PATHS.some(x => x.id === p)),
      ruins: ['label', 'hook', 'crisis', 'ajudou', 'piorou', 'semA', 'semB'].filter(k => words.test(m[k])),
      figura: m.figure && ['civil', 'combatente'].includes(m.figure.kind) && m.figure.papel ? 'ok' : 'falta'
    }));
  })()`);
  assert.ok(r.length >= 8, 'pelo menos 8 moldes');
  for (const m of r) {
    assert.deepEqual(m.textos, [], m.id + ': texto sem a ilha');
    assert.deepEqual(m.atos, [], m.id + ': ato que não existe');
    assert.deepEqual(m.fama, [], m.id + ': fama que não existe');
    assert.deepEqual(m.ruins, [], m.id + ': ninguém é escolhido');
    assert.equal(m.figura, 'ok', m.id + ': figura');
  }
});

t('SAG-02 antes do fim do arco 5 não há saga, e save antigo sem a fatia abre normalmente', () => {
  const r = run(boot(), `(() => {
    H.start('sag-02'); H.go('GL-100'); UVP_ARCS.status();
    H.days(60); H.scene();
    const antes = { sagas: H.A().sagas || null, painel: UVP_ARCS.status().saga };
    ${AFTER_ARC5.replace("H.start(SEED);\n  H.go('GL-100');\n  UVP_ARCS.status();", '')}
    delete H.A().sagas;
    const painel = UVP_ARCS.status().saga;
    return { antes, painel, n: H.A().sagas ? H.A().sagas.n : null };
  })()`);
  assert.equal(r.antes.sagas, null, 'sem fatia de sagas antes do arco 5 fechar');
  assert.equal(r.antes.painel, null);
  assert.ok(r.painel && r.painel.n === 0 && r.painel.current === null, 'depois do arco 5 a fatia nasce vazia, esperando a calma');
});

t('SAG-03 vinte sagas seguidas: gancho, crise e desfecho, sem repetir molde nem ilha em seguida, em uns dois anos', () => {
  const r = run(boot(), `(() => {
    const SEED = 'sag-03';
    ${AFTER_ARC5}
    ${RUN_SAGAS}
    const day0 = state.worldDay;
    const phases = {};
    const S = runSagas(20, (s) => { phases[s.n] = ['comeco']; });
    const codex = UVP_WORLD_CODEX.listDynamic().filter(e => /^ARC-0(0[6-9]|[12]\\d)$/.test(e.id)).map(e => e.id);
    return {
      n: S.n, hist: S.history.slice().reverse(), days: state.worldDay - day0, codex,
      bytes: JSON.stringify(S).length, notas: SAG_LOG.filter(x => /boato|Em |Perto de|Na véspera/.test(x)).length,
      evento: (state.txInfra.eventLog || []).filter(e => e && /SAGA_/.test(e.type)).length
    };
  })()`);
  assert.ok(r.n >= 20, 'abriu 20 sagas, abriu ' + r.n);
  assert.ok(r.hist.length >= 20, 'fechou 20, fechou ' + r.hist.length);
  const h = r.hist.slice(0, 20);
  for (let i = 0; i < h.length; i++) {
    assert.ok(h[i].endDay > h[i].startedDay, 'saga ' + h[i].n + ' teve tempo de crise');
    assert.ok(['ajudou', 'piorou', 'semA', 'semB'].includes(h[i].ending), 'saga ' + h[i].n + ' tem desfecho');
    if (i > 0) {
      assert.notEqual(h[i].moldId, h[i - 1].moldId, 'molde repetido em seguida na saga ' + h[i].n);
      assert.ok(!h.slice(Math.max(0, i - 3), i).some(x => x.code === h[i].code), 'ilha repetida nas últimas três na saga ' + h[i].n);
    }
  }
  assert.ok(new Set(h.map(x => x.moldId)).size >= 5, 'variedade de moldes: ' + new Set(h.map(x => x.moldId)).size);
  assert.ok(r.days >= 300 && r.days <= 800, 'vinte sagas em um a dois anos de história, foram ' + r.days + ' dias');
  assert.ok(r.codex.length >= 20, 'cada saga tem entrada no códex da partida: ' + r.codex.length);
  assert.ok(r.bytes < 12000, 'save enxuto: ' + r.bytes + ' bytes');
  assert.ok(r.notas >= 20, 'a cena recebe o boato e o desfecho');
});

t('SAG-04 o desfecho sai do que o bando fez na ilha: ajudou, piorou, ou o mundo resolve sem ele', () => {
  const r = run(boot(), `(() => {
    const SEED = 'sag-04';
    ${AFTER_ARC5}
    ${RUN_SAGAS}
    const plano = { 1: 'help', 2: 'harm' };
    const S = runSagas(4, (s) => {
      const what = plano[s.n];
      if (!what) return;
      const mold = SAGA_MOLDS.find(m => m.id === s.moldId);
      H.go(s.code);
      const r = UVP_LIVING_WORLD.recordDeed({ kind: mold[what][0], code: s.code, key: 'saga-' + s.n });
      if (!r || r.ok === false) throw new Error('ato: ' + JSON.stringify(r));
    });
    return S.history.slice().reverse().slice(0, 4).map(x => ({ n: x.n, ending: x.ending }));
  })()`);
  assert.equal(r[0].ending, 'ajudou', 'ajudar quem sofre muda o fim');
  assert.equal(r[1].ending, 'piorou', 'ficar do lado de quem aperta também muda o fim');
  assert.ok(['semA', 'semB'].includes(r[2].ending), 'sem o bando, a saga acaba do mesmo jeito');
  assert.ok(['semA', 'semB'].includes(r[3].ending));
});

t('SAG-05 o convite de viagem aponta para a ilha da saga, e a mesma semente traz a mesma saga', () => {
  const one = (seed) => `(() => {
    const SEED = '${seed}';
    ${AFTER_ARC5}
    ${RUN_SAGAS}
    runSagas(1);
    for (let i = 0; i < 10 && !H.A().sagas.current; i++) H.days(5);
    const S = H.A().sagas;
    const s = S.current || null;
    let convite = null;
    if (s) for (let i = 0; i < 6 && !convite; i++) { H.scene(); const b = H.beats(); if (b && b.voyage) convite = b.voyage; }
    const fig = UVP_PROCEDURAL_ENGINE.generateSagaFigure({ seed: 'x', place: 'Grande Linha', kind: 'civil' });
    return { s: s ? { n: s.n, code: s.code, name: s.name, moldId: s.moldId, figure: s.figure } : null, first: S.history[S.history.length - 1], convite, fig };
  })()`;
  const a = run(boot(), one('sag-05'));
  const b = run(boot(), one('sag-05'));
  assert.deepEqual(a.first, b.first, 'mesma semente, mesma primeira saga');
  assert.ok(a.s, 'a segunda saga está aberta');
  assert.ok(a.convite && (a.convite.code === a.s.code || a.convite.toward === a.s.name), 'convite para a ilha da saga: ' + JSON.stringify(a.convite));
  assert.ok(a.fig.ok && a.fig.name, 'o motor procedural dá nome à figura');
  assert.notEqual(a.s.figure, 'alguém do porto');
});

t('SAG-06 moldes do códex (UVP_LORE_MOTOR.sagaTemplates) valem quando existem; molde incompleto fica de fora', () => {
  const r = run(boot(), `(() => {
    const SEED = 'sag-06';
    const base = window.UVP_LORE_MOTOR || {};
    const molde = (id, extra) => Object.assign({ id, nome: 'Molde ' + id, figura: { tipo: 'civil', papel: 'quem guarda o farol' }, ajuda: ['salvamento', 'ato-inventado'], piora: ['ataque-civis'],
      gancho: 'Em {ilha}, {figura} pede ajuda.', crise: 'Em {ilha}, piorou.', ajudou: 'Em {ilha}, deu certo.', piorou: 'Em {ilha}, deu errado.', semA: 'Em {ilha}, resolveram.', semB: 'Em {ilha}, ficou assim.' }, extra || {});
    window.UVP_LORE_MOTOR = Object.assign({}, base, { sagaTemplates: () => [molde('cdx-farol'), molde('cdx-ponte'), molde('cdx-quebrado', { crise: 'sem lugar' }), null] });
    ${AFTER_ARC5}
    ${RUN_SAGAS}
    const S = runSagas(3);
    const ids = S.history.map(h => h.moldId);
    window.UVP_LORE_MOTOR = base;
    return { ids };
  })()`);
  assert.ok(r.ids.length >= 3);
  assert.ok(r.ids.every(id => id === 'cdx-farol' || id === 'cdx-ponte'), 'só os moldes válidos do códex: ' + r.ids.join(', '));
});

console.log(`[test-sagas-sem-fim] ${passed}/${total}`);
if (passed !== total) process.exit(1);
