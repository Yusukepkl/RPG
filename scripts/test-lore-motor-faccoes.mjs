#!/usr/bin/env node
// Lore no motor (0.15.0 parte 1) — Item 2: Facções e tripulações do códex no UVP_LIVING_WORLD.
// Confere líderes, membros, mar de atuação, relação com a Marinha e rivais, movimento autônomo no mundo vivo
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

await t('LMF-01 facções (240) e tripulações (86) do códex, incluindo Runeterra, entram no UVP_LIVING_WORLD', () => {
  const res = run(`
    const facs = UVP_LIVING_WORLD.codexFactions();
    const crews = UVP_LIVING_WORLD.codexCrews();
    return {
      facCount: facs.length,
      crewCount: crews.length,
      runFacs: facs.filter(f => /Runeterra/i.test(f.culture)).length,
      runCrews: crews.filter(c => /Runeterra/i.test(c.culture)).length,
      sampleFac: facs[0],
      sampleCrew: crews[0]
    };
  `);
  assert.equal(res.facCount, 240);
  assert.equal(res.crewCount, 86);
  assert.equal(res.runFacs, 24);
  assert.equal(res.runCrews, 14);
  assert.ok(res.sampleFac.leader && res.sampleFac.sea && res.sampleFac.marinhaRel);
  assert.ok(res.sampleCrew.captain && res.sampleCrew.ship && res.sampleCrew.sea && res.sampleCrew.marinhaRel);
});

await t('LMF-02 mundo vivo move facções e tripulações de forma autônoma ao passar os dias', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Bento', age: 23, description: 'Casaco gasto.', classId: 'navegador', subclass: 'Cartógrafo', mode: 'so_afinidade', affinityId: 'haki', seed: 'lmf-02' });
    for (let i = 0; i < 14; i++) UVP_ENGINES_V6.stepOnWorldPulse('Dia ' + (i + 1));
    const L = state.enginesV6.living;
    const facsMoved = Object.keys(L.codexFactions || {}).length;
    const crewsMoved = Object.keys(L.codexCrews || {}).length;
    const moves = (L.codexMoves || []).length;
    return { facsMoved, crewsMoved, moves, sampleMove: (L.codexMoves || [])[0] || null };
  `);
  assert.equal(res.facsMoved, 240, 'todas as 240 facções se moveram em 14 dias');
  assert.equal(res.crewsMoved, 86, 'todas as 86 tripulações se moveram em 14 dias');
  assert.ok(res.moves > 0, 'houve choques/movimentos registrados no mundo vivo');
});

await t('LMF-03 segredos de facção ([mestre] **Segredos:**) não vazam para os dados públicos de CODEX_FACCOES', () => {
  const leak = run(`
    const facs = UVP_LIVING_WORLD.codexFactions();
    return facs.some(f => 'secret' in f || 'secrets' in f || 'segredos' in f || /\\[mestre\\]/i.test(JSON.stringify(f)));
  `);
  assert.equal(leak, false);
});

await t('LMF-04 save antigo sem codexFactions/codexCrews abre e passa o dia sem perder o estado anterior', () => {
  const res = run(`
    const L = state.enginesV6.living;
    delete L.codexFactions;
    delete L.codexCrews;
    delete L.codexMoves;
    const beforeNotes = Object.keys(L.islandHistory || {}).length;
    UVP_ENGINES_V6.stepOnWorldPulse('Dia apos save antigo');
    return {
      hasFacs: Object.keys(L.codexFactions || {}).length > 0,
      hasCrews: Object.keys(L.codexCrews || {}).length > 0,
      keptNotes: Object.keys(L.islandHistory || {}).length >= beforeNotes
    };
  `);
  assert.equal(res.hasFacs, true);
  assert.equal(res.hasCrews, true);
  assert.equal(res.keptNotes, true);
});

console.log(`[test-lore-motor-faccoes] ${pass}/${total}`);
