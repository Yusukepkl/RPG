// Abre o jogo montado (dist) no WebKit, o motor do Safari, e confere que cada nome global de cada módulo existe.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { webkit, chromium } from 'playwright';

const ROOT = path.resolve(process.argv[2] || 'dist');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(ROOT, u === '/' ? 'game.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, r));
const base = 'http://127.0.0.1:' + server.address().port;

const html = fs.readFileSync(path.join(ROOT, 'game.html'), 'utf8');
const mods = [...html.matchAll(/<script src="(\/js\/[^"?]+)/g)].map(m => m[1]);
const nomes = [];
for (const m of mods) {
  const src = fs.readFileSync(path.join('public', m), 'utf8');
  for (const x of src.matchAll(/^(?:const|let|class|function)\s+([A-Za-z_$][\w$]*)/gm)) nomes.push([m, x[1]]);
}

let falhas = 0;
for (const [nome, tipo] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await tipo.launch();
  const page = await browser.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e && e.message || e)));
  page.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
  await page.goto(base + '/game.html', { waitUntil: 'load' });
  await page.waitForTimeout(3000);
  const faltando = await page.evaluate(lista => lista.filter(([, n]) => { try { return (0, eval)('typeof ' + n) === 'undefined'; } catch (e) { return true; } }), nomes);
  console.log(`[${nome}] erros na página: ${erros.length}`);
  for (const e of erros.slice(0, 20)) console.log('   ' + e.slice(0, 300));
  console.log(`[${nome}] nomes globais faltando: ${faltando.length}`);
  for (const [m, n] of faltando.slice(0, 40)) console.log('   ' + m + ' ' + n);
  if (erros.some(e => !e.startsWith('console:')) || faltando.length) falhas++;
  await browser.close();
}
server.close();
console.log(falhas ? 'FALHOU' : 'PASS: o jogo montado abre no WebKit e no Chromium sem nome global faltando');
process.exit(falhas ? 1 : 0);
