#!/usr/bin/env node
// Gera o arquivo que o jogo lê a partir do códex único (docs/lore/codex).
// Uso (na raiz do repositório): node scripts/codex/gerar-codex-json.mjs [--check]
// Saída: public/lore/codex/indice.json e public/lore/codex/<categoria>.json.
// Com --check, só confere se a saída está em dia com docs/lore/codex (sai com 1 se não estiver).
// Regras de leitura:
// - Cada "## " abre uma entrada. Na forma "## ID — Nome", o ID vem antes do travessão.
// - A primeira linha entre crases (`chave: valor · chave: valor`) é a linha de dados.
// - Linhas que começam com [mestre] ficam só para o mestre (o jogador nunca vê).
// - Arquivos que começam com "_", README.md e a pasta guias/ são referência: ficam no códex, fora do arquivo do jogo.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { culturaSlug, slug, CULTURAS, MARES } from './comum.mjs';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'docs', 'lore', 'codex');
const OUT = path.join(ROOT, 'public', 'lore', 'codex');
const SO_MESTRE = [/^mundo\/arcos-2-a-5/, /^misterios\/segredos/];
const culturaNome = (s) => (CULTURAS.find(c => c[0] === s) || [])[2] || '';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}

function parseData(line) {
  const out = {};
  line.replace(/^`|`$/g, '').split(' · ').forEach(part => {
    const i = part.indexOf(':');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  });
  return out;
}

function contextFromPath(rel) {
  const parts = rel.replace(/\.md$/, '').split('/');
  let cultura = '';
  let mar = '';
  for (const p of parts) {
    if (!cultura && CULTURAS.some(c => c[0] === p)) cultura = culturaNome(p);
    const m = MARES.find(x => slug(x) === p);
    if (m) mar = m;
  }
  return { cultura, mar };
}

export function buildCodex() {
  const cats = {};
  const ids = new Set();
  const referencias = [];
  const files = walk(SRC).filter(f => f.endsWith('.md')).sort();
  for (const full of files) {
    const rel = path.relative(SRC, full).split(path.sep).join('/');
    const base = path.basename(rel);
    if (base === 'README.md' || base.startsWith('_') || rel.startsWith('guias/')) { referencias.push(rel); continue; }
    const cat = rel.includes('/') ? rel.split('/')[0] : 'geral';
    const ctx = contextFromPath(rel);
    const fileMestre = SO_MESTRE.some(re => re.test(rel));
    const text = fs.readFileSync(full, 'utf8').replace(/\r/g, '');
    const parts = text.split(/^## /m);
    const head = parts.shift();
    const titulo = (head.match(/^#\s+(.+)$/m) || [])[1] || rel;
    const blocks = [];
    const intro = head.replace(/^#\s+.+$/m, '').trim();
    if (intro) blocks.push({ heading: `Notas — ${titulo}`, body: intro, nota: true });
    for (const p of parts) {
      const nl = p.indexOf('\n');
      blocks.push({ heading: (nl < 0 ? p : p.slice(0, nl)).trim(), body: nl < 0 ? '' : p.slice(nl + 1).trim() });
    }
    const list = cats[cat] || (cats[cat] = []);
    for (const b of blocks) {
      if (/^fontes\b/i.test(b.heading)) continue;
      let id;
      let nome = b.heading;
      const m = b.heading.match(/^(\S+) — (.+)$/);
      if (m && /[-\d]/.test(m[1])) { id = m[1]; nome = m[2]; } else id = `${slug(rel.replace(/\.md$/, ''))}--${slug(b.heading)}`;
      let uid = id; let n = 2;
      while (ids.has(uid)) uid = `${id}~${n++}`;
      ids.add(uid);
      const lines = b.body.split('\n');
      let dados = {};
      if (lines[0] && /^`[^`]+`$/.test(lines[0].trim())) dados = parseData(lines.shift().trim());
      const pub = []; const gm = [];
      for (const l of lines) {
        if (/^\[mestre\]\s*/.test(l)) gm.push(l.replace(/^\[mestre\]\s*/, ''));
        else (fileMestre ? gm : pub).push(l);
      }
      const cultura = dados.cultura ? (culturaNome(culturaSlug(dados.cultura)) || dados.cultura) : ctx.cultura;
      const marDados = MARES.find(x => String(dados.mar || dados['região'] || '').startsWith(x)) || dados.mar || '';
      const e = { id: uid, nome, cat, arq: rel, cultura, mar: marDados || ctx.mar, rank: dados.rank || dados.tier || dados.grau || '', dados, texto: pub.join('\n').trim() };
      if (gm.length) e.mestre = gm.join('\n').trim();
      if (b.nota) e.nota = true;
      list.push(e);
    }
  }
  return { cats, referencias };
}

function main() {
  const check = process.argv.includes('--check');
  const { cats, referencias } = buildCodex();
  const outFiles = {};
  const indice = { versao: 1, fonte: 'docs/lore/codex', total: 0, categorias: {}, partes: [], referencias };
  for (const [cat, list] of Object.entries(cats).sort()) {
    const byArq = new Map();
    for (const e of list) { if (!byArq.has(e.arq)) byArq.set(e.arq, []); byArq.get(e.arq).push(e); }
    indice.categorias[cat] = { entradas: list.length, mestre: list.filter(e => e.mestre).length, partes: byArq.size };
    for (const [arq, items] of byArq) {
      const nome = slug(arq.replace(/\.md$/, '')) + '.json';
      const json = JSON.stringify(items);
      outFiles[nome] = json;
      const culturas = [...new Set(items.map(e => e.cultura).filter(Boolean))];
      const mares = [...new Set(items.map(e => e.mar).filter(Boolean))];
      indice.partes.push({ arquivo: nome, cat, arq, entradas: items.length, bytes: Buffer.byteLength(json), cultura: culturas.length === 1 ? culturas[0] : '', mar: mares.length === 1 ? mares[0] : '' });
    }
    indice.total += list.length;
  }
  indice.hash = crypto.createHash('sha256').update(Object.values(outFiles).join('\n')).digest('hex').slice(0, 16);
  outFiles['indice.json'] = JSON.stringify(indice, null, 2) + '\n';
  if (check) {
    const stale = Object.entries(outFiles).filter(([f, c]) => !fs.existsSync(path.join(OUT, f)) || fs.readFileSync(path.join(OUT, f), 'utf8') !== c).map(([f]) => f);
    const extra = fs.existsSync(OUT) ? fs.readdirSync(OUT).filter(f => !outFiles[f]) : [];
    if (stale.length || extra.length) { console.error('Códex fora de dia: rode node scripts/codex/gerar-codex-json.mjs', stale, extra); process.exit(1); }
    console.log(`Códex em dia: ${indice.total} entradas, hash ${indice.hash}`);
    return;
  }
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const [f, c] of Object.entries(outFiles)) fs.writeFileSync(path.join(OUT, f), c);
  console.log(JSON.stringify(Object.fromEntries(Object.entries(indice.categorias).map(([k, v]) => [k, v.entradas])), null, 0), 'total', indice.total, 'referências', referencias.length);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
