#!/usr/bin/env node
// Ritmo e consequência (ADR 0016): domínio e cartaz lentos; derrota com ferida, dinheiro, peça, gente e fama.
// RIT_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.RIT_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

const campaign = `(() => {
  const cc = UVP_CHARACTER_CREATION;
  const cls = cc.listClasses().find(c => c.id === 'combatente');
  const st = cc.startCampaign({ age: 22, description: 'Arpoador.', name: 'Rui Maré', classId: cls.id, subclass: cls.subclasses[0], mode: 'so_afinidade', affinityId: 'haki', seed: 'ritmo' }, cc.drawFruitOptions(() => 0.3));
  if (!st.ok) throw new Error(JSON.stringify(st));
})()`;
const startTools = `(() => {
  const tx = (fn) => UVP_TRANSACTION_ENGINE.run({ name: 'Preparo do teste', engines: ['TESTE'], persist: false, throwOnResultFalse: false, execute: () => { fn(); return { ok: true }; } });
  window.T = {
    tx, boss: () => { UVP_ARC1.introduceAntagonist(); return state.enginesV6.arc1.antagonist; },
    /** Uma luta perdida: o capitão entra com um fio de vida. */
    fall: (id) => { for (let i = 0; i < 6; i++) { UVP_COMBAT_RESOLVER.getActorVitals('PLAYER'); UVP_COMBAT_RESOLVER.getActorVitals(id); tx(() => { state.enginesV6.combat.actorVitals.PLAYER.hp = 1; state.enginesV6.combat.actorVitals[id].hp = 100000; state.enginesV6.combat.opening = null; }); const x = UVP_COMBAT_RESOLVER.exchange({ defenderId: id, techniqueId: 'TEC-001' }); if (x.fallen) return x.fallen; } throw new Error('ninguém caiu'); },
    beat: (id) => { UVP_COMBAT_RESOLVER.getActorVitals(id); tx(() => { state.enginesV6.combat.actorVitals[id].hp = 1; state.enginesV6.combat.actorVitals[id].status = 'ativo'; state.enginesV6.combat.actorVitals.PLAYER.hp = 100; }); return UVP_COMBAT_RESOLVER.exchange({ defenderId: id, techniqueId: 'TEC-001' }); },
    wounds: () => state.injuries.filter(i => i.cause === 'COMBAT_DEFEAT'),
    poster: (valor, estado) => tx(() => { UVP_LIVING_WORLD.ensure(); state.enginesV6.living.posters['BNT-900'] = { id: 'BNT-900', alvo: 'crew:capitao', nomeImpresso: 'Rui Maré', alcunha: null, valor, valorAntigo: null, condicao: 'vivo-ou-morto', estado: estado || 'ativo', erro: null, rank: 'C', mar: 'East Blue', bando: '', diaEmissao: 1, diaAtualizado: 1, retrato: null }; }),
    captain: () => Object.values(state.enginesV6.living.posters).find(p => p.alvo === 'crew:capitao')
  };
})()`;

function boot0() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  return r.sandbox;
}
function boot() {
  const sb = boot0();
  vm.runInContext(campaign, sb);
  vm.runInContext(startTools, sb);
  return sb;
}
/** Campanha com o arco 1 fechado e três tripulantes, e um marinheiro de rua para enfrentar. */
function bootArcs() {
  const sb = boot0();
  vm.runInContext(ARCS_DRIVER, sb);
  vm.runInContext(startTools, sb);
  vm.runInContext(`H.start('ritmo-preso'); H.scene(); H.scene(); H.scene();
    T.tx(() => { state.npcs.push({ id: 'NPC-MAR-T', name: 'Sargento Fole', kind: 'combatente', role: 'Sargento da Marinha', origin: 'Original', rank: 'D', relationScore: -2, alive: true, islandCode: state.islandCode }); });`, sb);
  return sb;
}
const runArcs = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, bootArcs())) ?? 'null');
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, boot())) ?? 'null');

let passed = 0;
let total = 0;
function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 25).join('\n') : e); }
}

t('RIT-01 um treino por dia: o segundo é recusado, o do dia seguinte vale, e o estágio 2 pede 12 dias', () => {
  const r = run(`
    const pe = UVP_POWER_ENGINE; UVP_POWER_ENGINE.getPowerSheet(); T.tx(() => { state.captainCanon.powerSheet.potential = 'comum'; });
    const a = pe.trainSystem('haki', 't'); const today = pe.getPowerSheet().trainedToday; const b = pe.trainSystem('haki', 't');
    let days = 1; while (pe.getPowerSheet().systems[0].stage === 1 && days < 60) { UVP_WORLD_SIM.advanceDays(1); const x = pe.trainSystem('haki', 't'); if (!x.ok) throw new Error(x.msg); days++; }
    return { a: a.ok, xp: a.xp, today, b: b.ok, days };`);
  assert.deepEqual(r, { a: true, xp: 5, today: true, b: false, days: 12 });
});

t('RIT-02 o talento ainda conta com ganhos pequenos, e a tela só vê número inteiro', () => {
  const r = run(`
    const pe = UVP_POWER_ENGINE; pe.getPowerSheet(); const out = {};
    for (const p of ['comum', 'talentoso']) { T.tx(() => { const s = state.captainCanon.powerSheet; s.potential = p; s.mastery.haki = 0; });
      for (let i = 0; i < 8; i++) { pe.trainSystem('haki', 't'); UVP_WORLD_SIM.advanceDays(1); } out[p] = pe.getPowerSheet().systems[0].xp; }
    return out;`);
  assert.equal(r.comum, 40);
  assert.ok(r.talentoso > 40 && Number.isInteger(r.talentoso), String(r.talentoso));
});

t('RIT-03 cartaz do bando sobe devagar e não salta para a faixa do feito; o do mundo segue igual', () => {
  const r = run(`return {
    first: [playerBountyAfterFeat(0, 'D', 0.5), bountyAfterPoster(0, 'D', 0.5)],
    step: [playerBountyAfterFeat(20e6, 'C', 0), playerBountyAfterFeat(20e6, 'C', 1), bountyAfterPoster(20e6, 'C', 0), bountyAfterPoster(20e6, 'C', 1)],
    gap: [playerBountyAfterFeat(1e6, 'B', 0), playerBountyAfterFeat(1e6, 'B', 1), bountyAfterPoster(1e6, 'B', 0)],
    top: playerBountyAfterFeat(60e6, 'C', 1) };`);
  assert.equal(r.first[0], r.first[1]);
  assert.deepEqual(r.step, [21e6, 22e6, 23e6, 28e6]);
  assert.ok(r.gap[0] >= 5e6 && r.gap[1] <= 11e6 && r.gap[2] > 50e6, JSON.stringify(r.gap));
  assert.ok(r.top >= 60e6);
});

t('RIT-04 cair deixa uma ferida grave de 10 dias, que não se soma e fecha aos poucos', () => {
  const r = run(`
    const b = T.boss(); T.tx(() => { state.meta.berries = 900000; }); const f = T.fall(b.npcId); const one = T.wounds().map(i => [i.severity, i.daysRemaining, i.part]);
    const purse = state.meta.berries; const stat = one[0][2] === 'braço' ? 'forca' : 'resistencia'; const early = getInjuryPenalty('Capitão', stat).multiplier;
    tickInjuriesByDays(4); const mid = T.wounds()[0].daysRemaining; T.fall(b.npcId); const again = T.wounds().map(i => [i.daysRemaining, i.part]);
    tickInjuriesByDays(6); const late = T.wounds().map(i => [i.severity, i.daysRemaining]); tickInjuriesByDays(4);
    const plain = addInjury('Capitão', 'Corte', { severity: 'grave', days: 12 }).daysRemaining;
    return { one, purse, lost: f.berriesLost, hp: f.hpAfter, early, mid, again, late, end: T.wounds().length, plain };`);
  assert.deepEqual(r.one.map(x => x.slice(0, 2)), [['grave', 10]]);
  assert.deepEqual([r.lost, r.purse], [360000, 540000]);
  assert.ok(r.hp > 0);
  assert.equal(r.early, 0.5);
  assert.equal(r.mid, 6);
  assert.deepEqual(r.again, [[10, r.one[0][2]]]);
  assert.deepEqual(r.late, [['moderada', 4]]);
  assert.equal(r.end, 0);
  assert.equal(r.plain, 5, 'ferida comum continua com teto de 5 dias');
});

t('RIT-05 quem vence pode levar uma peça equipada, e ela volta quando o capitão vence essa pessoa', () => {
  const r = run(`
    const b = T.boss(); const it = ITEMS_CATALOG.find(i => i.slot === 'arma' && !i.curated && i.tier === 'E'); const got = UVP_EQUIPMENT_ENGINE.acquire(it.id, { source: 'teste' }); UVP_EQUIPMENT_ENGINE.equip(got.instId);
    let lost = null, falls = 0; for (; falls < 40 && !lost; falls++) lost = T.fall(b.npcId).gearLost;
    const g = state.enginesV6.gear; const during = { chest: Boolean(g.items[got.instId]), worn: g.equipped.arma }; const back = T.beat(b.npcId).result.gear.loot; const g2 = state.enginesV6.gear;
    return { falls, lost, id: got.instId, during, back, chest: Boolean(g2.items[got.instId]), left: Object.keys(g2.stolen || {}).length, reg: g2.items[got.instId].registro.map(x => x.text) };`);
  assert.equal(r.lost && r.lost.instId, r.id, JSON.stringify(r));
  assert.deepEqual(r.during, { chest: false, worn: null });
  assert.equal(r.back.returned, true);
  assert.equal(r.back.instId, r.id);
  assert.ok(r.chest && r.left === 0);
  assert.ok(/^Retomada de/.test(r.reg[0]) && /^Levada por/.test(r.reg[1]));
});

t('RIT-06 derrota vista derruba o cartaz, nunca abaixo do piso nem de quem é do bando', () => {
  const r = run(`
    const b = T.boss(); T.poster(30000000); const f = T.fall(b.npcId).fame; const cp = T.captain(); const news = state.morgansNews.filter(n => n.tipo === 'derrota').map(n => n.headline + ' ' + n.subtitulo);
    T.tx(() => { const L = state.enginesV6.living; L.posters['BNT-901'] = Object.assign({}, cp, { id: 'BNT-901', alvo: 'crew:X', valor: 24000000 }); });
    const tight = T.fall(b.npcId).fame; const stuck = T.fall(b.npcId).fame; T.poster(100000); T.tx(() => { delete state.enginesV6.living.posters['BNT-901']; }); const floor = T.fall(b.npcId).fame;
    return { f, old: cp.valorAntigo, news, tight, stuck, floor };`);
  assert.deepEqual(r.f, { from: 30000000, to: 27000000 });
  assert.ok(r.news.length === 1 && /Rui Maré/.test(r.news[0]) && !/[{}]/.test(r.news[0]), JSON.stringify(r.news));
  assert.ok(r.tight === null || r.tight.to >= 24000000 * 1.1, JSON.stringify(r.tight));
  assert.equal(r.stuck, null);
  assert.equal(r.floor, null);
});

t('RIT-07 sem cartaz, a queda apaga um feito guardado; no mar, ninguém viu', () => {
  const r = run(`
    const b = T.boss(); T.tx(() => { UVP_LIVING_WORLD.ensure(); state.enginesV6.living.pendingFeats = 2; }); T.fall(b.npcId); const a = state.enginesV6.living.pendingFeats;
    T.poster(30000000); T.tx(() => { state.enginesV6.voyage.active = { toLocId: 'x', toName: 'x', etaDays: 2 }; }); const f = T.fall(b.npcId).fame; return { a, f };`);
  assert.deepEqual(r, { a: 1, f: null });
});

t('RIT-08 a cena conta o preço sem número na prosa e com os números nas notas', () => {
  const r = run(`
    const b = T.boss(); T.poster(30000000); T.tx(() => { state.meta.berries = 10000; });
    const it = ITEMS_CATALOG.find(i => i.slot === 'arma' && !i.curated && i.tier === 'E'); const got = UVP_EQUIPMENT_ENGINE.acquire(it.id, { source: 'teste' }); UVP_EQUIPMENT_ENGINE.equip(got.instId);
    const o = { label: 'Bater', outcome: 'Rui Maré age.', silentRender: true, engineAction: { type: 'combat', defenderId: b.npcId, defenderName: b.name, techniqueId: 'TEC-001' } };
    UVP_COMBAT_RESOLVER.getActorVitals('PLAYER'); T.tx(() => { state.enginesV6.combat.actorVitals.PLAYER.hp = 1; }); advanceScene(o.label, o.outcome, o);
    const s = state.currentScene; const rest = s.options.some(x => /respiro/i.test(x.rumo)); UVP_WORLD_SIM.advanceDays(3);
    return { result: s.combatState.result, prose: s.paragraphs[0].text, notes: s.mechanicalNotes.join(' | '), rest };`);
  assert.equal(r.result, 'derrota');
  assert.ok(!/\d/.test(r.prose), r.prose);
  assert.ok(/4\.000 B\$/.test(r.notes) && /por 10 dias/.test(r.notes) && /30\.000\.000 para 27\.000\.000/.test(r.notes), r.notes);
  assert.ok(r.rest, 'logo depois da queda a cena oferece respiro');
});

t('RIT-09 save antigo: ferida, cartaz e domínio de antes continuam valendo', () => {
  const r = run(`
    UVP_POWER_ENGINE.getPowerSheet(); T.poster(45000000);
    T.tx(() => { const s = state.captainCanon.powerSheet; s.mastery.haki = 186; delete s.lastTrainDay; delete state.enginesV6.gear.stolen; state.injuries = [{ target: 'Capitão', label: 'Surra mal curada', part: 'tronco', severity: 'moderada', cause: 'COMBAT_DEFEAT', daysRemaining: 2 }]; });
    state = JSON.parse(JSON.stringify(state)); hydrateGameState();
    const sheet = UVP_POWER_ENGINE.getPowerSheet().systems[0]; const tr = UVP_POWER_ENGINE.trainSystem('haki', 't'); const b = T.boss(); T.fall(b.npcId);
    return { stage: sheet.stage, xp: sheet.xp, tr: tr.ok, wounds: T.wounds().length, days: T.wounds()[0].daysRemaining, poster: T.captain().valor };`);
  assert.deepEqual([r.stage, r.xp, r.tr, r.wounds, r.days], [3, 186, true, 1, 10]);
  assert.ok(r.poster < 45000000 && r.poster >= 40000000);
});

t('RIT-10 a Marinha pode levar um tripulante: um por vez, nunca o último, e o resgate funciona', () => {
  const r = runArcs(`
    let taken = null, falls = 0; for (; falls < 40 && !taken; falls++) taken = T.fall('NPC-MAR-T').taken;
    const a = H.A(); const k = Object.assign({}, a.captured); const m = state.crew.find(x => x.id === k.memberId); const phase = a.phase;
    const more = []; for (let i = 0; i < 20; i++) more.push(T.fall('NPC-MAR-T').taken); const jailed = state.crew.filter(x => x.captured).length;
    T.tx(() => { state.injuries = []; }); H.go(k.code); H.scene(); const offer = Boolean(H.beats().rescue); let last, tries = 0;
    while (tries < 30) { tries++; state.meta.sceneNumber += 1; last = UVP_ARCS.rescue(); if (last.success) break; }
    const back = !state.crew.find(x => x.id === k.memberId).captured; T.tx(() => { state.crew.length = 1; }); const alone = []; for (let i = 0; i < 20; i++) alone.push(T.fall('NPC-MAR-T').taken);
    return { taken, k: [k.memberId, k.status], phase, more: more.filter(Boolean).length, jailed, offer, ok: last.success, back, alone: alone.filter(Boolean).length, alive: state.crew.every(x => x.alive !== false) };`);
  assert.ok(r.taken && r.taken.place, JSON.stringify(r));
  assert.deepEqual(r.k, [r.taken.id, 'preso']);
  assert.deepEqual([r.more, r.jailed, r.offer, r.ok, r.back, r.alone, r.alive], [0, 1, true, true, true, 0, true], JSON.stringify(r));
});

t('RIT-11 antes dos arcos ninguém é preso, e quem não é Marinha nem caçador não leva gente', () => {
  const r = runArcs(`
    T.tx(() => { state.npcs.push({ id: 'NPC-RUA-T', name: 'Beto Cais', kind: 'combatente', role: 'Brigão de taverna', origin: 'Original', rank: 'D', relationScore: -2, alive: true, islandCode: state.islandCode }); });
    const street = []; for (let i = 0; i < 20; i++) street.push(T.fall('NPC-RUA-T').taken);
    T.tx(() => { delete state.enginesV6.arcs; }); const early = []; for (let i = 0; i < 20; i++) early.push(T.fall('NPC-MAR-T').taken);
    return [street.filter(Boolean).length, early.filter(Boolean).length];`);
  assert.deepEqual(r, [0, 0]);
});

console.log(`\n${passed}/${total} testes de ritmo e consequência passaram.`);
if (passed !== total) process.exit(1);
