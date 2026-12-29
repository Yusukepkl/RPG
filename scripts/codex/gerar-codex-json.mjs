#!/usr/bin/env node
// Gera os dados que o jogo lê a partir do códex único (docs/lore/codex).
// Uso (na raiz do repositório): node scripts/codex/gerar-codex-json.mjs [--check]   (ou: npm run codex)
// Saída, em dois arquivos:
// - public/js/00-codex-dados.js (window.UVP_CODEX_DADOS): o que o jogo precisa para abrir.
// - public/js/codex/textos.js (window.UVP_CODEX_TEXTOS): a leitura da enciclopédia (Runeterra, as 12 culturas e o
//   índice de tudo). O jogo só baixa este quando alguém abre a enciclopédia ou quando a IA vai narrar.
// Com --check, só confere se as saídas estão em dia com docs/lore/codex (sai com 1 se não estiver).
//
// Como o códex é lido:
// - Cada "## " abre uma entrada. Na forma "## ID — Nome", o ID vem antes do travessão.
// - A linha entre crases logo abaixo é só para leitura.
// - <!-- dados: {...} --> guarda o objeto do jogo; cada "§Rótulo" ali dentro é preenchido com a
//   linha "**Rótulo:** texto" da mesma entrada. É assim que o jogo remonta cada coleção.
// - Qualquer outra linha da entrada é lore livre (voz, história, acréscimos do Gemini).
// - Linha que começa com [mestre] é só do mestre. Arquivos com "_" na frente, README.md e guias/
//   são referência: ficam fora dos dados do jogo.
// - As ilhas do Atlas e das culturas (sem "dados") viram a coleção ATLAS_NOVAS: ver ilhas-do-mapa.mjs.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { culturaSlug, slug, CULTURAS, MARES } from './comum.mjs';
import { montarIlhasDoMapa, lerTabela, gravarTabela, ehIlhaDoMapa } from './ilhas-do-mapa.mjs';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'docs', 'lore', 'codex');
const OUT = path.join(ROOT, 'public', 'js', '00-codex-dados.js');
const OUT_TEXTOS = path.join(ROOT, 'public', 'js', 'codex', 'textos.js');
// Marcos das culturas contam o fim antes de acontecer: quem conta ao jogador é o motor (UVP_CULTURE_ENGINE).
const SO_MESTRE = [/^mundo\/arcos-2-a-5/, /^misterios\/segredos/, /^culturas\/[^/]+\/marcos/];
const culturaNome = (s) => (CULTURAS.find(c => c[0] === s) || [])[2] || '';

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
}

function contextoDoCaminho(rel) {
  let cultura = ''; let mar = '';
  for (const p of rel.replace(/\.md$/, '').split('/')) {
    if (!cultura && CULTURAS.some(c => c[0] === p)) cultura = culturaNome(p);
    const m = MARES.find(x => slug(x) === p);
    if (m) mar = m;
  }
  return { cultura, mar };
}

function preencher(v, prosa, faltou) {
  if (typeof v === 'string' && v.startsWith('§')) {
    const r = v.slice(1);
    if (!prosa.has(r)) { faltou.push(r); return ''; }
    return prosa.get(r);
  }
  if (Array.isArray(v)) return v.map(x => preencher(x, prosa, faltou));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = preencher(x, prosa, faltou); return o; }
  return v;
}
function placeholders(v, set = new Set()) {
  if (typeof v === 'string' && v.startsWith('§')) set.add(v.slice(1));
  else if (Array.isArray(v)) v.forEach(x => placeholders(x, set));
  else if (v && typeof v === 'object') Object.values(v).forEach(x => placeholders(x, set));
  return set;
}

export function lerCodex() {
  const colecoes = {};
  const lore = {};
  const loreMestre = {};
  const textos = [];
  const entradas = [];
  const referencias = [];
  const problemas = [];
  const ids = new Set();
  for (const full of walk(SRC).filter(f => f.endsWith('.md')).sort()) {
    const rel = path.relative(SRC, full).split(path.sep).join('/');
    const base = path.basename(rel);
    if (base === 'README.md' || base.startsWith('_') || rel.startsWith('guias/')) { referencias.push(rel); continue; }
    const cat = rel.includes('/') ? rel.split('/')[0] : 'geral';
    const ctx = contextoDoCaminho(rel);
    const arquivoMestre = SO_MESTRE.some(re => re.test(rel));
    const text = fs.readFileSync(full, 'utf8').replace(/\r/g, '');
    const parts = text.split(/^## /m);
    const head = parts.shift();
    const titulo = (head.match(/^#\s+(.+)$/m) || [])[1] || rel;
    const blocos = [];
    const intro = head.replace(/^#\s+.+$/m, '').trim();
    if (intro) blocos.push({ heading: `Notas — ${titulo}`, body: intro, nota: true });
    for (const p of parts) { const nl = p.indexOf('\n'); blocos.push({ heading: (nl < 0 ? p : p.slice(0, nl)).trim(), body: nl < 0 ? '' : p.slice(nl + 1) }); }
    for (const b of blocos) {
      if (/^fontes\b/i.test(b.heading)) continue;
      let id; let nome = b.heading;
      const m = b.heading.match(/^(\S+) — (.+)$/);
      if (m && /[-\d]/.test(m[1])) { id = m[1]; nome = m[2]; } else id = `${slug(rel.replace(/\.md$/, ''))}--${slug(b.heading)}`;
      if (ids.has(id)) { problemas.push(`ID repetido: ${id} (${rel})`); continue; }
      ids.add(id);
      let dados = null;
      const resto = [];
      for (const l of b.body.split('\n')) {
        const dm = l.match(/^<!-- dados: (.*) -->$/);
        if (dm) { try { dados = JSON.parse(dm[1]); } catch (e) { problemas.push(`dados inválidos em ${id}: ${e.message}`); } continue; }
        resto.push(l);
      }
      const ph = dados ? placeholders(dados) : new Set();
      const prosa = new Map();
      const pub = []; const gm = [];
      let primeira = true;
      let cab = '';
      for (const l of resto) {
        if (primeira && /^`[^`]+`$/.test(l.trim())) { primeira = false; cab = l.trim(); continue; }
        if (l.trim()) primeira = false;
        const pm = l.match(/^(\[mestre\] )?\*\*(.+?):\*\* (.*)$/);
        if (pm && ph.has(pm[2]) && !prosa.has(pm[2])) { prosa.set(pm[2], pm[3]); continue; }
        if (/^\[mestre\]\s*/.test(l)) gm.push(l.replace(/^\[mestre\]\s*/, ''));
        else (arquivoMestre || /^\*\*Após Marco /.test(l) ? gm : pub).push(l);
      }
      const textoLivre = pub.join('\n').trim();
      const textoMestre = gm.join('\n').trim();
      if (dados) {
        const { _col: col, _ord: ord, ...esq } = dados;
        const faltou = [];
        let obj = preencher(esq, prosa, faltou);
        if (faltou.length) problemas.push(`${id}: faltam as linhas ${faltou.map(f => '**' + f + ':**').join(', ')}`);
        if (Object.keys(obj).length === 1 && '_v' in obj) obj = obj._v;
        const lista = colecoes[col] || (colecoes[col] = []);
        if (lista[ord] !== undefined) problemas.push(`${id}: posição ${ord} de ${col} repetida`);
        lista[ord] = obj;
        if (textoLivre) lore[id] = textoLivre;
        if (textoMestre) loreMestre[id] = textoMestre;
        const o = (obj && typeof obj === 'object') ? obj : {};
        const cultura = o.culture ? (culturaNome(culturaSlug(o.culture)) || o.culture) : ctx.cultura;
        const mar = MARES.find(x => String(o.sea || o.regionBase || o.region || '').startsWith(x)) || ctx.mar;
        entradas.push([id, nome, cat, rel, cultura, mar, String(o.rank || o.tier || o.grade || o.baseRank || ''), col, ord]);
      } else {
        const e = { id, nome, cat, arq: rel, cultura: ctx.cultura, mar: ctx.mar, texto: textoLivre };
        if (textoMestre) e.mestre = textoMestre;
        if (b.nota) e.nota = true;
        // A linha de leitura (mar, cultura, rank) só serve para montar o mapa: não vai para o jogo.
        if (ehIlhaDoMapa(id)) Object.defineProperty(e, 'cab', { value: cab });
        textos.push(e);
      }
    }
  }
  for (const [col, lista] of Object.entries(colecoes)) {
    for (let i = 0; i < lista.length; i++) if (lista[i] === undefined) problemas.push(`${col}: falta a posição ${i}`);
  }
  return { colecoes, lore, loreMestre, textos, entradas, referencias, problemas };
}

export function gerar({ darCodigos = false } = {}) {
  const d = lerCodex();
  const mapa = montarIlhasDoMapa(d, lerTabela(ROOT));
  d.problemas.push(...mapa.problemas);
  if (mapa.novas.length && !darCodigos) d.problemas.push(`ilhas novas sem código no mapa (rode npm run codex): ${mapa.novas.join(', ')}`);
  d.colecoes.ATLAS_NOVAS = mapa.ilhas;
  if (d.problemas.length) { const err = new Error('Problemas no códex:\n- ' + d.problemas.slice(0, 40).join('\n- ')); err.problemas = d.problemas; throw err; }
  const corpo = { colecoes: d.colecoes, lore: d.lore, loreMestre: d.loreMestre, textos: d.textos, entradas: d.entradas, referencias: d.referencias };
  // O hash é do códex inteiro e vai nos dois arquivos: o jogo recusa um par de versões diferentes.
  const hash = crypto.createHash('sha256').update(JSON.stringify(corpo)).digest('hex').slice(0, 16);
  const base = JSON.stringify({ colecoes: d.colecoes, lore: d.lore, referencias: d.referencias });
  const leitura = JSON.stringify({ hash, loreMestre: d.loreMestre, entradas: d.entradas, textos: d.textos });
  const contagem = Object.fromEntries(Object.entries(d.colecoes).map(([k, v]) => [k, v.length]));
  const aviso = '// Gerado por scripts/codex/gerar-codex-json.mjs a partir de docs/lore/codex. Não edite à mão: edite o códex e rode npm run codex.\n';
  const js = aviso + `window.UVP_CODEX_DADOS = Object.freeze(Object.assign(${base}, { versao: 3, hash: '${hash}' }));\n`;
  const jsTextos = aviso + `window.UVP_CODEX_TEXTOS = Object.freeze(${leitura});\n`;
  return { js, jsTextos, hash, contagem, tabela: mapa.tabela, novas: mapa.novas, total: d.entradas.length + d.textos.length };
}

function main() {
  let r;
  try { r = gerar({ darCodigos: !process.argv.includes('--check') }); } catch (e) { console.error(e.message); process.exit(1); }
  if (process.argv.includes('--check')) {
    const ler = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
    if (ler(OUT) !== r.js || ler(OUT_TEXTOS) !== r.jsTextos) { console.error('Códex fora de dia: rode npm run codex (node scripts/codex/gerar-codex-json.mjs)'); process.exit(1); }
    console.log(`Códex em dia: ${r.total} entradas, hash ${r.hash}`);
    return;
  }
  if (r.novas.length) gravarTabela(ROOT, r.tabela);
  fs.writeFileSync(OUT, r.js);
  fs.mkdirSync(path.dirname(OUT_TEXTOS), { recursive: true });
  fs.writeFileSync(OUT_TEXTOS, r.jsTextos);
  console.log(JSON.stringify({ total: r.total, hash: r.hash, bytes: Buffer.byteLength(r.js), bytesTextos: Buffer.byteLength(r.jsTextos), colecoes: r.contagem }));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
