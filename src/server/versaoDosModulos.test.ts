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
  fs.writeFileSync(path.join(dir, 'js', '02-a.js'), 'const DEAL_RULES=1;');
  fs.writeFileSync(path.join(dir, 'js', '11-b.js'), 'DEAL_RULES;');
  fs.writeFileSync(path.join(dir, 'css', 'x.css'), 'a{}');
  fs.writeFileSync(path.join(dir, 'game.html'), '<link rel="stylesheet" href="/css/x.css"><script src="/vendor/l.js"></script><script src="/js/02-a.js"></script><script src="/js/11-b.js"></script><script src="/js/falta.js"></script>');
  assert.equal(versionGameAssets(dir), 3);
  const html = fs.readFileSync(path.join(dir, 'game.html'), 'utf8');
  assert.ok(html.includes(`/js/02-a.js?v=${hash('const DEAL_RULES=1;')}"`));
  assert.ok(html.includes(`/js/11-b.js?v=${hash('DEAL_RULES;')}"`));
  assert.ok(html.includes(`/css/x.css?v=${hash('a{}')}"`));
  assert.ok(html.includes('src="/vendor/l.js"'), 'fora de /js e /css fica como está');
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
