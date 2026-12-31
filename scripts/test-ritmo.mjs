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
    poster: (valor, estado) => tx(() => { UVP_LIVING_WORLD.ensure(); state.enginesV6.living.posters['BNT-900'] = { id: 'BNT-900', alvo: 'crew:capitao', nomeImpresso: 'Rui Maré', alcunha: null, valor, valorAntigo: null, condicao: 'vivo-ou-morto', estado: estado || 'ativo', erro: null, rank: 'C', mar: 'Mar do Leste', bando: '', diaEmissao: 1, diaAtualizado: 1, retrato: null }; }),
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

t('RIT-01 um treino por dia: o segundo é recusado, o do dia seguinte vale, e o topo do estágio 1 pede 12 dias', () => {
  const r = run(`
    const pe = UVP_POWER_ENGINE; UVP_POWER_ENGINE.getPowerSheet(); T.tx(() => { state.captainCanon.powerSheet.potential = 'comum'; });
    const a = pe.trainSystem('haki', 't'); const today = pe.getPowerSheet().trainedToday; const b = pe.trainSystem('haki', 't');
    let days = 1; while (!pe.getPowerSheet().systems[0].gate.held && days < 60) { UVP_WORLD_SIM.advanceDays(1); const x = pe.trainSystem('haki', 't'); if (!x.ok) throw new Error(x.msg); days++; }
    return { a: a.ok, xp: a.xp, today, b: b.ok, days };`);
  assert.deepEqual(r, { a: true, xp: 5, today: true, b: false, days: 12 });
});

t('RIT-02 o talento de um save antigo ainda conta com ganhos pequenos, e a tela só vê número inteiro', () => {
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

t('RIT-06 derrota vista derruba o cartaz, nunca abaixo do piso; quem é do bando pode ficar acima', () => {
  const r = run(`
    const b = T.boss(); T.poster(30000000); const f = T.fall(b.npcId).fame; const cp = T.captain(); const news = state.morgansNews.filter(n => n.tipo === 'derrota').map(n => n.headline + ' ' + n.subtitulo);
    T.tx(() => { const L = state.enginesV6.living; L.posters['BNT-901'] = Object.assign({}, cp, { id: 'BNT-901', alvo: 'crew:X', valor: 24000000 }); });
    const tight = T.fall(b.npcId).fame; const stuck = T.fall(b.npcId).fame; T.poster(100000); T.tx(() => { delete state.enginesV6.living.posters['BNT-901']; }); const floor = T.fall(b.npcId).fame;
    return { f, old: cp.valorAntigo, news, tight, stuck, floor };`);
  assert.deepEqual(r.f, { from: 30000000, to: 27000000 });
  assert.ok(r.news.length === 1 && /Rui Maré/.test(r.news[0]) && !/[{}]/.test(r.news[0]), JSON.stringify(r.news));
  assert.deepEqual([r.tight, r.stuck], [{ from: 27000000, to: 24000000 }, { from: 24000000, to: 21000000 }], 'o cartaz do bando não segura o do capitão');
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

/** Atalhos da perseguição: chegada direta no motor e cena inteira. */
const PURSUE = `
  const LW = UVP_LIVING_WORLD; LW.ensure();
  const quiet = () => T.tx(() => { state.enginesV6.living.pursuit = { lastDay: -99, count: 0, facId: null, npcId: null }; T0(); });
  const T0 = () => { const p = T.captain(); if (p) p.diaEmissao = -99; };
  const tries = (n) => { let c = 0; for (let i = 0; i < n; i++) { quiet(); if (LW.pursuitArrival(5000 + i)) c++; } return c; };`;

t('RIT-12 quanto maior o cartaz, mais gente vem, mais forte e mais vezes a Marinha', () => {
  const r = run(`
    const at = (total, extra) => { const ctx = Object.assign({ total, present: ['fac-mar', 'fac-hun'] }, extra); let n = 0, mar = 0;
      for (let i = 0; i < 100; i++) for (let j = 0; j < 100; j++) { const p = pursuitPick(ctx, (i + 0.5) / 100, (j + 0.5) / 100); if (p) { n++; if (p.facId === 'fac-mar') mar++; } }
      return [n / 100, n ? Math.round(100 * mar / n) : 0]; };
    const vals = [0, 5e6, 20e6, 50e6, 200e6, 800e6, 2e9];
    return { curve: vals.map(v => at(v)), bands: PURSUIT.bands.map(b => [b.gapDays, rankIndex(b.ranks[0]), rankIndex(b.ranks[1])]),
      hot: at(50e6, { heat: { 'fac-mar': 5 } }), hunt: at(50e6, { hunt: { fac: 'fac-hun' } }), alone: at(50e6, { present: ['fac-hun'] }), nobody: at(2e9, { present: [] }),
      roles: [pursuerRole('fac-hun', 'C', 'f'), pursuerRole('fac-mar', 'B', 'f'), pursuerRole('fac-mar', 'SS', 'm')] };`);
  assert.deepEqual(r.curve, [[0, 0], [2, 30], [3, 35], [5, 45], [8, 55], [12, 65], [16, 70]]);
  for (let i = 1; i < r.bands.length; i++) assert.ok(r.bands[i][0] < r.bands[i - 1][0] && r.bands[i][1] > r.bands[i - 1][1] && r.bands[i][2] > r.bands[i - 1][2]);
  assert.ok(r.hot[0] === 10 && r.hot[1] > 60, JSON.stringify(r.hot));
  assert.ok(r.hunt[0] === 11 && r.hunt[1] < 35, JSON.stringify(r.hunt));
  assert.deepEqual([r.alone[1], r.nobody[0]], [0, 0]);
  assert.deepEqual(r.roles, ['Caçadora de recompensa', 'Capitã da Marinha', 'Vice-almirante da Marinha']);
});

t('RIT-13 quem chega tem o rank da faixa, até acima do teto da região, e o motor de luta aceita', () => {
  const r = runArcs(`${PURSUE}
    const seen = (valor) => { T.poster(valor); const out = []; for (let i = 0; i < 400 && out.length < 6; i++) { quiet(); const a = LW.pursuitArrival(100 + i); if (a) out.push([a.npc.rank, a.npc.role, a.facId, UVP_COMBAT_RESOLVER.canFace(a.npc.id), a.vitals.hp > 0]); } return out; };
    return { low: seen(5e6), high: seen(800e6), region: LW.weatherHere().region, max: REGION_DIFFICULTY.regions[LW.weatherHere().region].max };`);
  assert.ok(r.low.length === 6 && r.low.every(x => 'ED'.includes(x[0]) && x[3] && x[4]), JSON.stringify(r.low));
  assert.ok(r.high.length === 6 && r.high.every(x => 'AS'.includes(x[0]) && x[3]), JSON.stringify(r));
  assert.ok([...r.low, ...r.high].every(x => x[2] === 'fac-mar' ? /Marinha/.test(x[1]) : /^Caçadora? de recompensa$/.test(x[1])), JSON.stringify(r));
  assert.equal(r.max, 'C');
});

t('RIT-14 ninguém chega sem cartaz valendo, no mar, de cama, no clímax de um arco, no arco 1 nem no sossego', () => {
  const r = runArcs(`${PURSUE}
    const none = tries(150); T.poster(2e9); const open = tries(150); const v = state.enginesV6;
    const w = (set, undo) => { T.tx(set); const n = tries(150); T.tx(undo); return n; };
    const out = {
      suspensa: w(() => { T.captain().estado = 'suspensa'; }, () => { T.captain().estado = 'ativo'; }),
      mar: w(() => { v.voyage.active = { toLocId: 'x', toName: 'x', etaDays: 2 }; }, () => { v.voyage.active = null; }),
      cama: w(() => { state.injuries.push({ target: 'Capitão', label: 'Costela', part: 'tronco', severity: 'grave', cause: 'COMBAT_DEFEAT', daysRemaining: 10, startedDay: state.worldDay }); }, () => { state.injuries = []; }),
      crise: w(() => { v.arcs.phase = 'crise'; }, () => { v.arcs.phase = null; }),
      arco1: w(() => { v.arc1.status = 'ativo'; }, () => { v.arc1.status = 'concluido'; }) };
    quiet(); let first = null; for (let i = 0; i < 400 && !first; i++) first = LW.pursuitArrival(9000 + i);
    let again = 0; for (let i = 0; i < 150; i++) if (LW.pursuitArrival(20000 + i)) again++;
    T.poster(2e9); T.tx(() => { v.living.pursuit.lastDay = -99; T.captain().diaEmissao = state.worldDay; }); let fresh = 0; for (let i = 0; i < 150; i++) if (LW.pursuitArrival(30000 + i)) fresh++;
    return { none, open, out, first: Boolean(first), again, fresh };`);
  assert.equal(r.none, 0);
  assert.ok(r.open >= 10, 'com cartaz alto e rua livre alguém chega: ' + r.open);
  assert.deepEqual(r.out, { suspensa: 0, mar: 0, cama: 0, crise: 0, arco1: 0 });
  assert.deepEqual([r.first, r.again, r.fresh], [true, 0, 0]);
});

t('RIT-15 a cena abre a luta com quem veio: prosa sem número, preço na nota, e a rodada um é a primeira troca', () => {
  const r = runArcs(`${PURSUE}
    T.poster(60e6); let s = null;
    for (let i = 0; i < 300 && !s; i++) { quiet(); advanceScene('Andar pelo cais', 'Rui Maré anda pelo cais.', { label: 'Andar pelo cais', silentRender: true }); if (state.currentScene.combatState.active) s = JSON.parse(JSON.stringify(state.currentScene)); }
    if (!s) return null;
    const live = state.enginesV6.living.pursuit; const o = s.options[0]; advanceScene(o.label, o.outcome, Object.assign({ silentRender: true }, o)); const n = state.currentScene.combatState;
    return { cs: s.combatState, prose: s.paragraphs[0].text, title: s.title, note: s.mechanicalNotes[0], kinds: s.options.map(x => x.engineAction.type), live, next: [n.round, n.defenderId] };`);
  assert.ok(r, 'alguém chegou numa cena');
  assert.deepEqual([r.cs.round, r.cs.result, r.cs.defenderId], [0, 'luta', r.live.npcId]);
  assert.ok(!/\d/.test(r.prose) && r.prose.includes(r.cs.enemy), r.prose);
  assert.ok(/60\.000\.000 B\$/.test(r.note) && /rank [CB]\./.test(r.note), r.note);
  assert.ok(r.kinds.includes('combat') && r.kinds.includes('combat_retreat'), JSON.stringify(r.kinds));
  assert.deepEqual(r.next, [1, r.cs.defenderId]);
});

t('RIT-16 a mesma cena sorteia igual, e save antigo sem a memória da perseguição abre e funciona', () => {
  const r = runArcs(`${PURSUE}
    T.poster(2e9); let hit = 0; for (let i = 1; i < 400 && !hit; i++) { quiet(); if (LW.pursuitArrival(i)) hit = i; }
    const same = []; for (let i = 0; i < 3; i++) { quiet(); same.push(Boolean(LW.pursuitArrival(hit))); }
    T.tx(() => { delete state.enginesV6.living.pursuit; }); state = JSON.parse(JSON.stringify(state)); hydrateGameState(); T.tx(() => { LW.ensure(); T0(); });
    return { hit, same, slice: JSON.parse(JSON.stringify(state.enginesV6.living.pursuit)), after: (() => { quiet(); return Boolean(LW.pursuitArrival(hit)); })(), poster: T.captain().valor };`);
  assert.ok(r.hit > 0);
  assert.deepEqual(r.same, [true, true, true]);
  assert.deepEqual(r.slice, { lastDay: 0, count: 0, facId: null, npcId: null });
  assert.deepEqual([r.after, r.poster], [true, 2e9]);
});

t('RIT-17 num mês de cenas, cartaz grande traz mais gente que cartaz pequeno', () => {
  const month = (valor) => runArcs(`${PURSUE}
    T.poster(${valor}); T.tx(T0); let n = 0;
    for (let d = 0; d < 60; d++) { for (let i = 0; i < 6; i++) { if (LW.pursuitArrival(d * 6 + i)) n++; UVP_WORLD_SIM.advanceHours(4, 'teste'); } T.tx(() => { state.enginesV6.arcs.phase = null; state.enginesV6.living.hunts = []; }); }
    return n;`);
  const [small, mid, big] = [month(5e6), month(50e6), month(2e9)];
  console.log(`  chegadas em 60 dias de seis cenas: ${small} (5 milhões), ${mid} (50 milhões), ${big} (2 bilhões)`);
  assert.ok(small >= 1 && small < mid && mid < big, [small, mid, big].join(' '));
  assert.ok(small <= 5 && big <= 20, [small, mid, big].join(' '));
});

t('RIT-18 o dia tem três partes, a madrugada é noite, e a hora muda a chance e o lado de quem vem', () => {
  const r = run(`
    const at = (part) => { const ctx = { total: 50e6, present: ['fac-mar', 'fac-hun'], part }; let n = 0, mar = 0;
      for (let i = 0; i < 1000; i++) for (let j = 0; j < 50; j++) { const p = pursuitPick(ctx, (i + 0.5) / 1000, (j + 0.5) / 50); if (p) { n++; if (p.facId === 'fac-mar') mar++; } }
      return [n / 500, Math.round(100 * mar / n)]; };
    return { parts: [0, 359, 360, 719, 720, 1079, 1080, 1439].map(m => dayPartOf(m).label), manha: at('manha'), tarde: at('tarde'), noite: at('noite'), none: at(undefined) };`);
  assert.deepEqual(r.parts, ['Noite', 'Noite', 'Manhã', 'Manhã', 'Tarde', 'Tarde', 'Noite', 'Noite']);
  assert.ok(r.manha[0] < r.tarde[0] && r.tarde[0] < r.noite[0], JSON.stringify(r));
  assert.ok(r.manha[1] > r.tarde[1] && r.tarde[1] > r.noite[1], JSON.stringify(r));
  assert.deepEqual(r.none, r.tarde);
});

t('RIT-19 dormir de noite cura mais que cochilar de dia', () => {
  const r = run(`
    const nap = (minute) => { UVP_COMBAT_RESOLVER.getActorVitals('PLAYER'); let vit; T.tx(() => { vit = state.enginesV6.combat.actorVitals.PLAYER; vit.hp = 1; state.enginesV6.worldSim.minute = minute; }); UVP_COMBAT_RESOLVER.restPlayer(); vit = state.enginesV6.combat.actorVitals.PLAYER; return [vit.hp - 1, vit.maxHp]; };
    return { manha: nap(500), tarde: nap(800), noite: nap(1200), madrugada: nap(100) };`);
  const pct = ([hp, max], p) => assert.equal(hp, Math.round(max * p / 100));
  pct(r.manha, 15); pct(r.tarde, 15); pct(r.noite, 25); pct(r.madrugada, 25);
});

t('RIT-20 cada parte do dia tem o próprio trabalho, a virada é contada uma vez, e a tela diz a parte', () => {
  const r = runArcs(`
    T.tx(() => { state.meta.berries = 50000; }); const seen = { manha: new Set(), tarde: new Set(), noite: new Set() }; const turns = []; const bad = []; let before = null;
    const lines = /sol sai devagar|Amanhece sem|primeiro galo|sol passa do alto|calor da tarde|sino do meio-dia|noite cai de uma vez|Escurece, e|lanternas acendem/;
    for (let i = 0; i < 60; i++) { UVP_COMBAT_RESOLVER.restPlayer(); advanceScene('Andar', 'Rui Maré anda.', { label: 'Andar', silentRender: true }); const s = state.currentScene; const p = dayPartOf(UVP_CLOCK.getMinute()).id;
      if (s.dayPart !== p) bad.push([s.dayPart, p]); s.options.forEach(o => { if (/-hora-/.test(o.id)) seen[p].add(o.id.split('-hora-')[1]); if (p === 'noite' && o.engineAction && o.engineAction.type === 'seek_companion') bad.push(o.label); });
      if (lines.test(s.paragraphs[0].text)) turns.push(before !== p); before = p; }
    return { seen: Object.fromEntries(Object.entries(seen).map(([k, v]) => [k, [...v]])), turns, bad };`);
  assert.deepEqual(r.seen, { manha: ['manha'], tarde: ['tarde'], noite: ['noite'] });
  assert.ok(r.turns.length >= 3 && r.turns.every(Boolean), JSON.stringify(r.turns));
  assert.deepEqual(r.bad, []);
});

t('RIT-21 o trabalho da manhã paga e gasta horas, e a rodada da noite traz um nome', () => {
  const r = runArcs(`
    const clock = () => (state.worldDay * 1440) + UVP_CLOCK.getMinute(); const play = (part, minute) => {
      for (let i = 0; i < 40; i++) { T.tx(() => { state.enginesV6.worldSim.minute = minute; }); advanceScene('Andar', 'Rui Maré anda.', { label: 'Andar', silentRender: true, hours: 0.25 }); const o = state.currentScene.options.find(x => /-hora-/.test(x.id)); if (o && dayPartOf(minute + 15).id === part) { const b = state.meta.berries, t = clock(), n = state.npcs.length, f = state.meta.supplies; advanceScene(o.label, o.outcome, Object.assign({ silentRender: true }, o)); return [state.meta.berries - b, clock() - t, state.npcs.length - n, state.currentScene.mechanicalNotes.join(' | '), state.meta.supplies - f]; } } return null; };
    T.tx(() => { state.meta.berries = 50000; state.meta.supplies = 40; });
    const poor = (() => { T.tx(() => { state.meta.berries = 100; state.enginesV6.worldSim.minute = 1200; }); for (let i = 0; i < 12; i++) { T.tx(() => { state.enginesV6.worldSim.minute = 1200; }); advanceScene('Andar', 'Rui Maré anda.', { label: 'Andar', silentRender: true, hours: 0.25 }); if (state.currentScene.options.some(x => /-hora-/.test(x.id))) return true; } return false; })();
    T.tx(() => { state.meta.berries = 50000; state.meta.supplies = 40; });
    return { manha: play('manha', 420), tarde: play('tarde', 780), noite: play('noite', 1200), poor };`);
  assert.deepEqual([r.manha[0], r.manha[1]], [2000, 240]);
  assert.ok(r.tarde[1] === 240 && r.tarde[4] > 0, JSON.stringify(r.tarde));
  assert.ok(r.noite[0] === -1500 && r.noite[1] === 180 && r.noite[2] >= 1 && /Boato novo/.test(r.noite[3]), JSON.stringify(r.noite));
  assert.equal(r.poor, false);
});

t('RIT-22 quem está em casa a essa hora não aparece na rua', () => {
  const r = runArcs(`
    T.tx(() => { state.npcs.push({ id: 'NPC-FEIRA-T', name: 'Dona Berenice Prata', kind: 'civil', profession: 'comerciante', role: 'Comerciante', origin: 'Procedural', relationScore: 0, alive: true, status: 'conhecido', islandCode: state.islandCode }); UVP_LOCATION_PRESENCE_ENGINE.registerLocalPresence(state.islandCode, { id: 'NPC-FEIRA-T', name: 'Dona Berenice Prata', role: 'Comerciante', source: 'teste' }); });
    const rec = state.npcs.find(n => n.id === 'NPC-FEIRA-T'); const look = (minute) => { let hits = 0; for (let i = 0; i < 12; i++) { T.tx(() => { state.enginesV6.worldSim.minute = minute; }); advanceScene('Andar', 'Rui Maré anda.', { label: 'Andar', silentRender: true, hours: 0.25 }); if (state.currentScene.liveContext.liveNpcIds.includes('NPC-FEIRA-T')) hits++; } return [hits, UVP_NPC_ENGINE.placeNow(rec).away]; };
    return { day: look(600), night: look(120) };`);
  assert.deepEqual(r.night, [0, true]);
  assert.ok(r.day[0] > 0 && r.day[1] === false, JSON.stringify(r));
});

console.log(`\n${passed}/${total} testes de ritmo e consequência passaram.`);
if (passed !== total) process.exit(1);
