#!/usr/bin/env node
// Imagens das pessoas, ilhas e peças: só as prontas do acervo, a silhueta quando falta, e nada gerado no jogo.
// IMG_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.IMG_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { await fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 14).join('\n') : e); }
}

const START = `UVP_CHARACTER_CREATION.startCampaign({ name: 'Nara Teste', age: 24, description: 'Cicatriz no queixo e olhar duro.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', fruit: '' }, UVP_CHARACTER_CREATION.drawFruitOptions())`;
/** Encontra uma pessoa gerada pelo motor de verdade e a põe na cena. */
const MEET = `(() => {
  const p = rollProceduralNpc(npcRng('imagens'), { place: 'Mar do Leste', forceKind: 'civil', ageGroup: 'adulto' });
  const rec = npcRecordFrom(p, { id: 'PROC-IMG-1', day: 1, island: 'Enseada da Bruma Serena', sea: 'Mar do Leste' });
  state.npcs.push(rec);
  state.currentScene.paragraphs.push({ speaker: 'Narrador', emotion: 'Calmo', text: rec.name + ' acena do outro lado do cais.' });
  return rec.name;
})()`;

await t('NAV-06 readySrc espera indice.json e encontra ilhas de ATLAS_NOVAS', async () => {
  const source = fs.readFileSync('public/js/14-illustrations.js', 'utf8');
  const listeners = new Map();
  const windowListeners = new Map();
  let resolveIndex;
  const newIsland = { name: 'Ilha de Teste Nova', code: 'NEW-001' };
  const sandbox = {
    window: {
      UVP: { diag: { log() {} } },
      addEventListener(name, fn) { windowListeners.set(name, fn); }
    },
    document: {
      hidden: false,
      addEventListener(name, fn) { listeners.set(name, fn); },
      querySelectorAll() { return []; }
    },
    fetch: () => new Promise(resolve => { resolveIndex = resolve; }),
    ALL_ISLANDS: [],
    ATLAS_NOVAS: [newIsland],
    ILLUSTRATION_SUBJECTS: new Map(),
    illustrationPlainName: name => name,
    illustrationPlaceholder: () => '',
    console
  };
  vm.createContext(sandbox);
  const instrumented = source.replace(
    'window.UVP_ILLUSTRATIONS = Object.freeze({ readySrc, carregar });',
    'window.__testIllustrations = { acervo, found, readySrc, carregar, sceneSrc }; window.UVP_ILLUSTRATIONS = Object.freeze({ readySrc, carregar });'
  );
  assert.notEqual(instrumented, source, 'o ponto de instrumentação do módulo deve existir');
  vm.runInContext(instrumented, sandbox);
  const api = sandbox.window.__testIllustrations;
  windowListeners.get('DOMContentLoaded')();
  const subject = { key: 'item:alvo', kind: 'item', name: 'alvo', data: {}, rumor: false };
  api.acervo.set('pessoa:outro', '/outro.webp');
  const loading = api.carregar();
  assert.equal(api.readySrc(subject), '', 'sem índice, a silhueta continua até a lista chegar');
  resolveIndex({
    ok: true,
    json: async () => [
      { kind: 'item', name: 'alvo', src: '/alvo.webp' },
      { kind: 'ilha', name: newIsland.name, src: '/ilha-nova.webp' }
    ]
  });
  await loading;
  assert.equal(api.readySrc(subject), '/alvo.webp', 'o resultado anterior não pode prender a silhueta');

  const scene = { name: 'Avistamento', data: { look: `A costa de ${newIsland.name} surge no horizonte.` } };
  assert.equal(api.sceneSrc(scene), '/ilha-nova.webp', 'a busca inclui ilhas novas fora de ALL_ISLANDS');

  const late = { key: 'item:chegou-depois', kind: 'item', name: 'chegou-depois', data: {}, rumor: false };
  assert.equal(api.readySrc(late), '', 'item ausente no índice atual');
  api.acervo.set('item:chegou-depois', '/chegou-depois.webp');
  listeners.get('visibilitychange')();
  await Promise.resolve();
  assert.equal(api.readySrc(late), '/chegou-depois.webp', 'voltar à aba descarta negativos e reavalia');
});

const r = bootGameInIsolatedVm(html);
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => {${code}})()`, r.sandbox)) ?? 'null');

await t('FIC-04 mesmo nome com registro diferente tem identidade diferente; recrutar não troca o rosto', () => {
  const out = run(`
    const keep = state.npcs.slice(); const crew = state.crew.slice();
    const key = () => illustrationSubject('pessoa', { name: 'Rui Sal' }).key;
    state.npcs = [{ id: 'A', name: 'Rui Sal', culture: 'x', gender: 'm', status: 'conhecido' }]; const a = key();
    state.crew = [{ id: 'T9', name: 'Rui Sal' }]; const hired = key(); state.crew = crew;
    state.npcs = [{ id: 'B', name: 'Rui Sal', culture: 'y', gender: 'm', status: 'conhecido' }]; const b = key();
    state.npcs = keep; return { a, hired, b };`);
  assert.equal(out.a, out.hired);
  assert.notEqual(out.a, out.b);
});

await t('FIC-05 boato e gente conhecida saem marcados', () => {
  const out = run(`
    const rumor = state.npcs.find(n => n.status === 'rumor');
    return [illustrationSubject('pessoa', rumor).rumor, illustrationSubject('pessoa', { name: 'Bia' }).rumor];`);
  assert.deepEqual(out, [true, false]);
});

await t('FIC-06 desenhar as telas não escreve na partida', () => {
  const out = run(`
    const before = JSON.stringify(state);
    sceneIllustrationCast(state.currentScene); illustrationButton('pessoa', { name: 'Nara Teste' }, 'w-10'); illustrationButton('ilha', getCurrentIslandInfo(), 'w-10');
    return before === JSON.stringify(state) && !/data-ilu|uma-vida-de-pirata-imagens/.test(before);`);
  assert.equal(out, true);
});

await t('FIC-07 nada no jogo, no servidor nem na automação gera imagem', () => {
  const files = [...fs.readdirSync('public/js').filter(f => f.endsWith('.js') && !f.startsWith('00-codex')).map(f => 'public/js/' + f), 'public/game.html', 'src/server/apiApp.ts'];
  const bad = files.filter(f => /\/api\/ilustracao|functions\/v1\/ilustracao|raw\.githubusercontent|issues\/new|Gerar imagem|Gerar pelo GitHub/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
  // O relógio do Kaggle voltou a pedido do Jhon (31/12): ele só gera o acervo, nunca uma imagem pedida pelo jogo.
  const kaggle = fs.readFileSync('.github/workflows/imagens-kaggle.yml', 'utf8');
  assert.doesNotMatch(kaggle, /repository_dispatch|issues:|issue_comment|workflow_run/, 'o Kaggle não pode atender pedido vindo do jogo');
});

const { page, close } = await openRealBrowser();
const until = async (expr, what) => {
  for (let i = 0; i < 200; i++) { if (await page.eval(expr)) return; await new Promise(res => setTimeout(res, 100)); }
  throw new Error('não aconteceu: ' + what);
};
/** Roda um script antes de todos os do jogo, só na próxima abertura. */
async function openWith(source) {
  const early = await page.send('Page.addScriptToEvaluateOnNewDocument', { source });
  await page.openGame();
  await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: early.identifier });
}
/** Abre um jogo novo. `acervo` troca a lista do repositório; sem ele vale a de verdade. `__down` derruba a lista. */
async function fresh({ acervo, down = false } = {}) {
  await page.openGame();
  await page.eval(`(async () => { localStorage.clear(); const dbs = await indexedDB.databases(); await Promise.all(dbs.map(d => new Promise(done => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = done; }))); })()`);
  await openWith(`(() => { const real = window.fetch.bind(window); window.__down = ${down}; window.__urls = []; const list = ${acervo ? JSON.stringify(JSON.stringify(acervo)) : 'null'};
    window.fetch = (u, i) => { window.__urls.push(String(u)); if (u !== '/assets/img/indice.json') return real(u, i); if (window.__down) return Promise.reject(new TypeError('sem rede')); return list ? Promise.resolve(Response.json(JSON.parse(list))) : real(u, i); }; })()`);
  await page.eval(`${START}, ${MEET}, renderAll(), window.scrollTo(0, 0), 1`);
  // As técnicas da cultura do capitão chegam antes do primeiro toque: até lá o jogo guarda o toque.
  await page.eval(`UVP_PACOTES.pedir(cultureTechniquePack(state.captainCanon.powerSheet.affinityId))`);
  await page.eval(`UVP_ILLUSTRATIONS.carregar().then(() => 1)`);
}
const REAL = '/assets/img/ilhas/loguetown.webp';

try {
  await page.size(390, 844, true);

  await t('NAV-01 com o acervo de verdade, a cena abre com a ilha pronta e nenhum botão de gerar', async () => {
    await fresh();
    await until(`(() => { const i = document.querySelector('.uvp-hero-img'); return /assets\\/img\\/ilhas/.test(i.src) && i.complete && i.naturalWidth > 0; })()`, 'ilha no alto da cena');
    assert.equal(await page.eval(`/Gerar/.test(document.body.innerText)`), false);
    assert.equal(await page.eval(`window.__urls.some(u => /ilustracao|github/.test(u))`), false);
    assert.deepEqual(page.exceptions, []);
  });

  await t('NAV-02 a lista chega depois da tela: as imagens entram sem redesenhar; o toque abre a imagem grande', async () => {
    await fresh({ down: true, acervo: [{ kind: 'ilha', name: 'Enseada da Bruma Serena', src: REAL }] });
    const strip = `document.querySelector('#cena-imagens [data-ilu-abrir^="ilha:"]')`;
    assert.deepEqual(await page.eval(`[${strip}.disabled, ${strip}.querySelector('img').src.startsWith('data:image/svg')]`), [true, true], 'sem lista fica a silhueta desligada');
    await page.eval(`(window.__node = ${strip}, window.__down = false, document.dispatchEvent(new Event('visibilitychange')), 1)`);
    await until(`!${strip}.disabled`, 'a imagem entra quando a rede volta');
    assert.equal(await page.eval(`window.__node === ${strip}`), true);
    await page.eval(`(${strip}.click(), 1)`);
    assert.equal(await page.eval(`document.querySelector('#ilu-janela img').getAttribute('src')`), REAL);
    assert.deepEqual(page.exceptions, []);
  });

  await t('NAV-03 arquivo que não abre volta para a silhueta, nunca o ícone quebrado', async () => {
    await fresh({ acervo: [{ kind: 'ilha', name: 'Enseada da Bruma Serena', src: '/js/nao-existe.webp' }] });
    await page.eval(`(() => { const more = document.getElementById('jogar-mais'); if (more) more.open = true; document.getElementById('cena-imagens').scrollIntoView(); return 1; })()`);
    await until(`(() => { const b = document.querySelector('#cena-imagens [data-ilu-abrir^="ilha:"]'); return b.disabled && b.querySelector('img').src.startsWith('data:image/svg'); })()`, 'silhueta de volta');
  });

  await t('NAV-04 código antes do nome, nome com parênteses, cena pela ilha citada e boato sem rosto', async () => {
    await fresh({ acervo: [
      { kind: 'ilha', name: 'Loguetown (Praça do Primeiro Rumo)', src: REAL },
      { kind: 'poder', id: 'ESTAGIOS-haki', name: 'Escada', src: '/a.webp' }, { kind: 'poder', name: 'Haki', src: '/b.webp' },
      { kind: 'pessoa', name: 'Zé Boato', src: '/c.webp' }
    ] });
    const out = await page.eval(`(() => {
      const src = (k, d) => UVP_ILLUSTRATIONS.readySrc(illustrationSubject(k, d));
      state.npcs.push({ id: 'B1', name: 'Zé Boato', status: 'rumor' });
      const rumor = src('pessoa', { name: 'Zé Boato' });
      state.npcs[state.npcs.length - 1].status = 'conhecido';
      return [src('ilha', { name: 'Loguetown' }), src('poder', { id: 'ESTAGIOS-haki', name: 'Haki' }), src('cena', { name: 'Briga', look: 'Fumaça no cais de Loguetown.' }), src('cena', { name: 'Briga', look: 'Fumaça no cais.' }), rumor, src('pessoa', { name: 'Zé Boato' })];
    })()`);
    assert.deepEqual(out, [REAL, '/a.webp', REAL, '', '', '/c.webp']);
  });

  await t('NAV-05 a imagem que o jogador já tinha no aparelho continua à vista', async () => {
    await fresh({ acervo: [] });
    await page.eval(`(async () => {
      saveState();
      const key = illustrationSubject('pessoa', { name: 'Nara Teste' }).key;
      const c = Object.assign(document.createElement('canvas'), { width: 8, height: 8 }); c.getContext('2d').fillRect(0, 0, 8, 8);
      const blob = await new Promise(done => c.toBlob(done, 'image/png'));
      await new Promise(done => { const q = indexedDB.open('uma-vida-de-pirata-imagens', 1);
        q.onupgradeneeded = () => q.result.createObjectStore('imagens', { keyPath: 'key' }).createIndex('seenAt', 'seenAt');
        q.onsuccess = () => { const db = q.result; const tx = db.transaction('imagens', 'readwrite'); tx.objectStore('imagens').put({ key, blob, seenAt: 1 }); tx.oncomplete = () => { db.close(); done(); }; }; });
    })()`);
    await page.openGame();
    await until(`UVP_ILLUSTRATIONS.readySrc(illustrationSubject('pessoa', { name: 'Nara Teste' })).startsWith('blob:')`, 'imagem do aparelho');
    assert.deepEqual(page.exceptions, []);
  });

  await t('NAV-08 com o acervo de verdade, cada tela mostra imagem pronta', async () => {
    await fresh();
    await page.eval("UVP_PACOTES.pedir('jutsus', 'lore').then(() => UVP_CODEX_UNICO.carregar()).then(() => 1)");
    const tabs = await page.eval(`(() => {
      const out = {};
      const count = id => document.getElementById(id).querySelectorAll('.ilu-pronta').length;
      jumpToTab('codex');
      const hub = document.getElementById('tab-codex');
      for (const c of ['unico', 'islands', 'bestiary', 'cultures', 'powers', 'items']) {
        hub.querySelector('[data-hub-cat="' + c + '"], [data-hub-jump="' + c + '"]').click(); out[c] = count('tab-codex');
      }
      return out;
    })()`);
    assert.deepEqual(Object.entries(tabs).filter(([, n]) => !n), [], JSON.stringify(tabs));
    assert.equal(tabs.cultures, 12);
    assert.deepEqual(page.exceptions, []);
  });

  await t('NAV-10 a imagem aberta de dentro da ficha do códex fica por cima; Esc volta para a ficha', async () => {
    await fresh();
    await page.eval("UVP_PACOTES.pedir('jutsus', 'lore')");
    const seen = await page.eval(`(() => {
      UVP_EXPANSAO_COLOSSAL.openEntityModal('LOC-001');
      document.querySelector('#uvp-exp-modal-root [data-ilu-abrir]').click();
      const r = document.getElementById('modal-close').getBoundingClientRect();
      const top = document.getElementById('modal-overlay').contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      const over = document.getElementById('modal-overlay');
      return [top, over.classList.contains('hidden'), over.style.zIndex, Boolean(document.getElementById('uvp-exp-modal-root'))];
    })()`);
    assert.deepEqual(seen, [true, true, '', true]);
  });

  await t('NAV-16 criatura, poder e bandeira mostram o acervo pelo código do códex; sem imagem, a silhueta', async () => {
    const acervo = [
      { kind: 'criatura', id: 'bst-02', name: 'Nome antigo da enguia', src: '/assets/img/criaturas/enguia-sino-de-recife.webp' },
      { kind: 'poder', id: 'ESTAGIOS-haki', name: 'Escada', src: '/assets/img/poderes/vontade-adormecida-a-vontade-de-lenda.webp' },
      { kind: 'bandeira', id: 'TR-001', name: 'Outro nome', src: '/assets/img/poderes/voto-de-vida.webp' }
    ];
    const shown = (id) => `[...document.querySelectorAll('${id} img[data-ilu]')].map(i => [i.dataset.ilu.split(':')[0], i.getAttribute('src').startsWith('data:') ? 'silhueta' : i.getAttribute('src').split('/').pop()])`;
    // A imagem só é procurada quando entra na área visível: a rolagem animada passaria por cima.
    const see = (sel) => `(document.querySelector('${sel}').scrollIntoView({ behavior: 'instant', block: 'center' }), 1)`;
    await fresh({ acervo });
    await page.eval(`(selectedCrewSheetName = getAllSheetMembers()[0].name, jumpToTab('tripulacao'), 1)`);
    await page.eval(see('#tab-tripulacao img[data-ilu^="poder:"]'));
    await until(`${shown('#tab-tripulacao')}.some(x => x[1] === 'vontade-adormecida-a-vontade-de-lenda.webp')`, 'imagem da afinidade na ficha');
    // O códex pesado só baixa quando a tela pede: aqui ele chega antes, para as abas abrirem na mesma hora.
    await page.eval("UVP_PACOTES.pedir('jutsus', 'lore')");
    await page.eval(`(jumpToTab('codex'), document.querySelector('#tab-codex [data-hub-cat="bestiary"], #tab-codex [data-hub-jump="bestiary"]').click(), 1)`);
    await page.eval(see('#tab-codex img[data-ilu^="criatura:"]'));
    await until(`${shown('#tab-codex')}.some(x => x[1] === 'enguia-sino-de-recife.webp')`, 'criatura no códex');
    const beasts = await page.eval(shown('#tab-codex'));
    assert.equal(beasts.length, 60);
    assert.deepEqual(beasts.filter(x => x[1] !== 'enguia-sino-de-recife.webp').every(x => x[0] === 'criatura' && x[1] === 'silhueta'), true);
    // A aba Mapa mostra um grupo por vez (atalhos no alto): os bandos ficam no atalho Bandos.
    await page.eval(`(jumpToTab('mundo'), document.querySelector('#tab-mundo [data-world-group-btn="bandos"]').click(), document.querySelectorAll('#tab-mundo details').forEach(d => { d.open = true; }), 1)`);
    await page.eval(see('[data-cr="cr-001"] img'));
    await until(`(() => { const i = document.querySelector('[data-cr="cr-001"] img[data-ilu^="bandeira:"]'); return i && i.getAttribute('src').endsWith('voto-de-vida.webp'); })()`, 'bandeira do bando');
    assert.match(await page.eval(`document.querySelector('[data-cr="cr-002"] img[data-ilu^="bandeira:"]').getAttribute('src')`), /^data:image\/svg/);
    await page.eval(`(document.querySelector('[data-cr="cr-001"]').click(), 1)`);
    assert.equal(await page.eval(`document.querySelectorAll('#modal-overlay [data-ilu-abrir^="bandeira:"]').length`), 1);
    assert.deepEqual(page.exceptions, []);
  });

} finally {
  close();
}

console.log(`[test-imagens] ${passed}/${total}`);
if (passed !== total) process.exit(1);
