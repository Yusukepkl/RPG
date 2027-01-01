#!/usr/bin/env node
// Modo leitura (0.23.0, melhoria 41): letra maior na narração, a cena inteira aberta e a narração em voz a cada
// cena nova. Preferência do aparelho em 03 (UVP_A11Y.setReadingMode e readingModeOn); tela em 08; estilo em game.html.
// ML_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.ML_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e);
  }
}

await t('ML-01 a preferência começa desligada, liga, fica guardada no aparelho e desliga', () => {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, []);
  const out = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    const a = UVP_A11Y.readingModeOn();
    const on = UVP_A11Y.setReadingMode(true);
    const saved = JSON.parse(localStorage.getItem(UVP.storage.keys.prefs) || '{}').readingMode;
    const b = UVP_A11Y.readingModeOn();
    const off = UVP_A11Y.setReadingMode(false);
    return { a, on, saved, b, off, c: UVP_A11Y.readingModeOn() };
  })()`, r.sandbox)));
  assert.deepEqual(out, { a: false, on: true, saved: true, b: true, off: false, c: false });
});

await t('ML-02 no celular: o botão liga letra maior, a cena inteira e a voz uma vez por cena nova', async () => {
  const browser = await openRealBrowser();
  try {
    const { page } = browser;
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    const wait = 'await new Promise(ok => setTimeout(ok, 400));';
    const long = Array.from({ length: 7 }, (_, i) => 'Parágrafo ' + (i + 1) + ' da cena comprida, com gente no cais, barulho de corda e o cheiro de peixe que não sai da roupa.').join('\\n\\n');
    const r = await page.eval(`(async () => {
      H.start('ml-02'); H.go('GL-100');
      window.__spoken = 0; window.__stopped = 0;
      playSceneAudioQueue = () => { window.__spoken += 1; return 1; };
      stopSceneAudioQueue = () => { window.__stopped += 1; };
      advanceScene('Teste', '${long}', { silentRender: true }); renderJogar(); jumpToTab('jogar'); ${wait}
      const btn = document.getElementById('btn-modo-leitura');
      const size = () => parseFloat(getComputedStyle(document.querySelector('#cena-narracao .uvp-narration')).fontSize);
      const before = { size: size(), more: Boolean(document.querySelector('#cena-narracao .uvp-readmore')), tall: btn.getBoundingClientRect().height, pressed: btn.getAttribute('aria-pressed') };
      btn.click(); ${wait}
      const on = { size: size(), more: Boolean(document.querySelector('#cena-narracao .uvp-readmore')), pressed: document.getElementById('btn-modo-leitura').getAttribute('aria-pressed'), body: document.body.classList.contains('uvp-reading'), spoken: window.__spoken, wide: document.documentElement.scrollWidth };
      renderJogar(); ${wait}
      const same = window.__spoken;
      advanceScene('Teste', 'O capitão sobe a prancha.', { silentRender: true }); renderJogar(); ${wait}
      const next = window.__spoken;
      document.getElementById('btn-modo-leitura').click(); ${wait}
      const off = { size: size(), pressed: document.getElementById('btn-modo-leitura').getAttribute('aria-pressed'), stopped: window.__stopped, saved: UVP_A11Y.readingModeOn() };
      return { before, on, same, next, off };
    })()`);
    assert.ok(r.before.more && r.before.pressed === 'false' && r.before.tall >= 44, JSON.stringify(r.before));
    assert.ok(r.on.size >= r.before.size + 3, 'letra maior: ' + r.before.size + ' para ' + r.on.size);
    assert.ok(!r.on.more && r.on.pressed === 'true' && r.on.body && r.on.wide <= 390, JSON.stringify(r.on));
    assert.equal(r.on.spoken, 1, 'ligar já lê a cena de agora');
    assert.equal(r.same, 1, 'redesenhar a mesma cena não lê de novo');
    assert.equal(r.next, 2, 'cena nova é lida');
    assert.ok(r.off.pressed === 'false' && r.off.stopped >= 1 && !r.off.saved && r.off.size < r.on.size, JSON.stringify(r.off));
    assert.deepEqual(page.exceptions, []);
  } finally { await browser.close(); }
});

console.log(`[test-modo-leitura] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
