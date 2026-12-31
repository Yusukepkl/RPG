// Verificação das telas: abre o jogo montado (dist) no WebKit em 390x844, passa por toda tela e sub-tela,
// tira foto de cada uma e procura no texto visível nomes antigos (lotes de _renomes), nomes de obra e termos de mares.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { webkit } from 'playwright';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

const ROOT = path.resolve('dist');
const OUT = path.resolve('verificacao');
fs.mkdirSync(OUT, { recursive: true });
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(ROOT, u === '/' ? 'game.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(r => server.listen(0, r));
const base = 'http://127.0.0.1:' + server.address().port;

// Nomes antigos de todos os lotes (o lote-10 antigo vem do histórico, salvo em verificacao-lote10-antigo.json).
const antigos = new Map();
const dirR = 'docs/lore/codex/_renomes';
const arqs = fs.readdirSync(dirR).filter(f => /^lote-\d+\.json$/.test(f)).map(f => path.join(dirR, f));
if (fs.existsSync('verificacao-lote10-antigo.json')) arqs.push('verificacao-lote10-antigo.json');
for (const a of arqs) {
  const d = JSON.parse(fs.readFileSync(a, 'utf8'));
  for (const [id, v] of Object.entries(d.nomes || {})) {
    if (!v || v.manter) continue;
    for (const n of [v.antigo, ...(v.trocar || [])]) if (n && n.length >= 4 && n !== v.nome) antigos.set(n, { id, novo: v.nome, lote: path.basename(a) });
  }
}
const OBRAS = /\b(One Piece|Dragon Ball|Naruto|Bleach|Jujutsu Kaisen|Hunter x Hunter|Demon Slayer|Kimetsu no Yaiba|Fullmetal Alchemist|X-Men|Marvel|Black Clover|Detective Conan|League of Legends|Legends of Runeterra|Arcane|Berserk|Batman|Fandom|wiki)\b/gi;
const MARES = /\b(North Blue|East Blue|West Blue|South Blue|Grand Line|Red Line|Calm Belt|Novo Mundo|Paraíso|Marineford|Mary Geoise|Impel Down|Enies Lobby|Shichibukai|Yonkou|Yonko|Akuma no Mi|Log Pose|Eternal Pose|Den Den Mushi|Sea King|Rei dos Mares|Ilhas do Céu|Homens-Peixe|Ilha dos Homens-Peixe|Skypiea|Wano|Alabasta|Water 7|Sabaody|Dressrosa|Zou|Punk Hazard|Whole Cake|Thriller Bark|Amazon Lily)\b/g;

const browser = await webkit.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const erros = [];
page.on('pageerror', e => erros.push(String(e && e.message || e)));
page.on('console', m => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
await page.goto(base + '/game.html', { waitUntil: 'load' });
await page.waitForFunction(() => window.UVP_CHARACTER_CREATION && document.querySelector('#tab-jogar *'), null, { timeout: 30000 });

const telas = [];
let n = 0;
async function foto(nome) {
  n++;
  const arq = String(n).padStart(3, '0') + '-' + nome.replace(/[^a-z0-9]+/gi, '-').slice(0, 60) + '.png';
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, arq), fullPage: true });
  const texto = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('body *')].filter(e => e.children.length === 0 && e.offsetParent !== null && e.textContent.trim());
    return [...new Set(vis.map(e => e.textContent.trim().replace(/\s+/g, ' ')))].join('\n');
  });
  const achados = [];
  for (const m of texto.matchAll(OBRAS)) achados.push({ tipo: 'obra', termo: m[0] });
  for (const m of texto.matchAll(MARES)) achados.push({ tipo: 'mar/lugar de obra', termo: m[0] });
  for (const [velho, info] of antigos) { const re = new RegExp('(^|[^\\p{L}])' + velho.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'u'); if (re.test(texto)) achados.push({ tipo: 'nome antigo', termo: velho, ...info }); }
  telas.push({ arq, nome, achados, texto: texto.slice(0, 6000) });
}

// 1) Abertura e criação (antes de começar)
await foto('abertura');
for (let i = 0; i < 4; i++) {
  const ok = await page.evaluate(() => { const b = document.getElementById('btn-step-next'); if (b && b.offsetParent) { b.click(); return true; } return false; });
  await foto('criacao-passo-' + (i + 2));
  if (!ok) break;
}

// 2) Campanha pronta (arco 1 fechado, navio e 3 tripulantes) para ver as telas do jogo
await page.evaluate(ARCS_DRIVER);
await page.evaluate(() => { H.start(12345); if (typeof refreshAllPanels === 'function') refreshAllPanels(); });
await page.waitForTimeout(1500);
const tabs = await page.evaluate(() => [...document.querySelectorAll('.tab-btn')].map(b => b.dataset.tab));
const doca = await page.evaluate(() => [...document.querySelectorAll('#mob-thumb-bar button')].map((b, i) => i + ':' + (b.textContent.trim() || b.getAttribute('aria-label') || '')));
for (let i = 0; i < doca.length; i++) {
  await page.evaluate(i => { const b = document.querySelectorAll('#mob-thumb-bar button')[i]; if (b) b.click(); }, i);
  await foto('rodape-' + doca[i]);
}
for (const t of tabs) {
  await page.evaluate(t => { _uvpActivateTab(t); window.scrollTo(0, 0); }, t);
  await foto('aba-' + t);
  const subs = await page.evaluate(t => [...document.querySelectorAll('#tab-' + t + ' .uvp-subnav-btn')].map(b => b.textContent.trim()), t);
  for (let s = 0; s < subs.length; s++) {
    await page.evaluate(([t, s]) => { const b = document.querySelectorAll('#tab-' + t + ' .uvp-subnav-btn')[s]; if (b) { b.click(); window.scrollTo(0, 0); } }, [t, s]);
    await foto('aba-' + t + '-' + subs[s]);
  }
}
await browser.close();
server.close();

const resumo = { erros, telas: telas.map(t => ({ arq: t.arq, nome: t.nome, achados: t.achados })), doca, tabs };
fs.writeFileSync(path.join(OUT, 'relatorio.json'), JSON.stringify(resumo, null, 1));
fs.writeFileSync(path.join(OUT, 'textos.json'), JSON.stringify(telas.map(t => ({ arq: t.arq, texto: t.texto })), null, 1));
const cont = {};
for (const t of telas) for (const a of t.achados) { const k = a.tipo + ': ' + a.termo; cont[k] = (cont[k] || 0) + 1; }
console.log('telas', telas.length, 'erros', erros.length);
console.log(Object.entries(cont).sort((a, b) => b[1] - a[1]).map(([k, v]) => v + 'x ' + k).join('\n'));
