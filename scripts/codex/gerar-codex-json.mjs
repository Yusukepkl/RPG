#!/usr/bin/env node
// Gera os dados que o jogo lê a partir do códex único (docs/lore/codex).
// Uso (na raiz do repositório): node scripts/codex/gerar-codex-json.mjs [--check]   (ou: npm run codex)
// Saída:
// - public/js/00-codex-dados.js (window.UVP_CODEX_DADOS): só o que a primeira tela precisa para abrir.
// - public/js/codex/mundo.js, jutsus.js e lore.js: os pacotes de PACOTES, que o jogo baixa depois (UVP_PACOTES, em 01).
// - public/js/codex/tecnicas_<sistema>.js: as técnicas de uma cultura. O jogo só baixa a do capitão.
// - public/js/codex/textos.js (window.UVP_CODEX_TEXTOS): a leitura da enciclopédia (Runeterra, as 12 culturas e o
//   índice de tudo). O jogo só baixa este quando alguém abre a enciclopédia ou pede a prosa da IA.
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
// - As técnicas das culturas (sem "dados") viram as coleções TECNICAS_<sistema>: ver tecnicas-regras.mjs.
// - As raças das culturas (sem "dados") viram a coleção RACAS: ver racas-regras.mjs.
// - Os golpes de cada fruta viram a coleção GOLPES_FRUTAS, no pacote mundo: ver golpes-frutas.mjs.
// - O elemento de técnicas e frutas que o códex só conta em prosa: ver elementos-regras.mjs.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { culturaSlug, semObraNaCultura, slug, CULTURAS, MARES } from './comum.mjs';
import { montarIlhasDoMapa, lerTabela, gravarTabela, ehIlhaDoMapa } from './ilhas-do-mapa.mjs';
import { montarTecnicas, montarTecnicasCodex, VIAS } from './tecnicas-regras.mjs';
import { montarRacas } from './racas-regras.mjs';
import { porElementos } from './elementos-regras.mjs';
import { montarGolpesFrutas } from './golpes-frutas.mjs';
import { montarPessoas } from './pessoas-regras.mjs';
import { montarFaccoesETripulacoes } from './faccoes-regras.mjs';
import { montarEventosEMarcos } from './eventos-regras.mjs';
import { montarMisterios } from './misterios-regras.mjs';
import { montarItens } from './itens-regras.mjs';
import { montarCriaturas } from './criaturas-regras.mjs';
import { montarRegrasEspeciais } from './especiais-regras.mjs';
import { montarMoldesDeSaga } from './sagas-regras.mjs';
import { montarBando } from './bando-regras.mjs';
import { montarCartasDoNarrador } from './narrador-regras.mjs';

const ROOT = process.cwd();
const SRC = path.join(ROOT, 'docs', 'lore', 'codex');
const OUT = path.join(ROOT, 'public', 'js', '00-codex-dados.js');
const OUT_PASTA = path.join(ROOT, 'public', 'js', 'codex');
const TEXTO_DE_ILHA = ['economy', 'currentConflict', 'background', 'rumorHook'];
/**
 * O que sai da abertura. `campos`: textos longos que ficam vazios em 00-codex-dados.js e vão em colunas, na mesma ordem
 * da coleção. `listas`: coleções inteiras. Campo que a abertura do jogo lê (ex.: authority, que diz quem manda na ilha)
 * não pode entrar aqui: scripts/test-primeira-tela.mjs confere.
 */
export const PACOTES = {
  mundo: {
    janela: 'UVP_CODEX_MUNDO',
    campos: { ALL_ISLANDS: TEXTO_DE_ILHA, ATLAS_NOVAS: TEXTO_DE_ILHA, LIVING_CREWS_600: ['background', 'memberHistory'], RACAS: ['body', 'world'], CULTURE_EVENTS: ['t'], FRUITS_CATALOG: ['background', 'description', 'traits', 'historyLog'] },
    listas: ['CODEX_NPCS', 'CODEX_FACCOES', 'CODEX_TRIPULACOES', 'CODEX_MARCOS', 'CODEX_EVENTOS', 'CODEX_MISTERIOS', 'CODEX_ITENS', 'CODEX_CRIATURAS', 'CODEX_TECNICAS', 'CODEX_REGRAS_ESPECIAIS', 'CODEX_MOLDES_SAGA', 'CODEX_BANDO', 'GOLPES_FRUTAS']
  },
  jutsus: { janela: 'UVP_CODEX_JUTSUS', listas: ['JUTSUS_CATALOG_3000'] },
  lore: { janela: 'UVP_CODEX_LORE', lore: true, listas: ['CODEX_CARTAS_NARRADOR'] },
  ...Object.fromEntries(Object.keys(VIAS).map(s => [`tecnicas_${s}`, { janela: `UVP_CODEX_TECNICAS_${s}`, listas: [`TECNICAS_${s}`] }]))
};
/** Coleções que ficam inteiras na abertura, mas em colunas: o nome de cada campo entra uma vez só, e a primeira tela fica mais leve. */
const EM_COLUNAS = ['JUJUTSU_CATALOG', 'BESTIARY_CATALOG_60', 'CULTURE_EVENTS', 'UNIVERSAL_POWERS_4', 'CULTURE_MILESTONES', 'RELIC_CHRONICLES_40'];
// Marcos das culturas contam o fim antes de acontecer: quem conta ao jogador é o motor (UVP_CULTURE_ENGINE).
// O jornal e os cartazes são a especificação do motor (modelos com {bando}, formato dos dados): o jogador lê as notícias, não a receita.
const SO_MESTRE = [/^mundo\/arcos-2-a-5/, /^misterios\/segredos/, /^culturas\/[^/]+\/marcos/, /^mundo\/jornal-e-cartazes/, /^mundo\/doze-universos/, /^ilhas\/mapa-e-ilhas/, /^sagas\//, /^bando\//];
// Linhas que são nota de quem escreve, não lore: a fonte de pesquisa (link de wiki) e as notas de adaptação. Ficam só no códex, fora do jogo (0.14.0).
const SO_DO_AUTOR = /^(\*\*Fonte:\*\*|`\[adapta[çc][ãa]o\]`|\[adapta[çc][ãa]o\])/;
// Marcas que são só do autor e não podem chegar ao jogador: nome da obra de origem entre parênteses,
// etiqueta [adaptação], links para arquivos e wikis, menção à wiki de uma obra e o rótulo "(lore nova)".
const OBRAS = 'One Piece|Dragon Ball|Naruto|Bleach|Jujutsu Kaisen|Hunter x Hunter|Demon Slayer|Kimetsu no Yaiba|Fullmetal Alchemist|X-Men|Marvel|Black Clover|Detective Conan|League of Legends|Legends of Runeterra|Arcane|Berserk|Batman';
const RE_OBRA_DETALHE = new RegExp(`\\((?:obra: )?(?:${OBRAS}|DC)(?:\\s*/\\s*[^—;()]+?)?\\s*[—;]\\s*([^()]+)\\)`, 'g');
const RE_OBRA_PAR = new RegExp(`\\s*\\((?:obra: )?[^()]*\\b(?:${OBRAS}|DC)\\b[^()]*\\)`, 'g');
const RE_WIKI_LINHA = new RegExp(`^\\s*[-*]\\s*(?:${OBRAS}|DC)(?:\\s*/\\s*[^:]+)? Wiki:`);
const RE_WIKI_FRASE = new RegExp(`\\s*,?\\s*(?:e\\s+)?(?:refletindo os prazos da|pelas três vias da|segundo a|à|na|da|pela)\\s+(?:${OBRAS}) Wiki`, 'g');
const RE_WIKI_INICIO = new RegExp(`(^\\s*|[.!?]\\s+)(?:Pela|Segundo a|Na) (?:${OBRAS}) Wiki,\\s*(.)`, 'g');
const RE_OBRA = new RegExp(`\\b(?:${OBRAS})\\b`);
function limparParaJogador(l) {
  if (RE_WIKI_LINHA.test(l)) return null;
  if (/^\*\*Atlas \(lore nova\):\*\*\s*$/.test(l.trim())) return null;
  let s = l.replace(/\s?`?\[adapta[çc][ãa]o\]`?/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(RE_OBRA_DETALHE, '($1)')
    .replace(RE_OBRA_PAR, '')
    .replace(RE_WIKI_FRASE, '')
    .replace(RE_WIKI_INICIO, (m, esp, c) => esp + c.toUpperCase())
    .replace(/ \(lore nova\)/g, '')
    .replace(/ +([,.:;])/g, '$1');
  // O que ainda cita uma obra pelo nome é frase de autor: sai a frase inteira.
  if (RE_OBRA.test(s)) s = s.split(/(?<=[.!?])\s+/).filter(f => !RE_OBRA.test(f)).join(' ');
  return s;
}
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
        if (SO_DO_AUTOR.test(l.trim())) continue;
        if (/^\[mestre\]\s*/.test(l)) gm.push(l.replace(/^\[mestre\]\s*/, ''));
        else if (arquivoMestre || /^\*\*Após Marco /.test(l)) gm.push(l);
        else { const lj = limparParaJogador(l); if (lj !== null) pub.push(lj); }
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
        // Cultura, mar e rank da linha de leitura quando o caminho não diz (Runeterra, fichas com rank): a busca mostra os três.
        const doCab = (k) => ((cab.match(new RegExp(`(?:^|· |\`)${k}: ([^·\`]+)`)) || [])[1] || '').trim();
        const e = { id, nome, cat, arq: rel, cultura: ctx.cultura || doCab('cultura'), mar: ctx.mar || MARES.find(x => doCab('mar').startsWith(x)) || '', texto: textoLivre };
        const rank = doCab('rank');
        if (rank) e.rank = rank;
        if (textoMestre) e.mestre = textoMestre;
        if (b.nota) e.nota = true;
        // A linha de leitura (mar, cultura, rank) só serve para montar o mapa e as técnicas: não vai para o jogo.
        Object.defineProperty(e, 'cab', { value: cab });
        textos.push(e);
      }
    }
  }
  for (const [col, lista] of Object.entries(colecoes)) {
    for (let i = 0; i < lista.length; i++) if (lista[i] === undefined) problemas.push(`${col}: falta a posição ${i}`);
  }
  return { colecoes, lore, loreMestre, textos, entradas, referencias, problemas };
}

/**
 * Lista de fichas em colunas: { campo: [valor de cada ficha] }, sem repetir o nome dos campos em cada ficha.
 * Ficha sem o campo leva null; campo de `vazios` leva '' no lugar da coluna (o texto vem no pacote).
 */
// Coluna com até 64 valores diferentes vai como {v: valores, i: uma letra por ficha}: a primeira tela fica bem menor.
// Quem abre é abrirColunas (01), com as mesmas letras.
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function poucosValores(valores) {
  const v = [...new Set(valores.map(x => JSON.stringify(x)))];
  if (v.length > LETRAS.length) return valores;
  const d = { v: v.map(x => JSON.parse(x)), i: valores.map(x => LETRAS[v.indexOf(JSON.stringify(x))]).join('') };
  return JSON.stringify(d).length < JSON.stringify(valores).length ? d : valores;
}
function emColunas(col, lista, vazios) {
  const campos = [...new Set(lista.flatMap(o => Object.keys(o)))];
  if (lista.some(o => Object.values(o).includes(null))) throw new Error(`${col}: campo com null não cabe em colunas`);
  return Object.fromEntries(campos.map(c => [c, vazios.includes(c) ? '' : poucosValores(lista.map(o => (c in o ? o[c] : null)))]));
}

/** Separa a abertura dos pacotes. Quem junta de volta é UVP_PACOTES (01), sem perder nem mudar nada. */
export function separar({ colecoes, lore }) {
  const abertura = { colecoes: { ...colecoes }, colunas: {}, lore };
  const pacotes = {};
  for (const [nome, regra] of Object.entries(PACOTES)) {
    const p = pacotes[nome] = {};
    for (const [col, campos] of Object.entries(regra.campos || {})) {
      p.campos = p.campos || {};
      p.campos[col] = Object.fromEntries(campos.map(c => [c, colecoes[col].map(o => o[c])]));
      abertura.colunas[col] = emColunas(col, colecoes[col], campos);
      delete abertura.colecoes[col];
    }
    for (const col of regra.listas || []) {
      p.listas = p.listas || {};
      p.listas[col] = colecoes[col];
      abertura.colecoes[col] = [];
    }
    if (regra.lore) { p.lore = lore; abertura.lore = {}; }
  }
  for (const col of EM_COLUNAS) {
    abertura.colunas[col] = emColunas(col, colecoes[col], []);
    delete abertura.colecoes[col];
  }
  return { abertura, pacotes };
}

export function gerar({ darCodigos = false } = {}) {
  const d = lerCodex();
  const mapa = montarIlhasDoMapa(d, lerTabela(ROOT));
  d.problemas.push(...mapa.problemas);
  if (mapa.novas.length && !darCodigos) d.problemas.push(`ilhas novas sem código no mapa (rode npm run codex): ${mapa.novas.join(', ')}`);
  d.colecoes.ATLAS_NOVAS = mapa.ilhas;
  const viasDoJogo = new Set(d.colecoes.POWER_PATHS.map(p => p.id));
  const tecnicas = montarTecnicas(d, viasDoJogo);
  d.problemas.push(...tecnicas.problemas);
  Object.assign(d.colecoes, tecnicas.colecoes);
  const tecnicasCodex = montarTecnicasCodex(d, viasDoJogo);
  d.colecoes.CODEX_TECNICAS = tecnicasCodex.tecnicas;
  const racas = montarRacas(d);
  d.colecoes.RACAS = racas.racas;
  const pessoas = montarPessoas(d);
  d.colecoes.CODEX_NPCS = pessoas.pessoas;
  const faccoes = montarFaccoesETripulacoes(d, pessoas.pessoas);
  d.colecoes.CODEX_FACCOES = faccoes.faccoes;
  d.colecoes.CODEX_TRIPULACOES = faccoes.tripulacoes;
  const eventos = montarEventosEMarcos(d);
  d.colecoes.CODEX_MARCOS = eventos.marcos;
  d.colecoes.CODEX_EVENTOS = eventos.eventos;
  const misterios = montarMisterios(d);
  d.colecoes.CODEX_MISTERIOS = misterios.misterios;
  const itens = montarItens(d);
  d.colecoes.CODEX_ITENS = itens.itens;
  const criaturas = montarCriaturas(d);
  d.colecoes.CODEX_CRIATURAS = criaturas.criaturas;
  const especiais = montarRegrasEspeciais(d);
  d.colecoes.CODEX_REGRAS_ESPECIAIS = especiais.regras;
  const sagas = montarMoldesDeSaga(d);
  d.colecoes.CODEX_MOLDES_SAGA = sagas.moldes;
  const bando = montarBando(d);
  d.colecoes.CODEX_BANDO = bando.bando;
  const cartas = montarCartasDoNarrador(d);
  d.colecoes.CODEX_CARTAS_NARRADOR = cartas.cartas;
  const elementos = porElementos(d.colecoes);
  // Golpes de cada fruta: depois dos elementos, porque o golpe leva o elemento da fruta.
  const golpesFrutas = montarGolpesFrutas(d.colecoes.FRUITS_CATALOG);
  d.colecoes.GOLPES_FRUTAS = golpesFrutas.golpes;
  d.problemas.push(
    ...racas.problemas, ...pessoas.problemas, ...faccoes.problemas, ...eventos.problemas, ...misterios.problemas,
    ...itens.problemas, ...criaturas.problemas, ...tecnicasCodex.problemas, ...especiais.problemas, ...sagas.problemas, ...bando.problemas, ...cartas.problemas,
    ...elementos, ...golpesFrutas.problemas
  );
  if (d.problemas.length) { const err = new Error('Problemas no códex:\n- ' + d.problemas.slice(0, 40).join('\n- ')); err.problemas = d.problemas; throw err; }
  // Depois de tudo montado: as regras acima ainda leem a cultura como o códex a escreve.
  for (const parte of ['colecoes', 'lore', 'loreMestre', 'textos', 'entradas']) d[parte] = semObraNaCultura(d[parte]);
  const corpo = { colecoes: d.colecoes, lore: d.lore, loreMestre: d.loreMestre, textos: d.textos, entradas: d.entradas, referencias: d.referencias };
  // O hash é do códex inteiro e vai em todos os arquivos: o jogo recusa pacote de outra versão.
  const hash = crypto.createHash('sha256').update(JSON.stringify(corpo)).digest('hex').slice(0, 16);
  const { abertura, pacotes } = separar(d);
  const base = JSON.stringify({ ...abertura, referencias: d.referencias });
  const leitura = JSON.stringify({ hash, loreMestre: d.loreMestre, entradas: d.entradas, textos: d.textos });
  const contagem = Object.fromEntries(Object.entries(d.colecoes).map(([k, v]) => [k, v.length]));
  const aviso = '// Gerado por scripts/codex/gerar-codex-json.mjs a partir de docs/lore/codex. Não edite à mão: edite o códex e rode npm run codex.\n';
  // JSON.parse de um texto: o Safari lê bem mais rápido do que o mesmo dado escrito como objeto.
  // O texto vai entre aspas simples: assim as aspas duplas do JSON não precisam de barra, e a primeira tela fica bem menor.
  const comoTexto = (json) => `'${json.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  const js = aviso + `window.UVP_CODEX_DADOS = Object.freeze(Object.assign(JSON.parse(${comoTexto(base)}), { versao: 4, hash: '${hash}' }));\n`;
  const jsTextos = aviso + `window.UVP_CODEX_TEXTOS = Object.freeze(${leitura});\n`;
  const pasta = { 'textos.js': jsTextos };
  for (const [nome, p] of Object.entries(pacotes)) pasta[nome + '.js'] = aviso + `window.${PACOTES[nome].janela} = JSON.parse(${comoTexto(JSON.stringify({ hash, ...p }))});\n`;
  const relatorio = {
    pessoas: pessoas.relatorio, faccoes: faccoes.relatorio.faccoes, tripulacoes: faccoes.relatorio.tripulacoes,
    marcos: eventos.relatorio.marcos, eventos: eventos.relatorio.eventos, misterios: misterios.relatorio,
    itens: itens.relatorio, criaturas: criaturas.relatorio, tecnicasCodex: tecnicasCodex.relatorio, especiais: especiais.relatorio
  };
  return { js, pasta, hash, contagem, tabela: mapa.tabela, novas: mapa.novas, total: d.entradas.length + d.textos.length, relatorio };
}

function main() {
  let r;
  try { r = gerar({ darCodigos: !process.argv.includes('--check') }); } catch (e) { console.error(e.message); process.exit(1); }
  if (process.argv.includes('--check')) {
    const ler = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
    if (ler(OUT) !== r.js || Object.entries(r.pasta).some(([f, t]) => ler(path.join(OUT_PASTA, f)) !== t)) { console.error('Códex fora de dia: rode npm run codex (node scripts/codex/gerar-codex-json.mjs)'); process.exit(1); }
    console.log(`Códex em dia: ${r.total} entradas, hash ${r.hash}`);
    return;
  }
  if (r.novas.length) gravarTabela(ROOT, r.tabela);
  fs.writeFileSync(OUT, r.js);
  fs.mkdirSync(OUT_PASTA, { recursive: true });
  for (const [f, t] of Object.entries(r.pasta)) fs.writeFileSync(path.join(OUT_PASTA, f), t);
  console.log(JSON.stringify({ total: r.total, hash: r.hash, bytes: Buffer.byteLength(r.js), bytesPasta: Object.fromEntries(Object.entries(r.pasta).map(([f, t]) => [f, Buffer.byteLength(t)])), colecoes: r.contagem }));
}

if (import.meta.url === `file://${process.argv[1]}`) main();
