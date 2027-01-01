/**
 * Gera os arquivos que deixam o jogo abrir sem internet: estilo (Tailwind), letras e ícones.
 *
 *   node scripts/build-game-assets.mjs          grava public/css, public/fonts e public/vendor
 *   node scripts/build-game-assets.mjs --check  não grava; falha se algum arquivo estiver velho
 *
 * Rode sempre que uma tela ganhar uma classe nova do Tailwind ou um ícone novo. O Tailwind lê o texto dos
 * arquivos: classe montada em pedaços (`bg-${cor}-500`) não é vista; escreva-a inteira.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';
import { GAME_TAILWIND_THEME } from './lib/game-tailwind-theme.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

/** Pastas dos pacotes de letra: arquivo de origem em `files/`, nome da família e faixa de pesos. */
const FONTS = [
  { pkg: 'cinzel', family: 'Cinzel', file: 'cinzel-{subset}-wght-normal', style: 'normal', weight: '400 900' },
  { pkg: 'inter', family: 'Inter', file: 'inter-{subset}-wght-normal', style: 'normal', weight: '100 900' },
  { pkg: 'source-serif-4', family: 'Source Serif 4', file: 'source-serif-4-{subset}-opsz-normal', style: 'normal', weight: '200 900' },
  { pkg: 'source-serif-4', family: 'Source Serif 4', file: 'source-serif-4-{subset}-opsz-italic', style: 'italic', weight: '200 900' },
  // Cara nova (redesign de 30/12): letra gorda de jogo nos títulos e botões, e Nunito na interface.
  { pkg: 'lilita-one', scope: '@fontsource', family: 'Lilita One', file: 'lilita-one-{subset}-400-normal', style: 'normal', weight: '400' },
  { pkg: 'nunito', family: 'Nunito', file: 'nunito-{subset}-wght-normal', style: 'normal', weight: '200 1000' }
];
/** Pasta do pacote de uma letra: as variáveis ficam em @fontsource-variable; as de um peso só, em @fontsource. */
const fontDir = (font) => packageDir((font.scope || '@fontsource-variable') + '/' + font.pkg);
const SUBSETS = ['latin-ext', 'latin'];

function packageDir(name) {
  return path.join(ROOT, 'node_modules', ...name.split('/'));
}

/** Menor letra das telas (Art Bible): 0,75rem, 12 px no tamanho padrão. */
const MIN_FONT_REM = 0.75;

/**
 * Tamanhos de letra em px (`text-[11px]`) viram rem, com piso. Em px o texto não cresce com a opção
 * "letra G" do jogo nem com a letra grande do navegador, e abaixo de 12 px não se lê no celular.
 */
const readableFontSizes = {
  postcssPlugin: 'uvp-letra-legivel',
  Declaration: {
    'font-size': (decl) => {
      const px = /^([\d.]+)px$/.exec(decl.value);
      if (px) decl.value = Number(Math.max(MIN_FONT_REM, Number(px[1]) / 16).toFixed(4)) + 'rem';
    }
  }
};

/** @returns {Promise<string>} o CSS só com as classes que a página e os módulos usam */
async function buildTailwindCss() {
  const tailwind = require('tailwindcss-v3');
  const postcss = createRequire(require.resolve('tailwindcss-v3'))('postcss');
  const result = await postcss([tailwind({
    content: [path.join(ROOT, 'public/game.html'), path.join(ROOT, 'public/js/*.js')],
    theme: GAME_TAILWIND_THEME
  }), readableFontSizes]).process('@tailwind base;\n@tailwind components;\n@tailwind utilities;\n', { from: undefined });
  // Compactado: o estilo entra na primeira tela e o teto dela não muda.
  const small = await transform(result.css, { loader: 'css', minify: true, target: 'safari15', legalComments: 'none' });
  return '/* Gerado por scripts/build-game-assets.mjs. Não edite à mão. */\n' + small.code;
}

/**
 * Os ícones Lucide que as telas usam, com o mesmo `lucide.createIcons()` da biblioteca. A biblioteca inteira tem 1.700
 * ícones e entrava na abertura do jogo. Vale o nome escrito inteiro: `data-lucide="nome"` ou `icon: 'nome'`.
 * @returns {Promise<string>}
 */
async function buildIcons() {
  const jsDir = path.join(ROOT, 'public/js');
  const code = [path.join(ROOT, 'public/game.html'), ...fs.readdirSync(jsDir).filter(f => f.endsWith('.js') && !f.startsWith('00-')).map(f => path.join(jsDir, f))]
    .map(f => fs.readFileSync(f, 'utf8')).join('\n');
  const names = [...new Set([...code.matchAll(/data-lucide="([a-z0-9-]+)"|\bicon: *'([a-z0-9-]+)'/g)].map(m => m[1] || m[2]))].sort();
  const varOf = (name) => name.replace(/(^|-)([a-z0-9])/g, (_, _dash, c) => c.toUpperCase());
  const all = require('lucide').icons;
  const missing = names.filter(n => !all[varOf(n)]);
  if (missing.length) throw new Error('ícones que não existem no Lucide: ' + missing.join(', '));
  const list = names.map(varOf).join(', ');
  const out = await build({
    stdin: { contents: `import { createIcons, ${list} } from 'lucide';\nconst icons = { ${list} };\nwindow.lucide = { icons, createIcons: (options) => createIcons({ icons, ...options }) };`, resolveDir: ROOT },
    bundle: true, minify: true, format: 'iife', target: 'safari15', write: false, legalComments: 'none'
  });
  return '/* Gerado por scripts/build-game-assets.mjs: só os ícones Lucide que o jogo usa. Não edite à mão. */\n' + out.outputFiles[0].text;
}

/** @returns {Map<string, Buffer>} caminho dentro de public/ e conteúdo de cada arquivo */
async function buildAssets() {
  const out = new Map();
  out.set('css/tailwind.css', Buffer.from(await buildTailwindCss()));

  const faces = ['/* Gerado por scripts/build-game-assets.mjs. Não edite à mão. */'];
  const licenses = ['# Licenças do que vai junto com o jogo', ''];
  for (const font of FONTS) {
    const dir = fontDir(font);
    const ranges = JSON.parse(fs.readFileSync(path.join(dir, 'unicode.json'), 'utf8'));
    for (const subset of SUBSETS) {
      const file = font.file.replace('{subset}', subset) + '.woff2';
      out.set('fonts/' + file, fs.readFileSync(path.join(dir, 'files', file)));
      faces.push(`@font-face {
  font-family: '${font.family}';
  font-style: ${font.style};
  font-display: swap;
  font-weight: ${font.weight};
  src: url('../fonts/${file}') format('woff2');
  unicode-range: ${ranges[subset]};
}`);
    }
  }
  out.set('css/fonts.css', Buffer.from(faces.join('\n') + '\n'));

  for (const font of new Map(FONTS.map(f => [f.pkg, f])).values()) {
    licenses.push('## Letra ' + font.pkg, '', fs.readFileSync(path.join(fontDir(font), 'LICENSE'), 'utf8').trim(), '');
  }
  const lucide = packageDir('lucide');
  licenses.push('## Ícones Lucide', '', fs.readFileSync(path.join(lucide, 'LICENSE'), 'utf8').trim(), '');
  out.set('vendor/lucide.min.js', Buffer.from(await buildIcons()));
  out.set('vendor/LICENCAS.md', Buffer.from(licenses.join('\n')));
  return out;
}

const check = process.argv.includes('--check');
const stale = [];
for (const [name, content] of await buildAssets()) {
  const file = path.join(ROOT, 'public', name);
  if (fs.existsSync(file) && fs.readFileSync(file).equals(content)) continue;
  stale.push(name);
  if (check) continue;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
if (check && stale.length) {
  console.error('Velhos em public/: ' + stale.join(', ') + '. Rode: node scripts/build-game-assets.mjs');
  process.exit(1);
}
console.log(check ? 'OK: public/css, public/fonts e public/vendor em dia.' : `OK: ${stale.length} arquivo(s) gravado(s).`);
