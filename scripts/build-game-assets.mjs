/**
 * Gera os arquivos que deixam o jogo abrir sem internet: estilo (Tailwind), letras e ícones.
 *
 *   node scripts/build-game-assets.mjs          grava public/css, public/fonts e public/vendor
 *   node scripts/build-game-assets.mjs --check  não grava; falha se algum arquivo estiver velho
 *
 * Rode sempre que uma tela ganhar uma classe nova do Tailwind. O Tailwind lê o texto dos
 * arquivos: classe montada em pedaços (`bg-${cor}-500`) não é vista; escreva-a inteira.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { GAME_TAILWIND_THEME } from './lib/game-tailwind-theme.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

/** Pastas dos pacotes de letra: arquivo de origem em `files/`, nome da família e faixa de pesos. */
const FONTS = [
  { pkg: 'cinzel', family: 'Cinzel', file: 'cinzel-{subset}-wght-normal', style: 'normal', weight: '400 900' },
  { pkg: 'inter', family: 'Inter', file: 'inter-{subset}-wght-normal', style: 'normal', weight: '100 900' },
  { pkg: 'source-serif-4', family: 'Source Serif 4', file: 'source-serif-4-{subset}-opsz-normal', style: 'normal', weight: '200 900' },
  { pkg: 'source-serif-4', family: 'Source Serif 4', file: 'source-serif-4-{subset}-opsz-italic', style: 'italic', weight: '200 900' }
];
const SUBSETS = ['latin-ext', 'latin'];

function packageDir(name) {
  return path.join(ROOT, 'node_modules', ...name.split('/'));
}

/** @returns {Promise<string>} o CSS só com as classes que a página e os módulos usam */
async function buildTailwindCss() {
  const tailwind = require('tailwindcss-v3');
  const postcss = createRequire(require.resolve('tailwindcss-v3'))('postcss');
  const result = await postcss([tailwind({
    content: [path.join(ROOT, 'public/game.html'), path.join(ROOT, 'public/js/*.js')],
    theme: GAME_TAILWIND_THEME
  })]).process('@tailwind base;\n@tailwind components;\n@tailwind utilities;\n', { from: undefined });
  return '/* Gerado por scripts/build-game-assets.mjs. Não edite à mão. */\n' + result.css;
}

/** @returns {Map<string, Buffer>} caminho dentro de public/ e conteúdo de cada arquivo */
async function buildAssets() {
  const out = new Map();
  out.set('css/tailwind.css', Buffer.from(await buildTailwindCss()));

  const faces = ['/* Gerado por scripts/build-game-assets.mjs. Não edite à mão. */'];
  const licenses = ['# Licenças do que vai junto com o jogo', ''];
  for (const font of FONTS) {
    const dir = packageDir('@fontsource-variable/' + font.pkg);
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

  for (const pkg of new Set(FONTS.map(f => f.pkg))) {
    licenses.push('## Letra ' + pkg, '', fs.readFileSync(path.join(packageDir('@fontsource-variable/' + pkg), 'LICENSE'), 'utf8').trim(), '');
  }
  const lucide = packageDir('lucide');
  licenses.push('## Ícones Lucide', '', fs.readFileSync(path.join(lucide, 'LICENSE'), 'utf8').trim(), '');
  const icons = fs.readFileSync(path.join(lucide, 'dist/umd/lucide.min.js'), 'utf8').replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '\n');
  out.set('vendor/lucide.min.js', Buffer.from(icons));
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
