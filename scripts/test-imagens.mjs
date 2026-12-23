#!/usr/bin/env node
// Imagens das pessoas, ilhas e peças: ficha visual, silhueta, acervo, aparelho, servidor e limite do dia.
// O gerador de verdade não é chamado: as respostas do servidor são trocadas dentro da página.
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
  const p = rollProceduralNpc(npcRng('imagens'), { place: 'East Blue', forceKind: 'civil', ageGroup: 'adulto' });
  const rec = npcRecordFrom(p, { id: 'PROC-IMG-1', day: 1, island: 'Enseada da Bruma Serena', sea: 'East Blue' });
  state.npcs.push(rec);
  state.currentScene.paragraphs.push({ speaker: 'Narrador', emotion: 'Calmo', text: rec.name + ' acena do outro lado do cais.' });
  return rec.name;
})()`;

const r = bootGameInIsolatedVm(html);
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => {${code}})()`, r.sandbox)) ?? 'null');

await t('FIC-01 a ficha descreve sem nome próprio, obra nem segredo, para todo o banco', () => {
  assert.deepEqual(r.runtimeErrors, []);
  run(`${START}; return 1;`);
  const bad = run(`
    const works = CULTURES.map(c => c.replace(/^.*\\(|\\)$/g, ''));
    return NPC_BANK.map(b => ({ b, f: UVP_ILLUSTRATIONS.fichaOf(illustrationSubject('pessoa', b)) }))
      .filter(({ b, f }) => f.appearance.length < 40 || /undefined|null|NaN|authorTruth/.test(f.appearance) || works.some(w => f.appearance.includes(w))
        || b.name.split(' ').some(w => w.length > 3 && w !== 'Homem' && new RegExp('(^|[^\\\\p{L}])' + w.replace(/[^\\p{L}]/gu, '.') + '($|[^\\\\p{L}])', 'u').test(f.appearance)))
      .map(({ b, f }) => b.name + ': ' + f.appearance);`);
  assert.deepEqual(bad, []);
});

await t('FIC-02 toda ilha e toda peça do catálogo tem ficha legível', () => {
  const bad = run(`
    const subjects = [...ALL_ISLANDS.map(i => illustrationSubject('ilha', i)), ...CURATED_ICONIC_ITEMS.map(i => illustrationSubject('item', i)), ...UVP_EQUIPMENT_ENGINE.shopStock('LOC-001').items.map(i => illustrationSubject('item', i))];
    return subjects.map(s => ({ s, f: UVP_ILLUSTRATIONS.fichaOf(s) })).filter(({ s, f }) => f.appearance.length < 12 || f.appearance.length > 700 || /undefined|null|NaN|\\(/.test(f.appearance) || (s.kind === 'ilha' && f.appearance.includes(s.name))).slice(0, 5).map(x => x.s.name + ': ' + x.f.appearance);`);
  assert.deepEqual(bad, []);
});

await t('FIC-03 a mesma pessoa tem sempre a mesma ficha; pessoas geradas não saem iguais', () => {
  const out = run(`
    const mk = i => illustrationSubject('pessoa', { name: 'Pessoa ' + i, role: 'Pescador', culture: CULTURES[0] });
    const f = i => UVP_ILLUSTRATIONS.fichaOf(mk(i)).appearance;
    return { same: f(1) === f(1), distinct: new Set(Array.from({ length: 30 }, (_, i) => f(i))).size };`);
  assert.equal(out.same, true);
  assert.ok(out.distinct >= 28, 'fichas diferentes: ' + out.distinct);
});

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

await t('FIC-05 criança e adolescente vão marcados; boato não ganha imagem', () => {
  const out = run(`
    const f = d => UVP_ILLUSTRATIONS.fichaOf(illustrationSubject('pessoa', d)).minor;
    const rumor = state.npcs.find(n => n.status === 'rumor');
    return { kid: f({ name: 'Lia', ageGroup: 'crianca' }), teen: f({ name: 'Tom', age: 16 }), adult: f({ name: 'Bia', age: 30 }), rumor: illustrationSubject('pessoa', rumor) };`);
  assert.deepEqual([out.kid, out.teen, out.adult], [true, true, false]);
  assert.equal(out.rumor.rumor, true);
  assert.equal(out.rumor.auto, false);
});

await t('FIC-06 desenhar as telas não escreve na partida', () => {
  const out = run(`
    const before = JSON.stringify(state);
    sceneIllustrationCast(state.currentScene); illustrationButton('pessoa', { name: 'Nara Teste' }, 'w-10'); illustrationButton('ilha', getCurrentIslandInfo(), 'w-10');
    return before === JSON.stringify(state) && !/data-ilu|uma-vida-de-pirata-imagens/.test(before);`);
  assert.equal(out, true);
});

const { page, close } = await openRealBrowser();
const pause = ms => new Promise(res => setTimeout(res, ms));
const until = async (expr, what) => {
  for (let i = 0; i < 80; i++) { if (await page.eval(expr)) return; await pause(100); }
  throw new Error('não aconteceu: ' + what);
};
/** Troca o servidor de imagens da página. `plan.status` é o código que a rota devolve. */
const fakeServer = (plan) => page.eval(`(() => {
  const real = window.__realFetch || (window.__realFetch = window.fetch.bind(window));
  const plan = ${JSON.stringify(plan)};
  window.__asked = [];
  window.fetch = async (url, init) => {
    if (url === '/api/ilustracao/status') return Response.json({ ok: true, available: plan.available !== false, dailyLimit: 20, remaining: plan.remaining ?? 20 });
    if (url === '/assets/img/indice.json') return Response.json(plan.acervo || []);
    if (url !== '/api/ilustracao') return real(url, init);
    window.__asked.push(JSON.parse(init.body));
    if (plan.status && plan.status !== 200) return Response.json({ ok: false }, { status: plan.status });
    const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 });
    c.getContext('2d').fillRect(0, 0, 1024, 1024);
    const blob = await new Promise(done => c.toBlob(done, 'image/jpeg'));
    return new Response(blob, { headers: { 'Content-Type': 'image/jpeg', 'X-Ilustracao-Guardada': 'nao' } });
  };
})()`);
async function fresh(plan) {
  await page.openGame();
  await page.eval(`(async () => { localStorage.clear(); const dbs = await indexedDB.databases(); await Promise.all(dbs.map(d => new Promise(done => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = done; }))); })()`);
  await page.openGame();
  await fakeServer(plan);
  await page.eval(`${START}, ${MEET}, renderAll(), window.scrollTo(0, 0), 1`);
}

try {
  await page.size(1280, 900);

  await t('NAV-01 pessoa nova na narração é desenhada sozinha, fica no aparelho e fora do save', async () => {
    await fresh({});
    await page.eval(`document.getElementById('cena-imagens').scrollIntoView(), 1`);
    const who = await page.eval(`state.npcs.find(n => n.id === 'PROC-IMG-1').name`);
    await until(`(document.querySelector('#cena-imagens [aria-label$="${who}"] img') || {src:''}).src.startsWith('blob:')`, 'imagem da pessoa');
    await until(`document.querySelector('#cena-imagens [data-ilu^="ilha:"]').src.startsWith('blob:')`, 'imagem da ilha');
    const asked = await page.eval('window.__asked');
    assert.equal(new Set(asked.map(a => a.key)).size, asked.length, 'um pedido por imagem');
    assert.ok(!JSON.stringify(asked.map(a => a.appearance)).includes(who.split(' ')[0]), 'sem nome no texto');
    assert.equal(await page.eval(`(saveState(), /blob:|image\\/webp/.test(Object.values(localStorage).join('')))`), false);
    // Reabre: a imagem vem do aparelho, sem pedir de novo.
    await pause(400);
    await page.openGame();
    await fakeServer({});
    await page.eval(`document.getElementById('cena-imagens').scrollIntoView(), 1`);
    await until(`document.querySelector('#cena-imagens [data-ilu^="ilha:"]').src.startsWith('blob:')`, 'imagem guardada');
    assert.deepEqual((await page.eval('window.__asked')).filter(a => a.kind === 'ilha'), []);
  });

  await t('NAV-02 o acervo vem primeiro e não gasta nada', async () => {
    await page.openGame();
    const who = 'Enseada da Bruma Serena';
    await fresh({ acervo: [{ kind: 'ilha', name: who, appearance: 'Três anéis de recife.', src: '/favicon.svg' }] });
    await page.eval(`document.getElementById('cena-imagens').scrollIntoView(), 1`);
    await until(`document.querySelector('#cena-imagens [data-ilu^="ilha:"]').src.endsWith('/favicon.svg')`, 'imagem do acervo');
    assert.deepEqual((await page.eval('window.__asked')).filter(a => a.kind === 'ilha'), []);
  });

  await t('NAV-03 limite do dia: a fila para, sobra a silhueta e o aviso sai uma vez', async () => {
    await fresh({ status: 429 });
    await page.eval(`(window.__toasts = [], window.showToast = (m) => window.__toasts.push(m), document.getElementById('cena-imagens').scrollIntoView(), 1)`);
    await until(`window.__toasts.length > 0`, 'aviso');
    await pause(500);
    assert.equal((await page.eval('window.__asked')).length, 1);
    assert.equal((await page.eval('window.__toasts')).filter(m => /amanhã/i.test(m)).length, 1);
    assert.equal(await page.eval(`document.querySelectorAll('img.ilu-desenhando').length`), 0);
  });

  await t('NAV-04 sem servidor de imagens: silhueta, nenhum pedido e nenhum erro', async () => {
    await fresh({ available: false });
    await page.eval(`document.getElementById('cena-imagens').scrollIntoView(), 1`);
    await pause(900);
    assert.deepEqual(await page.eval('window.__asked'), []);
    assert.ok(await page.eval(`[...document.querySelectorAll('#cena-imagens img')].every(i => i.src.startsWith('data:image/svg'))`));
    assert.deepEqual(page.exceptions, []);
  });

  await t('NAV-05 "Só quando eu tocar": espera o toque; a janela desenha e desenha de novo', async () => {
    await fresh({});
    await page.eval(`(UVP_A11Y.setImageMode('toque'), document.getElementById('cena-imagens').scrollIntoView(), 1)`);
    await pause(800);
    assert.deepEqual(await page.eval('window.__asked'), []);
    await page.eval(`document.querySelector('#cena-imagens [data-ilu-abrir^="ilha:"]').click()`);
    await until(`Boolean(document.getElementById('ilu-desenhar'))`, 'botão Desenhar agora');
    assert.equal(await page.eval(`document.getElementById('ilu-desenhar').textContent`), 'Desenhar agora');
    await page.eval(`document.getElementById('ilu-desenhar').click()`);
    await until(`(document.getElementById('ilu-desenhar') || {}).textContent === 'Desenhar de novo'`, 'imagem pronta');
    await page.eval(`document.getElementById('ilu-desenhar').click()`);
    await until(`window.__asked.length === 2 && Boolean(document.getElementById('ilu-desenhar'))`, 'segunda versão');
    assert.deepEqual((await page.eval('window.__asked')).map(a => a.variant), [0, 1]);
  });

  await t('NAV-06 boato abre com explicação e sem botão de desenhar', async () => {
    await page.eval(`(closeDialog(document.getElementById('modal-overlay')), jumpToTab('dossie'), 1)`);
    await pause(400);
    const rumor = await page.eval(`(() => { const n = state.npcs.find(x => x.status === 'rumor'); illustrationButton('pessoa', n, ''); const b = document.createElement('button'); b.dataset.iluAbrir = illustrationSubject('pessoa', n).key; document.body.append(b); b.click(); b.remove(); return document.getElementById('ilu-janela').textContent; })()`);
    assert.match(rumor, /só ouviu falar/);
    assert.equal(await page.eval(`Boolean(document.getElementById('ilu-desenhar'))`), false);
  });

  await t('NAV-07 a rota do servidor responde sem chave e recusa ficha vazia', async () => {
    await page.openGame();
    const out = await page.eval(`(async () => {
      const st = await fetch('/api/ilustracao/status').then(r => r.json());
      const bad = await fetch('/api/ilustracao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const idx = await fetch('/assets/img/indice.json').then(r => r.json());
      return { ok: st.ok, limit: 'dailyLimit' in st, bad: bad.status, idx: Array.isArray(idx) };
    })()`);
    assert.deepEqual(out, { ok: true, limit: true, bad: 400, idx: true });
  });
} finally {
  close();
}

console.log(`[test-imagens] ${passed}/${total}`);
if (passed !== total) process.exit(1);
