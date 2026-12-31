#!/usr/bin/env node
// Passada das skills no app inteiro: saves que cabem em outro lugar quando o aparelho enche, cena no
// topo, teclado, letra legível, dossiê paginado e narrador que não repete a mesma frase.
// A parte REP e PER-02 roda em VM; o resto, no Chromium real com o servidor na porta 3000.
// S_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.S_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
const TABS = ['jogar', 'missoes', 'mundo', 'tripulacao', 'poderes', 'codex', 'banco', 'local', 'mecanicas', 'dossie', 'mesa'];
const start = seed => `(() => {
  const cc = UVP_CHARACTER_CREATION;
  const st = cc.startCampaign({ age: 22, description: 'Arpoador.', name: 'Rui Maré', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: '${seed}' }, cc.drawFruitOptions(() => 0.3));
  if (!st.ok) throw new Error(JSON.stringify(st));
})()`;

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

let passed = 0;
let total = 0;
const wanted = name => !ONLY.length || ONLY.some(id => name.startsWith(id));
async function t(name, fn) {
  if (!wanted(name)) return;
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 25).join('\n') : e);
  }
}

// ---------------------------------------------------------------------------
// Narrador e índice de memória (VM)
// ---------------------------------------------------------------------------

/** Joga `n` cenas com escolhas pseudoaleatórias fixas e devolve a prosa do narrador e as opções. */
const PLAY = n => `(() => {
  const out = []; let x = 7; const rnd = () => (x = (x * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < ${n}; i++) {
    const opts = state.currentScene.options; const o = opts[Math.floor(rnd() * opts.length)];
    const r = advanceScene(o.label, o.outcome, Object.assign({}, o, { silentRender: true }));
    if (!r.ok) throw new Error('cena ' + i + ': ' + r.error);
    out.push({ outcome: o.outcome, voyage: Boolean(state.currentScene.liveContext && state.currentScene.liveContext.voyageActive),
      prose: state.currentScene.paragraphs.filter(p => p.speaker === 'Narrador').map(p => p.text), options: state.currentScene.options.map(q => ({ id: q.id, label: q.label })) });
  }
  return { scenes: out, memory: Object.keys(state.narratorLines).length, last: state.meta.sceneNumber };
})()`;

for (const seed of ['skills', 'mar-2']) {
  await t(`REP-01 em 60 cenas nenhuma frase do mundo volta antes de 9 cenas (semente ${seed})`, () => {
    const sb = boot();
    run(sb, start(seed));
    const { scenes, memory } = run(sb, PLAY(60));
    const last = new Map();
    const repeated = [];
    scenes.forEach((s, i) => {
      // O resultado da ação escolhida é resposta ao jogador: repetir a ação pode repetir a frase.
      const answered = s.outcome;
      s.prose.flatMap(text => text.split(/(?<=[.!?])\s+/)).filter(f => f.length >= 25 && !answered.includes(f.replace(/^\S+ /, '')) && !answered.includes(f)).forEach(f => {
        if (last.has(f) && i - last.get(f) < 9 && i !== last.get(f)) repeated.push(`${i - last.get(f)} cenas: ${f}`);
        last.set(f, i);
      });
    });
    assert.ok(repeated.length <= 6, `repetições demais (${repeated.length}):\n${repeated.join('\n')}`);
    assert.ok(memory > 5 && memory < 400, `memória do narrador limitada (${memory})`);
  });

  await t(`REP-02 cuidar do bando varia o texto e não ocupa toda cena (semente ${seed})`, () => {
    const sb = boot();
    run(sb, start(seed));
    const { scenes } = run(sb, PLAY(60));
    const count = new Map();
    scenes.forEach(s => s.options.forEach(o => count.set(o.label, (count.get(o.label) || 0) + 1)));
    const supplies = 'Consolidar provisões, reforçar o cordame e coordenar a vigília do grupo';
    assert.ok((count.get(supplies) || 0) <= 15, `a opção de provisões saiu ${count.get(supplies)} vezes`);
    const care = new Set(scenes.flatMap(s => s.options).filter(o => /^opt-\d+-b$/.test(o.id)).map(o => o.label));
    assert.ok(care.size >= 4, `só ${care.size} textos para cuidar do bando`);
    scenes.forEach((s, i) => assert.ok(s.options.length >= 2, `cena ${i} com ${s.options.length} opção`));
  });
}

await t('REP-03 a memória do narrador entra no save, é podada e um save sem ela abre', () => {
  const sb = boot();
  run(sb, start('skills'));
  run(sb, PLAY(12));
  const r = run(sb, `(() => {
    const N = UVP_NARRATIVE_ENGINE; state.narratorLines = { velha: 1, futura: 9999 };
    const a = N.freshLine(['um', 'dois'], 100); const b = N.freshLine(['um', 'dois'], 101); const c = N.freshLine(['um', 'dois'], 102);
    const d = N.freshLine(['um', 'dois'], 102, { always: true }); const keys = Object.keys(state.narratorLines);
    delete state.narratorLines; hydrateGameState();
    return { a, b, c, d, keys, back: JSON.stringify(state.narratorLines) };
  })()`);
  assert.notEqual(r.a, r.b);
  assert.equal(r.c, '', 'sem frase descansada o narrador cala');
  assert.equal(r.d, r.a, 'com always volta a mais antiga');
  assert.equal(r.keys.includes('velha') || r.keys.includes('futura'), false);
  assert.equal(r.back, '{}');
});

await t('PER-02 o índice de memória com cache dá as mesmas notas do índice feito do zero', () => {
  const sb = boot();
  run(sb, start('skills'));
  run(sb, PLAY(15));
  const Q = `(() => { UVP_VECTOR_MEMORY.rebuildIndex('teste'); return ['espadachim no cais', 'manopla arcana', 'Mar do Leste'].map(q => UVP_VECTOR_MEMORY.search(q, { forGm: true, topK: 8 }).map(h => [h.id, h.score])); })()`;
  const warm = run(sb, Q);
  const save = vm.runInContext('JSON.stringify(state)', sb);
  const cold = boot();
  cold.__save = save;
  vm.runInContext('state = JSON.parse(__save); hydrateGameState()', cold);
  assert.ok(warm.every(list => list.length), 'as buscas acham alguma coisa');
  assert.deepEqual(run(cold, Q), warm);
});

// ---------------------------------------------------------------------------
// Navegador real
// ---------------------------------------------------------------------------

const BROWSER_IDS = ['SAV', 'PER-01', 'JOG', 'ACC', 'TXT', 'CAB', 'DOS'];
if (!ONLY.length || ONLY.some(id => BROWSER_IDS.some(b => id.startsWith(b) || b.startsWith(id)))) {
  const { page, close } = await openRealBrowser();
  const pause = ms => new Promise(r => setTimeout(r, ms));
  const wipe = async () => {
    await page.openGame();
    await page.eval(`(async () => { localStorage.clear(); for (const d of await indexedDB.databases()) await new Promise(ok => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = ok; }); })()`);
    await page.openGame();
  };
  // As técnicas da cultura do capitão chegam antes do primeiro toque: até lá o jogo guarda o toque.
  const campaign = async () => { await page.eval(`${start('skills')}; renderAll()`); await page.eval(`UVP_PACOTES.pedir(cultureTechniquePack(state.captainCanon.powerSheet.affinityId))`); };
  const pick = () => page.eval(`document.querySelector('.opt-btn').click()`);
  /** Enche o localStorage até não caber mais uma campanha; sobra menos de 5 mil letras. */
  const fill = () => page.eval(`(() => { let n = 0; for (const size of [200000, 5000]) { const s = 'x'.repeat(size); try { for (;;) localStorage.setItem('cheio' + n++, s); } catch { /* cheio neste tamanho */ } } return n; })()`);

  try {
    await wipe();
    await campaign();

    await t('PER-01 um save serializa o estado uma vez e grava o IndexedDB numa transação só', async () => {
      await pause(300);
      const r = await page.eval(`(async () => {
        const tx = IDBDatabase.prototype.transaction, js = JSON.stringify; let writes = 0, full = 0;
        IDBDatabase.prototype.transaction = function (s, mode, ...a) { if (mode === 'readwrite') writes++; return tx.call(this, s, mode, ...a); };
        JSON.stringify = function (v, ...a) { if (v === state) full++; return js.call(this, v, ...a); };
        try { saveState(); await new Promise(ok => setTimeout(ok, 300)); } finally { IDBDatabase.prototype.transaction = tx; JSON.stringify = js; }
        return { writes, full };
      })()`);
      assert.deepEqual(r, { writes: 1, full: 1 });
    });

    await t('SAV-02 com o aparelho cheio a campanha segue salvando e reabre na última cena', async () => {
      await fill();
      for (let i = 0; i < 3; i++) await pick();
      await pause(500);
      const before = await page.eval('state.meta.sceneNumber');
      await page.openGame();
      await pause(600);
      assert.equal(await page.eval('state.meta.sceneNumber'), before);
      assert.ok(before >= 4);
    });

    await t('SAV-03 um slot que não cabe no localStorage fica no IndexedDB, aparece na lista e abre', async () => {
      await fill();
      const r = await page.eval(`(async () => {
        const slot = UVP_PERSISTENCE.saveSlot(1); if (slot.idbPromise) await slot.idbPromise;
        const listed = UVP_PERSISTENCE.listSlots().find(s => Number(s.slot) === 1);
        const read = await UVP_PERSISTENCE.readSlotPayload(1);
        return { raw: (localStorage.getItem(UVP_SAVE_KEYS.slot(1)) || '').length, listed: Boolean(listed && !listed.empty), read: JSON.stringify(read).includes('Rui Maré') };
      })()`);
      assert.ok(r.raw > 0 && r.raw < 5000, `no localStorage fica só o cartão (${r.raw} letras)`);
      assert.deepEqual([r.listed, r.read], [true, true]);
    });

    await t('SAV-04 sem lugar nenhum para salvar, o jogo avisa e o selo fica na tela', async () => {
      const r = await page.eval(`(async () => {
        const set = Storage.prototype.setItem, tx = IDBDatabase.prototype.transaction;
        Storage.prototype.setItem = () => { throw new DOMException('cheio', 'QuotaExceededError'); };
        IDBDatabase.prototype.transaction = () => { throw new DOMException('cheio', 'QuotaExceededError'); };
        const seen = () => { const b = document.getElementById('pro-autosave-badge'); return [b.getClientRects().length > 0, b.textContent]; };
        saveState(); await new Promise(ok => setTimeout(ok, 300));
        const failed = [...seen(), document.getElementById('toast-box').textContent];
        Storage.prototype.setItem = set; IDBDatabase.prototype.transaction = tx;
        Object.keys(localStorage).filter(k => k.startsWith('cheio')).forEach(k => localStorage.removeItem(k));
        saveState(); await new Promise(ok => setTimeout(ok, 300));
        return { failed, after: seen()[0] };
      })()`);
      assert.deepEqual(r.failed.slice(0, 2), [true, 'Não salvo: sem espaço']);
      assert.match(r.failed[2], /abra Opções e guarde a campanha em um arquivo/);
      assert.equal(r.after, false, 'o selo some quando volta a salvar');
    });

    await t('SAV-01 a recuperação do início não passa por cima de uma campanha já andando', async () => {
      // O save bom só está no IndexedDB: o boot vai buscar lá, e o jogador começa outra campanha antes.
      await page.eval(`(async () => { saveState(); await new Promise(ok => setTimeout(ok, 300)); window.__keep = null; })()`);
      const r = await page.eval(`(async () => {
        const boot = _UVP_PERSISTENCE_BOOT; const old = state;
        boot.idbRecoveryPending = true; state = createEmptyState(); hydrateGameState();
        const job = UVP_PERSISTENCE.attemptBootAutoRecovery();
        ${start('outra')}; state.meta.captainName = 'Nova Capitã';
        await job; await new Promise(ok => setTimeout(ok, 400));
        const name = state.meta.captainName; state = old; renderAll(); saveState(); return name;
      })()`);
      assert.equal(r, 'Nova Capitã');
    });

    await t('JOG-01 a tela Jogar vem na ordem cena, narração, decisão, apoio', async () => {
      const order = await page.eval(`(() => { jumpToTab('jogar'); const ids = ['cena-atual', 'cena-narracao', 'cena-decisao', 'jogar-apoio']; return [...document.querySelectorAll('#tab-jogar [id]')].map(e => e.id).filter(id => ids.includes(id)); })()`);
      assert.deepEqual(order, ['cena-atual', 'cena-narracao', 'cena-decisao', 'jogar-apoio']);
    });

    await t('JOG-02 e CAB-01 no celular a história começa na primeira tela e o cabeçalho grudado é baixo', async () => {
      await page.size(360, 740, true);
      await page.eval(`jumpToTab('jogar'); scrollTo({ top: 0, behavior: 'instant' })`);
      await pick();
      await pause(700);
      const r = await page.eval(`(() => {
        const top = document.querySelector('#cena-narracao').getBoundingClientRect().top;
        scrollTo({ top: 900, behavior: 'instant' });
        return { top, header: document.querySelector('.app-header').getBoundingClientRect().bottom, focus: document.activeElement.id };
      })()`);
      assert.ok(r.top < 740 / 2, `a narração começa a ${r.top}px`);
      assert.ok(r.header <= 740 * 0.2, `cabeçalho grudado com ${r.header}px`);
      assert.equal(r.focus, 'cena-titulo');
      await page.size(740, 360, true);
      await pause(200);
      assert.ok(await page.eval(`scrollTo({ top: 900, behavior: 'instant' }), document.querySelector('.app-header').getBoundingClientRect().bottom <= 0`), 'deitado, o cabeçalho rola junto');
    });

    await t('TXT-01 nenhum texto visível abaixo de 12 px nas 11 abas', async () => {
      await page.size(390, 844, true);
      const small = await page.eval(`(async () => {
        const out = new Set();
        for (const tab of ${JSON.stringify(TABS)}) {
          jumpToTab(tab); await new Promise(ok => setTimeout(ok, 60));
          const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          while (walk.nextNode()) {
            const e = walk.currentNode.parentElement;
            if (!walk.currentNode.data.trim() || !e.getClientRects().length || e.closest('script,style')) continue;
            const px = parseFloat(getComputedStyle(e).fontSize);
            if (px < 11.99) out.add(tab + ': ' + px + 'px "' + walk.currentNode.data.trim().slice(0, 30) + '"');
          }
        }
        return [...out].slice(0, 15);
      })()`);
      assert.deepEqual(small, []);
    });

    await t('TXT-02 a letra G aumenta a narração e as escolhas', async () => {
      const r = await page.eval(`(() => { jumpToTab('jogar'); const px = () => ['#cena-narracao .uvp-narration', '.opt-btn div'].map(s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize)); const m = px(); mobProSetFontSize('G'); const g = px(); mobProSetFontSize('M'); return { m, g }; })()`);
      r.g.forEach((v, i) => assert.ok(v > r.m[i], `${r.m[i]} -> ${v}`));
    });

    await t('ACC-01 digitar numa busca ou trocar uma lista não perde o foco', async () => {
      await page.size(1280, 800);
      const lost = [];
      for (const tab of TABS) {
        const ids = await page.eval(`(async () => { jumpToTab('${tab}'); document.querySelectorAll('#tab-${tab} details').forEach(d => { d.open = true; }); await new Promise(ok => setTimeout(ok, 60)); return [...document.querySelectorAll('#tab-${tab} input, #tab-${tab} select')].filter(e => e.id && e.getClientRects().length && (e.tagName === 'SELECT' || ['text', 'search'].includes(e.type))).map(e => [e.id, e.tagName]); })()`);
        for (const [id, tag] of ids) {
          if (tag === 'SELECT') {
            await page.eval(`(() => { const e = document.getElementById('${id}'); e.focus(); const was = e.selectedIndex; e.selectedIndex = Math.min(1, e.options.length - 1); e.dispatchEvent(new Event('change', { bubbles: true })); const n = document.getElementById('${id}'); window.__was = was; return Boolean(n); })()`);
          } else {
            await page.eval(`document.getElementById('${id}').focus()`);
            await page.type('mar');
          }
          await pause(30);
          const r = await page.eval(`[document.activeElement.id, (document.getElementById('${id}') || {}).value]`);
          if (r[0] !== id || (tag !== 'SELECT' && !String(r[1]).includes('mar'))) lost.push(`${tab}#${id}: ${JSON.stringify(r)}`);
          await page.eval(`(() => { const e = document.getElementById('${id}'); if (!e) return; if (e.tagName === 'SELECT') { e.selectedIndex = window.__was; e.dispatchEvent(new Event('change', { bubbles: true })); } else { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); } })()`);
        }
      }
      assert.deepEqual(lost, []);
    });

    await t('ACC-02 as janelas prendem o Tab, fecham no Esc e devolvem o foco; Ctrl+K abre a busca', async () => {
      await page.eval(`jumpToTab('jogar'); document.getElementById('btn-prev-scenes').focus(); document.getElementById('btn-prev-scenes').click()`);
      const inside = [];
      for (let i = 0; i < 4; i++) {
        inside.push(await page.eval(`document.getElementById('modal-overlay').contains(document.activeElement)`));
        await page.press('Tab', 'Tab', 9);
      }
      assert.deepEqual(inside, [true, true, true, true]);
      assert.deepEqual(await page.eval(`(() => { const d = document.querySelector('#modal-overlay[role=dialog], #modal-overlay [role=dialog]'); return [d.getAttribute('aria-modal'), Boolean(d.getAttribute('aria-label') || d.getAttribute('aria-labelledby'))]; })()`), ['true', true]);
      await page.press('Escape', 'Escape', 27);
      assert.equal(await page.eval('document.activeElement.id'), 'btn-prev-scenes');
      await page.press('k', 'KeyK', 75, 2);
      await pause(120);
      assert.equal(await page.eval(`document.getElementById('pro-quickfinder-modal')?.contains(document.activeElement) === true`), true);
      await page.press('Escape', 'Escape', 27);
      assert.equal(await page.eval('hasOpenDialog()'), false);
    });

    await t('ACC-03 todo controle visível tem nome e toda imagem tem texto alternativo', async () => {
      const bad = await page.eval(`(async () => {
        const out = new Set();
        const name = e => (e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') && document.getElementById(e.getAttribute('aria-labelledby'))?.textContent) || (e.labels && [...e.labels].map(l => l.textContent).join(' ')) || (/^(BUTTON|A)$/.test(e.tagName) ? e.textContent + (e.title || '') : '') || '').trim();
        for (const tab of ${JSON.stringify(TABS)}) {
          jumpToTab(tab); await new Promise(ok => setTimeout(ok, 40));
          document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea').forEach(e => { if (e.getClientRects().length && !name(e)) out.add(tab + ': ' + e.outerHTML.slice(0, 110)); });
          document.querySelectorAll('img').forEach(e => { if (!e.hasAttribute('alt')) out.add(tab + ': ' + e.outerHTML.slice(0, 90)); });
        }
        return [...out].slice(0, 15);
      })()`);
      assert.deepEqual(bad, []);
    });

    await t('DOS-01 o dossiê mostra até 18 itens e 18 pessoas por página, e a busca alcança o que está longe', async () => {
      const r = await page.eval(`(() => {
        jumpToTab('dossie');
        const cards = () => [...document.querySelectorAll('#tab-dossie .grid')].map(g => g.querySelectorAll(':scope > .dossier-card').length);
        const all = cards();
        const last = FRUITS_CATALOG[FRUITS_CATALOG.length - 1].name;
        const s = document.getElementById('dos-search'); s.value = last; s.dispatchEvent(new Event('input', { bubbles: true }));
        const found = document.getElementById('tab-dossie').textContent.includes(last);
        const c = document.getElementById('dos-search'); c.value = ''; c.dispatchEvent(new Event('input', { bubbles: true }));
        const first = document.querySelector('#dos-other-prev').disabled; const p1 = document.getElementById('tab-dossie').textContent;
        document.getElementById('dos-other-next').click();
        return { all, found, first, moved: document.getElementById('tab-dossie').textContent !== p1 };
      })()`);
      assert.ok(Math.max(...r.all) <= 18 && Math.max(...r.all) > 0, JSON.stringify(r.all));
      assert.deepEqual([r.found, r.first, r.moved], [true, true, true]);
    });

    assert.deepEqual(page.exceptions, [], 'nenhuma exceção solta na página');
  } finally {
    close();
  }
}

console.log(`\n=== PASSADA DAS SKILLS: ${passed}/${total} PASSARAM ===`);
process.exit(passed === total ? 0 : 1);
