#!/usr/bin/env node
/**
 * Leva para o códex único as coleções de formato.mjs que ainda não estão nele (lidas do jogo como está).
 * Uso único, quando uma lista de lore sai do código: grava arquivos novos e não mexe nos que já existem.
 * Exceção: se a entrada já existe só com lore livre (sem dados), os dados entram no fim dela e o texto fica igual.
 * Com --dados arquivo.json ({ NOME: lista }), a lista vem do arquivo em vez do jogo.
 * Depois rode `npm run codex` para regerar public/js/00-codex-dados.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { bootGameInIsolatedVm } from '../update-engine.mjs';
import { COLECOES, linhaDeDados, esqueleto, entradaMd } from './formato.mjs';
import { lerCodex } from './gerar-codex-json.mjs';

const ROOT = process.cwd();
const CODEX = path.join(ROOT, 'docs', 'lore', 'codex');
const atual = lerCodex();
const ja = new Set(Object.keys(atual.colecoes));
const ids = new Set(atual.entradas.map(e => e[0]));
const livres = new Map(atual.textos.map(x => [x.id, x.arq]));
const iDados = process.argv.indexOf('--dados');
const deArquivo = iDados > 0 ? JSON.parse(fs.readFileSync(process.argv[iDados + 1], 'utf8')) : {};
const novas = COLECOES.filter(c => !ja.has(c.nomeColecao));
if (!novas.length) { console.log('Nada a acrescentar: todas as coleções já estão no códex.'); process.exit(0); }

let sb = null;
const doJogo = (expr) => {
  if (!sb) sb = bootGameInIsolatedVm(fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8')).sandbox;
  return JSON.parse(vm.runInContext(`JSON.stringify(${expr})`, sb));
};
/** Põe a prosa e os dados no fim da entrada `id` de um arquivo que já existe. */
function completar(rel, id, linhas) {
  const full = path.join(CODEX, rel);
  const texto = fs.readFileSync(full, 'utf8');
  const ini = texto.indexOf(`## ${id} — `);
  if (ini < 0) throw new Error('Entrada não achada: ' + id + ' em ' + rel);
  const prox = texto.indexOf('\n## ', ini);
  const fim = prox < 0 ? texto.length : prox;
  fs.writeFileSync(full, texto.slice(0, ini) + texto.slice(ini, fim).trimEnd() + '\n' + linhas.join('\n') + '\n' + texto.slice(fim));
}
const arquivos = new Map();
for (const col of novas) {
  let lista = deArquivo[col.nomeColecao] || doJogo(col.expr);
  if (!Array.isArray(lista)) lista = Object.entries(lista).map(([k, v]) => ({ _k: k, _v: v }));
  lista.forEach((item, ord) => {
    const rel = col.arquivo(item);
    const ctx = { usados: new Set(), prosa: [], tudoMestre: !!col.mestre, gmExtra: col.gmExtra ? new Set(col.gmExtra) : null };
    const esq = esqueleto(item, ctx);
    let id = String(col.id(item, ord)).trim().replace(/\s+/g, '-');
    if (ids.has(id)) throw new Error('ID repetido no códex: ' + id);
    ids.add(id);
    const nome = String(col.nome(item, ord) || id).replace(/\s+/g, ' ').trim();
    const md = entradaMd({ id, nome, dados: linhaDeDados(item, col), prosa: ctx.prosa, esq: { _col: col.nomeColecao, _ord: ord, ...esq } });
    if (livres.has(id)) { completar(livres.get(id), id, md.slice(2, -1)); return; }
    const f = arquivos.get(rel) || arquivos.set(rel, { titulo: col.titulo(item), linhas: [] }).get(rel);
    f.linhas.push(...md);
  });
  console.log('coleção', col.nomeColecao, lista.length);
}
for (const [rel, f] of arquivos) {
  const full = path.join(CODEX, rel);
  if (fs.existsSync(full)) throw new Error('Arquivo já existe, não sobrescrevo: ' + rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, [`# ${f.titulo}`, '', ...f.linhas].join('\n').replace(/\n{3,}/g, '\n\n'));
  console.log('gravado', rel);
}
