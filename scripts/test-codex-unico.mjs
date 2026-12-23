#!/usr/bin/env node
// Códex único (docs/lore/codex → public/lore/codex): nada do códex do jogo nem da lore nova
// fica de fora, o texto de mestre nunca vaza, o jogo busca e lista, e o narrador recebe trechos.
// Roda em VM Node, sem servidor.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const ROOT = process.cwd();
const CODEX = path.join(ROOT, 'docs', 'lore', 'codex');
const OUT = path.join(ROOT, 'public', 'lore', 'codex');
const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const CULTURAS = ['corsarios', 'clas-de-selos', 'conventos-de-barreiras', 'reinos-de-grimorios', 'dojos-lamina-espiritual', 'guildas-de-cacadores', 'serras-da-respiracao', 'ilhas-templo-ki', 'fortalezas-ferro-negro', 'oficinas-da-troca', 'atois-dos-despertos', 'portos-de-detetives'];

let passed = 0; let failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log('APROVADO:', name); }
  catch (e) { failed++; console.log('FALHOU:', name, '\n  ->', e && e.message); }
}

const indice = JSON.parse(fs.readFileSync(path.join(OUT, 'indice.json'), 'utf8'));
const listas = indice.partes.map(p => JSON.parse(fs.readFileSync(path.join(OUT, p.arquivo), 'utf8')));
const todas = listas.flat();
const ids = new Set(todas.map(e => e.id));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]);
const codexMd = walk(CODEX).filter(f => f.endsWith('.md')).map(f => fs.readFileSync(f, 'utf8')).join('\n');

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  return r.sandbox;
}
const sb = boot();
const g = (e) => JSON.parse(JSON.stringify(vm.runInContext(e, sb)) ?? 'null');

await t('CU-01 o arquivo do jogo está em dia com docs/lore/codex', () => {
  execFileSync(process.execPath, ['scripts/codex/gerar-codex-json.mjs', '--check'], { stdio: 'pipe' });
  assert.equal(indice.total, todas.length);
  assert.equal(ids.size, todas.length, 'IDs únicos');
});

await t('CU-02 todo o códex do jogo está no códex único (ilhas, personagens, itens, poderes, tripulações, mundo)', () => {
  const faltam = [];
  const conferir = (nome, lista) => { const f = lista.filter(id => !ids.has(id)); if (f.length) faltam.push(`${nome}: ${f.length} (ex.: ${f.slice(0, 3).join(', ')})`); };
  conferir('ilhas', g('ALL_ISLANDS.map(i => i.code)'));
  conferir('personagens', g('NPC_BANK.map(n => n.id)'));
  conferir('itens', g('ITEMS_CATALOG.map(i => i.id).concat(ITEM_BASES.map(i => i.id))'));
  conferir('jutsus', g('JUTSUS_CATALOG_3000.map(j => j.id)'));
  conferir('feitiçaria', g('JUJUTSU_CATALOG.map(j => j.id)'));
  conferir('estágios', g('UNIVERSAL_POWERS_4.map(j => j.id)'));
  conferir('tripulações', g('LIVING_CREWS_600.map(c => c.code || c.id)'));
  conferir('atlas do jogo', g('[].concat(UVP_LORE_ATLAS.bestiary, UVP_LORE_ATLAS.relics, UVP_LORE_ATLAS.legends, UVP_LORE_ATLAS.mysteriesSeed, UVP_LORE_ATLAS.oathsSeed, UVP_LORE_ATLAS.secretsSeed, UVP_LORE_ATLAS.eras).map(x => x.id)'));
  const db = 'UVP_EXPANSAO_COLOSSAL.db';
  conferir('base canônica', g(`[].concat(${db}.npcs, ${db}.chars, ${db}.items, ${db}.organizations, ${db}.events, ${db}.mysteries, ${db}.powerSystems, ${db}.passives, ${db}.techniques, ${db}.antagonists, ${db}.eras).map(x => x.id)`));
  const frutas = g('FRUITS_CATALOG.map(f => f.name)');
  const nomes = new Set(todas.filter(e => e.cat === 'poderes').map(e => e.nome));
  const semFruta = frutas.filter(n => !nomes.has(n));
  if (semFruta.length) faltam.push('frutas: ' + semFruta.length);
  assert.deepEqual(faltam, []);
});

await t('CU-03 a lore nova de docs/lore entrou inteira (culturas, vozes, pessoas, história, atlas, itens)', () => {
  for (const c of CULTURAS) {
    for (const f of ['codex', 'eventos', 'festas', 'poder-em-cena']) assert.ok(fs.existsSync(path.join(CODEX, 'culturas', c, f + '.md')), `${c}/${f}`);
    assert.ok(fs.existsSync(path.join(CODEX, 'itens', 'culturas', c + '.md')), `itens ${c}`);
  }
  assert.equal(fs.readdirSync(path.join(CODEX, 'culturas')).filter(d => fs.existsSync(path.join(CODEX, 'culturas', d, 'marcos.md'))).length, 11, 'marcos de 11 culturas');
  const count = (re) => (codexMd.match(re) || []).length;
  assert.equal(count(/^\*\*Voz \(lore nova\):\*\*$/gm), 162, 'vozes dos 162 personagens');
  assert.equal(todas.filter(e => e.id.startsWith('pessoa-')).length, 96, '96 pessoas comuns');
  assert.equal(count(/^\*\*História \(lore nova\):\*\*$/gm) + todas.filter(e => e.id.startsWith('historia-')).length, 100, '100 histórias de ilha');
  assert.equal(count(/^\*\*Atlas \(lore nova\):\*\*$/gm), 100, '100 ilhas do atlas');
  assert.ok(!fs.existsSync(path.join(ROOT, 'docs', 'lore', 'textos')), 'pasta antiga esvaziada');
  const soltos = fs.readdirSync(path.join(ROOT, 'docs', 'lore')).filter(f => f !== 'codex');
  assert.deepEqual(soltos, [], 'nada de lore fora do códex');
});

await t('CU-04 texto de mestre nunca vai para o texto público', () => {
  const segredos = todas.filter(e => e.arq.startsWith('misterios/segredos') || e.arq.startsWith('mundo/arcos-2-a-5'));
  assert.ok(segredos.length > 20);
  assert.ok(segredos.every(e => !e.texto), 'segredos e arcos só no campo de mestre');
  const verdades = g('UVP_EXPANSAO_COLOSSAL.db.mysteries.map(m => m.authorTruth)').filter(Boolean);
  const publico = todas.map(e => e.texto).join('\n');
  assert.ok(verdades.every(v => !publico.includes(v.slice(0, 60))), 'verdade do autor fora do texto público');
  assert.ok(!/\[mestre\]/.test(publico));
});

await t('CU-05 o jogo carrega, busca e lista o códex único', () => {
  const n = vm.runInContext(`UVP_CODEX_UNICO.carregarDados(${JSON.stringify(indice)}, ${JSON.stringify(listas)})`, sb);
  assert.equal(n, todas.length);
  const sanji = g(`UVP_CODEX_UNICO.buscar('Sanji cozinheiro', { topK: 3 })`);
  assert.equal(sanji[0].id, 'CAN-SANJI');
  const mera = g(`UVP_CODEX_UNICO.buscar('Mera Mera no Mi', { cats: ['poderes'], topK: 3 })`);
  assert.ok(mera.some(h => /Mera Mera/.test(h.nome)));
  assert.ok(g(`UVP_CODEX_UNICO.buscar('Fenda Rubra verdade', { topK: 20 })`).every(h => !h.mestre), 'sem mestre por padrão');
  const lista = g(`UVP_CODEX_UNICO.listar({ cat: 'ilhas', mar: 'East Blue', pagina: 2, porPagina: 10 })`);
  assert.equal(lista.itens.length, 10);
  assert.ok(lista.total >= 352);
  assert.equal(g(`UVP_CODEX_UNICO.estado().total`), todas.length);
});

await t('CU-06 o narrador recebe até 4 trechos públicos da cena (até 600 caracteres)', () => {
  vm.runInContext(`(() => {
    const cc = UVP_CHARACTER_CREATION;
    const st = cc.startCampaign({ age: 22, description: 'Arpoador.', name: 'Rui Maré', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: 'codex-unico' });
    if (!st.ok) throw new Error(JSON.stringify(st));
  })()`, sb);
  const trechos = g('UVP_CODEX_UNICO.trechosParaCena(state, 4)');
  assert.ok(trechos.length >= 1 && trechos.length <= 4, 'trechos: ' + trechos.length);
  assert.ok(trechos.every(x => typeof x === 'string' && x.length <= 600 && !/\[mestre\]|authorTruth/.test(x)));
  const src = fs.readFileSync(path.join(ROOT, 'public', 'js', '07-narrative-engine.js'), 'utf8');
  assert.match(src, /codexLore,/);
});

await t('CU-07 a tela do códex desenha a categoria Códex Único', () => {
  const cats = g('UVP_CODEX_HUB.getCategories().map(c => c.id)');
  assert.ok(cats.includes('unico'));
  vm.runInContext(`UVP_CODEX_HUB.ui.cat = 'unico'; UVP_CODEX_HUB.ui.unicoCat = 'personagens'; renderCodex()`, sb);
  const htmlCodex = String(vm.runInContext(`(function c(el){ if(!el) return ''; let s = el.innerHTML || ''; if (Array.isArray(el.children)) for (const ch of el.children) s += c(ch); return s; })(document.getElementById('tab-codex'))`, sb));
  assert.match(htmlCodex, /Códex Único/);
  assert.match(htmlCodex, /resultado\(s\)/);
});

console.log(`\nRESULTADO CÓDEX ÚNICO: ${passed}/${passed + failed} APROVADOS`);
if (failed) process.exit(1);
