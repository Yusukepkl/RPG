// Monta a pasta do jogo para o PlayDrop: npx vite build && node scripts/build-playdrop.mjs
// Lá o jogo mora dentro de uma pasta e num quadro que não rola: os endereços ficam relativos
// e o <body> passa a ser quem rola.
import fs from 'node:fs';
import path from 'node:path';

const FROM = 'dist';
const OUT = 'dist-playdrop';
const read = file => fs.readFileSync(path.join(FROM, file), 'utf8');

const scrollFix = `<style id="host-scroll-fix">html{height:100%;overflow:hidden}body{height:100%;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain}</style>
<script id="host-scroll-shim">(function () {
  var body = function () { return document.body; };
  var top = { configurable: true, get: function () { return body() ? body().scrollTop : 0; } };
  Object.defineProperty(window, 'scrollY', top);
  Object.defineProperty(window, 'pageYOffset', top);
  var pass = function (name) { return function (a, b) {
    if (!body()) return;
    if (a && typeof a === 'object') body()[name](a); else body()[name](a || 0, b || 0);
  }; };
  window.scrollTo = window.scroll = pass('scrollTo');
  window.scrollBy = pass('scrollBy');
  document.addEventListener('DOMContentLoaded', function () {
    body().addEventListener('scroll', function () { window.dispatchEvent(new Event('scroll')); }, { passive: true });
  });
})();</script>
`;

/** Troca que precisa acontecer: se o texto sumiu do jogo, a montagem para em vez de sair quebrada. */
function swap(text, from, to) {
  if (!text.includes(from)) throw new Error('não achei no jogo: ' + from);
  return text.replaceAll(from, () => to);
}

fs.rmSync(OUT, { recursive: true, force: true });
for (const dir of ['js', 'css', 'fonts', 'vendor', 'assets/img']) {
  fs.cpSync(path.join(FROM, dir), path.join(OUT, dir), { recursive: true, filter: src => path.basename(src) !== 'fichas' });
}
const html = read('game.html').replace(/(src|href)="\/(?=(?:js|css|vendor)\/)/g, '$1="./');
fs.writeFileSync(path.join(OUT, 'index.html'), swap(html, '</head>', scrollFix + '</head>'));
fs.writeFileSync(path.join(OUT, 'js/14-illustrations.js'), swap(read('js/14-illustrations.js'), "'/assets/img/indice.json'", "'./assets/img/indice.json'"));
fs.writeFileSync(path.join(OUT, 'assets/img/indice.json'), read('assets/img/indice.json').replaceAll('"src":"/', '"src":"./'));

const files = fs.readdirSync(OUT, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name));
for (const file of files.filter(f => /\.(html|js|json|css)$/.test(f))) {
  const text = fs.readFileSync(file, 'utf8');
  if (/(src|href)="\/(?!\/)/.test(text) && file.endsWith('.html')) throw new Error('endereço fora da pasta em ' + file);
  if (/AIza[0-9A-Za-z\-_]{20,}/.test(text)) throw new Error('parece haver uma chave do Google em ' + file);
}
console.log(`OK: ${OUT}, ${files.length} arquivos, ${Math.round(files.reduce((n, f) => n + fs.statSync(f).size, 0) / 1024)} KB`);
