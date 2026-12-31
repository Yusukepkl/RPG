#!/usr/bin/env node
// Técnicas de selo e feitiçaria em português (31/12): nenhuma palavra da obra de origem nas duas coleções antigas,
// o script de tradução em dia e o save antigo com os campos traduzidos.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const ROOT = process.cwd();
let fails = 0;
const t = (name, fn) => { try { fn(); console.log('PASS: ' + name); } catch (e) { fails++; console.log('FAIL: ' + name + '\n  -> ' + e.message); } };
const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const r = bootGameInIsolatedVm(html);
const sb = r.sandbox;
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
const run = (code) => vm.runInContext(code, sb);
const OBRA = /(?<![\p{L}])(Ninjutsu|Taijutsu|Genjutsu|Fūinjutsu|Fuinjutsu|Dōjutsu|Senjutsu|Kinjutsu|Shinjutsu|Kuchiyose|Kekkei|Katon|Suiton|Doton|Fūton|Raiton|Shakuton|Ranton|Jiton|Enton|Jinton|Bakuton|Mokuton|Futton|Hyōton|Yōton|Kōton|Shōton|Taifū|Yin|Yang|chakra|Chakra|shinobi|Shinobi|ninja|Ninja|jutsu|Jutsu|Naruto|Shippūden|Boruto|JJK)(?![\p{L}])/u;

t('TPT-01 nenhuma técnica de selo ou de feitiçaria traz palavra da obra de origem', () => {
  const bad = [];
  for (const [col, list] of [['selos', run('JUTSUS_CATALOG_3000')], ['feitiçaria', run('JUJUTSU_CATALOG')]]) {
    assert.ok(list.length >= (col === 'selos' ? 3000 : 120), col + ' encolheu: ' + list.length);
    for (const j of list) for (const k of ['name', 'category', 'nature', 'origin', 'cost', 'limit', 'desc']) if (j[k] && OBRA.test(String(j[k]))) bad.push(j.id + '.' + k + ': ' + String(j[k]).match(OBRA)[0]);
  }
  assert.deepEqual(bad.slice(0, 10), []);
});

t('TPT-02 o livro de poderes mostra filtros e rótulos em português', () => {
  const reg = run('window.UVP_POWER_REGISTRY');
  const provs = ['jutsus', 'jujutsu'].map(id => reg.getProvider(id)).filter(Boolean);
  assert.equal(provs.length, 2);
  for (const p of provs) {
    const words = [p.label, p.shortLabel, p.domainType, p.energySource, p.rulesSummary, ...(p.getFilterAOptions ? p.getFilterAOptions() : [])].join(' ');
    assert.doesNotMatch(words, OBRA, p.id);
  }
  const cats = new Set(run('JUTSUS_CATALOG_3000').map(j => j.category));
  const opts = provs.find(p => p.id === 'jutsus').getFilterAOptions().slice(1);
  assert.deepEqual([...cats].filter(c => !opts.includes(c)), [], 'categoria sem filtro');
});

t('TPT-03 save antigo ganha categoria, natureza e origem em português', () => {
  const old = { captainCanon: { techniques: [{ id: 'JT-0047', category: 'Ninjutsu', nature: 'Fūton', origin: 'Canônico (Shippūden)' }, { id: 'JT-9', category: 'Kekkei Genkai', nature: 'Gelo (Hyōton)' }] } };
  run('uvpTecnicasEmPortugues')(old);
  assert.deepEqual(JSON.parse(JSON.stringify(old.captainCanon.techniques)), [
    { id: 'JT-0047', category: 'Arte Furtiva', nature: 'Vento', origin: 'Clãs de Selos' },
    { id: 'JT-9', category: 'Herança de Sangue', nature: 'Gelo' }
  ]);
});

t('TPT-04 o script de tradução está em dia', () => {
  const out = execFileSync(process.execPath, ['scripts/codex/tecnicas-em-portugues.mjs', '--check'], { encoding: 'utf8' });
  assert.match(out, /em dia/);
});

console.log(fails ? `TÉCNICAS EM PORTUGUÊS: ${fails} falha(s)` : 'TÉCNICAS EM PORTUGUÊS: 4/4 aprovados');
process.exit(fails ? 1 : 0);
