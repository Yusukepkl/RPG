#!/usr/bin/env node
// Migração 2 do códex único: grava cada entrada do jogo SEM PERDA, para o jogo passar a ler
// só do códex. Cada entrada ganha:
//   - "## ID — Nome" e a linha de dados entre crases (só para leitura);
//   - uma linha "**Rótulo:** texto" para cada texto longo do jogo (o que o Gemini pode melhorar);
//   - um comentário <!-- dados: {...} --> com o resto do objeto (números, listas, chaves), onde
//     cada texto longo aparece como "§Rótulo";
//   - o texto livre que já estava no códex (voz, atlas, história, acréscimos), que vira lore.
// Lê o códex atual para não perder nada que já foi escrito nele.
// Uso (na raiz do repositório): node scripts/codex/migrar-v2.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { bootGameInIsolatedVm } from '../update-engine.mjs';
import { culturaSlug, slug, marSlug, CULTURAS } from './comum.mjs';
import { COLECOES, linhaDeDados, esqueleto, entradaMd } from './formato.mjs';

const ROOT = process.cwd();
const CODEX = path.join(ROOT, 'docs', 'lore', 'codex');

const sb = bootGameInIsolatedVm(fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8')).sandbox;
const g = (expr) => JSON.parse(vm.runInContext('JSON.stringify(' + expr + ')', sb));

// --------------------------------------------------------- o que já está escrito no códex
function lerCodex(rel) {
  const f = path.join(CODEX, rel);
  if (!fs.existsSync(f)) return null;
  const text = fs.readFileSync(f, 'utf8').replace(/\r/g, '');
  const parts = text.split(/^## /m);
  const head = parts.shift();
  const intro = head.replace(/^#\s+.+$/m, '').trim();
  const blocos = parts.map(p => { const nl = p.indexOf('\n'); return { heading: (nl < 0 ? p : p.slice(0, nl)).trim(), body: nl < 0 ? '' : p.slice(nl + 1).replace(/\s+$/, '') }; });
  return { intro, blocos };
}
const MARCAS_LORE = /^\*\*(Voz|Atlas|História) \(lore nova\):\*\*$/;
const extras = new Map();     // id -> linhas livres (lore) já escritas
const soltos = new Map();     // rel -> blocos sem objeto do jogo (pessoas, ilhas só do atlas...)
const intros = new Map();     // rel -> intro antiga (resumos das vozes, pessoas, história)
const donos = new Set();
function colherAntigo(rel) {
  if (donos.has(rel)) return;
  donos.add(rel);
  const c = lerCodex(rel);
  if (!c) return;
  if (/^(personagens|ilhas)\//.test(rel) && c.intro) intros.set(rel, c.intro);
  for (const b of c.blocos) {
    const m = b.heading.match(/^(\S+) — (.+)$/);
    const id = m && /[-\d]/.test(m[1]) ? m[1] : null;
    if (!id) { (soltos.get(rel) || soltos.set(rel, []).get(rel)).push(b); continue; }
    if (/^(voz|pessoa|atlas|historia)-/.test(id)) { (soltos.get(rel) || soltos.set(rel, []).get(rel)).push(b); continue; }
    const lines = b.body.split('\n');
    const i = lines.findIndex(l => MARCAS_LORE.test(l.trim()));
    if (i >= 0) extras.set(id, lines.slice(i));
  }
}
// arquivos que este script gera: colhe tudo deles antes de reescrever
for (const rel of walkRel(CODEX)) {
  if (/^(ilhas\/(?!_|mapa)[^/]+|personagens\/(?!_|falas)[^/]+|itens\/(catalogo-|bases|base-canonica|reliquias)[^/]*|poderes\/[^/]+|bestiario\/bestiario|mundo\/(lendas|eras|religioes|glossario|cadeias-causais|economia|arcos-dramaticos|marcos-chapeu-de-palha)|misterios\/[^/]+|faccoes\/faccoes|tripulacoes\/[^/]+|eventos\/eventos)\.md$/.test(rel)) {
    colherAntigo(rel);
  }
}
function walkRel(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walkRel(p, base) : [path.relative(base, p).split(path.sep).join('/')];
  });
}

const arquivos = new Map(); // rel -> { titulo, entradas: [] }
const ids = new Set();
function uid(id) { let b = String(id).trim().replace(/\s+/g, '-'); let o = b; let n = 2; while (ids.has(o)) o = `${b}~${n++}`; ids.add(o); return o; }

let total = 0;
for (const col of COLECOES) {
  let lista = g(col.expr);
  if (!Array.isArray(lista)) lista = Object.entries(lista).map(([k, v]) => ({ _k: k, _v: v }));
  lista.forEach((obj, ord) => {
    const item = (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : { _v: obj };
    const rel = col.arquivo(item);
    colherAntigo(rel);
    const ctx = { usados: new Set(), prosa: [], tudoMestre: !!col.mestre, gmExtra: col.gmExtra ? new Set(col.gmExtra) : null };
    const esq = esqueleto(item, ctx);
    const id = uid(col.id(item, ord));
    const nome = String(col.nome(item, ord) || id).replace(/\s+/g, ' ').trim();
    const f = arquivos.get(rel) || arquivos.set(rel, { titulo: col.titulo(item), entradas: [] }).get(rel);
    f.entradas.push({ id, nome, dados: linhaDeDados(item, col), prosa: ctx.prosa, esq: { _col: col.nomeColecao, _ord: ord, ...esq }, extra: extras.get(id) || extras.get(String(col.id(item, ord))) || [] });
    total++;
  });
}

// --------------------------------------------------------- escrita
for (const [rel, f] of arquivos) {
  const out = [`# ${f.titulo}`, ''];
  if (intros.has(rel)) out.push(intros.get(rel), '');
  for (const e of f.entradas) out.push(...entradaMd(e));
  for (const b of soltos.get(rel) || []) out.push(`## ${b.heading}`, b.body, '');
  const full = path.join(CODEX, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, out.join('\n').replace(/\n{3,}/g, '\n\n'));
}
// arquivos antigos que só tinham texto gerado e não existem mais nesta forma
for (const rel of donos) {
  if (!arquivos.has(rel)) {
    const s = soltos.get(rel);
    if (s && s.length) { console.error('Arquivo com texto solto que não seria regravado:', rel); process.exit(1); }
    fs.rmSync(path.join(CODEX, rel), { force: true });
    console.log('removido (agora gerado em outro arquivo):', rel);
  }
}
console.log(JSON.stringify({ arquivos: arquivos.size, entradas: total, comLoreLivre: [...extras.keys()].length }));
