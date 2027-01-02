#!/usr/bin/env node
// Tela única (ADR 0044): casca de 100dvh no celular em pé e a folha que sobe de baixo, com "Mais desta cena" como primeiro uso.
// TU_ONLY=ID[,ID] roda só esses testes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const ONLY = (process.env.TU_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { await fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e); }
}

const { page, close } = await openRealBrowser();
const pause = (ms) => new Promise(ok => setTimeout(ok, ms));
const look = () => page.eval(`(() => { const f = document.getElementById('jogar-mais'); const p = f.querySelector('.uvp-sheet-panel').getBoundingClientRect();
  return { open: f.open, dialogs: _uvpDialogs.length, focus: document.activeElement.id || document.activeElement.className, top: p.top, bottom: p.bottom, y: Math.round(scrollY), high: innerHeight, page: document.documentElement.scrollHeight }; })()`);
const closed = async (why) => { await pause(150); const o = await look(); assert.deepEqual([o.open, o.dialogs], [false, 0], why); return o; };
/** Abre pela dobra, como o jogador. */
const openSheet = async () => {
  await page.eval(`(document.getElementById('jogar-mais-abrir').scrollIntoView({ block: 'center', behavior: 'instant' }), document.getElementById('jogar-mais-abrir').focus({ preventScroll: true }), document.getElementById('jogar-mais-abrir').click())`);
  await pause(400);
  const o = await look();
  assert.deepEqual([o.open, o.dialogs], [true, 1], 'a folha abriu como uma janela');
  return o;
};
const mouse = (type, x, y) => page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
const tap = async (x, y) => { await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); };
const drag = async (dy) => {
  const at = await page.eval(`(() => { const r = document.querySelector('.uvp-sheet-grip').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await mouse('mousePressed', at.x, at.y);
  for (let i = 1; i <= 5; i++) await mouse('mouseMoved', at.x, at.y + (dy * i) / 5);
  await mouse('mouseReleased', at.x, at.y + dy);
};

try {
  await page.size(390, 844, true);
  await page.openGame();
  await page.eval(`window.UVP_PACOTES.pedir('mundo')`);
  await page.eval(`${ARCS_DRIVER}; H.start('tela-unica', { crew: ['combatente', 'navegador', 'medico'] }); H.scene(); H.scene(); renderAll(); jumpToTab('jogar'); 1`);
  await pause(500);

  await t('TU-01 abre por cima do rodapé e dos avisos, cabe na tela e a página não cresce; partida e save ficam iguais', async () => {
    const snap = () => page.eval(`JSON.stringify(state) + JSON.stringify({ ...localStorage })`);
    const before = await snap();
    const shut = await look();
    const o = await openSheet();
    assert.ok(o.top >= 40 && Math.round(o.bottom) === o.high, JSON.stringify(o));
    assert.equal(o.page, shut.page, 'a folha não empurra a página');
    assert.equal(o.focus, 'uvp-sheet-grip', 'o foco começa na alça');
    assert.equal(await page.eval(`Boolean(document.elementFromPoint(innerWidth / 2, innerHeight - 20).closest('.uvp-sheet'))`), true, 'o rodapé fica por baixo');
    const layers = await page.eval(`(() => {
      const f = document.getElementById('jogar-mais');
      const s = f.querySelector('[data-sheet]');
      const p = f.querySelector('.uvp-sheet-panel');
      return {
        mainZ: Number(getComputedStyle(document.querySelector('main')).zIndex) || 0,
        dockZ: Number(getComputedStyle(document.getElementById('mob-thumb-bar')).zIndex) || 0,
        toastZ: Number(getComputedStyle(document.getElementById('toast-box')).zIndex) || 0,
        noFold: f.dataset.noFold === '1' && s.dataset.noFold === '1' && p.dataset.noFold === '1',
        hasCard: f.classList.contains('card') || s.classList.contains('card') || p.classList.contains('card')
      };
    })()`);
    assert.ok(layers.mainZ > layers.dockZ && layers.mainZ > layers.toastZ, 'folha aberta acima do rodapé e dos avisos: ' + JSON.stringify(layers));
    assert.equal(layers.noFold, true, 'folha marcada com data-no-fold');
    assert.equal(layers.hasCard, false, 'folha não usa .card');
    await page.press('Escape', 'Escape', 27);
    const end = await closed('Esc fecha');
    assert.deepEqual([end.focus, end.y], ['jogar-mais-abrir', o.y], 'foco e rolagem voltam');
    assert.equal(await snap(), before);
  });

  await t('TU-02 toque fora, toque na alça e arrasto para baixo fecham; arrasto curto devolve a folha', async () => {
    await openSheet(); await tap(195, 15); await closed('toque fora');
    await openSheet(); await page.eval(`document.querySelector('.uvp-sheet-grip').click()`); await closed('toque na alça');
    await openSheet(); await drag(40); await pause(220);
    assert.equal((await look()).open, true, 'arrasto curto não fecha');
    await drag(160); await closed('arrasto longo');
  });

  await t('TU-03 o redesenho mantém a mesma janela; cena nova, troca de aba e aparelho virado fecham', async () => {
    await openSheet();
    await page.eval(`(renderJogar(), 1)`); await pause(200);
    assert.deepEqual(await page.eval(`[_uvpDialogs.length, _uvpDialogs[0].el.isConnected, document.getElementById('jogar-mais').open]`), [1, true, true]);
    await page.press('Escape', 'Escape', 27); await closed('Esc depois do redesenho');
    await openSheet();
    assert.equal(await page.eval(`advanceScene('Teste', 'Rui Maré age.', {}).ok`), true); await closed('cena nova');
    await openSheet();
    await page.eval(`(jumpToTab('mundo'), 1)`); await closed('troca de aba');
    await page.eval(`(jumpToTab('jogar'), 1)`); await pause(400);
    await openSheet(); await page.size(844, 390, true); await closed('aparelho virado');
  });

  await t('TU-04 deitado (mesmo até 640 px) e na tela larga continua dobra no lugar, sem alça e sem janela', async () => {
    for (const [w, h] of [[640, 360], [844, 390], [1440, 900]]) {
      await page.size(w, h, w < 1000);
      await page.eval(`(document.getElementById('jogar-mais').open = true, 1)`); await pause(200);
      assert.deepEqual(await page.eval(`[_uvpDialogs.length, getComputedStyle(document.querySelector('.uvp-sheet')).position, getComputedStyle(document.querySelector('.uvp-sheet-head')).display]`), [0, 'static', 'none'], w + 'x' + h);
      await page.eval(`(document.getElementById('jogar-mais').open = false, 1)`); await pause(100);
    }
  });

  await t('TU-05 o conteúdo termina acima do rodapé e quem rola é a página', async () => {
    await page.size(390, 844, true);
    for (const tab of ['jogar', 'mundo', 'tripulacao', 'campanha', 'poderes']) {
      await page.eval(`(jumpToTab('${tab}'), 1)`); await pause(500);
      const o = await page.eval(`(() => { window.scrollTo({ top: 1e6, behavior: 'instant' }); const bar = document.getElementById('mob-thumb-bar').getBoundingClientRect(); const main = document.querySelector('main').getBoundingClientRect(); return { end: main.bottom, bar: bar.top, wide: document.documentElement.scrollWidth, scroller: document.scrollingElement === document.documentElement }; })()`);
      assert.ok(o.end <= o.bar + 1 && o.wide <= 390 && o.scroller, tab + ' ' + JSON.stringify(o));
    }
  });

  await t('TU-06 a folha espera o mundo chegar como o resto da tela: só fechar funciona antes dele', () => {
    const boot = fs.readFileSync('public/js/10-app-bootstrap.js', 'utf8');
    assert.match(boot, /\[aria-modal="true"\]:not\(\[data-sheet\]\)/);
    assert.match(boot, /\.uvp-sheet-head/);
  });

  await t('TU-07 abrir logo após trocar de aba espera a animação transform (0,28 s) e fixa na viewport', async () => {
    await page.size(390, 844, true);
    await page.eval(`(jumpToTab('mundo'), 1)`); await pause(100);
    await page.eval(`(jumpToTab('jogar'), document.getElementById('jogar-mais-abrir').click(), 1)`);
    await pause(450);
    const o = await look();
    assert.deepEqual([o.open, o.dialogs], [true, 1], 'abriu depois da animação da aba');
    assert.ok(o.top >= 40 && Math.round(o.bottom) === o.high, 'fixada na viewport: ' + JSON.stringify(o));
    await page.press('Escape', 'Escape', 27);
    await closed('Esc fecha após abertura pós-animação');
  });
  assert.deepEqual(page.exceptions, [], 'nenhum erro na página');
} finally { await close(); }

console.log(`[test-tela-unica] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
