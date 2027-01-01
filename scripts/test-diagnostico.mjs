#!/usr/bin/env node
// Correções do diagnóstico de 2026-12-24: luta com resposta, ação livre, navio, narração no lugar
// certo e sem repetir, telas curtas no celular e botão de prosa que some sem servidor.
// LUT, LIV, NAV, LUG, REP e TXT rodam em VM; TEL, PRO, MES e ENC, no Chromium real com o servidor na porta 3000.
// DG_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.DG_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

const start = (seed, classId = 'combatente') => `(() => {
  const cc = UVP_CHARACTER_CREATION;
  const cls = cc.listClasses().find(c => c.id === '${classId}');
  const st = cc.startCampaign({ age: 22, description: 'Arpoador.', name: 'Rui Maré', classId: cls.id, subclass: cls.subclasses[0], mode: 'so_afinidade', affinityId: 'haki', seed: '${seed}' }, cc.drawFruitOptions(() => 0.3));
  if (!st.ok) throw new Error(JSON.stringify(st));
  window.T = {
    pick: (o) => { const r = advanceScene(o.label, o.outcome, Object.assign({}, o, { silentRender: true })); if (!r.ok) throw new Error(JSON.stringify(r)); return state.currentScene; },
    act: (engineAction, label) => T.pick({ label: label || 'Teste', outcome: 'Rui Maré age.', engineAction }),
    boss: () => { UVP_ARC1.introduceAntagonist(); return state.enginesV6.arc1.antagonist; },
    prose: () => state.currentScene.paragraphs.map(p => p.text).join(' '),
    hp: (id) => UVP_COMBAT_RESOLVER.getActorVitals(id).hp,
    rnd: (seed) => { let x = seed; return () => (x = (x * 16807) % 2147483647) / 2147483647; }
  };
  T.hit = (b) => T.act({ type: 'combat', defenderId: b.npcId, defenderName: b.name, techniqueId: 'TEC-001' }, 'Bater');
})()`;

function boot(seed, classId) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  if (seed) vm.runInContext(start(seed, classId), r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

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
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 25).join('\n') : e);
  }
}

// ---------------------------------------------------------------------------
// Luta com resposta
// ---------------------------------------------------------------------------

await t('LUT-01 quem apanha e fica de pé responde, e a cena conta os dois golpes sem número', () => {
  const sb = boot('luta');
  const r = run(sb, `(() => { const b = T.boss(); const me = T.hp('PLAYER'); const he = T.hp(b.npcId); const s = T.hit(b);
    return { me: me - T.hp('PLAYER'), he: he - T.hp(b.npcId), c: s.combatState, notes: s.mechanicalNotes, first: s.paragraphs[0].text, name: b.name }; })()`);
  assert.ok(r.me > 0, 'o capitão perdeu vida');
  assert.ok(r.he > 0, 'o inimigo perdeu vida');
  assert.equal(r.c.result, 'luta');
  assert.equal(r.c.dealt, r.he);
  assert.equal(r.c.taken, r.me);
  assert.ok(r.notes.some(n => /^Combate:/.test(n)) && r.notes.some(n => /^Revide de/.test(n)), r.notes.join(' | '));
  assert.ok(r.first.includes(r.name) && !/\d/.test(r.first), r.first);
});

await t('LUT-02 golpe que abre a guarda não leva resposta', () => {
  const sb = boot('luta', 'vigia');
  const r = run(sb, `(() => { const b = T.boss(); const f = UVP_POWER_ENGINE.fightChoices(b.npcId); const me = T.hp('PLAYER');
    if (!f.setup) return { skip: Object.keys(f) };
    const x = UVP_COMBAT_RESOLVER.exchange({ defenderId: b.npcId, powerTechniqueId: f.setup.id });
    return { opened: x.result.openedGuard, reply: x.reply, lost: me - T.hp('PLAYER') }; })()`);
  assert.equal(r.opened, true, JSON.stringify(r));
  assert.equal(r.reply, null);
  assert.equal(r.lost, 0);
});

await t('LUT-03 a luta segue na cena seguinte, só com opções de luta, e a tela conta a rodada', () => {
  const sb = boot('luta');
  const r = run(sb, `(() => { const b = T.boss(); T.hit(b); const s = T.pick(state.currentScene.options[0]);
    return { round: s.combatState.round, types: s.options.map(o => o.engineAction && o.engineAction.type), title: s.title, name: b.name, n: s.paragraphs.length }; })()`);
  assert.equal(r.round, 2);
  assert.ok(r.types.every(x => ['combat', 'combat_talk', 'combat_item', 'combat_retreat', 'combat_guard', 'combat_watch', 'combat_goal', 'combat_try', 'arc_antagonist'].includes(x)), r.types.join());
  assert.ok(r.types.includes('combat_retreat'));
  assert.ok(r.title.includes(r.name.slice(0, 8)), r.title);
  assert.ok(r.n <= 3, 'cena curta no meio da briga');
});

await t('LUT-04 a vitória aparece na prosa e no título, e o vencido sai da rua', () => {
  const sb = boot('luta');
  const r = run(sb, `(() => { const b = T.boss(); let s = T.hit(b); let n = 1;
    while (s.combatState.active && n < 20) { s = T.hit(b); n += 1; }
    const next = T.pick(s.options.find(o => o.engineAction && o.engineAction.type === 'rest_respiro') || s.options[0]);
    const names = JSON.stringify([s.options, next.options, next.paragraphs]);
    return { n, res: s.combatState.result, title: s.title, first: s.paragraphs[0].text, name: b.name, mark: state.enginesV6.arc1.milestones.antagonista, fightAgain: /Encarar|Enfrentar/.test(names) && names.includes('Encarar ' + b.name), here: state.npcs.find(x => x.id === b.npcId).islandCode === state.islandCode, me: T.hp('PLAYER') }; })()`);
  assert.equal(r.res, 'vitoria');
  assert.ok(r.title.startsWith(r.name) && / cai$/.test(r.title), r.title);
  assert.ok(/cai|chão/.test(r.first), r.first);
  assert.ok(r.mark);
  assert.equal(r.fightAgain, false);
  assert.equal(r.here, false, 'quem perdeu o cais vai embora');
  assert.ok(r.n >= 5 && r.n <= 12, 'trocas: ' + r.n);
  assert.ok(r.me > 0 && r.me < 90, 'a vitória custa: ' + r.me);
});

await t('LUT-05 cair custa dinheiro, horas e uma ferida que dura, e o jogo segue', () => {
  const sb = boot('luta');
  const r = run(sb, `(() => { const b = T.boss(); state.meta.berries = 10000; T.hp('PLAYER'); state.enginesV6.combat.actorVitals.PLAYER.hp = 2;
    const h0 = state.worldDay * 24 + UVP_CLOCK.getMinute() / 60; const s = T.hit(b); const h1 = state.worldDay * 24 + UVP_CLOCK.getMinute() / 60;
    const poor = (() => { state.meta.berries = 0; state.enginesV6.combat.actorVitals.PLAYER.hp = 1; const x = UVP_COMBAT_RESOLVER.exchange({ defenderId: b.npcId }); return { fallen: x.fallen, berries: state.meta.berries }; })();
    return { c: s.combatState, hours: h1 - h0, inj: state.injuries.filter(i => i.cause === 'COMBAT_DEFEAT').map(i => i.permanent), title: s.title, opts: s.options.length, text: T.prose(), poor, lost: s.mechanicalNotes }; })()`);
  assert.equal(r.c.result, 'derrota');
  assert.equal(r.c.active, false);
  assert.ok(r.hours >= 8 && r.hours < 9, String(r.hours));
  assert.ok(r.inj.length && r.inj.every(p => !p));
  assert.ok(/Rui Maré cai/.test(r.title));
  assert.ok(r.opts > 1 && r.c.captainHp > 1);
  assert.ok(r.lost.some(n => /4\.000 B\$/.test(n)), r.lost.join(' | '));
  assert.equal(r.poor.berries, 0);
  assert.equal(r.poor.fallen.berriesLost, 0);
});

await t('LUT-06 recuar encerra a luta com um golpe mais fraco na saída', () => {
  const sb = boot('luta');
  const r = run(sb, `(() => { const b = T.boss(); let s = T.hit(b); const me = T.hp('PLAYER'); s = T.pick(s.options.find(o => o.engineAction.type === 'combat_retreat'));
    return { c: s.combatState, lost: me - T.hp('PLAYER'), other: s.options.some(o => !o.engineAction || !/^combat/.test(o.engineAction.type)) }; })()`);
  assert.equal(r.c.result, 'recuo');
  assert.equal(r.c.active, false);
  assert.ok(r.lost >= 1 && r.lost <= 8, String(r.lost));
  assert.ok(r.other);
});

await t('LUT-07 candidato ao bando, amigo, civil, bando rival e quem já caiu não viram alvo', () => {
  const sb = boot('luta');
  const r = run(sb, `(() => { const b = T.boss(); const can = UVP_COMBAT_RESOLVER.canFace; const out = { boss: can(b.npcId) };
    const g = UVP_PROCEDURAL_ENGINE.generateCrewCandidate({ classId: 'combatente', free: true, salt: 'x' }); out.candidate = can(g.candidate.id);
    UVP_ARC1.meetRival(); out.rival = can(state.rivalCrew.captainNpcId); state.rivalCrew.estado = 'inimiga'; out.enemyRival = can(state.rivalCrew.captainNpcId);
    const rec = state.npcs.find(n => n.id === b.npcId); rec.relationScore = 2; out.friend = can(b.npcId); rec.relationScore = -4; rec.kind = 'civil'; out.civil = can(b.npcId); rec.kind = 'combatente';
    rec.beatenUntil = state.worldDay + 2; out.beaten = can(b.npcId); return out; })()`);
  assert.deepEqual(r, { boss: true, candidate: false, rival: false, enemyRival: true, friend: false, civil: false, beaten: false });
});

await t('LUT-08 um capitão novo de qualquer classe vence o chefe do cais no aço, e sai machucado', () => {
  for (const cls of ['combatente', 'cozinheiro', 'medico', 'navegador', 'musico']) {
    const sb = boot('equilibrio', cls);
    const r = run(sb, `(() => { const b = T.boss(); let x; let n = 0; do { x = UVP_COMBAT_RESOLVER.exchange({ defenderId: b.npcId }); n += 1; UVP_WORLD_SIM.advanceHours(1, 't'); } while (!x.fallen && !x.result.defenderDefeated && n < 30); return { n, won: x.result.defenderDefeated, me: T.hp('PLAYER') / UVP_COMBAT_RESOLVER.getActorVitals('PLAYER').maxHp }; })()`);
    assert.ok(r.won, cls + ' ' + JSON.stringify(r));
    assert.ok(r.me < 0.75, cls + ' ' + JSON.stringify(r));
  }
});

// ---------------------------------------------------------------------------
// Ação livre
// ---------------------------------------------------------------------------

/** Lê a frase e, quando ela vira ação, joga. Devolve o que o motor entendeu e o que mudou. */
const FREE = `T.free = (text) => { const n = state.meta.sceneNumber; const r = UVP_NARRATIVE_ENGINE.readFreeMove(text);
  if (r.ok) T.pick(Object.assign({}, r.meta, { label: r.label, outcome: r.outcome }));
  return { ok: r.ok, ask: r.ask || '', understood: Boolean(r.understood), type: r.ok && r.meta.engineAction ? r.meta.engineAction.type : '', moved: state.meta.sceneNumber - n, prose: T.prose(), notes: state.currentScene.mechanicalNotes }; };`;

await t('LIV-01 frase comum do jogador vira a ação de verdade, com o motor certo', () => {
  const cases = [
    ['Vou descansar um pouco', ['rest_respiro']],
    ['Treinar meu poder atrás do cais', ['train_power']],
    ['Procurar alguém para o bando', ['seek_companion', 'recruit']],
    ['Investigar os boatos da taverna', ['clue', 'scout_place']],
    ['Subir a trilha e explorar a ilha', ['scout_place']]
  ];
  cases.forEach(([text, types]) => {
    const sb = boot('livre');
    const r = run(sb, `(() => { ${FREE} return T.free(${JSON.stringify(text)}); })()`);
    assert.equal(r.ok, true, text + ': ' + r.ask);
    assert.equal(r.understood, true, text);
    assert.ok(types.includes(r.type), text + ' virou ' + r.type);
    assert.equal(r.moved, 1);
  });
});

await t('LIV-02 zarpar para uma ilha escrita começa a viagem; sem dizer para onde, o jogo pergunta e a cena não anda', () => {
  const sb = boot('livre');
  const r = run(sb, `(() => { ${FREE} state.meta.berries = 50000; const ask = T.free('Quero zarpar'); const d = UVP_VOYAGE_ENGINE.suggestDestinations()[0]; const go = T.free('Zarpar para ' + d.name);
    return { ask, go, to: d.code, v: state.enginesV6.voyage.active && state.enginesV6.voyage.active.toCode }; })()`);
  assert.equal(r.ask.ok, false);
  assert.equal(r.ask.moved, 0);
  assert.match(r.ask.ask, /para onde/i);
  assert.equal(r.go.ok, true, r.go.ask);
  assert.equal(r.v, r.to);
});

await t('LIV-03 o que o capitão diz que não quer fazer não acontece, e frase solta não mexe em número', () => {
  const sb = boot('livre');
  const r = run(sb, `(() => { ${FREE} const m = () => [state.meta.berries, T.hp('PLAYER'), state.meta.hull];
    const no = UVP_NARRATIVE_ENGINE.readFreeMove('Não vou atacar ninguém'); const a = m(); const f = T.free('Assobiar uma música triste'); return { no: no.ok && no.meta.engineAction ? no.meta.engineAction.type : '', f, same: JSON.stringify(a) === JSON.stringify(m()) }; })()`);
  assert.notEqual(r.no, 'combat');
  assert.deepEqual([r.f.ok, r.f.understood, r.f.type, r.same], [true, false, '', true]);
  assert.match(r.f.prose, /Assobiar uma música triste/);
});

await t('LIV-04 no meio da briga, a frase vira golpe, recuo ou tempo perdido', () => {
  const act = (text) => run(boot('luta'), `(() => { ${FREE} T.hit(T.boss()); return T.free(${JSON.stringify(text)}); })()`);
  assert.equal(act('Bato nele com tudo').type, 'combat');
  assert.equal(act('Fugir daqui').type, 'combat_retreat');
  const idle = act('Contar uma piada');
  assert.equal(idle.type, 'combat_stall');
  assert.equal(idle.moved, 1);
});

// ---------------------------------------------------------------------------
// Navio e viagem
// ---------------------------------------------------------------------------

await t('NAV-01 capitão novo não tem navio: viaja de passagem no próprio mar, e nunca cruza para outro', () => {
  const sb = boot('mar');
  const r = run(sb, `(() => { state.meta.berries = 50000; const V = UVP_VOYAGE_ENGINE; const near = V.suggestDestinations(); const hull = state.enginesV6.craft.wear.hull;
    const gl = V.startVoyage(null, 'GL-010'); const hell = V.startVoyage(null, ALL_ISLANDS.find(i => i.sea === 'Inferno').code);
    const ok = V.startVoyage(null, near[0].code); const p = state.enginesV6.voyage.active; for (let i = 0; i < 30 && state.enginesV6.voyage.active; i++) V.advanceVoyageDay();
    return { own: hasOwnShip(), seas: near.map(d => d.sea), gl: [gl.ok, gl.code], hell: [hell.ok, hell.code], ok: ok.ok, passage: Boolean(p && p.passage), hullLost: hull - state.enginesV6.craft.wear.hull, here: state.islandCode === near[0].code }; })()`);
  assert.equal(r.own, false);
  assert.ok(r.seas.length && r.seas.every(s => s === 'Mar do Leste'), r.seas.join());
  assert.deepEqual(r.gl, [false, 'NO_SHIP']);
  assert.deepEqual(r.hell, [false, 'HELL_GATE']);
  assert.deepEqual([r.ok, r.passage, r.hullLost, r.here], [true, true, 0, true]);
});

await t('NAV-02 comprar o barco cobra o preço e abre os outros três mares; a Grande Linha pede bando pronto, e o Inferno continua só pelo portal', () => {
  const sb = boot('mar');
  const r = run(sb, `(() => { state.meta.berries = SHIP_RULES.boatPrice + 90000; const V = UVP_VOYAGE_ENGINE; T.act({ type: 'buy_boat' }, 'Comprar um barco');
    const plan = V.planVoyage(null, 'WB-351'); const gl = V.planVoyage(null, 'GL-010'); const hell = V.startVoyage(null, ALL_ISLANDS.find(i => i.sea === 'Inferno').code);
    return { own: hasOwnShip(), left: state.meta.berries, block: plan.block, gl: gl.block.code, hell: hell.code }; })()`);
  assert.equal(r.own, true);
  assert.ok(r.left <= 90000);
  assert.equal(r.block, null);
  assert.equal(r.gl, 'GRAND_LINE_GATE');
  assert.equal(r.hell, 'HELL_GATE');
});

await t('NAV-03 viagem jogada pela cena chega ao porto, com o nome dele na prosa', () => {
  for (const ship of [false, true]) {
    const sb = boot('mar');
    const r = run(sb, `(() => { state.meta.berries = 50000; if (${ship}) state.meta.shipName = 'Maré Alta'; const d = UVP_VOYAGE_ENGINE.suggestDestinations()[0]; T.act({ type: 'set_sail', toCode: d.code }, 'Zarpar'); const out = [];
      for (let i = 0; i < 30 && state.enginesV6.voyage.active; i++) { state.meta.supplies = 90; T.pick(state.currentScene.options.find(o => o.engineAction && o.engineAction.type === 'voyage_day')); out.push(state.currentScene.premise); }
      return { here: state.islandCode === d.code, last: out[out.length - 1], out, name: d.name }; })()`);
    assert.equal(r.here, true, JSON.stringify(r));
    assert.ok(r.last.includes(r.name), r.last);
    assert.equal(new Set(r.out).size, r.out.length, 'dia de mar repetido: ' + r.out.join(' | '));
  }
});

await t('NAV-04 save antigo de quem já navegou ganha navio; o de quem nunca saiu, não', () => {
  const r = run(boot('mar'), `(() => { const g = UVP_VOYAGE_ENGINE.grantOldSaveShip; const none = g(); state.enginesV6.voyage.completed.push({ toCode: 'EB-002' }); const had = g(); return { none, had, own: hasOwnShip() }; })()`);
  assert.deepEqual(r, { none: false, had: true, own: true });
});

// ---------------------------------------------------------------------------
// Lugar certo e sem repetir
// ---------------------------------------------------------------------------

const PLAY = (n) => `(() => { const rnd = T.rnd(7); const out = []; for (let i = 0; i < ${n}; i++) { const opts = state.currentScene.options; const s = T.pick(opts[Math.floor(rnd() * opts.length)]);
  out.push({ sea: Boolean(state.enginesV6.voyage.active), ship: hasOwnShip(), text: s.paragraphs.filter(p => p.speaker === 'Narrador').map(p => p.text), all: s.paragraphs.map(p => p.text).join(' ') }); } return out; })()`;

await t('LUG-01 em 60 cenas, a prosa não põe convés próprio em terra nem mostra código', () => {
  ['lugar', 'mar-3'].forEach(seed => {
    const r = run(boot(seed), PLAY(60));
    r.forEach((s, i) => {
      assert.doesNotMatch(s.all, /\b(?:LOC|NPC|GL|EB|ORG|MYS|ITEM|SYS)-\d{3}\b|undefined|\bnull\b|NaN/, 'cena ' + i);
      if (!s.ship && !s.sea) assert.doesNotMatch(s.all, /\bnosso navio\b|\bconvés do bando\b|\bporão do bando\b/i, 'cena ' + i + ': ' + s.all);
      if (s.sea) assert.doesNotMatch(s.text.join(' '), /\bna taverna\b|\brua do mercado\b/i, 'cena ' + i);
    });
  });
});

await t('REP-01 em 60 cenas, nenhum parágrafo do narrador volta antes de 9 cenas', () => {
  const r = run(boot('repete'), PLAY(60));
  const last = new Map(); const bad = [];
  r.forEach((s, i) => s.text.filter(x => x.length > 40).forEach(x => { if (last.has(x) && i - last.get(x) < 9) bad.push([last.get(x), i, x.slice(0, 90)]); last.set(x, i); }));
  assert.deepEqual(bad, []);
});

// ---------------------------------------------------------------------------
// Texto para quem joga
// ---------------------------------------------------------------------------

await t('TXT-01 código vira nome, e nota de bastidor some; frase comum fica igual', () => {
  const r = run(boot(), `(() => { const isl = ALL_ISLANDS.find(i => i.code === 'GL-013'); return { name: isl.name, a: textForPlayer('Rota até GL-013'), b: textForPlayer(isl.name + ' (GL-013)'), plain: textForPlayer('O vento muda duas vezes.'), dot: textForPlayer(' · preços normais'), glossary: glossaryForPlayer([{ term: 'Correio', def: 'x' }].concat(state.glossary)).map(g => g.term) }; })()`);
  assert.equal(r.a, 'Rota até ' + r.name);
  assert.equal(r.b, r.name);
  assert.equal(r.plain, 'O vento muda duas vezes.');
  assert.equal(r.dot, ' · preços normais');
  assert.ok(r.glossary.includes('Correio'));
  assert.deepEqual(r.glossary.filter(x => /engine|vetorial|transa[cç]|pipeline/i.test(x)), []);
});

// ---------------------------------------------------------------------------
// Celular de verdade
// ---------------------------------------------------------------------------

const wantsBrowser = !ONLY.length || ONLY.some(id => /^(TEL|PRO|MES|ENC)/.test(id));
if (wantsBrowser) {
  const { page, close } = await openRealBrowser();
  const pause = (ms) => new Promise(ok => setTimeout(ok, ms));
  const TABS = ['jogar', 'local', 'missoes', 'mundo', 'tripulacao', 'poderes', 'codex', 'dossie'];
  try {
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval('localStorage.clear()');

    await t('TEL-01 criar a campanha: o nome vem na primeira tela, e sem ele o foco vai para lá', async () => {
      const r = await page.eval(`(() => { window.scrollTo(0, 0); const top = document.getElementById('init-cap-only').getBoundingClientRect().top; document.getElementById('btn-start-campaign').click(); return { top, focus: document.activeElement.id, started: state.started }; })()`);
      assert.ok(r.top < 844, 'nome a ' + r.top + 'px');
      assert.equal(r.focus, 'init-cap-only');
      assert.ok(!r.started);
    });

    await page.eval(start('tela') + ', renderAll(true), 1');
    await pause(300);

    await t('TEL-02 nenhuma aba passa de 7 telas de celular, nem vaza da largura', async () => {
      const r = [];
      for (const tab of TABS) {
        await page.eval(`jumpToTab('${tab}')`);
        await pause(180);
        r.push([tab, ...await page.eval(`[document.documentElement.scrollHeight / innerHeight, document.documentElement.scrollWidth]`)]);
      }
      assert.deepEqual(r.filter(x => x[1] > 7 || x[2] > 391), [], JSON.stringify(r));
    });

    await t('TEL-03 parte dobrada abre com um toque e continua aberta depois de redesenhar', async () => {
      const r = await page.eval(`(async () => {
        const waitFor = async (test, attempts = 60) => {
          for (let i = 0; i < attempts; i++) { if (test()) return true; await new Promise(ok => setTimeout(ok, 50)); }
          return false;
        };
        jumpToTab('dossie');
        const closedReady = await waitFor(() => [...document.querySelectorAll('#tab-dossie details.uvp-fold')]
          .some(d => d.querySelector(':scope > summary h1, :scope > summary h2, :scope > summary h3') && !d.open && d.getClientRects().length));
        if (!closedReady) return { found: false, opened: false, restored: false };
        const shut = [...document.querySelectorAll('#tab-dossie details.uvp-fold')]
          .find(d => d.querySelector(':scope > summary h1, :scope > summary h2, :scope > summary h3') && !d.open && d.getClientRects().length);
        const summary = shut.querySelector(':scope > summary');
        const title = summary.textContent.trim();
        summary.click();
        const opened = await waitFor(() => shut.open);
        if (!opened) return { found: true, opened: false, restored: false };
        await new Promise(ok => setTimeout(ok, 50));
        _uvpRenderTabById('dossie');
        const restored = await waitFor(() => [...document.querySelectorAll('#tab-dossie details.uvp-fold')]
          .some(d => d.open && d.querySelector(':scope > summary').textContent.trim() === title));
        return { found: true, opened, restored };
      })()`);
      assert.deepEqual(r, { found: true, opened: true, restored: true });
    });

    await t('TEL-04 um recado por vez na tela', async () => {
      assert.deepEqual(await page.eval(`(() => { showToast('um'); showToast('dois'); const b = document.getElementById('toast-box'); return [b.children.length, b.textContent]; })()`), [1, 'dois']);
    });

    await t('TEL-05 nenhuma aba mostra código nem palavra de bastidor', async () => {
      const bad = [];
      for (const tab of TABS) {
        await page.eval(`(() => { jumpToTab('${tab}'); document.querySelectorAll('#tab-${tab} details').forEach(d => { d.open = true; }); })()`);
        await pause(150);
        const text = await page.eval(`document.getElementById('tab-${tab}').innerText`);
        (text.match(/\b(?:LOC|NPC|GL|EB|WB|NB|SB|ORG|MYS|ITEM|SYS|TEC|EVT)-\d{3}\b|\bUVP_\w+|\bpipeline\b|\bvetorial\b|\bplugável\b|\bundefined\b|\bNaN\b/gi) || []).forEach(x => bad.push(tab + ': ' + x));
      }
      assert.deepEqual(bad, []);
    });

    await t('PRO-01 sem servidor de IA, o botão de enriquecer a prosa não aparece', async () => {
      const r = await page.eval(`(async () => { const real = window.fetch; window.fetch = (u, o) => String(u).includes('/api/narrate') ? Promise.reject(new TypeError('fora do ar')) : real(u, o); jumpToTab('jogar'); const on = await checkAiNarrator(); window.fetch = real; const b = document.getElementById('btn-ai-enrich-scene'); return [on, !b || b.getClientRects().length === 0]; })()`);
      assert.deepEqual(r, [false, true]);
    });

    await t('MES-01 a Mesa do Mestre só existe com o modo mestre ligado, e desligar tira o jogador dela', async () => {
      const r = await page.eval(`(() => { const tabs = () => [...document.querySelectorAll('[data-tab="mesa"], [data-pillar="mesa"]')].filter(e => e.getClientRects().length).length; const seen = () => [...document.querySelectorAll('.gm-only')].filter(e => e.getClientRects().length).length;
        jumpToTab('jogar'); const off = [tabs(), seen()]; jumpToTab('mesa'); const refused = _uvpGetActiveTab(); UVP_A11Y.setMasterMode(true); jumpToTab('mesa'); const on = _uvpGetActiveTab(); UVP_A11Y.setMasterMode(false); return { off, refused, on, after: _uvpGetActiveTab() }; })()`);
      assert.deepEqual(r.off, [0, 0]);
      assert.notEqual(r.refused, 'mesa');
      assert.deepEqual([r.on, r.after], ['mesa', 'jogar']);
    });

    await t('MES-02 Banco e Regras só abrem no modo mestre: fora dele, nem na barra do Códex, nem por atalho, nem pela busca', async () => {
      const r = await page.eval(`(() => {
        const sub = () => { jumpToTab('codex'); return [...document.querySelectorAll('[data-subnav-tab]')].map(b => b.dataset.subnavTab); };
        const opens = (t) => { jumpToTab('jogar'); jumpToTab(t); return _uvpGetActiveTab() === t; };
        const altZero = () => { jumpToTab('jogar'); document.dispatchEvent(new KeyboardEvent('keydown', { key: '0', altKey: true })); return _uvpGetActiveTab(); };
        const rule = () => proQuickSearch('banco').some(h => h.kind === 'Regra');
        const look = () => [sub(), opens('banco'), opens('mecanicas'), altZero(), rule()];
        const off = look(); UVP_A11Y.setMasterMode(true); const on = look(); jumpToTab('mecanicas'); UVP_A11Y.setMasterMode(false);
        return { off, on, after: _uvpGetActiveTab() }; })()`);
      assert.deepEqual(r.off, [['codex', 'dossie'], false, false, 'jogar', false]);
      assert.deepEqual(r.on, [['codex', 'dossie', 'banco', 'mecanicas'], true, true, 'banco', true]);
      assert.equal(r.after, 'jogar');
    });

    await t('MES-03 o que era ação do jogador continua à mão sem o modo mestre: Local, Navio, facções e Opções', async () => {
      // As técnicas da cultura do capitão chegam antes do primeiro toque: até lá o jogo guarda o toque.
      await page.eval(`UVP_PACOTES.pedir(cultureTechniquePack(state.captainCanon.powerSheet.affinityId))`);
      const r = await page.eval(`(() => {
        const has = (tab, sels) => sels.filter(s => !document.querySelector('#tab-' + tab + ' ' + s));
        state.prisonersList = [{ id: 'PR-T', name: 'Ulisses', status: 'Detido' }]; state.meta.shipName = 'Gaivota'; state.factions[0].heat = 3; state.debts = [{ title: 'x', amount: 500, day: 1 }];
        jumpToTab('local'); renderLocalV2(); const local = has('local', ['#btn-mh-bribe', '#btn-mh-hide', '#btn-sv-resupply', '#btn-desk-rest', '#local-mercado-negro']);
        tripSubTab = 'lavender'; jumpToTab('tripulacao'); renderTripulacaoV2(); const ship = has('tripulacao', ['[data-repair="hull"]', '[data-repair="rigging"]', '[data-repair="weapons"]', '#btn-desk-forge', '.pr-btn', '.pr-deliver-btn']);
        jumpToTab('mundo'); renderMundo(); const fac = has('mundo', ['[data-truce]']); const heat = state.factions[0].heat; document.querySelector('#tab-mundo [data-truce]').click(); const cooler = heat - state.factions[0].heat;
        const day = state.worldDay, h0 = state.sceneTimeHour; jumpToTab('local'); document.getElementById('btn-desk-rest').click(); const rested = state.worldDay !== day || state.sceneTimeHour !== h0;
        openOptionsModal(); const modal = document.getElementById('modal-body'); const options = ['.bsave-btn', '#btn-export-json', '#btn-import-json', '#cfg-narrator-select'].filter(s => !modal.querySelector(s));
        const firstTitle = modal.querySelector('h3').textContent; closeDialog(document.getElementById('modal-overlay'));
        const ids = [...document.querySelectorAll('[id]')].map(e => e.id); return { local, ship, fac, cooler, rested, options, firstTitle, repeated: ids.filter((x, i) => ids.indexOf(x) !== i) }; })()`);
      assert.deepEqual(r, { local: [], ship: [], fac: [], cooler: 1, rested: true, options: [], firstTitle: 'Campanhas guardadas', repeated: [] });
    });

    await t('MES-04 o desfecho e o botão de disparar um momento são de quem mestra, e o conserto cobra o preço da tela', async () => {
      await page.openGame();
      const r = await page.eval(`(() => {
        const see = () => { UVP_CODEX_HUB.ui.cat = 'moments'; jumpToTab('codex'); renderCodex(); const tab = document.getElementById('tab-codex');
          return { ending: tab.innerText.includes(ev.consequences.slice(0, 40)), force: [...tab.querySelectorAll('[data-hub-evt]')].some(b => b.offsetParent !== null) }; };
        const ev = UVP_EXPANSAO_COLOSSAL.db.events.find(e => !UVP_EXPANSAO_COLOSSAL.isEventActivated(e.id)); const player = see();
        UVP_A11Y.setMasterMode(true); setGmMode(true); const master = see(); setGmMode(false); UVP_A11Y.setMasterMode(false);
        const eng = UVP_CRAFT_ENGINE; state.meta.shipName = 'Gaivota'; state.meta.berries = 900000; state.enginesV6.craft.wear.hull = 40;
        const quote = eng.repairQuote(); eng.repairPart('hull');
        return { player, master, paid: 900000 - state.meta.berries === quote.cost, gain: state.enginesV6.craft.wear.hull - 40 === quote.gain }; })()`);
      assert.deepEqual(r, { player: { ending: false, force: false }, master: { ending: true, force: true }, paid: true, gain: true });
    });

    await t('TEL-08 o mapa no celular: tocar no mar mostra a regra, a ilha longe dá a próxima parada, e zarpar sai pela rota escolhida', async () => {
      await page.openGame();
      const r = await page.eval(`(async () => {
        const wait = () => new Promise(ok => setTimeout(ok, 150)); const q = (s) => document.querySelector('#atlas-svg-map-card ' + s); const tap = async (s) => { q(s).dispatchEvent(new MouseEvent('click', { bubbles: true })); await wait(); };
        state.meta.shipName = 'Gaivota'; state.meta.berries = 900000; state.logPose = 'Ponteiro de Rota'; state.enginesV6.craft.wear.hull = 100; setCurrentIsland('GL-345'); jumpToTab('mundo'); renderMundo(); await wait();
        const zones = document.querySelectorAll('#atlas-svg-map-card [data-mregion]').length;
        await tap('[data-mregion="Ilha dos Homens-Peixe"]'); const rule = q('#map-region').innerText;
        pickOnMap('GL-010'); renderMundo(); await wait(); const block = q('#map-block').dataset.block; const noSail = !q('#map-sail');
        await tap('[data-next-stop]'); await tap('[data-route="contorno"]'); const target = atlasSvgState.selectedCode; const wide = document.documentElement.scrollWidth;
        const small = [...document.querySelectorAll('#atlas-svg-map-card svg text')].map(x => x.getBoundingClientRect().height).filter(h => h && h < 11).length;
        await tap('#map-sail'); const vg = UVP_VOYAGE_ENGINE.getState().active;
        return { zones, rule: /revestid/.test(rule) && /Falta: Revestimento do casco/.test(rule), block, noSail, route: vg && vg.route, same: vg && vg.toCode === target, sea: Boolean(q('#map-sea-day')), wide, small };
      })()`);
      assert.deepEqual(r, { zones: 10, rule: true, block: 'NEEDLE_FAR', noSail: true, route: 'contorno', same: true, sea: true, wide: 390, small: 0 });
    });

    await t('ENC-01 a leitura da enciclopédia só é baixada quando se abre, e a falha oferece tentar de novo', async () => {
      await page.openGame();
      const r = await page.eval(`(async () => {
        const wait = async (f, attempts = 100) => { for (let i = 0; i < attempts; i++) { if (f()) return true; await new Promise(ok => setTimeout(ok, 100)); } return false; };
        const asked = () => performance.getEntriesByType('resource').some(e => e.name.includes('codex/textos.js')) || Boolean(window.UVP_CODEX_TEXTOS);
        const atStart = asked(); const add = document.head.appendChild.bind(document.head);
        document.head.appendChild = (s) => { if (s.src && s.src.includes('textos.js')) { setTimeout(() => s.onerror && s.onerror(new Event('error')), 10); return s; } return add(s); };
        jumpToTab('codex'); UVP_CODEX_HUB.ui.cat = 'unico'; renderCodex();
        const failed = await wait(() => document.getElementById('hub-codex-retry')); delete document.head.appendChild;
        if (failed) document.getElementById('hub-codex-retry').click();
        const came = await wait(() => UVP_CODEX_UNICO.estado().disponivel, 600);
        return { atStart, failed, came, found: UVP_CODEX_UNICO.buscar('farol', {}).length > 0 };
      })()`);
      assert.deepEqual(r, { atStart: false, failed: true, came: true, found: true });
    });
  } finally { close(); }
}

console.log(`[test-diagnostico] ${passed}/${total}`);
if (passed !== total) process.exit(1);
