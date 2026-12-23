#!/usr/bin/env node
/**
 * Leva para o códex único as coleções de formato.mjs que ainda não estão nele (lidas do jogo como está).
 * Uso único, quando uma lista de lore sai do código: grava arquivos novos e não mexe nos que já existem.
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
const ids = new Set(atual.entradas.map(e => e[0]).concat(Object.keys(atual.textos || {})));
const novas = COLECOES.filter(c => !ja.has(c.nomeColecao));
if (!novas.length) { console.log('Nada a acrescentar: todas as coleções já estão no códex.'); process.exit(0); }

const sb = bootGameInIsolatedVm(fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8')).sandbox;
const arquivos = new Map();
for (const col of novas) {
  let lista = JSON.parse(vm.runInContext(`JSON.stringify(${col.expr})`, sb));
  if (!Array.isArray(lista)) lista = Object.entries(lista).map(([k, v]) => ({ _k: k, _v: v }));
  lista.forEach((item, ord) => {
    const rel = col.arquivo(item);
    const ctx = { usados: new Set(), prosa: [], tudoMestre: !!col.mestre, gmExtra: col.gmExtra ? new Set(col.gmExtra) : null };
    const esq = esqueleto(item, ctx);
    let id = String(col.id(item, ord)).trim().replace(/\s+/g, '-');
    if (ids.has(id)) throw new Error('ID repetido no códex: ' + id);
    ids.add(id);
    const nome = String(col.nome(item, ord) || id).replace(/\s+/g, ' ').trim();
    const f = arquivos.get(rel) || arquivos.set(rel, { titulo: col.titulo(item), linhas: [] }).get(rel);
    f.linhas.push(...entradaMd({ id, nome, dados: linhaDeDados(item, col), prosa: ctx.prosa, esq: { _col: col.nomeColecao, _ord: ord, ...esq } }));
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
