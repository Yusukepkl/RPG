// Mares e agulhas com nome em português: nada no jogo, no códex nem nos testes volta a usar o nome da obra,
// e o save antigo troca os nomes ao abrir.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { paraPortugues } from './codex/mares-em-portugues.mjs';

let pass = 0, total = 0;
async function t(name, fn) { total++; try { await fn(); pass++; console.log('PASS: ' + name); } catch (e) { console.log('FAIL: ' + name + '\n  -> ' + (e && e.stack || e)); process.exitCode = 1; } }

await t('MAR-01 nenhum arquivo do jogo, do códex ou dos testes com nome antigo de mar', () => {
  const out = execFileSync(process.execPath, ['scripts/codex/mares-em-portugues.mjs', '--check'], { encoding: 'utf8' });
  assert.match(out, /em dia/);
});
await t('MAR-02 o artigo acompanha o gênero do nome novo', () => {
  assert.equal(paraPortugues('no Grand Line, do East Blue, a Pose Eterna e o Log Pose'), 'na Grande Linha, do Mar do Leste, a Agulha Eterna e o Ponteiro de Rota'); // mares: nome antigo de propósito
  assert.equal(paraPortugues('Ao Grand Line'), 'À Grande Linha'); // mares: nome antigo de propósito
  assert.equal(paraPortugues('grandLine e east_blue ficam'), 'grandLine e east_blue ficam');
});
await t('MAR-03 o save antigo troca valores e chaves ao abrir, sem perder nada', () => {
  const src = fs.readFileSync('public/js/01-state-and-world-catalogs.js', 'utf8');
  const i = src.indexOf('const UVP_MARES_PT'); const j = src.indexOf('function uvpMaresEmPortugues'); const k = src.indexOf('\n}', j) + 2;
  const ctx = {}; vm.createContext(ctx); vm.runInContext(src.slice(i, k) + ';this.f = uvpMaresEmPortugues;', ctx);
  const velho = ['East', 'Blue'].join(' '), linha = ['Grand', 'Line'].join(' ');
  const save = { islandCode: 'X', sea: velho, mods: { [linha]: 2, [velho]: { nota: 'no ' + linha } }, lista: [velho, 7] };
  const novo = ctx.f(save);
  assert.deepEqual(JSON.parse(JSON.stringify(novo)), { islandCode: 'X', sea: 'Mar do Leste', mods: { 'Grande Linha': 2, 'Mar do Leste': { nota: 'na Grande Linha' } }, lista: ['Mar do Leste', 7] });
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.f(novo))), JSON.parse(JSON.stringify(novo)), 'rodar de novo não muda nada');
  assert.ok(/uvpMaresEmPortugues\(target\);\n  target\.schemaVersion/.test(src), 'a migração roda ao abrir o save');
});
console.log(`\n${pass}/${total} testes de mares passaram`);
