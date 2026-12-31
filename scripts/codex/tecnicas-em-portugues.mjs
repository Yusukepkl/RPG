#!/usr/bin/env node
// Técnicas de selo e de feitiçaria em português (pedido do Jhon, 31/12: "Só traduzir tudo pra português").
// Troca as palavras da obra de origem (Ninjutsu, Genjutsu, Katon, chakra, shinobi...) por português nas
// duas coleções antigas do códex e nos rótulos que o jogo mostra delas. Os nomes das técnicas já eram nossos.
// Uso: node scripts/codex/tecnicas-em-portugues.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');

export const CATEGORIAS = [
  ['Karma / Ferramenta Ninja', 'Marca e Ferramentas'],
  ['Kekkei Genkai', 'Herança de Sangue'],
  ['Kekkei Tōta', 'Herança Tripla'],
  ['Fūinjutsu', 'Arte de Selamento'],
  ['Ninjutsu', 'Arte Furtiva'],
  ['Taijutsu', 'Arte Corporal'],
  ['Genjutsu', 'Arte da Ilusão'],
  ['Dōjutsu', 'Arte do Olhar'],
  ['Senjutsu', 'Arte do Eremita'],
  ['Kinjutsu', 'Arte Proibida'],
  ['Shinjutsu', 'Arte Divina'],
  ['Kuchiyose', 'Invocação']
];
export const ELEMENTOS = [
  ['Katon', 'fogo'], ['Suiton', 'água'], ['Doton', 'terra'], ['Fūton', 'vento'], ['Raiton', 'raio'],
  ['Shakuton', 'calor'], ['Ranton', 'tempestade'], ['Jiton', 'magnetismo'], ['Enton', 'chama'], ['Jinton', 'poeira'],
  ['Bakuton', 'explosão'], ['Mokuton', 'madeira'], ['Futton', 'vapor'], ['Hyōton', 'gelo'], ['Yōton', 'lava'],
  ['Kōton', 'aço'], ['Shōton', 'cristal'], ['Taifū', 'tufão'], ['Yin-Yang', 'espírito e corpo'], ['Yin', 'espírito'], ['Yang', 'corpo']
];
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const ORIGENS = [
  [/Canônico \((?:Naruto|Shippūden|Boruto)\)/g, 'Clãs de Selos'], [/Original \(Ilhas Shinobi\)/g, 'Clãs de Selos'],
  [/Canônico \(JJK\)/g, 'Conventos de Barreiras'], [/Original \(Grande Linha\)/g, 'Grande Linha']
];
const b = (w) => new RegExp('(?<![\\p{L}])' + w.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '(?![\\p{L}])', 'gu');

/** Uma linha do códex ou do jogo em português. Idempotente. */
export function tecnicasPortugues(t) {
  for (const [re, pt] of ORIGENS) t = t.replace(re, pt);
  // "Calor (Shakuton)" vira "Calor": o português já está na frente.
  t = t.replace(/([\p{L}-]+) \((?:Shakuton|Ranton|Jiton|Enton|Jinton|Bakuton|Mokuton|Futton|Hyōton|Yōton|Kōton|Shōton|Taifū|Shinjutsu)\)/gu, '$1');
  // Campos de natureza: maiúscula.
  t = t.replace(/("nature":"|natureza: )(Yin-Yang|Yin|Yang|Katon|Suiton|Doton|Fūton|Raiton)/g, (m, a, w) => a + maiuscula(ELEMENTOS.find(e => e[0] === w)[1]));
  for (const [de, pt] of CATEGORIAS) t = t.replace(b(de), pt);
  for (const [de, pt] of ELEMENTOS) t = t.replace(b(de), pt);
  t = t.replace(/\byin e yang\b/g, 'espírito e corpo').replace(/natureza yin\b/g, 'natureza de espírito').replace(/natureza yang\b/g, 'natureza de corpo').replace(/história shinobi/g, 'história dos clãs')
    .replace(/\bIlhas Shinobi\b/g, 'Ilhas dos Selos').replace(/Selo Shinobi/g, 'Selo dos Clãs')
    .replace(/\b([Oo]s?) shinobis?\b/g, (m, a) => a + (a.toLowerCase() === 'os' ? ' guerreiros' : ' guerreiro'))
    .replace(/\bJutsus\b/g, 'Técnicas').replace(/\bJutsu\b/g, 'Técnica').replace(/\bjutsus\b/g, 'técnicas').replace(/\bjutsu\b/g, 'técnica')
    .replace(/(?<![\p{L}])Chakra(?![\p{L}])/gu, 'Alento').replace(/(?<![\p{L}])chakra(?![\p{L}])/gu, 'alento');
  return t;
}

const ARQS = { 'karma-ferramenta-ninja': 'marca-e-ferramentas', 'kekkei-genkai': 'heranca-de-sangue', 'kekkei-tota': 'heranca-tripla',
  fuinjutsu: 'arte-de-selamento', ninjutsu: 'arte-furtiva', taijutsu: 'arte-corporal', genjutsu: 'arte-da-ilusao', dojutsu: 'arte-do-olhar',
  senjutsu: 'arte-do-eremita', kinjutsu: 'arte-proibida', shinjutsu: 'arte-divina', kuchiyose: 'invocacao' };

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) {
  const check = process.argv.includes('--check');
  const pod = path.join(RAIZ, 'docs/lore/codex/poderes');
  let mudou = 0;
  for (const [velho, novo] of Object.entries(ARQS)) {
    const de = path.join(pod, `jutsus-${velho}.md`);
    if (fs.existsSync(de)) { mudou++; if (check) console.log('nome antigo: ' + path.relative(RAIZ, de)); else fs.renameSync(de, path.join(pod, `selos-${novo}.md`)); }
  }
  const lista = [...Object.values(ARQS).map(n => `docs/lore/codex/poderes/selos-${n}.md`), 'docs/lore/codex/poderes/feiticaria.md'].filter(r => fs.existsSync(path.join(RAIZ, r)));
  for (const rel of lista) {
    const p = path.join(RAIZ, rel);
    const antes = fs.readFileSync(p, 'utf8');
    const depois = antes.split('\n').map(tecnicasPortugues).join('\n').replace(/^# Técnicas: /m, '# Técnicas de selo: ');
    if (antes !== depois) { mudou++; if (check) console.log('fora de dia: ' + rel); else fs.writeFileSync(p, depois); }
  }
  console.log(check ? (mudou ? `Técnicas: ${mudou} arquivo(s) com palavra da obra` : 'Técnicas em português em dia') : `Técnicas em português: ${mudou} mudança(s)`);
  if (check && mudou) process.exit(1);
}
