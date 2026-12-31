#!/usr/bin/env node
// Técnicas de mestre (31/12): as 3.205 técnicas de selo e de feitiçaria classificadas e aprendidas na campanha,
// só com mestre, uma aula por dia, sem passar do estágio do capitão, e herança de sangue nunca se aprende.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { bootGameInIsolatedVm } from './update-engine.mjs';

let fails = 0;
const t = (name, fn) => { try { fn(); console.log('PASS: ' + name); } catch (e) { fails++; console.log('FAIL: ' + name + '\n  -> ' + (e && e.message)); } };
const r = bootGameInIsolatedVm(fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8'));
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(code, r.sandbox)) ?? 'null');

t('TDM-01 toda técnica de selo e de feitiçaria tem classificação completa lida pelos motores', () => {
  const out = run(`(() => {
    const M = UVP_TECNICAS_MESTRE, all = M.all(), kinds = ['ataque','controle','defesa','mobilidade','percepcao','suporte','cura','anulacao'];
    const bad = all.filter(t => !['chakra','energia_amaldicoada'].includes(t.systemId) || !kinds.includes(t.kind) || !(t.stage >= 1 && t.stage <= 5)
      || !(t.cost > 0) || !(t.lessons >= 2 && t.lessons <= 6) || (t.element && !ELEMENT_IDS.includes(t.element)) || (t.kind === 'ataque' && !(t.power > 0)) || !t.culture || !t.school || !t.teacher);
    const count = (k) => all.filter(t => t.kind === k).length;
    return { total: all.length, selos: M.list('chakra').length, feit: M.list('energia_amaldicoada').length, bad: bad.slice(0, 5).map(t => t.id), kinds: kinds.map(count), elems: all.filter(t => t.element).length };
  })()`);
  assert.equal(out.total, 3205);
  assert.equal(out.selos, 3085);
  assert.equal(out.feit, 120);
  assert.deepEqual(out.bad, []);
  assert.ok(out.kinds.filter(n => n > 0).length >= 6, 'tipos variados: ' + out.kinds.join(','));
  assert.ok(out.elems > 1000, 'elementos: ' + out.elems);
});

t('TDM-02 herança de sangue, olhar de nascença, técnica inata e restrição celestial não se aprendem', () => {
  const out = run(`(() => { const all = UVP_TECNICAS_MESTRE.all(); const heranca = ['Herança de Sangue','Herança Tripla','Arte do Olhar','Técnica Inata','Restrição Celestial'];
    return { wrong: all.filter(t => heranca.includes(t.school) === t.learnable).length, learnable: all.filter(t => t.learnable).length }; })()`);
  assert.equal(out.wrong, 0);
  assert.equal(out.learnable, 3205 - 240 - 75 - 260 - 48 - 12);
});

t('TDM-03 na campanha, com mestre a bordo, o capitão aprende uma técnica do estágio dele em aulas, uma por dia', () => {
  const out = run(`(() => {
    UVP_POWER_ENGINE.setupPowerSheet({ affinityId: 'chakra' });
    state.crew = (state.crew || []).concat([{ id: 'MESTRA-T', name: 'Mestra Tinta', role: 'Tripulante', affinityId: 'chakra', stage: 5, alive: true }]);
    const M = UVP_TECNICAS_MESTRE;
    const first = M.offer(1);
    if (!first) return { first: null };
    const steps = [];
    for (let i = 0; i < 8; i++) {
      const o = M.offer(1);
      if (!o) { UVP_WORLD_SIM.advanceDays(1, 'teste'); continue; }
      const r = M.lesson(o.tech.id);
      const again = M.lesson(o.tech.id);
      steps.push([r.ok, r.done, r.learned, again.ok]);
      if (r.learned) break;
      UVP_WORLD_SIM.advanceDays(1, 'teste');
    }
    const ps = state.captainCanon.powerSheet;
    const sheet = UVP_POWER_ENGINE.getPowerSheet().systems.find(s => s.id === 'chakra');
    const t = first.tech;
    const inSheet = sheet.techniques.find(x => x.id === t.id);
    return { first: { id: t.id, stage: t.stage, lessons: t.lessons, learnable: t.learnable, master: first.master.name }, steps, learned: ps.learnedExtra.includes(t.id), unlocked: inSheet && inSheet.unlocked, check: UVP_POWER_ENGINE.checkTechnique(t.id).ok, capStage: sheet.stage };
  })()`);
  assert.ok(out.first, 'a cena não ofereceu aula com mestre a bordo');
  assert.ok(out.first.learnable && out.first.stage <= out.capStage, JSON.stringify(out.first));
  assert.equal(out.first.master, 'Mestra Tinta');
  assert.equal(out.steps.length, out.first.lessons, JSON.stringify(out.steps));
  assert.ok(out.steps.every(s => s[0] && s[3] === false), 'uma aula por dia: ' + JSON.stringify(out.steps));
  assert.ok(out.steps[out.steps.length - 1][2] && out.learned && out.unlocked && out.check, JSON.stringify(out));
});

t('TDM-04 sem mestre, acima do estágio ou de herança, a aula não acontece', () => {
  const out = run(`(() => {
    const M = UVP_TECNICAS_MESTRE;
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    const high = M.list('chakra').find(t => t.learnable && t.stage > 1);
    const blood = M.list('chakra').find(t => !t.learnable);
    const a = M.lesson(high.id), b = M.lesson(blood.id);
    state.crew = state.crew.filter(m => m.id !== 'MESTRA-T');
    const low = M.list('chakra').find(t => t.learnable && t.stage === 1 && !state.captainCanon.powerSheet.learnedExtra.includes(t.id));
    const c = M.lesson(low.id);
    return [a.ok, b.ok, c.ok, M.offer(3)];
  })()`);
  assert.deepEqual(out, [false, false, false, null]);
});

t('TDM-05 o livro de poderes mostra a classificação de cada técnica', () => {
  const d = run(`UVP_TECNICAS_MESTRE.describe(UVP_TECNICAS_MESTRE.list('chakra')[0].id)`);
  for (const k of ['cultura', 'escola', 'tipo', 'estagio', 'rank', 'custo', 'aulas', 'quemEnsina']) assert.ok(d[k] !== undefined && d[k] !== '', k);
});

console.log(fails ? `TÉCNICAS DE MESTRE: ${fails} falha(s)` : 'TÉCNICAS DE MESTRE: 5/5 aprovados');
process.exit(fails ? 1 : 0);
