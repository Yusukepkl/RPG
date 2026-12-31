#!/usr/bin/env node
// Nomes dos sistemas de poder em português (31/12, Jhon: "Só traduzir tudo pra português").
// Chakra → Alento, Chakra / Ninjutsu → Alento / Artes Furtivas, Reiatsu → Pressão Espiritual, Nen → Aura,
// Ki → Energia Vital, e as palavras "shinobi" da prosa. Os ids do código (chakra, reiatsu, nen, ki) não mudam, e
// os nomes das culturas também não (são chave de save e de códex).
// Uso: node scripts/codex/sistemas-em-portugues.mjs [--check]   (idempotente)
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const L = '(?<![\\p{L}\\d_])', R = '(?![\\p{L}\\d_])';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const PARA_FEM = { no: 'na', do: 'da', o: 'a', ao: 'à', pelo: 'pela', num: 'numa', um: 'uma', todo: 'toda', seu: 'sua', teu: 'tua', meu: 'minha', este: 'esta', esse: 'essa', deste: 'desta', desse: 'dessa', neste: 'nesta', nesse: 'nessa', aquele: 'aquela', próprio: 'própria', mesmo: 'mesma' };
const caso = (modelo, palavra) => (modelo[0] !== modelo[0].toLowerCase() ? palavra[0].toUpperCase() + palavra.slice(1) : palavra);

// Nomes de cultura e chaves de save antigas ficam como estão.
const PROTEGIDO = ['Ilhas-Templo de Ki', 'ilhas-templo-de-ki', 'ilhas-templo-ki', 'Shinobi (Naruto)', 'Tradição Shinobi / Naruto'];

// [velho, novo, gênero do novo ('m' mantém o artigo)]
const MAIUSC = [
  ['Chakra / Ninjutsu', 'Alento / Artes Furtivas', 'm'], ['Chakra & Artes Shinobi', 'Alento & Artes dos Selos', 'm'], ['Chakra / Selos', 'Alento / Selos', 'm'],
  ['Reiatsu / Lâmina Espiritual', 'Lâmina Espiritual', 'f'], ['Pressão Espiritual / Lâmina Espiritual', 'Lâmina Espiritual', 'f'],
  ['Chakra', 'Alento', 'm'], ['Reiatsu', 'Pressão Espiritual', 'f'], ['Nen', 'Aura', 'f'], ['Ki', 'Energia Vital', 'f'],
  ['Selo Shinobi', 'Selo dos Clãs', 'm'], ['Selos Shinobi', 'Selos dos Clãs', 'm'], ['Arquipélagos Shinobi', 'Arquipélagos dos Selos', 'm'],
  ['Ilhas Shinobi', 'Ilhas dos Selos', 'f'], ['Técnicas Shinobi', 'Técnicas dos Selos', 'f'], ['Artes Shinobi', 'Artes dos Selos', 'f'], ['Tradição Shinobi', 'Tradição dos Selos', 'f'], ['selo Shinobi', 'selo dos Clãs', 'm'], ['alento Shinobi', 'alento dos Selos', 'm'],
  ['Shinobi Naval', 'Guerreiro Naval dos Selos', 'm'], ['Representante Shinobi', 'Representante dos Selos', 'm'], ['Shinobi veterana', 'Guerreira veterana dos selos', 'f']
];
const MINUSC = [['chakra', 'alento', 'm'], ['reiatsu', 'pressão espiritual', 'f']];
const regra = ([velho, novo, g]) => ({
  artigo: g === 'f' ? new RegExp(L + '(' + Object.keys(PARA_FEM).join('|') + ') ' + esc(velho) + R, 'giu') : null,
  nome: new RegExp(L + esc(velho) + R, 'gu'), novo
});
const RM = MAIUSC.map(regra), Rm = MINUSC.map(regra);
const aplica = (t, regras) => {
  for (const r of regras) {
    if (r.artigo) t = t.replace(r.artigo, (tudo, art) => caso(art, PARA_FEM[art.toLowerCase()]) + ' ' + r.novo);
    t = t.replace(r.nome, r.novo);
  }
  return t;
};
const shinobiProsa = (t) => t
  .replace(new RegExp(L + '([Ss])hinobis' + R, 'gu'), (m, s) => (s === 'S' ? 'Guerreiros' : 'guerreiros') + ' dos selos')
  .replace(new RegExp(L + '(o|O|um|Um|do|no|ao|de|pelo|cada|todo|Ex-|ex-) ?shinobi' + R, 'gu'), (m, a) => a + (a.endsWith('-') ? '' : ' ') + 'guerreiro dos selos')
  .replace(new RegExp(L + 'shinobi' + R, 'gu'), 'dos selos');

/** Uma linha: md (prosa troca minúsculas também) ou código (só maiúsculas e frases). */
export function sistemasPortugues(linha, prosa) {
  const guard = [];
  let t = linha;
  PROTEGIDO.forEach((p, i) => { t = t.split(p).join('\u0001' + i + '\u0002'); });
  t = aplica(t, RM);
  if (prosa) t = shinobiProsa(aplica(t, Rm));
  return t.replace(/\u0001(\d+)\u0002/g, (m, i) => PROTEGIDO[Number(i)]);
}

const FORA = [/^public\/js\/00-/, /^public\/js\/codex\//, /^docs\/lore\/codex\/_renomes\//, /^scripts\/codex\/(sistemas|tecnicas|mares)-em-portugues\.mjs$/, /^scripts\/test-(tecnicas|sistemas|mares)-em-portugues\.mjs$/];
function arquivos(dir, ext) {
  const out = [];
  if (!fs.existsSync(path.join(RAIZ, dir))) return out;
  for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') out.push(...arquivos(rel, ext)); }
    else if (ext.test(e.name) && !FORA.some(re => re.test(rel))) out.push(rel);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const check = process.argv.includes('--check');
  const md = arquivos('docs/lore/codex', /\.md$/);
  const code = [...arquivos('public/js', /\.js$/), 'public/game.html', ...arquivos('src', /\.ts$/), ...arquivos('scripts', /\.mjs$/)];
  let mudou = 0;
  for (const rel of [...md, ...code]) {
    const p = path.join(RAIZ, rel);
    const antes = fs.readFileSync(p, 'utf8');
    const prosa = rel.endsWith('.md');
    // Linhas de dados e de metadados do códex (ids em minúsculas) só trocam as maiúsculas.
    const depois = antes.split('\n').map(l => (l.includes('sistemas: nome antigo de propósito') ? l : sistemasPortugues(l, prosa && !/^\s*(<!--|`)/.test(l)))).join('\n');
    if (antes !== depois) { mudou++; if (check) console.log('fora de dia: ' + rel); else fs.writeFileSync(p, depois); }
  }
  console.log(check ? (mudou ? `Sistemas: ${mudou} arquivo(s) com nome antigo` : 'Sistemas em português em dia') : `Sistemas em português: ${mudou} arquivo(s) trocados`);
  if (check && mudou) process.exit(1);
}
