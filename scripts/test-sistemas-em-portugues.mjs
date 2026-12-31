#!/usr/bin/env node
// Nomes dos 12 sistemas de poder em português (31/12): Alento, Lâmina Espiritual, Aura, Energia Vital.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { bootGameInIsolatedVm } from './update-engine.mjs';

let fails = 0;
const t = (name, fn) => { try { fn(); console.log('PASS: ' + name); } catch (e) { fails++; console.log('FAIL: ' + name + '\n  -> ' + e.message); } };
const r = bootGameInIsolatedVm(fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8'));
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
const run = (code) => vm.runInContext(code, r.sandbox);
const OBRA = /(?<![\p{L}])(Chakra|Ninjutsu|Reiatsu|Nen|Ki)(?![\p{L}])/u;

t('SPT-01 os 12 sistemas e os poderes universais aparecem com nome em português', () => {
  const labels = run('POWER_SYSTEMS_12.map(s => s.label + " | " + s.resource)');
  assert.equal(labels.length, 12);
  assert.deepEqual(labels.filter(l => OBRA.test(l)), []);
  assert.ok(labels.some(l => l.startsWith('Alento')) && labels.some(l => l.startsWith('Aura')) && labels.some(l => l.startsWith('Energia Vital')) && labels.some(l => l.startsWith('Lâmina Espiritual')), labels.join('; '));
  const ids = run('POWER_SYSTEMS_12.map(s => s.id)');
  for (const id of ['chakra', 'reiatsu', 'nen', 'ki']) assert.ok(ids.includes(id), 'o id ' + id + ' continua');
});

t('SPT-02 save antigo troca o nome do sistema do capitão ao abrir', () => {
  const save = { captainCanon: { affinity: 'Ki', notes: ['Nen', 'outra coisa'] }, crew: [{ affinity: 'Chakra / Ninjutsu' }, { affinity: 'Reiatsu / Lâmina Espiritual' }] };
  run('uvpTecnicasEmPortugues')(save);
  assert.deepEqual(JSON.parse(JSON.stringify(save)), { captainCanon: { affinity: 'Energia Vital', notes: ['Aura', 'outra coisa'] }, crew: [{ affinity: 'Alento / Artes Furtivas' }, { affinity: 'Lâmina Espiritual' }] });
});

t('SPT-04 save sem ficha de poder, com a afinidade antiga, abre no sistema certo depois de traduzido', () => {
  const out = run(`(() => { state.captainCanon = state.captainCanon || {}; delete state.captainCanon.powerSheet; state.captainCanon.affinity = 'Ki'; uvpTecnicasEmPortugues(state); const ps = UVP_POWER_ENGINE.getPowerSheet(); return [state.captainCanon.affinity, ps && ps.affinityId]; })()`);
  assert.deepEqual(JSON.parse(JSON.stringify(out)), ['Energia Vital', 'ki']);
});

t('SPT-03 o script dos sistemas está em dia', () => {
  assert.match(execFileSync(process.execPath, ['scripts/codex/sistemas-em-portugues.mjs', '--check'], { encoding: 'utf8' }), /em dia/);
});

console.log(fails ? `SISTEMAS EM PORTUGUÊS: ${fails} falha(s)` : 'SISTEMAS EM PORTUGUÊS: 4/4 aprovados');
process.exit(fails ? 1 : 0);
