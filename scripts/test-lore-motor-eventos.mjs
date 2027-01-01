#!/usr/bin/env node
// Lore no motor (0.15.0 parte 1) — Item 3: Marcos e eventos das culturas (incluindo Runeterra) no UVP_CULTURE_ENGINE.
// Confere condições (mar, ilha, rank, fama), resolução autônoma de marcos, escolha com custo e consequência real,
// e compatibilidade com save antigo.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const r = bootGameInIsolatedVm(html);
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
const sb = r.sandbox;
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, sb)) ?? 'null');

let pass = 0; let total = 0;
async function t(name, fn) {
  total++;
  try { await fn(); pass++; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name, '\n  ->', e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e); process.exitCode = 1; }
}

await t('LME-01 marcos (63) e eventos (233) de expansão das culturas + Runeterra + costumes estão carregados com condições', () => {
  const res = run(`
    const st = UVP_LORE_MOTOR.stats();
    const ebEv = UVP_CULTURE_ENGINE.codexEvents({ sea: 'Mar do Leste', rank: 'E', fame: 0 });
    const nmLow = UVP_CULTURE_ENGINE.codexEvents({ sea: 'Novo Mundo', rank: 'E', fame: 0 });
    const nmHigh = UVP_CULTURE_ENGINE.codexEvents({ sea: 'Novo Mundo', rank: 'S', fame: 60 });
    const runM = UVP_CULTURE_ENGINE.codexMilestones({ sea: 'Novo Mundo', rank: 'S', fame: 60 }).filter(m => /Runeterra/i.test(m.culture));
    return { st, ebEv: ebEv.length, nmLow: nmLow.length, nmHigh: nmHigh.length, runM: runM.length };
  `);
  assert.equal(res.st.milestones, 63);
  assert.equal(res.st.events, 233);
  assert.ok(res.ebEv > 0, 'Mar do Leste tem eventos para rank E e fama 0');
  assert.equal(res.nmLow, 0, 'Novo Mundo exige rank/fama compatível (progressão lenta)');
  assert.ok(res.nmHigh > 0, 'Novo Mundo libera eventos com rank S e fama 60');
  assert.ok(res.runM > 0, 'Runeterra tem marcos no Novo Mundo');
});

await t('LME-02 escolha em evento do códex cobra custo real e registra consequência', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Lia', age: 20, description: 'Bota salgada.', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: 'lme-02' });
    const ev = UVP_CULTURE_ENGINE.codexEventHere({ sea: 'Mar do Leste', rank: 'E', fame: 0 });
    const berriesBefore = state.meta.berries;
    const act = UVP_CULTURE_ENGINE.actOnCodexEvent(ev.id, 'c');
    return {
      evId: ev && ev.id,
      ok: act.ok,
      proseLen: (act.prose || '').length,
      berriesBefore,
      berriesAfter: state.meta.berries,
      markedSeen: Boolean(state.enginesV6.cultures.codexEventsSeen && state.enginesV6.cultures.codexEventsSeen[ev.id])
    };
  `);
  assert.ok(res.evId);
  assert.equal(res.ok, true);
  assert.ok(res.proseLen > 10);
  assert.ok(res.berriesAfter > res.berriesBefore, 'escolha c (paga) dá consequência real no caixa');
  assert.equal(res.markedSeen, true);
});

await t('LME-03 marcos do códex se resolvem sozinhos no mundo vivo quando o dia chega', () => {
  const res = run(`
    for (let i = 0; i < 45; i++) UVP_ENGINES_V6.stepOnWorldPulse('Marco dia ' + (i + 1));
    const C = state.enginesV6.cultures;
    return {
      resolved: Object.keys(C.codexResults || {}).length,
      logCount: (C.codexLog || []).length,
      sample: (C.codexLog || [])[0] || null
    };
  `);
  assert.ok(res.resolved >= 1, 'ao menos um marco se resolveu de forma autônoma');
  assert.ok(res.logCount >= 1);
  assert.ok(res.sample && res.sample.title && res.sample.text);
});

await t('LME-04 save antigo sem codexResults/codexEventsSeen abre sem perder laços nem marcos antigos', () => {
  const res = run(`
    const C = state.enginesV6.cultures;
    C.bonds[1] = 2;
    delete C.codexResults;
    delete C.codexEventsSeen;
    delete C.codexLog;
    const evs = UVP_CULTURE_ENGINE.codexEvents({ sea: 'Mar do Leste', rank: 'E', fame: 0 });
    return { bondKept: C.bonds[1], evsCount: evs.length };
  `);
  assert.equal(res.bondKept, 2);
  assert.ok(res.evsCount > 0);
});

console.log(`[test-lore-motor-eventos] ${pass}/${total}`);
