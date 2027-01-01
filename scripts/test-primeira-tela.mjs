#!/usr/bin/env node
// Primeira tela leve (ADR 0015): o que o jogo baixa para abrir tem teto, o resto do códex chega
// depois ou só quando uma tela pede, e nada muda na partida por causa disso.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';
import { openRealBrowser } from './lib/real-browser.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const PACKS = ['mundo', 'jutsus', 'lore', 'textos'];
let pass = 0, total = 0;
async function t(name, fn) {
  total++;
  try { await fn(); pass++; console.log('PASS: ' + name); }
  catch (e) { console.log('FAIL: ' + name + '\n  -> ' + (e && e.stack || e)); process.exitCode = 1; }
}

const html = read('public/game.html');
const files = [...html.matchAll(/<(?:script[^>]*\ssrc|link[^>]*rel="stylesheet"[^>]*\shref)="([^"]+)"/g)].map(m => m[1].split('?')[0]);

await t('LEVE-01 a página do jogo não cita nenhum pacote do códex', () => {
  assert.ok(files.length >= 16, 'a leitura da página achou poucos arquivos: ' + files.length);
  assert.deepEqual(files.filter(f => f.includes('/codex/')), []);
});

await t('LEVE-02 a primeira tela cabe no teto de tamanho', () => {
  const bodies = [Buffer.from(html), ...files.map(f => fs.readFileSync(path.join(ROOT, 'public', f)))];
  const raw = bodies.reduce((n, b) => n + b.length, 0);
  const net = bodies.reduce((n, b) => n + brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length, 0);
  console.log(`      página, estilos e código: ${(raw / 1e6).toFixed(2)} MB, ${(net / 1e6).toFixed(2)} MB comprimidos (antes de tirar espaços e comentários do código)`);
  assert.ok(raw < 5.6e6, `a abertura voltou a crescer: ${raw} bytes`);
  assert.ok(net < 1.45e6, `a abertura voltou a crescer na rede: ${net} bytes`);
});

await t('LEVE-03 pacote de outra versão do códex é recusado e não altera nenhuma ficha', () => {
  const sb = { console };
  sb.window = sb;
  vm.createContext(sb);
  const src01 = read('public/js/01-state-and-world-catalogs.js');
  vm.runInContext(read('public/js/00-codex-dados.js'), sb);
  vm.runInContext('window.UVP_CODEX_MUNDO = { hash: "outra", campos: { ALL_ISLANDS: { economy: ["trocado"] } } };', sb);
  const body = src01.slice(src01.indexOf('const UVP_PACOTES = '), src01.indexOf('if (typeof window !== \'undefined\') window.UVP_PACOTES'));
  vm.runInContext(body + '\nwindow.P = UVP_PACOTES;', sb);
  assert.equal(sb.P.pronto('mundo'), false);
  assert.equal(sb.P.juntar('mundo'), false);
  assert.equal(vm.runInContext('UVP_CODEX_DADOS.colecoes.ALL_ISLANDS[0].economy', sb), '');
});

const { page, close } = await openRealBrowser();
try {
  await page.send('Network.enable');
  await page.size(390, 844, true);
  // Sorteio e hora parados: duas aberturas só podem diferir pelo que chegou da rede.
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
    let n = 7; Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
    crypto.getRandomValues = list => { list.forEach((_, i) => { list[i] = Math.random() * 4294967296; }); return list; };
    const D = Date, at = D.UTC(2026, 0, 2, 12);
    window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(at); } static now() { return at; } };
  })()` });
  const block = names => page.send('Network.setBlockedURLs', { urls: names.map(n => `*/js/codex/${n}.js*`) });
  const asked = () => page.eval(`performance.getEntriesByType('resource').map(r => /codex\\/(\\w+)\\.js/.exec(r.name)).filter(Boolean).map(m => m[1])`);
  const until = async (expr, what) => {
    for (let i = 0; i < 100; i++) { if (await page.eval(expr)) return; await new Promise(r => setTimeout(r, 50)); }
    throw new Error('não aconteceu: ' + what);
  };
  // A lista do acervo troca as silhuetas ao chegar: as duas telas só se comparam depois dela.
  const settle = () => page.eval(`new Promise(r => setTimeout(r, 400)).then(() => UVP_ILLUSTRATIONS.carregar()).then(() => 1)`);
  const shot = () => page.eval(`(() => {
    const s = JSON.parse(JSON.stringify(state)); delete s.meta.lastSavedAt;
    const seen = [...ILLUSTRATION_SUBJECTS.keys()];
    return { html: document.getElementById('tab-jogar').innerHTML, head: document.querySelector('header')?.innerText || '', state: JSON.stringify(s), art: JSON.stringify(seen) };
  })()`);
  /** A tela e o estado com o texto do mundo ainda na rede, e com ele já na página. */
  const bothWays = async () => {
    await block(['mundo']); await page.openGame(); await settle();
    assert.equal(await page.eval(`UVP_PACOTES.pronto('mundo')`), false, 'o bloqueio não funcionou');
    const early = await shot();
    await block([]);
    await page.eval(`UVP_PACOTES.pedir('mundo')`); // o texto chega com a tela já desenhada
    early.filled = (await shot()).state;
    await page.openGame(); await settle();
    assert.equal(await page.eval(`UVP_PACOTES.pronto('mundo')`), true);
    const late = await shot();
    return [early, late];
  };
  /** state.currentIsland é uma leitura do atlas, montada na hora: o save guarda só o código da ilha. */
  const withoutIsland = json => JSON.stringify({ ...JSON.parse(json), currentIsland: null });
  const START = `(() => { const r = UVP_CHARACTER_CREATION.startCampaign({ name: 'Nara', age: 20, description: 'cabelo curto', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', fruit: '' }, UVP_CHARACTER_CREATION.drawFruitOptions()); renderAll(); return r; })()`;

  await t('LEVE-04 abrir o jogo só pede o texto do mundo; jutsus, lore e textos ficam para depois', async () => {
    await page.openGame(); await page.eval('localStorage.clear()'); await page.openGame(); await settle();
    assert.deepEqual(await asked(), ['mundo']);
    assert.deepEqual(await page.eval(`${JSON.stringify(PACKS)}.map(p => UVP_PACOTES.pronto(p))`), [true, false, false, false]);
  });

  await t('LEVE-05 jogo novo: a primeira tela e o estado são os mesmos antes e depois de o texto do mundo chegar', async () => {
    const [early, late] = await bothWays();
    assert.ok(early.html.length > 500, 'primeira tela vazia');
    assert.equal(early.html, late.html);
    assert.equal(early.head, late.head);
    assert.equal(early.art, late.art);
    assert.equal(early.filled, late.state, 'chegar depois tem de dar no mesmo estado');
    assert.equal(withoutIsland(early.state), withoutIsland(late.state), 'antes do texto só a leitura da ilha atual pode estar vazia');
  });

  await t('LEVE-06 partida retomada: volta no mesmo ponto, com a mesma tela, mesmo sem o texto do mundo', async () => {
    await page.eval(START);
    await page.eval(`(advanceScene('Olhar o porto', ''), saveState(), 1)`);
    const before = await page.eval(`JSON.stringify([state.meta.name, state.worldDay, state.currentScene, state.currentIsland, state.historyLog])`);
    const [early, late] = await bothWays();
    assert.equal(early.html, late.html);
    assert.equal(early.head, late.head);
    assert.equal(early.art, late.art);
    assert.equal(early.filled, late.state, 'chegar depois tem de dar no mesmo estado');
    assert.equal(withoutIsland(early.state), withoutIsland(late.state), 'antes do texto só a leitura da ilha atual pode estar vazia');
    assert.equal(await page.eval(`JSON.stringify([state.meta.name, state.worldDay, state.currentScene, state.currentIsland, state.historyLog])`), before);
  });

  await t('LEVE-07 um toque durante a carga do mundo espera e acontece uma vez quando ele chega', async () => {
    await page.eval(`sessionStorage.setItem('__holdMundoOnce', '1')`);
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
      const append = HTMLHeadElement.prototype.appendChild;
      HTMLHeadElement.prototype.appendChild = function(node) {
        if (node instanceof HTMLScriptElement && node.src.includes('/js/codex/mundo.js') && sessionStorage.getItem('__holdMundoOnce') === '1') {
          sessionStorage.removeItem('__holdMundoOnce');
          window.__pendingMundoScript = node;
          window.__appendPendingMundo = append;
          return node;
        }
        return append.call(this, node);
      };
    })()` });
    await page.openGame(); await settle();
    await page.eval(`(window.__tocou = 0, window.__alvo = document.createElement('button'), __alvo.textContent = 'x', __alvo.addEventListener('click', () => __tocou++), document.body.appendChild(__alvo), 1)`);
    await page.eval(`(__alvo.click(), __alvo.click(), 1)`);
    await until(`/Abrindo o mundo/.test(document.body.innerText)`, 'aviso de carga do mundo');
    assert.equal(await page.eval('__tocou'), 0);
    await block([]);
    await page.eval(`window.__appendPendingMundo.call(document.head, window.__pendingMundoScript)`);
    await until(`UVP_PACOTES.pronto('mundo') && __tocou === 1`, 'o único toque guardado após a carga');
    await settle();
    assert.equal(await page.eval('__tocou'), 1);
    await page.eval(`(__alvo.click(), 1)`);
    assert.equal(await page.eval('__tocou'), 2, 'depois que o mundo chega o toque é imediato');
  });

  await t('LEVE-08 cada tela pede só o pacote dela, e abre inteira quando ele chega', async () => {
    await page.openGame(); await settle();
    await page.eval(`(jumpToTab('mundo'), jumpToTab('tripulacao'), jumpToTab('missoes'), jumpToTab('local'), 1)`);
    await settle();
    assert.deepEqual((await asked()).sort(), ['mundo', 'tecnicas_haki'], 'mapa, bando, missões e local só pedem o mundo e as técnicas da cultura do capitão');
    await page.eval(`(jumpToTab('dossie'), 1)`);
    await until(`UVP_PACOTES.pronto('lore')`, 'lore no Dossiê');
    assert.ok(!(await asked()).includes('jutsus'));
    await page.eval(`(jumpToTab('poderes'), 1)`);
    await until(`UVP_PACOTES.pronto('jutsus') && document.querySelector('#tab-poderes [data-pwr-tab]')`, 'Poderes aberto');
    await page.eval(`(jumpToTab('codex'), 1)`);
    await until(`document.querySelector('#tab-codex [data-hub-cat], #tab-codex [data-hub-jump]')`, 'Enciclopédia aberta');
    assert.equal(new Set(await asked()).size, (await asked()).length, 'nenhum pacote baixa duas vezes');
  });

  await t('LEVE-09 sem rede, a tela que precisa do pacote explica e o botão tenta de novo', async () => {
    await block(['jutsus']); await page.openGame(); await settle();
    await page.eval(`(jumpToTab('poderes'), 1)`);
    await until(`document.querySelector('#tab-poderes [data-tab-retry]')`, 'botão de tentar de novo');
    await block([]);
    await page.eval(`(document.querySelector('#tab-poderes [data-tab-retry]').click(), 1)`);
    await until(`document.querySelector('#tab-poderes [data-pwr-tab]')`, 'Poderes depois de tentar de novo');
  });

  await t('LEVE-11 falha do mundo libera controles utilitários e cliques dentro de modais abertos', async () => {
    await block(['mundo']); await page.openGame(); await settle();
    await until(`/não chegou/.test(document.body.innerText)`, 'aviso não bloqueante do mundo indisponível');
    const clicks = await page.eval(`(() => {
      const results = {};
      const click = selector => {
        const el = document.querySelector(selector);
        if (!el) throw new Error('controle ausente: ' + selector);
        let reached = false;
        el.addEventListener('click', () => { reached = true; }, { once: true });
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        const accepted = el.dispatchEvent(event);
        return { reached, accepted, prevented: event.defaultPrevented };
      };
      const gameControl = document.createElement('button');
      gameControl.id = 'test-failed-world-game-control';
      document.body.appendChild(gameControl);
      results.gameControl = click('#test-failed-world-game-control');
      results.options = click('#btn-options');
      results.modalContent = (() => {
        const control = document.createElement('button');
        control.id = 'test-open-modal-control';
        document.getElementById('modal-body').appendChild(control);
        return click('#test-open-modal-control');
      })();
      results.modalClose = click('#modal-close');
      results.audit = click('#btn-audit-top');
      if (!document.getElementById('modal-overlay').classList.contains('hidden')) click('#modal-close');
      results.quickFinder = click('#btn-top-qf');
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      results.sound = click('.uvp-sound-btn');
      results.importFile = click('#import-json-file');
      return results;
    })()`);
    for (const [name, result] of Object.entries(clicks)) {
      assert.deepEqual(result, { reached: true, accepted: true, prevented: false }, `${name} deve receber o clique`);
    }
  });

  await t('LEVE-10 nenhuma exceção na página em todo o percurso', () => assert.deepEqual(page.exceptions, []));
} finally { close(); }
console.log(`[test-primeira-tela] ${pass}/${total}`);
