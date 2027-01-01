import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { versionGameAssets } from './minifyGame';

const hash = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 10);

test('VM-01 cada módulo da página ganha a versão do próprio conteúdo', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uvp-versao-'));
  fs.mkdirSync(path.join(dir, 'js'));
  fs.mkdirSync(path.join(dir, 'css'));
  fs.mkdirSync(path.join(dir, 'vendor'));
  fs.writeFileSync(path.join(dir, 'js', '02-a.js'), 'const DEAL_RULES=1;');
  fs.writeFileSync(path.join(dir, 'js', '11-b.js'), 'DEAL_RULES;');
  fs.writeFileSync(path.join(dir, 'css', 'x.css'), 'a{}');
  fs.writeFileSync(path.join(dir, 'vendor', 'lucide.min.js'), 'lucide()');
  fs.writeFileSync(path.join(dir, 'game.html'), '<link rel="stylesheet" href="/css/x.css"><script src="/vendor/l.js"></script><script src="/vendor/lucide.min.js"></script><script src="/js/02-a.js"></script><script src="/js/11-b.js?v=previous"></script><script src="/js/falta.js"></script>');
  assert.equal(versionGameAssets(dir), 3);
  const html = fs.readFileSync(path.join(dir, 'game.html'), 'utf8');
  assert.ok(html.includes(`/js/02-a.js?v=${hash('const DEAL_RULES=1;')}"`));
  assert.ok(html.includes('/js/11-b.js?v=previous'), 'asset que já tem versão não ganha outro parâmetro');
  assert.ok(html.includes(`/css/x.css?v=${hash('a{}')}"`));
  assert.ok(html.includes('src="/vendor/l.js"'), 'fora de /js e /css fica como está');
  assert.ok(html.includes(`/vendor/lucide.min.js?v=${hash('lucide()')}"`));
  assert.ok(html.includes('src="/js/falta.js"'), 'arquivo que não existe fica como está');
  fs.writeFileSync(path.join(dir, 'js', '02-a.js'), 'const DEAL_RULES=2;');
  fs.writeFileSync(path.join(dir, 'game.html'), '<script src="/js/02-a.js"></script>');
  versionGameAssets(dir);
  assert.ok(fs.readFileSync(path.join(dir, 'game.html'), 'utf8').includes(`?v=${hash('const DEAL_RULES=2;')}`), 'conteúdo novo, versão nova');
});

test('VM-02 o jogo montado (dist) traz todo módulo com a versão certa', { skip: !fs.existsSync(path.join('dist', 'game.html')) && 'sem dist (rode npx vite build)' }, () => {
  const html = fs.readFileSync(path.join('dist', 'game.html'), 'utf8');
  const refs = [...html.matchAll(/(?:<script[^>]*\ssrc|<link[^>]*\shref)="(\/(?:js|css)\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(refs.length >= 16, 'poucos módulos na página: ' + refs.length);
  for (const ref of refs) {
    const [url, q] = ref.split('?');
    assert.equal(q, 'v=' + hash(fs.readFileSync(path.join('dist', url))), 'versão errada em ' + url);
  }
});

test('VM-03 a página traz a marca da publicação no lugar do marcador', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uvp-marca-'));
  fs.writeFileSync(path.join(dir, 'game.html'), '<meta name="uvp-build" content="__UVP_BUILD__">');
  const old = process.env.VERCEL_GIT_COMMIT_SHA;
  process.env.VERCEL_GIT_COMMIT_SHA = 'abcdef1234567';
  versionGameAssets(dir);
  if (old === undefined) delete process.env.VERCEL_GIT_COMMIT_SHA; else process.env.VERCEL_GIT_COMMIT_SHA = old;
  const html = fs.readFileSync(path.join(dir, 'game.html'), 'utf8');
  assert.match(html, /content="abcdef1 · \d{2}\/\d{2},? \d{2}:\d{2}"/);
});
