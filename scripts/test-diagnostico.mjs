#!/usr/bin/env node
// Correções do diagnóstico de 2026-12-24: luta com resposta, ação livre, navio, narração no lugar
// certo e sem repetir, telas curtas no celular e botão de prosa que some sem servidor.
// LUT, LIV, NAV, LUG e REP rodam em VM; TEL e PRO, no Chromium real com o servidor na porta 3000.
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
  assert.ok(r.types.every(x => ['combat', 'combat_retreat', 'arc_antagonist'].includes(x)), r.types.join());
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

await t('LUT-05 cair custa dinheiro, horas e uma lesão curta, e o jogo segue', () => {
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
  assert.ok(r.lost.some(n => /3\.000 B\$/.test(n)), r.lost.join(' | '));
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

console.log(`[test-diagnostico] ${passed}/${total}`);
if (passed !== total) process.exit(1);
