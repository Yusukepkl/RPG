#!/usr/bin/env node
// Luta em rodadas (ADR 0018): capitão, bando e inimigo agem na mesma rodada; bando autônomo, conversa,
// ação livre, item e fuga com custo. LR-01 a LR-18 rodam em VM; LR-19, no Chromium real com o servidor na porta 3000.
// LR_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.LR_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Campanha com o arco 1 fechado, três tripulantes (combatente, navegador, médico) e dois inimigos de rua. */
const SETUP = (crew = "['combatente', 'navegador', 'medico']") => `(() => {
  H.start('rodadas', { crew: ${crew} }); H.scene(); H.scene(); H.scene();
  const engine = UVP_TRANSACTION_ENGINE;
  const tx = (fn) => engine.run({ name: 'Preparo do teste', engines: ['TESTE'], persist: false, throwOnResultFalse: false, execute: () => { fn(); return { ok: true }; } });
  const F = UVP_COMBAT_RESOLVER;
  window.T = {
    tx,
    foe: { id: 'NPC-MAR-T', name: 'Sargento Fole' },
    hp: (id) => F.getActorVitals(id).hp,
    set: (id, hp) => { F.getActorVitals(id); tx(() => { state.enginesV6.combat.actorVitals[id].hp = hp; }); },
    /** Joga a rodada e desfaz tudo: serve para achar um sorteio com o resultado procurado. */
    probe: (k, input) => { let out = null; engine.run({ name: 'Sonda', engines: ['TESTE'], persist: false, throwOnResultFalse: true, execute: () => { state.enginesV6.combat.turnCount = 1000 + k; out = JSON.parse(JSON.stringify(F.exchange(Object.assign({ defenderId: T.foe.id }, input)))); return { ok: false, msg: 'sonda' }; } }); return out; },
    /** A primeira rodada de verdade em que o resultado serve. */
    until: (input, good) => { for (let k = 0; k < 120; k++) { const o = T.probe(k, input); if (o && o.ok && good(o)) { tx(() => { state.enginesV6.combat.turnCount = 1000 + k; }); return F.exchange(Object.assign({ defenderId: T.foe.id }, input)); } } throw new Error('nenhum sorteio serviu'); },
    many: (input, n) => Array.from({ length: n || 60 }, (_, k) => T.probe(k, input)),
    scene: (engineAction) => { const r = advanceScene('Teste', 'Rui Maré age.', { engineAction: Object.assign({ defenderId: T.foe.id, defenderName: T.foe.name }, engineAction), silentRender: true }); if (!r.ok) throw new Error(JSON.stringify(r)); return state.currentScene; },
    poster: (valor) => tx(() => { UVP_LIVING_WORLD.ensure(); state.enginesV6.living.posters['BNT-900'] = { id: 'BNT-900', alvo: 'crew:capitao', nomeImpresso: 'Rui Maré', alcunha: null, valor, valorAntigo: null, condicao: 'vivo-ou-morto', estado: 'ativo', erro: null, rank: 'C', mar: 'East Blue', bando: '', diaEmissao: 1, diaAtualizado: 1, retrato: null }; })
  };
  tx(() => {
    state.meta.berries = 10000;
    const base = { kind: 'combatente', origin: 'Original', relationScore: -2, alive: true, islandCode: state.islandCode };
    state.npcs.push(Object.assign({ id: 'NPC-MAR-T', name: 'Sargento Fole', role: 'Sargento da Marinha', rank: 'C' }, base));
    state.npcs.push(Object.assign({ id: 'NPC-CAC-T', name: 'Dona Fisga', role: 'Caçadora de recompensas', rank: 'D' }, base));
  });
  F.getActorVitals('PLAYER');
})()`;

function boot(crew) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(SETUP(crew), r.sandbox);
  return r.sandbox;
}
const run = (code, crew) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, boot(crew))) ?? 'null');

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

await t('LR-01 numa rodada só, o capitão bate, cada tripulante age e o inimigo responde', () => {
  const r = run(`const he = T.hp(T.foe.id); const x = T.until({}, o => o.reply && o.crew.length === 3 && o.crew.some(a => a.act === 'golpe'));
    return { crew: x.crew, dealt: x.result.totalDamage, support: x.result.crewSupportPct, lost: he - T.hp(T.foe.id), foeLost: x.foeLost, round: state.enginesV6.combat.fight.round };`);
  assert.equal(new Set(r.crew.map(a => a.who)).size, 3);
  assert.equal(r.lost, r.foeLost);
  assert.equal(r.lost, r.dealt + r.crew.reduce((s, a) => s + a.damage, 0), 'o golpe do bando também conta');
  assert.equal(r.support, 0, 'o apoio antigo não soma por cima');
  assert.equal(r.round, 1);
});

await t('LR-02 cada tripulante age pelo papel: quem luta bate, quem cura trata o capitão ferido', () => {
  const r = run(`T.set('PLAYER', 45); const all = T.many({}, 80).flatMap(o => o.crew); const of = (id) => [...new Set(all.filter(a => a.memberId.includes(id)).map(a => a.act))];
    return { f: of('combatente'), n: of('navegador'), d: of('medico'), healed: all.filter(a => a.act === 'tratar').every(a => a.healed > 0) };`);
  assert.ok(r.f.includes('golpe') || r.f.includes('cobrir'), r.f.join());
  assert.ok(!r.f.includes('tratar') && !r.n.includes('tratar'));
  assert.ok(r.d.includes('tratar') && !r.d.includes('golpe'), r.d.join());
  assert.ok(r.healed);
});

await t('LR-03 medo e ferida pesam: contra gente forte e com o corpo aberto, o bando trava mais', () => {
  const r = run(`const scared = () => { const a = T.many({}, 80).flatMap(o => o.crew); return a.filter(x => ['hesitar', 'fugir'].includes(x.act)).length / a.length; };
    const calm = scared(); const F = COMBAT_ROUND.crew.fear;
    const base = { part: 'apoio', temperament: 'curioso', rankGap: 0, hurt: false, captainLow: false, foeLow: false, fallen: 0, morale: 50, heart: 0, order: null };
    T.tx(() => { state.npcs.find(n => n.id === T.foe.id).rank = 'S'; state.crew.forEach(m => addInjury(m.name, 'Perna quebrada', { severity: 'grave', part: 'perna' })); });
    return { calm, afraid: scared(), d: [crewDread(base), crewDread(Object.assign({}, base, { hurt: true })), crewDread(Object.assign({}, base, { rankGap: 4 })), crewDread(Object.assign({}, base, { part: 'frente' })), crewDread(Object.assign({}, base, { rankGap: 9, hurt: true }))], max: F.max };`);
  assert.ok(r.afraid > r.calm + 0.2, JSON.stringify(r));
  assert.ok(r.d[1] > r.d[0] && r.d[2] > r.d[0] && r.d[3] < r.d[0]);
  assert.equal(r.d[4], r.max);
});

await t('LR-04 um tripulante pode dar o último golpe, e a vitória é cobrada uma vez só', () => {
  const r = run(`const deeds = () => state.enginesV6.living.deeds.length; UVP_LIVING_WORLD.ensure(); const d0 = deeds();
    T.set('PLAYER', 100); let x = null; for (let hp = 8; hp < 60 && !x; hp += 2) { T.set(T.foe.id, hp); const k = T.many({}, 30).findIndex(o => o.finisher); if (k >= 0) { T.tx(() => { state.enginesV6.combat.turnCount = 1000 + k; }); x = UVP_COMBAT_RESOLVER.exchange({ defenderId: T.foe.id }); } }
    const deed = state.enginesV6.living.deeds[0];
    return { by: x.finisher, ended: x.ended, reply: x.reply, hp: T.hp(T.foe.id), beaten: UVP_COMBAT_RESOLVER.isBeaten(T.foe.id), n: deeds() - d0, member: deed.memberName, fight: state.enginesV6.combat.fight };`);
  assert.ok(r.by);
  assert.equal(r.ended, 'vitoria');
  assert.equal(r.reply, null, 'quem caiu não responde');
  assert.equal(r.hp, 0);
  assert.equal(r.beaten, true);
  assert.equal(r.n, 1);
  assert.equal(r.member, r.by);
  assert.equal(r.fight, null);
});

await t('LR-05 o inimigo também escolhe: às vezes o golpe vai em quem se expôs, e a ferida dura dias', () => {
  const r = run(`const all = T.many({}, 80); const x = T.until({}, o => o.wounded && !o.reply); const w = x.wounded;
    return { twice: all.filter(o => new Set(o.crew.map(a => a.line)).size < o.crew.length).length, some: all.filter(o => o.wounded).length, captain: all.filter(o => o.reply).length, w, inj: state.injuries.find(i => i.target === w.name), out: state.enginesV6.combat.fight.out, how: x.crewState.find(c => c.name === w.name).how };`);
  assert.equal(r.twice, 0, 'duas pessoas não fazem o mesmo gesto na mesma rodada');
  assert.ok(r.some > 3 && r.captain > r.some, JSON.stringify([r.some, r.captain]));
  assert.ok(r.inj && r.inj.daysRemaining >= 1);
  assert.equal(r.how, r.w.bad ? 'caido' : 'ferido');
  assert.equal(Boolean(r.out[r.w.memberId]), r.w.bad);
});

await t('LR-06 ordem ao bando muda a rodada, e quem é teimoso pode não ouvir', () => {
  const r = run(`const acts = (order) => T.many({ act: 'falar', talk: 'ordem', order }, 60).flatMap(o => o.crew.map(a => ({ a: a.act, deaf: o.talk.deaf.includes(a.memberId) })));
    const pick = (order, act) => { const l = acts(order).filter(x => !x.deaf); return l.filter(x => x.a === act).length / l.length; };
    const x = T.until({ act: 'falar', talk: 'ordem', order: 'recuar' }, o => o.talk.deaf.length > 0); const m = state.crew.find(c => c.id === x.talk.deaf[0]);
    return { away: pick('recuar', 'recuar'), cover: pick('proteger', 'cobrir'), tension: crewRelationOf('Rui Maré', m.name).tension, kept: state.enginesV6.combat.fight.order };`);
  assert.equal(r.away, 1);
  assert.ok(r.cover > 0.5, String(r.cover));
  assert.ok(r.tension > 0, 'desobedecer deixa marca');
  assert.equal(r.kept, 'recuar');
});

await t('LR-07 bando que protege corta o golpe no capitão', () => {
  const r = run(`const mean = (l) => l.reduce((s, n) => s + n, 0) / l.length;
    const hit = (order) => mean(T.many({ act: 'falar', talk: 'ordem', order }, 80).filter(o => o.reply && (order !== 'proteger' || o.crew.some(a => a.act === 'cobrir'))).map(o => o.reply.totalDamage));
    return { covered: hit('proteger'), alone: hit('recuar') };`);
  assert.ok(r.covered < r.alone * 0.8, JSON.stringify(r));
});

await t('LR-08 provocar põe o golpe no capitão e abre a guarda para a rodada seguinte', () => {
  const r = run(`const all = T.many({ act: 'falar', talk: 'provocar' }, 60); const yes = all.filter(o => o.talk.ok);
    T.until({ act: 'falar', talk: 'provocar' }, o => o.talk.ok); const next = UVP_COMBAT_RESOLVER.exchange({ defenderId: T.foe.id });
    return { yes: yes.length, no: all.length - yes.length, aim: yes.every(o => o.reply), opening: next.result.opening };`);
  assert.ok(r.yes > 5 && r.no > 5, JSON.stringify(r));
  assert.ok(r.aim);
  assert.equal(r.opening, 1.25);
});

await t('LR-09 rendição só vem de quem está mal, e acaba a luta sem mais golpe', () => {
  const r = run(`T.tx(() => { state.npcs.find(n => n.id === 'NPC-CAC-T').rank = 'E'; }); T.foe = { id: 'NPC-CAC-T', name: 'Dona Fisga' };
    const ask = { act: 'falar', talk: 'render' }; const fresh = T.many(ask, 60).filter(o => o.talk.ok).length;
    T.set(T.foe.id, 6); const me = T.hp('PLAYER'); const low = T.many(ask, 60).filter(o => o.talk.ok).length; const x = T.until(ask, o => o.talk.ok);
    return { fresh, low, ended: x.ended, lost: me - T.hp('PLAYER'), hp: T.hp(T.foe.id), face: UVP_COMBAT_RESOLVER.canFace(T.foe.id), deed: state.enginesV6.living.deeds[0].kind };`);
  assert.ok(r.fresh <= 6 && r.low >= 15, JSON.stringify(r));
  assert.deepEqual([r.ended, r.lost, r.hp, r.face], ['rendicao', 0, 6, false]);
  assert.equal(r.deed, 'briga');
});

await t('LR-10 a frase escrita na luta vira conversa, ordem, item, tentativa, golpe ou fuga', () => {
  const r = run(`T.scene({ type: 'combat' });     T.set('PLAYER', 90); T.set(T.foe.id, 90);
    const read = (text) => { const m = UVP_NARRATIVE_ENGINE.readFreeMove(text); if (!m.ok) return 'pergunta'; const e = m.meta.engineAction; return [e.type, e.talk, e.order, e.tryKind, e.strike ? 'golpe' : ''].filter(Boolean).join(' '); };
    return ['Provoco ele falando da mãe', 'Mando ele se render', 'Ofereço dinheiro para ele ir embora', 'Mando o bando recuar', 'Bando, protejam o capitão!', 'Grito para Bia Corda atacar', 'Jogo areia nos olhos dele e bato', 'Derrubo a pilha de caixas no caminho dele', 'Finjo que caio', 'Desvio do golpe', 'Corro para longe', 'Eu me rendo', 'Não vou fugir, vou atacar', 'Tomo uma poção', 'Contar uma piada', 'Dou um soco'].map(read);`);
  assert.equal(r.join('\n'), ['combat_talk provocar', 'combat_talk render', 'combat_talk negociar', 'combat_talk ordem recuar', 'combat_talk ordem proteger', 'combat_talk ordem avancar', 'combat_try ambiente golpe', 'combat_try ambiente', 'combat_try engano', 'combat_try esquiva', 'combat_retreat', 'combat_retreat', 'combat', 'pergunta', 'combat_stall', 'combat'].join('\n'));
});

await t('LR-11 sem dinheiro ou sem bando, o jogo diz o que falta, e a cena não anda', () => {
  const r = run(`T.scene({ type: 'combat' }); const n = state.meta.sceneNumber; T.tx(() => { state.meta.berries = 0; });
    const pay = UVP_NARRATIVE_ENGINE.readFreeMove('Pago para ele parar'); const order = UVP_NARRATIVE_ENGINE.readFreeMove('Mando o bando atacar'); const forced = UVP_COMBAT_RESOLVER.exchange({ defenderId: T.foe.id, act: 'falar', talk: 'negociar' });
    return { pay, order, forced, moved: state.meta.sceneNumber - n };`, '[]');
  assert.equal(r.pay.ok, false);
  assert.match(r.pay.ask, /B\$/);
  assert.equal(r.order.ok, false);
  assert.equal(r.forced.ok, false);
  assert.equal(r.moved, 0);
});

await t('LR-12 tentativa livre dá certo ou não pelo motor: tira o golpe do inimigo ou paga por inteiro', () => {
  const r = run(`const go = (tryKind, strike) => T.many({ act: 'tentar', tryKind, strike }, 80); const a = go('ambiente', false), s = go('engano', true), d = go('esquiva', false);
    const mean = (l) => l.reduce((x, n) => x + n, 0) / l.length; const dmg = (l, ok) => mean(l.filter(o => o.attempt.ok === ok && o.reply).map(o => o.reply.totalDamage));
    return { yes: a.filter(o => o.attempt.ok).length, no: a.filter(o => !o.attempt.ok).length, safe: a.filter(o => o.attempt.ok).every(o => !o.reply && !o.wounded && o.opened), hit: s.every(o => Boolean(o.result) === o.attempt.ok), dodge: dmg(d, true), late: dmg(d, false),
      tired: tryChance('engano', { EI: 50, IP: 50 }, { EI: 50, IP: 50 }, 100, 0) < tryChance('engano', { EI: 50, IP: 50 }, { EI: 50, IP: 50 }, 0, 0), again: tryChance('engano', { EI: 50, IP: 50 }, { EI: 50, IP: 50 }, 0, 2) < tryChance('engano', { EI: 50, IP: 50 }, { EI: 50, IP: 50 }, 0, 0) };`);
  assert.ok(r.yes > 5 && r.no > 5, JSON.stringify(r));
  assert.ok(r.safe && r.hit && r.tired && r.again, JSON.stringify(r));
  assert.ok(r.dodge < r.late * 0.6, JSON.stringify(r));
});

await t('LR-13 usar item gasta a vez: o efeito vem, a peça some e o inimigo age', () => {
  const r = run(`const it = ITEMS_CATALOG.find(i => i.slot === 'consumivel' && i.restores === 'hp'); const got = UVP_EQUIPMENT_ENGINE.acquire(it.id, { source: 'teste' }); T.set('PLAYER', 40);
    const opt = UVP_COMBAT_RESOLVER.roundChoices(T.foe.id).items; const s = T.scene({ type: 'combat_item', instId: got.instId });
    return { opt: opt.some(x => x.instId === got.instId), left: UVP_COMBAT_RESOLVER.roundChoices(T.foe.id).items.some(x => x.instId === got.instId), notes: s.mechanicalNotes, dealtByCaptain: s.mechanicalNotes.some(n => /^Combate:/.test(n)), active: s.combatState.active };`);
  assert.equal(r.opt, true);
  assert.equal(r.left, false);
  assert.ok(r.notes.some(n => /^Item usado: \+\d+ de vida/.test(n)), r.notes.join(' | '));
  assert.equal(r.dealtByCaptain, false);
});

await t('LR-14 fugir encerra a luta, larga parte da bolsa e encolhe o cartaz', () => {
  const r = run(`T.poster(3000000); T.scene({ type: 'combat' }); T.set('PLAYER', 90); const price = UVP_COMBAT_RESOLVER.roundChoices(T.foe.id).flight; const b0 = state.meta.berries;
    const said = state.currentScene.options.find(o => o.engineAction.type === 'combat_retreat').preco; const s = T.scene({ type: 'combat_retreat' });
    return { price, lost: b0 - state.meta.berries, said, res: s.combatState.result, valor: state.enginesV6.living.posters['BNT-900'].valor, prose: s.paragraphs[0].text, notes: s.mechanicalNotes, news: state.morgansNews[0].headline || state.morgansNews[0].title || '' };`, '[]');
  assert.equal(r.res, 'recuo');
  assert.equal(r.price.kind, 'bolsa');
  assert.equal(r.lost, r.price.berries);
  assert.equal(r.lost, 1500);
  assert.match(r.said, /1\.500 B\$/);
  assert.ok(r.valor < 3000000 && r.valor >= 2800000, String(r.valor));
  assert.ok(!/\d/.test(r.prose), r.prose);
});

await t('LR-15 sem dinheiro fica uma peça; sem nada, só o nome; e nenhum caso quebra', () => {
  const r = run(`T.tx(() => { state.meta.berries = 0; }); const g = state.enginesV6.gear; const worn = () => Object.values(g.equipped).filter(Boolean).length;
    if (!worn()) { const it = ITEMS_CATALOG.find(i => i.slot === 'arma' && i.tier === 'E'); const got = UVP_EQUIPMENT_ENGINE.acquire(it.id, { source: 'teste' }); UVP_EQUIPMENT_ENGINE.equip(got.instId); }
    const n = worn(); const a = UVP_COMBAT_RESOLVER.exchange({ defenderId: T.foe.id, act: 'fugir' }); const after = worn();
    T.tx(() => { Object.keys(g.equipped).forEach(k => { g.equipped[k] = null; }); }); const b = UVP_COMBAT_RESOLVER.exchange({ defenderId: T.foe.id, act: 'fugir' });
    return { n, after, a: a.flight, back: Object.keys(g.stolen), b: b.flight, ended: b.ended };`, '[]');
  assert.equal(r.a.kind, 'peca');
  assert.equal(r.after, r.n - 1);
  assert.deepEqual(r.back, ['NPC-MAR-T']);
  assert.deepEqual([r.b.kind, r.ended], ['nome', 'recuo']);
});

await t('LR-16 fugir da Marinha com alguém no chão deixa essa pessoa presa; mandar recuar antes evita', () => {
  const r = run(`T.tx(() => { state.npcs.find(n => n.id === T.foe.id).rank = 'B'; }); T.set('PLAYER', 100);
    const w = T.until({}, o => o.wounded && o.wounded.bad).wounded; T.set('PLAYER', 100); const flight = () => UVP_COMBAT_RESOLVER.roundChoices(T.foe.id).flight; const danger = flight();
    let saved = null; UVP_TRANSACTION_ENGINE.run({ name: 'Sonda', engines: ['TESTE'], persist: false, throwOnResultFalse: true, execute: () => { UVP_COMBAT_RESOLVER.exchange({ defenderId: T.foe.id, act: 'falar', talk: 'ordem', order: 'recuar' }); saved = flight().kind; return { ok: false, msg: 'sonda' }; } });
    const x = UVP_COMBAT_RESOLVER.exchange({ defenderId: T.foe.id, act: 'fugir' }); const m = state.crew.find(c => c.id === w.memberId);
    return { danger, saved, taken: x.flight.taken, captured: m.captured, name: w.name, arcs: state.enginesV6.arcs.captured.status };`);
  assert.deepEqual([r.danger.kind, r.danger.name], ['gente', r.name]);
  assert.equal(r.saved, 'bolsa');
  assert.equal(r.taken.name, r.name);
  assert.equal(r.captured, true);
  assert.equal(r.arcs, 'preso');
});

await t('LR-17 a rodada é uma cena só: um parágrafo sem número, com o bando dentro, e o cartão mostra quem fez o quê', () => {
  const r = run(`const out = []; for (let i = 0; i < 6 && (i === 0 || state.currentScene.combatState.active); i++) { T.set('PLAYER', 100); T.set(T.foe.id, 100); const s = T.scene(i === 2 ? { type: 'combat_talk', talk: 'provocar' } : { type: 'combat' }); out.push({ prose: s.paragraphs[0].text, n: s.paragraphs.length, acts: s.autonomousActions, crew: s.combatState.crew, notes: s.mechanicalNotes, free: UVP_CREW_ENGINE.actsOfScene(state.meta.sceneNumber).length, types: s.options.map(o => o.engineAction.type), round: s.combatState.round }); }
    return { out, names: state.crew.map(m => m.name) };`);
  r.out.forEach((s, i) => {
    assert.ok(!/\d/.test(s.prose), s.prose);
    assert.ok(!/undefined|null|NaN|\{/.test(s.prose), s.prose);
    assert.ok(s.n <= 3);
    assert.equal(s.free, 0, 'ninguém pesca no meio da luta');
    assert.equal(s.round, i + 1);
    assert.ok(s.acts.every(a => a.who && a.role && a.mark && a.action));
    assert.equal(s.crew.length, 3);
    assert.ok(s.types.includes('combat_talk') && s.types.includes('combat_retreat'), s.types.join());
  });
  assert.ok(r.out.filter(s => r.names.some(n => s.prose.includes(n))).length >= 4, 'o bando aparece na prosa');
});

await t('LR-18 save do meio de uma luta antiga abre e segue; a mesma rodada sorteia igual', () => {
  const r = run(`T.scene({ type: 'combat' }); T.tx(() => { delete state.enginesV6.combat.fight; delete state.currentScene.combatState.crew; });
    const pa = T.probe(7, {}), pb = T.probe(7, {}); const same = JSON.stringify(pa) === JSON.stringify(pb); const diff = Object.keys(pa).filter(k => JSON.stringify(pa[k]) !== JSON.stringify(pb[k])).map(k => [k, JSON.stringify(pa[k]), JSON.stringify(pb[k])]); const s = T.scene({ type: 'combat' });
    return { same, diff, round: s.combatState.round, res: s.combatState.result, crew: s.combatState.crew.length };`);
  assert.equal(r.same, true, JSON.stringify(r.diff));
  assert.equal(r.round, 2);
  assert.ok(['luta', 'vitoria'].includes(r.res));
  assert.equal(r.crew, 3);
});

await t('LR-19 no celular, o placar mostra o bando, a frase livre joga a rodada, e nada passa da largura', async () => {
  const { page, close } = await openRealBrowser();
  try {
    await page.size(390, 844, true);
    await page.openGame();
    await page.eval(ARCS_DRIVER);
    await page.eval(SETUP());
    const r = await page.eval(`(async () => {
      T.set('PLAYER', 90); T.set(T.foe.id, 100); T.scene({ type: 'combat' }); renderJogar(); jumpToTab('jogar');
      const n = state.meta.sceneNumber; const crew = document.querySelectorAll('#cena-luta-bando li').length;
      document.getElementById('free-move-input').value = 'Jogo areia nos olhos dele e bato'; document.getElementById('btn-submit-free-move').click();
      for (let i = 0; i < 60 && state.meta.sceneNumber === n; i++) await new Promise(ok => setTimeout(ok, 50));
      return { crew, moved: state.meta.sceneNumber - n, wide: document.documentElement.scrollWidth - innerWidth, journal: state.journal[0].decision };
    })()`);
    assert.equal(r.crew, 3);
    assert.equal(r.moved, 1);
    assert.ok(r.wide <= 0, 'sobra ' + r.wide);
    assert.equal(r.journal, 'Jogo areia nos olhos dele e bato');
  } finally {
    close();
  }
});

console.log(`\n${passed}/${total} testes de luta em rodadas passaram.`);
process.exit(passed === total ? 0 : 1);
