// Versões originais das entradas que vêm de obras existentes (anime, mangá, quadrinhos, League of Legends).
//
//   node scripts/codex/originais.mjs lotes            monta docs/lore/codex/_renomes/lotes.json (já feito; não precisa rodar de novo)
//   node scripts/codex/originais.mjs conferir <mapa>  confere um mapa de nomes sem mudar nada
//   node scripts/codex/originais.mjs aplicar <mapa>   troca os nomes no códex inteiro e nas fichas do acervo
//   node scripts/codex/originais.mjs aplicar-todos    aplica de novo todos os mapas (pega citações que entraram depois)
//
// Mapa (docs/lore/codex/_renomes/lote-NN.json):
//   { "lote": 7, "nomes": { "CAN-BUGGY": { "nome": "Nome Novo", "trocar": ["Buggy"] }, "VIA-X": { "manter": true } } }
// - "nome": o nome novo. O nome antigo (o do título) sempre é trocado; "trocar" lista outras formas
//   antigas que aparecem no texto (apelido, sobrenome), cada uma com 4 letras ou mais.
// - "manter": true quando o nome já é do jogo e não lembra a obra.
// O aplicar troca o título, os nomes no comentário de dados, as citações em todo o códex e o nome nas
// fichas de imagem, e marca a entrada com "original: sim" na linha entre crases. Nome que o código do
// jogo usa fica como está e sai na lista de avisos.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const CODEX = path.join(RAIZ, 'docs/lore/codex');
const FICHAS = path.join(RAIZ, 'public/assets/img/fichas');
const RENOMES = path.join(CODEX, '_renomes');
const LOTES = path.join(RENOMES, 'lotes.json');
const CHAVES_NOME = new Set(['name', 'nome', 'label', 'title']);
const CHAVES_FIXAS = new Set(['id', 'code', '_col', '_ord', 'systemId', 'universe', 'tradition', 'kind', 'type']);

const normal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function arquivosMd(dir = CODEX, out = []) {
  for (const n of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, n.name);
    if (n.isDirectory()) arquivosMd(p, out);
    else if (n.name.endsWith('.md')) out.push(p);
  }
  return out.sort();
}

/** id -> { arquivo, nome } de todas as entradas "## ID — Nome". */
function indice() {
  const idx = new Map();
  for (const f of arquivosMd()) {
    for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
      const m = l.match(/^## (\S+) — (.+)$/);
      if (m && /[-\d]/.test(m[1])) idx.set(m[1], { arquivo: f, nome: m[2].trim() });
    }
  }
  return idx;
}

function noCodigo(nome) {
  try {
    const out = execFileSync('git', ['grep', '-l', '-w', '-F', nome, '--', 'src', 'public/js', 'server.ts',
      ':!public/js/00-codex-dados.js', ':!public/js/codex/textos.js'], { cwd: RAIZ, encoding: 'utf8' });
    return out.trim().split('\n').filter(Boolean);
  } catch { return []; }
}

const ARTIGOS = 'pelos|pelas|pelo|pela|dos|das|do|da|nos|nas|no|na|aos|às|ao|à|os|as|o|a';
const TABELA = {
  m: { o: 'o', do: 'do', no: 'no', ao: 'ao', pelo: 'pelo' },
  f: { o: 'a', do: 'da', no: 'na', ao: 'à', pelo: 'pela' },
  mp: { o: 'os', do: 'dos', no: 'nos', ao: 'aos', pelo: 'pelos' },
  fp: { o: 'as', do: 'das', no: 'nas', ao: 'às', pelo: 'pelas' }
};
const BASE = { o: 'o', a: 'o', os: 'o', as: 'o', do: 'do', da: 'do', dos: 'do', das: 'do', no: 'no', na: 'no', nos: 'no', nas: 'no',
  ao: 'ao', 'à': 'ao', aos: 'ao', 'às': 'ao', pelo: 'pelo', pela: 'pelo', pelos: 'pelo', pelas: 'pelo' };
function artigo(art, g) {
  const novo = (TABELA[g] || TABELA.m)[BASE[art.toLowerCase()]] || art;
  return art[0] === art[0].toUpperCase() ? novo[0].toUpperCase() + novo.slice(1) : novo;
}

let textoCodex = null;
function palavraComum(nome) {
  if (textoCodex === null) textoCodex = arquivosMd().map(f => fs.readFileSync(f, 'utf8')).join('\n');
  return new RegExp(`(?<![\\p{L}])${esc(nome.toLowerCase())}(?![\\p{L}])`, 'u').test(textoCodex);
}

function arquivosCodigo() {
  const out = [];
  const anda = (d) => { for (const n of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, n.name);
    if (n.isDirectory()) anda(p);
    else if (/\.(js|ts|mjs)$/.test(n.name) && !/00-codex-dados\.js$|codex[\/]textos\.js$/.test(p)) out.push(p);
  } };
  for (const d of ['public/js', 'src']) anda(path.join(RAIZ, d));
  if (fs.existsSync(path.join(RAIZ, 'server.ts'))) out.push(path.join(RAIZ, 'server.ts'));
  return out;
}

function lerMapa(arq) {
  const mapa = JSON.parse(fs.readFileSync(arq, 'utf8'));
  if (!mapa || typeof mapa.nomes !== 'object') throw new Error(`${arq}: falta "nomes"`);
  return mapa;
}

function conferir(arq, { silencioso = false } = {}) {
  const mapa = lerMapa(arq);
  const lotes = JSON.parse(fs.readFileSync(LOTES, 'utf8'));
  const lote = lotes.lotes.find(l => l.lote === mapa.lote);
  const idx = indice();
  const erros = [], avisos = [];
  if (!lote) erros.push(`lote ${mapa.lote} não existe em lotes.json`);
  const esperados = new Set(lote ? lote.ids : []);
  for (const id of esperados) if (!mapa.nomes[id]) erros.push(`${id}: falta no mapa`);
  // Nomes já usados: títulos do códex e os outros mapas.
  const usados = new Map();
  for (const [id, e] of idx) usados.set(normal(e.nome), id);
  for (const f of fs.existsSync(RENOMES) ? fs.readdirSync(RENOMES) : []) {
    const p = path.join(RENOMES, f);
    if (!/^lote-\d+\.json$/.test(f) || path.resolve(p) === path.resolve(arq)) continue;
    try { for (const [id, v] of Object.entries(lerMapa(p).nomes)) if (v.nome) usados.set(normal(v.nome), id); } catch {}
  }
  const novos = new Map();
  for (const [id, v] of Object.entries(mapa.nomes)) {
    if (!esperados.has(id)) { erros.push(`${id}: não é deste lote`); continue; }
    const e = idx.get(id);
    if (!e) { erros.push(`${id}: não achei a entrada no códex`); continue; }
    if (v.manter) continue;
    const nome = String(v.nome || '').trim();
    if (nome.length < 2 || nome.length > 60) { erros.push(`${id}: nome novo vazio ou longo demais`); continue; }
    if (/[—<>`*#\n]/.test(nome)) { erros.push(`${id}: nome novo com caractere proibido`); continue; }
    const aplicado = v.antigo && normal(nome) === normal(e.nome);
    if (!aplicado && normal(nome) === normal(e.nome)) { erros.push(`${id}: nome novo igual ao antigo (use "manter": true)`); continue; }
    const dono = usados.get(normal(nome));
    if (dono && dono !== id) erros.push(`${id}: o nome "${nome}" já é de ${dono}`);
    if (novos.has(normal(nome))) erros.push(`${id}: o nome "${nome}" repete no mapa (${novos.get(normal(nome))})`);
    novos.set(normal(nome), id);
    for (const t of v.trocar || []) if (String(t).trim().length < 4) erros.push(`${id}: "${t}" em trocar é curto demais`);
    for (const antigo of [aplicado ? v.antigo : e.nome, ...(v.trocar || [])]) {
      const onde = noCodigo(antigo);
      if (onde.length) avisos.push(`${id}: "${antigo}" aparece no código (${onde.join(', ')}); confira no código se é a mesma coisa`);
    }
    if (v.genero && !TABELA[v.genero]) erros.push(`${id}: genero deve ser m, f, mp ou fp`);
    for (const [a] of Object.entries(v.trocar_por || {})) {
      if (String(a).trim().length < 4) erros.push(`${id}: "${a}" em trocar_por é curto demais`);
    }
  }
  if (!silencioso) {
    for (const a of avisos) console.log('aviso: ' + a);
    for (const e of erros) console.log('ERRO: ' + e);
    console.log(erros.length ? `Mapa com ${erros.length} erro(s).` : `Mapa ok: ${Object.keys(mapa.nomes).length} entradas.`);
  }
  return { mapa, erros, avisos, idx };
}

function trocarTexto(txt, pares) {
  for (const [re, novo] of pares) txt = txt.replace(re, novo);
  return txt;
}

function trocarValores(v, pares, chave = '') {
  if (typeof v === 'string') return CHAVES_FIXAS.has(chave) ? v : trocarTexto(v, pares);
  if (Array.isArray(v)) return v.map(x => trocarValores(x, pares, chave));
  if (v && typeof v === 'object') {
    // As chaves também: o jogo procura por nome em listas como as fontes do jornal.
    const out = {};
    for (const k of Object.keys(v)) {
      const nk = CHAVES_FIXAS.has(k) || k.startsWith('_') ? k : trocarTexto(k, pares);
      out[nk] = trocarValores(v[k], pares, k);
    }
    return out;
  }
  return v;
}

function aplicar(arq) {
  const { mapa, erros, avisos, idx } = conferir(arq, { silencioso: true });
  if (erros.length) { for (const e of erros) console.log('ERRO: ' + e); process.exit(1); }
  const porId = new Map(), pares = [];
  for (const [id, v] of Object.entries(mapa.nomes)) {
    const e = idx.get(id);
    const renomeia = !v.manter;
    const antigo = v.antigo && normal(v.nome) === normal(e.nome) ? v.antigo : e.nome;
    porId.set(id, { ...e, nome: antigo, novo: renomeia ? v.nome.trim() : null });
    if (renomeia) {
      v.antigo = antigo;
      // Nome de uma palavra que também é palavra comum no códex (Marco, Flora) só troca no título e nos dados.
      const comum = !/\s/.test(antigo) && palavraComum(antigo);
      const porForma = Object.keys(v.trocar_por || {}).some(a => normal(a) === normal(antigo));
      if (!comum && !porForma) pares.push([antigo, v.nome.trim(), v.genero || '']);
      for (const a of v.trocar || []) pares.push([a, v.nome.trim(), v.genero || '']);
      for (const [a, n] of Object.entries(v.trocar_por || {})) pares.push([a, n, '']);
    }
  }
  // Guarda o nome antigo no mapa: assim dá para aplicar de novo depois de outros lotes.
  fs.writeFileSync(arq, JSON.stringify(mapa, null, 2) + '\n');
  pares.sort((a, b) => b[0].length - a[0].length);
  const regex = [];
  for (const [a, n, g] of pares) {
    // Com "genero" (m, f, mp, fp), o artigo antes do nome acompanha o nome novo: "do Governo" vira "da Mesa".
    if (g) regex.push([new RegExp(`(?<![\\p{L}\\p{N}])(${ARTIGOS})\\s+${esc(a)}(?![\\p{L}\\p{N}])`, 'giu'), (_, art) => `${artigo(art, g)} ${n}`]);
    regex.push([new RegExp(`(?<![\\p{L}\\p{N}])${esc(a)}(?![\\p{L}\\p{N}])`, 'gu'), n]);
  }
  let trocas = 0;
  for (const f of arquivosMd()) {
    const antes = fs.readFileSync(f, 'utf8');
    let atual = null;
    const linhas = antes.split('\n').map((l) => {
      const t = l.match(/^## (\S+) — (.+)$/);
      if (t) {
        atual = porId.get(t[1]) || null;
        if (atual && atual.novo) return `## ${t[1]} — ${atual.novo}`;
        return `## ${t[1]} — ${trocarTexto(t[2], regex)}`;
      }
      if (l.startsWith('## ')) atual = null;
      const d = l.match(/^<!-- dados: (.*) -->$/);
      if (d) {
        let obj;
        try { obj = JSON.parse(d[1]); } catch { return trocarTexto(l, regex); }
        if (atual && atual.novo) for (const k of Object.keys(obj)) if (CHAVES_NOME.has(k) && (obj[k] === atual.nome || obj[k] === atual.novo)) obj[k] = atual.novo;
        return `<!-- dados: ${JSON.stringify(trocarValores(obj, regex))} -->`;
      }
      if (atual && /^`[^`]+`$/.test(l.trim())) {
        const partes = l.trim().slice(1, -1).split(' · ').filter(p => !/^obra:/.test(p) && p !== 'original: sim');
        return '`' + ['original: sim', ...partes].join(' · ') + '`';
      }
      return trocarTexto(l, regex);
    });
    const depois = linhas.join('\n');
    if (depois !== antes) { fs.writeFileSync(f, depois); trocas++; }
  }
  for (const f of fs.readdirSync(FICHAS).filter(n => n.endsWith('.json'))) {
    const p = path.join(FICHAS, f);
    const lista = JSON.parse(fs.readFileSync(p, 'utf8'));
    let mudou = false;
    for (const ficha of lista) {
      const e = porId.get(ficha.id);
      const novo = e && e.novo ? e.novo : trocarTexto(String(ficha.nome || ''), regex);
      if (novo !== ficha.nome) { ficha.nome = novo; mudou = true; }
    }
    if (mudou) fs.writeFileSync(p, JSON.stringify(lista, null, 2) + '\n');
  }
  // Código do jogo: troca o nome antigo nos textos quando ele tem mais de uma palavra; nome de uma
  // palavra só vira aviso, porque pode ser outra coisa (um nome comum, uma palavra).
  const pendentes = [];
  for (const f of arquivosCodigo()) {
    const antes = fs.readFileSync(f, 'utf8');
    let depois = antes;
    for (const [a, n, g] of pares) {
      if (!/\s/.test(a)) continue;
      const rs = regex.filter(([re]) => re.source.includes(esc(a)));
      depois = trocarTexto(depois, rs);
    }
    if (depois !== antes) { fs.writeFileSync(f, depois); trocas++; }
  }
  for (const a of avisos) {
    const nome = a.match(/"([^"]+)"/)[1];
    if (!/\s/.test(nome) && noCodigo(nome).length) pendentes.push(a);
  }
  const renomeadas = [...porId.values()].filter(e => e.novo).length;
  for (const a of pendentes) console.log('aviso: ' + a.replace('; o nome fica como está', '; confira no código se é a mesma coisa'));
  console.log(`Lote ${mapa.lote}: ${renomeadas} nomes trocados, ${porId.size - renomeadas} mantidos, ${trocas} arquivos do códex mudaram.`);
  console.log('Agora rode: npm run codex');
  return renomeadas;
}

function lotes() {
  const fora = JSON.parse(fs.readFileSync(process.argv[3] || '/tmp/fora.json', 'utf8'));
  const SEM = /poderes\/(sistemas|estagios-universais|estagios-por-cultura)\.md$/;
  const idx = indice();
  const grupos = new Map();
  for (const [, fonte, id] of fora) {
    if (SEM.test(fonte) || !idx.has(id)) continue;
    const rel = path.relative(RAIZ, idx.get(id).arquivo);
    const run = /(^|-)RUN-/.test(id) || /runeterra/.test(rel) ? 1 : 0;
    const k = `${run}|${rel}`;
    if (!grupos.has(k)) grupos.set(k, new Set());
    grupos.get(k).add(id);
  }
  const ordem = ['personagens/', 'ilhas/', 'itens/', 'bestiario/', 'faccoes/', 'tripulacoes/', 'poderes/'];
  const chave = (k) => { const [run, rel] = k.split('|'); return [run, ordem.findIndex(o => rel.includes('/codex/' + o)), rel]; };
  const lista = [...grupos.keys()].sort((a, b) => { const x = chave(a), y = chave(b); return x[0] - y[0] || x[1] - y[1] || x[2].localeCompare(y[2]); });
  // Junta arquivos pequenos no mesmo lote: até 50 personagens ou 100 entradas de outro tipo.
  const out = [];
  let cur = null;
  for (const k of lista) {
    const rel = k.split('|')[1];
    const run = k.startsWith('1');
    const tipo = rel.includes('/codex/personagens/') ? 'personagens' : 'outros';
    const limite = tipo === 'personagens' ? 50 : 100;
    const ordemArq = [...idx].filter(([, e]) => path.relative(RAIZ, e.arquivo) === rel).map(([id]) => id);
    let ids = ordemArq.filter(id => grupos.get(k).has(id));
    while (ids.length) {
      if (!cur || cur.runeterra !== run || cur.tipo !== tipo || cur.ids.length >= limite) {
        cur = { lote: out.length + 1, runeterra: run, tipo, arquivos: [], ids: [] };
        out.push(cur);
      }
      const parte = ids.slice(0, limite - cur.ids.length);
      ids = ids.slice(parte.length);
      cur.ids.push(...parte);
      cur.arquivos.push(`${rel.replace('docs/lore/codex/', '')} (${parte[0]} a ${parte[parte.length - 1]})`);
    }
  }
  for (const l of out) { l.total = l.ids.length; delete l.tipo; }
  fs.mkdirSync(RENOMES, { recursive: true });
  fs.writeFileSync(LOTES, JSON.stringify({ total: out.reduce((s, l) => s + l.total, 0), lotes: out }, null, 1) + '\n');
  console.log(`${out.length} lotes, ${out.reduce((s, l) => s + l.total, 0)} entradas`);
}

function aplicarTodos() {
  const mapas = fs.readdirSync(RENOMES).filter(f => /^lote-\d+\.json$/.test(f)).sort();
  for (const f of mapas) aplicar(path.join(RENOMES, f));
}

const [cmd, arq] = process.argv.slice(2);
if (cmd === 'lotes') lotes();
else if (cmd === 'conferir' && arq) process.exit(conferir(arq).erros.length ? 1 : 0);
else if (cmd === 'aplicar' && arq) aplicar(arq);
else if (cmd === 'aplicar-todos') aplicarTodos();
else { console.log('uso: node scripts/codex/originais.mjs lotes | conferir <mapa> | aplicar <mapa>'); process.exit(1); }
