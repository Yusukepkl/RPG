#!/usr/bin/env node
// Códex único (docs/lore/codex → public/js/00-codex-dados.js): o jogo inteiro lê a lore daqui,
// nada do códex do jogo nem da lore nova fica de fora, nada de lore volta a ser copiado no código,
// o texto de mestre nunca vaza, o jogo busca e lista, e o narrador recebe trechos.
// Roda em VM Node, sem servidor.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { COLECOES } from './codex/formato.mjs';
import { lerCodex } from './codex/gerar-codex-json.mjs';
import { semObraNaCultura } from './codex/comum.mjs';
import { porElementos } from './codex/elementos-regras.mjs';

const ROOT = process.cwd();
const CODEX = path.join(ROOT, 'docs', 'lore', 'codex');
const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const CULTURAS = ['corsarios', 'clas-de-selos', 'conventos-de-barreiras', 'reinos-de-grimorios', 'dojos-lamina-espiritual', 'guildas-de-cacadores', 'serras-da-respiracao', 'ilhas-templo-ki', 'fortalezas-ferro-negro', 'oficinas-da-troca', 'atois-dos-despertos', 'portos-de-detetives'];

let passed = 0; let failed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log('APROVADO:', name); }
  catch (e) { failed++; console.log('FALHOU:', name, '\n  ->', e && e.message); }
}

const D = lerCodex();
const todas = D.entradas.map(([id, nome, cat, arq]) => ({ id, nome, cat, arq })).concat(D.textos.map(x => ({ id: x.id, nome: x.nome, cat: x.cat, arq: x.arq, texto: x.texto, mestre: !!x.mestre })));
const ids = new Set(todas.map(e => e.id));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap(x => x.isDirectory() ? walk(path.join(d, x.name)) : [path.join(d, x.name)]);
const mdFiles = walk(CODEX).filter(f => f.endsWith('.md'));
const codexMd = mdFiles.map(f => fs.readFileSync(f, 'utf8')).join('\n');

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  // No navegador, a leitura chega sob demanda (UVP_CODEX_UNICO.carregar); aqui ela é posta à mão.
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public/js/codex/textos.js'), 'utf8'), r.sandbox);
  return r.sandbox;
}
const sb = boot();
/** JSON com os campos de cada objeto em ordem alfabética. */
const canon = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(n => [n, x[n]])) : x));
const g = (e) => JSON.parse(JSON.stringify(vm.runInContext(e, sb)) ?? 'null');

await t('CU-01 o arquivo do jogo está em dia com docs/lore/codex e tem todas as coleções', () => {
  execFileSync(process.execPath, ['scripts/codex/gerar-codex-json.mjs', '--check'], { stdio: 'pipe' });
  assert.equal(ids.size, todas.length, 'IDs únicos');
  const faltam = COLECOES.map(c => c.nomeColecao).filter(n => !Array.isArray(D.colecoes[n]) || !D.colecoes[n].length);
  assert.deepEqual(faltam, [], 'coleções que faltam no códex');
});

await t('CU-02 cada catálogo de lore do jogo é exatamente o que está no códex (ilhas, personagens, itens, poderes, bestiário, mistérios, facções, tripulações, mundo)', () => {
  // O elemento que o códex conta em prosa entra pela regra do gerador: aqui vale a mesma, e só ela.
  assert.deepEqual(porElementos(D.colecoes), []);
  const dif = [];
  for (const c of COLECOES) {
    let l = g(c.expr);
    if (!Array.isArray(l)) l = Object.entries(l).map(([k, v]) => ({ _k: k, _v: v }));
    // A cultura chega ao jogo sem o nome da obra: é a única troca que o gerador faz no texto.
    // A ordem dos campos dentro de uma ficha não conta: coleção que vem em colunas volta com os campos na ordem das colunas.
    if (canon(l) !== canon(semObraNaCultura(D.colecoes[c.nomeColecao]))) dif.push(c.nomeColecao);
  }
  assert.deepEqual(dif, []);
});

await t('CU-02b a lore não volta a ser copiada no código: nenhuma frase longa do códex aparece nos módulos do jogo', () => {
  const js = fs.readdirSync(path.join(ROOT, 'public', 'js')).filter(f => f.endsWith('.js') && !f.startsWith('00-'))
    .map(f => fs.readFileSync(path.join(ROOT, 'public', 'js', f), 'utf8')).join('\n');
  // Frase única de uma entrada (as que se repetem em muitas entradas são moldes de gerador, que o código pode ter).
  const vezes = new Map();
  const juntar = (v) => { if (typeof v === 'string') { if (v.length >= 90 && !v.includes('${')) vezes.set(v, (vezes.get(v) || 0) + 1); } else if (Array.isArray(v)) v.forEach(juntar); else if (v && typeof v === 'object') Object.values(v).forEach(juntar); };
  Object.values(D.colecoes).forEach(juntar);
  const frases = new Set([...vezes].filter(([, n]) => n <= 2).map(([f]) => f));
  const copiadas = [...frases].filter(f => js.includes(f));
  assert.ok(frases.size > 3000, 'frases: ' + frases.size);
  assert.deepEqual(copiadas.slice(0, 5), [], copiadas.length + ' frase(s) do códex copiada(s) no código');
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
  const publico = g(`(() => { const cu = UVP_CODEX_UNICO; const out = []; let p = 1, n = 1; do { const r = cu.listar({ pagina: p, porPagina: 500 }); r.itens.forEach(i => out.push(i.texto)); n = r.paginas; p++; } while (p <= n); return out.join('\\n'); })()`);
  assert.ok(publico.length > 1e6, 'texto público: ' + publico.length);
  const mestre = [];
  for (const linha of codexMd.split('\n')) if (linha.startsWith('[mestre] ')) mestre.push(linha.replace(/^\[mestre\] (\*\*[^*]+:\*\* )?/, ''));
  const verdades = g('UVP_EXPANSAO_COLOSSAL.db.mysteries.map(m => m.authorTruth)').filter(Boolean)
    .concat(g('UVP_LORE_ATLAS.secretsSeed.map(s => s.secret || s.truth || s.desc || "")').filter(x => x && x.length > 40));
  assert.ok(mestre.length > 50, 'linhas de mestre: ' + mestre.length);
  const vazou = mestre.concat(verdades).filter(v => v.length >= 40 && publico.includes(v.slice(0, 80)));
  assert.deepEqual(vazou.slice(0, 3), [], vazou.length + ' trecho(s) de mestre no texto público');
  assert.ok(!/\[mestre\]/.test(publico));
});

await t('CU-05 o jogo busca, lista e abre o códex único, com a lore livre de cada ID', () => {
  const sanji = g(`UVP_CODEX_UNICO.buscar('Gael Resende cozinheiro', { topK: 3 })`);
  assert.equal(sanji[0].id, 'CAN-SANJI');
  // Poder que ganhou nome próprio do jogo (versões originais); o ID não muda.
  const poder = g(`UVP_CODEX_UNICO.buscar('Audiência da Balança Seca', { cats: ['poderes'], topK: 3 })`);
  assert.ok(poder.some(h => h.id === 'JJ-036'));
  assert.ok(g(`UVP_CODEX_UNICO.buscar('Fenda Rubra verdade', { topK: 20 })`).every(h => !h.mestre), 'sem mestre por padrão');
  const lista = g(`UVP_CODEX_UNICO.listar({ cat: 'ilhas', mar: 'Mar do Leste', pagina: 2, porPagina: 10 })`);
  assert.equal(lista.itens.length, 10);
  assert.ok(lista.total >= 352);
  const culturaCanonica = g(`UVP_CODEX_UNICO.listar({ cultura: 'Corsários', porPagina: 1 })`);
  assert.ok(culturaCanonica.total > 0, 'filtro canônico encontra registros legados do códex');
  assert.equal(culturaCanonica.itens[0].cultura, 'Corsários', 'a listagem não expõe o rótulo externo antigo');
  const est = g('UVP_CODEX_UNICO.estado()');
  assert.equal(est.disponivel, true);
  assert.equal(est.colecoes, COLECOES.length + 28, 'as coleções do códex, ATLAS_NOVAS, RACAS, técnicas das 12 culturas, as 10 coleções de lore no motor, os moldes de saga, o bando, as cartas do narrador e os golpes das frutas');
  assert.ok(est.total > 8000, 'entradas: ' + est.total);
  const ilha = g(`UVP_CODEX_UNICO.obter('EB-001')`);
  assert.equal(ilha.colecao, 'ALL_ISLANDS');
  assert.equal(ilha.dados.code, 'EB-001');
  assert.ok(g(`UVP_CODEX_UNICO.loreDe('EB-001')`).length > 40 && !/lore nova|One Piece/.test(g(`UVP_CODEX_UNICO.loreDe('EB-001')`)), 'lore da ilha sem marca de autor');
  assert.match(g(`UVP_CODEX_UNICO.loreDe('CAN-SANJI')`), /\*\*Voz:\*\*/);
  assert.equal(g(`UVP_CODEX_UNICO.loreDe('EB-351')`).includes('secretHook'), false, 'loreDe não traz mestre');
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
  assert.match(htmlCodex, /Enciclopédia/);
  assert.match(htmlCodex, /resultado\(s\)/);
});

console.log(`\nRESULTADO CÓDEX ÚNICO: ${passed}/${passed + failed} APROVADOS`);
if (failed) process.exit(1);
