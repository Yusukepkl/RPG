#!/usr/bin/env node
// Cartas do narrador (0.23.0): CODEX_CARTAS_NARRADOR no pacote 'lore' e UVP_LORE_MOTOR.narratorCardsFor.
// Confere: toda ilha, facção, cultura e mar com carta; pessoas de rank C ou acima com carta; nenhuma carta com mais
// de 220 letras, com segredo do mestre ou com nome de obra; a função nunca devolve mais de 8 e segue a ordem
// ilha, pessoas, facções, cultura, mar; e a primeira tela no limite.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const ROOT = process.cwd();
const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const r = bootGameInIsolatedVm(html);
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
const sb = r.sandbox;
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, sb)) ?? 'null');
// Nas páginas, o pacote 'lore' só chega quando uma tela pede; aqui o arquivo já está carregado, então basta juntar.
run(`UVP_PACOTES.pedir('lore'); return true;`);

let pass = 0; let total = 0;
async function t(name, fn) {
  total++;
  try { await fn(); pass++; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name, '\n  ->', e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e); process.exitCode = 1; }
}

const OBRAS = /\b(One Piece|Dragon Ball|Naruto|Bleach|Jujutsu|Hunter x Hunter|Demon Slayer|Kimetsu|Fullmetal|X-Men|Marvel|Black Clover|Berserk|Vertigo|League of Legends)\b/i;
const cartas = run(`return window.UVP_CODEX_DADOS.colecoes.CODEX_CARTAS_NARRADOR;`);

await t('LMN-01 toda ilha, facção, cultura e mar do códex tem carta', () => {
  const faltam = run(`
    const D = window.UVP_CODEX_DADOS.colecoes;
    const ids = new Set(D.CODEX_CARTAS_NARRADOR.map(c => c.id));
    const out = [];
    [...D.ALL_ISLANDS, ...D.ATLAS_NOVAS].forEach(i => { if (!ids.has('CARTA-ilha-' + i.code)) out.push(i.code); });
    D.CODEX_FACCOES.forEach(f => { if (!ids.has('CARTA-faccao-' + f.id)) out.push(f.id); });
    const mares = new Set([...D.ALL_ISLANDS, ...D.ATLAS_NOVAS, ...D.CODEX_FACCOES].map(x => x.sea).filter(Boolean));
    const cartasMar = new Set(D.CODEX_CARTAS_NARRADOR.filter(c => c.kind === 'mar').map(c => c.ref));
    mares.forEach(m => { if (!cartasMar.has(m)) out.push('mar ' + m); });
    return { out, ilhas: D.ALL_ISLANDS.length + D.ATLAS_NOVAS.length };
  `);
  assert.ok(faltam.ilhas > 2000);
  assert.deepEqual(faltam.out, []);
  assert.equal(cartas.filter(c => c.kind === 'cultura').length, 13, '12 culturas e Runeterra');
});

await t('LMN-02 toda pessoa de rank C ou acima tem carta, e as de rank E e D não', () => {
  const res = run(`
    const D = window.UVP_CODEX_DADOS.colecoes;
    const ids = new Set(D.CODEX_CARTAS_NARRADOR.map(c => c.id));
    const altos = D.CODEX_NPCS.filter(n => ['C','B','A','S','SS','SSS'].includes(String(n.rank || '').toUpperCase()));
    const baixos = D.CODEX_NPCS.filter(n => ['E','D'].includes(String(n.rank || '').toUpperCase()));
    return { altos: altos.length, sem: altos.filter(n => !ids.has('CARTA-pessoa-' + n.id)).map(n => n.id), baixosCom: baixos.filter(n => ids.has('CARTA-pessoa-' + n.id)).length };
  `);
  assert.ok(res.altos > 1000);
  assert.deepEqual(res.sem, []);
  assert.equal(res.baixosCom, 0);
});

await t('LMN-03 nenhuma carta passa de 220 letras, tem nome de obra ou segredo do mestre', () => {
  const segredos = run(`
    const D = window.UVP_CODEX_DADOS.colecoes;
    return D.CODEX_MISTERIOS.map(m => m.authorTruth).filter(s => s && s.length > 30).map(s => s.slice(0, 30));
  `);
  assert.ok(segredos.length > 100);
  for (const c of cartas) {
    assert.ok(c.text && [...c.text].length <= 220, `${c.id}: ${[...c.text].length} letras`);
    assert.ok(!OBRAS.test(c.text), `${c.id}: nome de obra`);
    assert.ok(!/\[mestre\]|Verdade do autor/i.test(c.text), `${c.id}: marca de mestre`);
  }
  const tudo = cartas.map(c => c.text).join('\n');
  segredos.forEach(s => assert.ok(!tudo.includes(s), `segredo do mestre numa carta: ${s}`));
});

await t('LMN-04 a função devolve até 8 cartas, na ordem ilha, pessoas, facções, cultura, mar', () => {
  const res = run(`
    const D = window.UVP_CODEX_DADOS.colecoes;
    const pessoas = D.CODEX_NPCS.filter(n => ['S','SS'].includes(n.rank)).slice(0, 10).map(n => n.id);
    const faccoes = D.CODEX_FACCOES.slice(0, 5).map(f => f.id);
    const cheia = UVP_LORE_MOTOR.narratorCardsFor({ ilha: 'EB-008', pessoas, faccoes, cultura: 'Corsários (One Piece)', mar: 'Mar do Leste' });
    const curta = UVP_LORE_MOTOR.narratorCardsFor({ ilha: 'EB-008', pessoas: pessoas.slice(0, 1), faccoes: [D.CODEX_FACCOES[0].name], cultura: 'clas-de-selos', mar: 'Grande Linha' });
    return { cheia: cheia.map(c => c.kind), curta: curta.map(c => c.kind), vazia: UVP_LORE_MOTOR.narratorCardsFor({}).length, nada: UVP_LORE_MOTOR.narratorCardsFor({ ilha: 'XX-999' }).length };
  `);
  assert.equal(res.cheia.length, 8);
  assert.deepEqual(res.cheia.slice(0, 2), ['ilha', 'pessoa']);
  assert.deepEqual(res.curta, ['ilha', 'pessoa', 'faccao', 'cultura', 'mar']);
  assert.equal(res.vazia, 0);
  assert.equal(res.nada, 0);
});

await t('LMN-05 as cartas vão no pacote lore, não na abertura, e a primeira tela fica no limite', () => {
  const abertura = fs.readFileSync(path.join(ROOT, 'public', 'js', '00-codex-dados.js'), 'utf8');
  const lore = fs.readFileSync(path.join(ROOT, 'public', 'js', 'codex', 'lore.js'), 'utf8');
  assert.ok(!abertura.includes('CARTA-ilha-EB-008'), 'fora da abertura');
  assert.ok(lore.includes('CARTA-ilha-EB-008'), 'no pacote lore');
  assert.ok(abertura.length < 5.6e6, `abertura com ${abertura.length} bytes`);
});

console.log(`\n${pass}/${total} testes passaram`);
