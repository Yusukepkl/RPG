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

await t('FIC-05 criança e adolescente vão marcados; boato não gera sozinho', () => {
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

await t('FIC-07 cena, criatura, poder, navio e bandeira têm ficha sem nome de gente, código nem segredo', () => {
  const out = run(`
    const f = (kind, d) => UVP_ILLUSTRATIONS.fichaOf(illustrationSubject(kind, d));
    const db = UVP_EXPANSAO_COLOSSAL;
    const all = db.getAllEntities().map(e => ({ e, p: db.entityPicture(e) })).map(({ e, p }) => ({ e, f: f(p.kind, p.data) }));
    const names = NPC_BANK.map(b => b.name);
    const bad = all.filter(({ e, f }) => f.appearance.length < 12 || f.appearance.length > 700 || /undefined|null|NaN|\\[object|[A-Z]{3}-\\d/.test(f.appearance) || names.some(n => f.appearance.includes(n))
      || [e.secretNote, e.authorTruth, e.secretHook].some(x => x && f.appearance.includes(String(x).slice(0, 30)))).map(x => x.e.id + ': ' + x.f.appearance);
    return { total: all.length, bad: bad.slice(0, 5), kid: f('cena', { name: 'x', look: 'Uma menina corre no cais com um balde.' }).minor, adult: f('cena', { name: 'x', look: 'Um pescador conserta a rede no cais.' }).minor,
      twoScenes: illustrationSubject('cena', { name: 'Porto', look: 'a' }).key !== illustrationSubject('cena', { name: 'Porto', look: 'b' }).key };`);
  assert.ok(out.total > 50);
  assert.deepEqual(out.bad, []);
  assert.deepEqual([out.kid, out.adult, out.twoScenes], [true, false, true]);
});

await t('FIC-08 no celular o pedido vai ao servidor da etiqueta; em localhost, ao servidor local', () => {
  const html = fs.readFileSync('public/game.html', 'utf8');
  const content = html.match(/<meta name="uvp-imagens" content="([^"]*)">/)[1];
  assert.match(content, /^https:\/\/[a-z]{20}\.supabase\.co\/functions\/v1\/ilustracao$/);
  const lines = fs.readFileSync('public/js/14-illustrations.js', 'utf8').match(/const ownServer = [\s\S]*?const IMAGE_API = .*;/)[0];
  const apiAt = hostname => new Function('document', 'location', lines + ' return IMAGE_API;')({ querySelector: () => ({ content }) }, { hostname });
  assert.equal(apiAt('www.playdrop.ai'), content);
  assert.equal(apiAt('localhost'), '/api/ilustracao');
});

const { page, close } = await openRealBrowser();
const pause = ms => new Promise(res => setTimeout(res, ms));
const until = async (expr, what) => {
  // Até 20 s: a máquina da automação é mais lenta que um computador comum (busca no aparelho + reduzir a imagem).
  for (let i = 0; i < 200; i++) { if (await page.eval(expr)) return; await pause(100); }
  throw new Error('não aconteceu: ' + what);
};
/** Troca o servidor de imagens da página. `plan.status` é o código que a rota devolve. */
const fakeServer = (plan) => page.eval(`(() => {
  const real = window.__realFetch || (window.__realFetch = window.fetch.bind(window));
  const plan = ${JSON.stringify(plan)};
  window.__asked = [];
  window.__fetched = [];
  window.__delivered = false;
  window.fetch = async (url, init) => {
    if (url === '/api/ilustracao/status' && plan.code && init.headers['X-Codigo'] !== plan.code) return Response.json({ ok: true, available: false, reason: 'sem-codigo', period: 'mes', remaining: 0 });
    if (url === '/api/ilustracao/status') return Response.json({ ok: true, available: plan.available !== false, reason: plan.reason || '', period: plan.period, dailyLimit: 20, remaining: plan.remaining ?? 20 });
    if (url === '/assets/img/indice.json') return Response.json(plan.acervo || []);
    if (String(url).startsWith('https://raw.githubusercontent.com/')) {
      window.__fetched.push(String(url));
      if (!window.__delivered) return new Response('404', { status: 404 });
    } else if (url !== '/api/ilustracao') return real(url, init);
    else
    window.__asked.push(Object.assign(JSON.parse(init.body), plan.code ? { code: init.headers['X-Codigo'] } : {}));
    if (plan.status && plan.status !== 200) return Response.json({ ok: false, error: plan.error }, { status: plan.status });
    const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 });
    c.getContext('2d').fillRect(0, 0, 1024, 1024);
    const blob = await new Promise(done => c.toBlob(done, 'image/jpeg'));
    return new Response(blob, { headers: { 'Content-Type': 'image/jpeg', 'X-Ilustracao-Guardada': 'nao' } });
  };
})()`);
async function fresh(plan, mode = 'auto') {
  await page.openGame();
  await page.eval(`(async () => { localStorage.clear(); const dbs = await indexedDB.databases(); await Promise.all(dbs.map(d => new Promise(done => { const q = indexedDB.deleteDatabase(d.name); q.onsuccess = q.onerror = q.onblocked = done; }))); })()`);
  // O acervo e a resposta do servidor de imagens valem desde o primeiro script: o jogo pode perguntar
  // antes do servidor falso entrar (aí o servidor local, sem chave, dizia "indisponível" e sumia o botão).
  const early = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const real = window.fetch.bind(window); const list = ${JSON.stringify(JSON.stringify(plan.acervo || []))}; const plan = JSON.parse(${JSON.stringify(JSON.stringify({ available: plan.available, reason: plan.reason, period: plan.period, remaining: plan.remaining, code: plan.code }))}); window.fetch = (u, i) => { if (u === '/assets/img/indice.json') return Promise.resolve(Response.json(JSON.parse(list))); if (u === '/api/ilustracao/status') { if (plan.code && ((i && i.headers) || {})['X-Codigo'] !== plan.code) return Promise.resolve(Response.json({ ok: true, available: false, reason: 'sem-codigo', period: 'mes', remaining: 0 })); return Promise.resolve(Response.json({ ok: true, available: plan.available !== false, reason: plan.reason || '', period: plan.period, dailyLimit: 20, remaining: plan.remaining ?? 20 })); } return real(u, i); }; })()` });
  await page.openGame();
  await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: early.identifier });
  await fakeServer(plan);
  // Os avisos contam desde antes da primeira tela: o do limite pode sair já no primeiro pedido.
  await page.eval(`(() => { const real = window.showToast; window.__toasts = []; window.showToast = (...args) => { window.__toasts.push(args[0]); return real(...args); }; })()`);
  await page.eval(`UVP_A11Y.setImageMode('${mode}'), ${START}, ${MEET}, renderAll(), window.scrollTo(0, 0), 1`);
  // As técnicas da cultura do capitão chegam antes do primeiro toque: até lá o jogo guarda o toque.
  await page.eval(`UVP_PACOTES.pedir(cultureTechniquePack(state.captainCanon.powerSheet.affinityId))`);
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
    // Reabre: a imagem vem do aparelho, sem pedir de novo. Confere pela pessoa: a ilha do início já tem imagem no acervo de verdade.
    await pause(400);
    // O acervo de verdade já tem centenas de ilhas: ao reabrir, ele fica vazio desde o primeiro script,
    // senão a ilha pode vir do acervo (sem blob) conforme quem carrega primeiro.
    const noAcervo = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const real = window.fetch.bind(window); window.fetch = (u, i) => (u === '/assets/img/indice.json' ? Promise.resolve(Response.json([])) : real(u, i)); })()` });
    await page.openGame();
    await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: noAcervo.identifier });
    await fakeServer({});
    await page.eval(`document.getElementById('cena-imagens').scrollIntoView(), 1`);
    await until(`(document.querySelector('#cena-imagens [aria-label$="${who}"] img') || {src:''}).src.startsWith('blob:')`, 'imagem guardada');
    assert.deepEqual((await page.eval('window.__asked')).filter(a => a.kind === 'pessoa'), []);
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
    await page.eval(`(document.getElementById('cena-imagens').scrollIntoView(), 1)`);
    await until(`window.__toasts.some(m => /amanhã/i.test(m))`, 'aviso');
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

  await t('NAV-05 o jogo novo espera o toque; a janela gera e gera de novo', async () => {
    await fresh({}, 'toque');
    assert.equal(await page.eval(`(localStorage.clear(), UVP_STORE.loadPrefs().images)`), 'toque');
    await page.eval(`(document.getElementById('cena-imagens').scrollIntoView(), 1)`);
    await pause(800);
    assert.deepEqual(await page.eval('window.__asked'), []);
    await page.eval(`document.querySelector('#cena-imagens [data-ilu-abrir^="ilha:"]').click()`);
    await until(`Boolean(document.getElementById('ilu-desenhar'))`, 'botão Gerar imagem');
    assert.equal(await page.eval(`document.getElementById('ilu-desenhar').textContent`), 'Gerar imagem');
    await page.eval(`document.getElementById('ilu-desenhar').click()`);
    await until(`(document.getElementById('ilu-desenhar') || {}).textContent === 'Gerar de novo'`, 'imagem pronta');
    await page.eval(`document.getElementById('ilu-desenhar').click()`);
    await until(`window.__asked.length === 2 && Boolean(document.getElementById('ilu-desenhar'))`, 'segunda versão');
    assert.deepEqual((await page.eval('window.__asked')).map(a => a.variant), [0, 1]);
  });

  await t('NAV-06 boato abre com explicação, sem o rosto do acervo, e gera se o jogador pedir', async () => {
    await page.eval(`(closeDialog(document.getElementById('modal-overlay')), jumpToTab('dossie'), 1)`);
    await pause(400);
    const rumor = await page.eval(`(() => { const n = state.npcs.find(x => x.status === 'rumor'); illustrationButton('pessoa', n, ''); const b = document.createElement('button'); b.dataset.iluAbrir = illustrationSubject('pessoa', n).key; document.body.append(b); b.click(); b.remove(); return document.querySelector('#ilu-janela img').src; })()`);
    assert.match(rumor, /^data:image\/svg/);
    await until(`/só ouviu falar/.test(document.getElementById('ilu-janela').textContent)`, 'explicação do boato');
    await until(`(document.getElementById('ilu-desenhar') || {}).textContent === 'Gerar imagem'`, 'botão no boato');
  });

  await t('NAV-08 todo cartão de imagem do códex, dos poderes e das telas do mundo tem botão; um toque gera', async () => {
    await fresh({}, 'toque');
    await page.eval('UVP_CODEX_UNICO.carregar().then(() => 1)'); // a leitura vem sob demanda
    const tabs = await page.eval(`(() => {
      const out = {};
      const count = id => { const el = document.getElementById(id); return el.querySelectorAll('[data-ilu-abrir]').length; };
      for (const t of ['mundo', 'tripulacao', 'local', 'dossie']) { jumpToTab(t); out[t] = count('tab-' + t); }
      jumpToTab('poderes');
      for (const p of UVP_POWER_REGISTRY.listProviders()) { document.querySelector('#tab-poderes [data-pwr-tab="' + p.id + '"]').click(); out['poderes:' + p.id] = count('tab-poderes'); }
      jumpToTab('codex');
      const hub = document.getElementById('tab-codex');
      for (const c of ['unico', 'islands', 'bestiary', 'factions', 'cultures', 'powers', 'items', 'mysteries', 'moments', 'lore']) {
        const b = hub.querySelector('[data-hub-cat="' + c + '"], [data-hub-jump="' + c + '"]');
        b.click(); out['codex:' + c] = count('tab-codex');
      }
      return out;
    })()`);
    assert.deepEqual(Object.entries(tabs).filter(([, n]) => !n), []);
    await page.eval(`(document.querySelector('#tab-codex [data-ilu-abrir^="cena:"]').click(), 1)`);
    await until(`Boolean(document.getElementById('ilu-desenhar'))`, 'botão na janela');
    await page.eval(`document.getElementById('ilu-desenhar').click()`);
    await until(`(document.getElementById('ilu-desenhar') || {}).textContent === 'Gerar de novo'`, 'cena gerada');
    assert.deepEqual((await page.eval('window.__asked')).map(a => a.kind), ['cena']);
    assert.deepEqual(page.exceptions, []);
  });

  await t('NAV-09 aviso do Antigravity chega ao jogador: sem conta; em outro aparelho vira pedido', async () => {
    const open = `(document.querySelector('#cena-imagens [data-ilu-abrir^="cena:"]').click(), 1)`;
    const note = `document.querySelector('#ilu-janela [role="status"]').textContent`;
    await fresh({ status: 502, error: 'O Antigravity deste computador está sem conta.' }, 'toque');
    await page.eval(open);
    await until(`Boolean(document.getElementById('ilu-desenhar'))`, 'botão');
    await page.eval(`document.getElementById('ilu-desenhar').click()`);
    await until(`/sem conta/.test(${note})`, 'aviso de conta');
    await fresh({ available: false, reason: 'outro-aparelho' }, 'toque');
    await page.eval(open);
    await until(`Boolean(document.getElementById('ilu-pedir'))`, 'em outro aparelho o caminho é o pedido');
    assert.equal(await page.eval(`Boolean(document.getElementById('ilu-desenhar'))`), false);
  });

  await t('NAV-12 no celular o botão vira pedido no GitHub; a imagem entregue aparece e fica no aparelho', async () => {
    await fresh({ available: false }, 'toque');
    const open = `(document.querySelector('#cena-imagens [data-ilu-abrir^="cena:"]').click(), 1)`;
    const thumb = `document.querySelector('#cena-imagens [data-ilu^="cena:"]')`;
    await page.eval(open);
    await until(`Boolean(document.getElementById('ilu-pedir'))`, 'link do pedido');
    const link = new URL(await page.eval(`document.getElementById('ilu-pedir').href`));
    const body = link.searchParams.get('body');
    assert.equal(link.origin + link.pathname, 'https://github.com/Yusukepkl/RPG/issues/new');
    assert.ok(link.href.length < 8000, 'link curto o bastante para o GitHub: ' + link.href.length);
    const file = /arquivo: (cena-[a-z0-9]+-[a-z0-9]+\.webp)/.exec(body)[1];
    assert.equal(link.searchParams.get('title'), 'Imagem: ' + file);
    assert.match(body, /seção 8 do GEMINI\.md[\s\S]*branch: imagens-do-jogo[\s\S]*tamanho: 1024x576[\s\S]*aparência: Lugar e momento/);
    assert.ok(!body.includes('Nara'), 'o nome do capitão não sai no pedido público');
    await page.eval(`(() => { const a = document.getElementById('ilu-pedir'); a.addEventListener('click', e => e.preventDefault()); a.click(); })()`);
    await until(`/Imagem pedida/.test(document.querySelector('#ilu-janela [role="status"]').textContent)`, 'aviso de pedida');
    await until(`${thumb}.closest('.ilu-botao').classList.contains('ilu-pedida')`, 'selo Pedida');
    assert.deepEqual(await page.eval('window.__asked'), []);
    const back = `document.dispatchEvent(new Event('visibilitychange'))`;
    await page.eval(`(window.__delivered = true, window.__fetched = [], ${back}, 1)`);
    await pause(300);
    assert.deepEqual(await page.eval('window.__fetched'), [], 'não insiste no GitHub antes de 5 minutos');
    await page.eval(`(() => { const now = Date.now.bind(Date); Date.now = () => now() + 6 * 60 * 1000; ${back}; })()`);
    await until(`${thumb}.src.startsWith('blob:')`, 'imagem entregue na tela');
    assert.deepEqual(await page.eval('window.__fetched'), ['https://raw.githubusercontent.com/Yusukepkl/RPG/imagens-do-jogo/' + file]);
    await pause(300);
    const row = await page.eval(`new Promise(done => { indexedDB.open('uma-vida-de-pirata-imagens').onsuccess = e => { const db = e.target.result;
      db.transaction('imagens').objectStore('imagens').getAll().onsuccess = q => { db.close(); done(q.target.result.map(r => [Boolean(r.blob), r.order || ''])); }; }; })`);
    assert.deepEqual(row, [[true, '']], 'guardada no aparelho, sem pedido pendente');
    assert.deepEqual(page.exceptions, []);
  });

  await t('NAV-13 copiar o pedido: vai para a área de transferência ou aparece para copiar à mão', async () => {
    await fresh({ available: false }, 'toque');
    await page.eval(`(document.querySelector('#cena-imagens [data-ilu-abrir^="pessoa:"]:not(.ilu-pronta)').click(), 1)`);
    await until(`Boolean(document.getElementById('ilu-copiar'))`, 'botão de copiar');
    await page.eval(`(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__copied = t; } } }); document.getElementById('ilu-copiar').click(); })()`);
    await until(`/^Pedido de imagem[\\s\\S]*arquivo: pessoa-/.test(window.__copied || '')`, 'texto copiado');
    await until(`/Pedir outra vez/.test(document.getElementById('ilu-pedir').textContent)`, 'pedido anotado');
    await page.eval(`(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => { throw new Error('bloqueado'); } } }); document.getElementById('ilu-copiar').click(); })()`);
    await until(`!document.getElementById('ilu-pedido').classList.contains('hidden')`, 'texto à mostra');
  });

  await t('NAV-14 servidor com código: pede uma vez, avisa o errado, gera com o certo e não mostra o código no save', async () => {
    await fresh({ code: 'mar-aberto-77', period: 'mes', remaining: 9 }, 'toque');
    const note = `document.querySelector('#ilu-janela [role="status"]').textContent`;
    const type = c => page.eval(`(() => { const f = document.getElementById('ilu-codigo'); f.elements.codigo.value = '${c}'; f.requestSubmit(); })()`);
    await page.eval(`(document.querySelector('#cena-imagens [data-ilu-abrir^="cena:"]').click(), 1)`);
    await until(`Boolean(document.getElementById('ilu-codigo'))`, 'campo do código');
    assert.equal(await page.eval(`Boolean(document.getElementById('ilu-pedir') || document.getElementById('ilu-desenhar'))`), false);
    await type('codigo-errado');
    await until(`/não confere/.test(${note})`, 'aviso de código errado');
    await type('mar-aberto-77');
    await until(`(document.getElementById('ilu-desenhar') || {}).textContent === 'Gerar de novo'`, 'imagem sai sem segundo toque');
    assert.match(await page.eval(`document.getElementById('ilu-janela').textContent`), /Restam \d+ neste mês/);
    assert.equal((await page.eval('window.__asked')).length, 1);
    assert.equal((await page.eval('window.__asked'))[0].code, 'mar-aberto-77');
    assert.equal(await page.eval(`JSON.stringify(state).includes('mar-aberto-77')`), false);
  });

  await t('NAV-10 a imagem aberta de dentro da ficha do códex fica por cima; Esc volta para a ficha', async () => {
    await fresh({}, 'toque');
    const seen = await page.eval(`(() => {
      UVP_EXPANSAO_COLOSSAL.openEntityModal(UVP_EXPANSAO_COLOSSAL.getAllEntities()[0].id);
      document.querySelector('#uvp-exp-modal-root [data-ilu-abrir]').click();
      const r = document.getElementById('modal-close').getBoundingClientRect();
      const top = document.getElementById('modal-overlay').contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      const over = document.getElementById('modal-overlay');
      return [top, over.classList.contains('hidden'), over.style.zIndex, Boolean(document.getElementById('uvp-exp-modal-root'))];
    })()`);
    assert.deepEqual(seen, [true, true, '', true]);
  });

  await t('NAV-11 o selo "Gerar" cabe em uma linha até na miniatura menor', async () => {
    await fresh({}, 'toque');
    // O códex pesado só baixa quando a tela pede: aqui ele chega antes, para as abas abrirem na mesma hora.
    await page.eval("UVP_PACOTES.pedir('jutsus', 'lore')");
    const lines = await page.eval(`(() => { jumpToTab('codex'); document.querySelector('#tab-codex [data-hub-cat="bestiary"]').click();
      const s = getComputedStyle(document.querySelector('#tab-codex .ilu-botao'), '::after');
      return [s.content, s.whiteSpace]; })()`);
    assert.deepEqual(lines, ['"Gerar"', 'nowrap']);
  });

  await t('NAV-15 no celular, "Gerar imagem" aparece na primeira tela da cena, sem esperar o servidor', async () => {
    await fresh({ code: 'mar-aberto-77' }, 'toque');
    const seen = await page.eval(`(() => {
      jumpToTab('jogar'); window.scrollTo(0, 0);
      const b = document.querySelector('#tab-jogar .ilu-chamar');
      const r = b.getBoundingClientRect();
      return { label: b.textContent, h: r.height, right: r.right <= innerWidth, before: r.bottom <= document.querySelector('#cena-narracao p').getBoundingClientRect().top && r.bottom < 600, thumb: getComputedStyle(document.querySelector('#cena-imagens .ilu-botao:not(.ilu-pronta)'), '::after').content };
    })()`);
    assert.equal(seen.label, 'Gerar imagem');
    assert.deepEqual([seen.right, seen.before, seen.thumb], [true, true, '"Gerar"']);
    await page.eval(`(document.querySelector('#tab-jogar .ilu-chamar').click(), 1)`);
    await until(`Boolean(document.getElementById('ilu-codigo'))`, 'campo do código');
    await page.eval(`(() => { const f = document.getElementById('ilu-codigo'); f.elements.codigo.value = 'mar-aberto-77'; f.requestSubmit(); })()`);
    await until(`document.querySelector('#tab-jogar .ilu-chamar').textContent === 'Ver imagem'`, 'imagem sai logo depois do código');
    await page.eval(`(UVP_A11Y.setImageMode('nunca'), 1)`);
    assert.equal(await page.eval(`getComputedStyle(document.querySelector('#tab-jogar .ilu-chamar')).display`), 'none');
    await page.eval(`(UVP_A11Y.setImageMode('toque'), 1)`);
    assert.deepEqual(page.exceptions, []);
  });

  await t('NAV-16 criatura, poder e bandeira mostram o acervo pelo código do códex; sem imagem, a silhueta', async () => {
    const acervo = [
      { kind: 'criatura', id: 'bst-02', name: 'Nome antigo da enguia', appearance: 'Corpo comprido.', src: '/assets/img/criaturas/enguia-sino-de-recife.webp' },
      { kind: 'criatura', id: 'bst-01', name: 'Leviatã', appearance: '', src: null },
      { kind: 'poder', id: 'ESTAGIOS-haki', name: 'Escada', appearance: '', src: '/assets/img/poderes/vontade-adormecida-a-vontade-de-lenda.webp' },
      { kind: 'bandeira', id: 'TR-001', name: 'Outro nome', appearance: '', src: '/assets/img/poderes/voto-de-vida.webp' }
    ];
    const shown = (id) => `[...document.querySelectorAll('${id} img[data-ilu]')].map(i => [i.dataset.ilu.split(':')[0], i.getAttribute('src').startsWith('data:') ? 'silhueta' : i.getAttribute('src').split('/').pop()])`;
    // A imagem só é procurada quando entra na área visível: a rolagem animada passaria por cima.
    const see = (sel) => `(document.querySelector('${sel}').scrollIntoView({ behavior: 'instant', block: 'center' }), 1)`;
    await fresh({ acervo, available: false }, 'toque');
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
