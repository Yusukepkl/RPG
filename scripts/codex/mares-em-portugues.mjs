// Mares e agulhas com nome em português (31/12): troca os nomes que vinham da obra de origem.
// Uso: node scripts/codex/mares-em-portugues.mjs [--check]   (idempotente; rode de novo depois de juntar um ramo antigo)
// Também exporta paraPortugues(texto), a mesma troca que o save antigo recebe ao abrir.
import fs from 'fs';
import path from 'path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');

// Artigo masculino -> feminino (e o contrário) quando o nome novo muda de gênero.
const PARA_FEM = { no: 'na', do: 'da', o: 'a', ao: 'à', pro: 'pra', pelo: 'pela', num: 'numa', um: 'uma', todo: 'toda' };
const PARA_MASC = { na: 'no', da: 'do', a: 'o', 'à': 'ao', pra: 'pro', pela: 'pelo', numa: 'num', uma: 'um', toda: 'todo' };
const caso = (modelo, palavra) => modelo[0] === modelo[0].toUpperCase() && modelo[0] !== modelo[0].toLowerCase() ? palavra[0].toUpperCase() + palavra.slice(1) : palavra;

// [nome antigo, nome novo, gênero do novo]
export const MARES = [
  ['Eternal Pose', 'Agulha Eterna', 'f'],
  ['Pose Eterna', 'Agulha Eterna', 'f'],
  ['Log Poses', 'Ponteiros de Rota', 'm'],
  ['Log Pose', 'Ponteiro de Rota', 'm'],
  ['North Blue', 'Mar do Norte', 'm'],
  ['East Blue', 'Mar do Leste', 'm'],
  ['West Blue', 'Mar do Oeste', 'm'],
  ['South Blue', 'Mar do Sul', 'm'],
  ['Grand Line', 'Grande Linha', 'f'],
  ['Red Line', 'Linha Vermelha', 'f'],
  ['Calm Belt', 'Cinturão da Calmaria', 'm']
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const REGRAS = MARES.map(([velho, novo, g]) => ({
  artigo: new RegExp('(?<![\\p{L}\\d_])(' + Object.keys(g === 'f' ? PARA_FEM : PARA_MASC).join('|') + ') ' + esc(velho) + '(?![\\p{L}\\d_])', 'giu'),
  tabela: g === 'f' ? PARA_FEM : PARA_MASC,
  nome: new RegExp('(?<![\\p{L}\\d_])' + esc(velho) + '(?![\\p{L}\\d_])', 'g'),
  maiusculo: new RegExp('(?<![\\p{L}\\d_])' + esc(velho.toUpperCase()) + '(?![\\p{L}\\d_])', 'g'),
  minusculo: new RegExp('(?<![\\p{L}\\d_])' + esc(velho.toLowerCase()) + '(?![\\p{L}\\d_])', 'g'),
  novo
}));

export function paraPortugues(texto) {
  let t = String(texto);
  for (const r of REGRAS) {
    t = t.replace(r.artigo, (tudo, art) => { const fora = caso(art, r.tabela[art.toLowerCase()] || art.toLowerCase()) + ' ' + r.novo; return tudo === tudo.toUpperCase() ? fora.toUpperCase() : fora; });
    t = t.replace(r.nome, r.novo).replace(r.maiusculo, r.novo.toUpperCase()).replace(r.minusculo, r.novo);
  }
  return t;
}

const PASTAS = ['public/js', 'docs/lore/codex', 'scripts', 'src', 'updates/audits'];
const FORA = [/^public\/js\/00-codex-dados\.js$/, /^public\/js\/codex\//, /^docs\/lore\/codex\/_renomes\//, /^scripts\/codex\/mares-em-portugues\.mjs$/];
const EXT = /\.(js|mjs|ts|tsx|md|json|html)$/;

function arquivos(dir) {
  const out = [];
  for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') out.push(...arquivos(rel)); }
    else if (EXT.test(e.name) && !FORA.some(re => re.test(rel))) out.push(rel);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const check = process.argv.includes('--check');
  const lista = [...PASTAS.flatMap(arquivos), 'public/game.html'];
  let mudou = 0;
  for (const rel of lista) {
    const p = path.join(RAIZ, rel);
    const antes = fs.readFileSync(p, 'utf8');
    // Linhas marcadas com "mares: nome antigo de propósito" ficam como estão (a migração do save precisa dos nomes velhos).
    const depois = antes.split('\n').map(l => (l.includes('mares: nome antigo de propósito') ? l : paraPortugues(l))).join('\n');
    if (antes !== depois) { mudou++; if (!check) fs.writeFileSync(p, depois); else console.log('fora de dia: ' + rel); }
  }
  console.log(check ? (mudou ? `Mares: ${mudou} arquivo(s) com nome antigo` : 'Mares em português em dia') : `Mares em português: ${mudou} arquivo(s) trocados`);
  if (check && mudou) process.exit(1);
}
