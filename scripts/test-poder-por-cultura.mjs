#!/usr/bin/env node
// Poder por cultura (ADR 0012, design/gdd/poder-por-cultura.md): vias, raridade, talento, viradas,
// segunda via, pacto, corpo do alvo, água, criação, cena e pessoas comuns com dom.
// PC_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.PC_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
/** Prosa: sem número, código nem palavra de sistema. */
const FORBIDDEN = /\d|%|\b(?:VIA|PACTO|HAK|CHK|JJK|MAN|REI|NEN|RES|KI|FER|ALQ|MUT|VIG)-\w|\brank\b|\bestágio\b|\bmissão\b|\bobjetivo\b|\[|\{|undefined|null|—/i;

const DRIVER = String.raw`(() => {
  const H = window.PC = {};
  H.pe = UVP_POWER_ENGINE;
  H.ps = () => state.captainCanon.powerSheet;
  /** Ficha pronta no estágio pedido, sem talento nem dom para não mexer na conta. */
  H.sheet = (sys, stage, path, fruit) => {
    const r = H.pe.setupPowerSheet({ affinityId: sys, path: path || null, fruit: fruit || null });
    if (!r.ok) throw new Error(r.msg);
    const ps = H.ps();
    Object.assign(ps, { potential: 'comum', birthright: null, birthrightAwake: false });
    ps.mastery[sys] = POWER_STAGES[(stage || 1) - 1].xp;
    ps.energy[sys] = POWER_STAGES[(stage || 1) - 1].energy;
    return ps;
  };
  H.calm = () => { const c = state.enginesV6.combat; c.actorVitals = {}; c.playerFatigue = 0; c.playerStamina = 100; c.opening = null; state.injuries = []; };
  H.hit = (defenderId, o) => { const x = UVP_COMBAT_RESOLVER.resolveTurn(Object.assign({ attackerId: 'PLAYER', defenderId }, o)); return x.result || x; };
  H.best = () => H.pe.combatTechniques().filter(t => t.kind === 'ataque').sort((a, b) => b.power - a.power)[0];
  H.campaign = (seed, aff, p) => {
    const CC = UVP_CHARACTER_CREATION;
    const st = CC.startCampaign(Object.assign({ name: 'Rui Maré', age: 22, description: 'Arpoador.', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: aff || 'haki', seed }, p), null);
    if (!st.ok) throw new Error(JSON.stringify(st));
    return st;
  };
  H.meet = (bankId) => { const e = NPC_BANK.find(x => x.id === bankId); const rec = npcRecordFrom(e, { day: 1, status: 'conhecido', island: state.meta.location, islandCode: state.islandCode }); state.npcs = state.npcs.filter(n => n.id !== rec.id); state.npcs.push(rec); return rec; };
  H.play = (option) => { const n = state.meta.sceneNumber; return advanceScene(option.label, option.outcome || 'O capitão age.', { silentRender: true, expectedSceneNumber: n, idempotencyKey: 'pc-' + n, engineAction: option.engineAction }); };
  return true;
})()`;

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(DRIVER, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { const H = window.PC; ${code} })()`, sb)) ?? 'null');

let passed = 0;
let total = 0;
function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try {
    fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 24).join('\n') : e);
  }
}

// ---- 1. Dados ----

t('PC-01: vias, estágios e pactos apontam para o que existe; ids de técnica não se repetem', () => {
  const r = run(boot(), `
    const sys = POWER_SYSTEMS_12.map(s => s.id), bad = [];
    const people = new Set(NPC_BANK.map(n => n.id));
    POWER_PATHS.concat(POWER_PACTS).forEach(p => {
      const s = POWER_SYSTEMS_12.find(x => x.id === p.systemId);
      if (!s) return bad.push(p.id + ' sistema');
      p.uses.concat(p.without || []).forEach(id => { if (!s.techniques.some(x => x.id === id)) bad.push(p.id + ' usa ' + id); });
      p.known.forEach(id => { const n = NPC_BANK.find(x => x.id === id); if (!people.has(id)) bad.push(p.id + ' conhece ' + id); else if (n.affinityId !== p.systemId) bad.push(p.id + ' de outro sistema ' + id); });
      p.techniques.forEach(x => { if (!(x.stage >= 1 && x.stage <= 5 && x.cost >= 0 && x.name && x.note && techniqueRank(x))) bad.push(x.id); });
    });
    const ids = sys.flatMap(id => allSystemTechniques(id).map(x => x.id));
    return { bad, dup: ids.length - new Set(ids).size, perSystem: sys.map(id => ({ id, comum: powerPathsOf(id).filter(p => p.rarity === 'comum').length, lend: powerPathsOf(id).filter(p => p.rarity === 'lendaria').length, n: powerPathsOf(id).length, pact: POWER_PACTS.filter(p => p.systemId === id).length, axes: Boolean(POWER_PACT_RULES.axes[id]), names: POWER_STAGE_LORE.find(l => l.id === id).names.length, gates: [3, 4, 5].every(g => powerGateText(id, g)) })) };`);
  assert.deepEqual(r.bad, []);
  assert.equal(r.dup, 0);
  r.perSystem.forEach(s => {
    assert.ok(s.n >= 4 && s.comum >= 1 && s.lend <= 1, JSON.stringify(s));
    assert.deepEqual([s.pact, s.axes, s.names, s.gates], [1, true, 5, true], s.id);
  });
});

t('PC-02: texto de via, virada, sinal e pacto é prosa limpa', () => {
  const r = run(boot(), `
    const out = [];
    POWER_PATHS.forEach(p => out.push(p.name, p.summary, p.limit, ...p.techniques.flatMap(x => [x.name, x.note])));
    POWER_PACTS.forEach(p => out.push(p.name, p.offer, p.price, p.sealed, ...p.techniques.flatMap(x => [x.name, x.note])));
    POWER_STAGE_LORE.forEach(l => out.push(...l.names, l.gate3, l.gate4, l.gate5, l.birthSign || ''));
    Object.values(POWER_POTENTIAL).forEach(p => out.push(p.sign));
    NPC_BANK.forEach(n => out.push(n.gift || ''));
    return out;`);
  assert.deepEqual(r.filter(x => FORBIDDEN.test(x)), []);
});

t('PC-03: toda via oferecida ataca desde o primeiro estágio e ganha algo em cada um', () => {
  const r = run(boot(), `
    return POWER_PATHS.filter(p => p.rarity !== 'lendaria').map(p => { H.sheet(p.systemId, 1, p.id); const sizes = [1, 2, 3, 4, 5].map(s => { H.sheet(p.systemId, s, p.id); return H.pe.getPowerSheet().systems[0].techniques.filter(x => x.unlocked).length; }); H.sheet(p.systemId, 1, p.id); return { id: p.id, attack: Boolean(H.best()), grows: sizes.every((n, i) => !i || n > sizes[i - 1]) }; }).filter(x => !x.attack || !x.grows);`);
  assert.deepEqual(r, []);
});

// ---- 2. Raridade ----

t('PC-04: talento e dom de nascença saem da semente, com raridade de verdade', () => {
  const r = run(boot(), `
    const N = 20000, c = { comum: 0, talentoso: 0, prodigio: 0, geracional: 0 }; let gift = 0;
    for (let i = 0; i < N; i++) { const b = rollPowerBirth('s' + i, 'reiatsu'); c[b.potential]++; if (b.birthright) gift++; }
    const same = JSON.stringify(rollPowerBirth('abc', 'ki')) === JSON.stringify(rollPowerBirth('abc', 'ki'));
    return { ger: c.geracional / N, prod: c.prodigio / N, tal: c.talentoso / N, gift: gift / N, same };`);
  assert.ok(r.same);
  assert.ok(r.ger > 0.003 && r.ger < 0.007, 'geracional ' + r.ger);
  assert.ok(r.prod > 0.028 && r.prod < 0.042, 'prodígio ' + r.prod);
  assert.ok(r.tal > 0.14 && r.tal < 0.18, 'talentoso ' + r.tal);
  assert.ok(r.gift > 0.0022 && r.gift < 0.006, 'dom ' + r.gift);
});

t('PC-05: sorteio da criação dá três vias diferentes, ao menos uma comum, e nunca a lendária', () => {
  const r = run(boot(), `
    const bad = [], seen = { comum: 0, incomum: 0, rara: 0 };
    POWER_SYSTEMS_12.forEach(s => { for (let i = 0; i < 400; i++) { const d = drawPowerPaths(s.id, npcRng('d' + i + s.id)); d.forEach(p => { seen[p.rarity]++; }); if (d.length !== 3 || new Set(d.map(p => p.id)).size !== 3 || !d.some(p => p.rarity === 'comum') || d.some(p => p.rarity === 'lendaria' || p.systemId !== s.id)) bad.push(s.id + i); } });
    return { bad, seen };`);
  assert.deepEqual(r.bad, []);
  assert.ok(r.seen.rara > 0 && r.seen.rara < r.seen.incomum && r.seen.incomum < r.seen.comum, JSON.stringify(r.seen));
});

// ---- 3. Ficha ----

t('PC-06: a ficha só abre técnica da própria via; a de outra via é recusada', () => {
  const r = run(boot(), `
    H.sheet('haki', 5, 'VIA-HAK-OBSERVACAO');
    const mine = powerPathById('VIA-HAK-OBSERVACAO').techniques[0].id;
    const others = powerPathsOf('haki').filter(p => p.id !== 'VIA-HAK-OBSERVACAO').flatMap(p => p.techniques.map(x => x.id));
    return { mine: H.pe.checkTechnique(mine).ok, others: others.map(id => H.pe.checkTechnique(id).blockedByRule), legend: H.pe.setupPowerSheet({ affinityId: 'haki', path: powerBirthrightPath('haki').id }).ok, foreign: H.pe.setupPowerSheet({ affinityId: 'haki', path: defaultPowerPath('ki').id }).ok };`);
  assert.ok(r.mine);
  assert.ok(r.others.length && r.others.every(x => x === 'POWER-PATH'), JSON.stringify(r.others));
  assert.deepEqual([r.legend, r.foreign], [false, false]);
});

t('PC-07: a virada segura o domínio até o feito; treino teimoso sempre abre', () => {
  const r = run(boot(), `
    H.campaign('virada'); H.sheet('haki', 2);
    const need = POWER_STAGES[2].xp; H.ps().mastery.haki = need - 1;
    const text = H.pe.getPowerSheet().systems[0].gate; const steps = [];
    for (let i = 0; i < 9 && H.pe.getPowerSheet().systems[0].stage === 2; i++) { steps.push(H.pe.trainSystem('haki', 'teste').stageUp); UVP_WORLD_SIM.advanceDays(1); }
    return { held: text.held, text: text.text, steps, stage: H.pe.getPowerSheet().systems[0].stage, solo: POWER_GATES[3].solo, feats: H.ps().feats };`);
  assert.ok(r.held && r.text);
  assert.equal(r.stage, 3);
  assert.equal(r.steps.length, r.solo);
  assert.equal(r.steps.at(-1), true);
  assert.deepEqual(r.feats, { vitoria: false, limite: false, mestre: false, solo: 0 });
});

t('PC-08: vencer alguém forte usando o poder abre a virada; forçar além do limite abre a seguinte', () => {
  const r = run(boot(), `
    H.campaign('feito'); H.sheet('haki', 2); H.ps().mastery.haki = POWER_STAGES[2].xp - 1;
    const foe = NPC_BANK.find(n => n.rank === 'B' && n.kind === 'combatente' && !n.akumaType && n.affinityId !== 'energia_amaldicoada' && !n.strawHat).id;
    H.meet(foe); H.calm(); UVP_COMBAT_RESOLVER.getActorVitals(foe); H.hit(foe, { powerTechniqueId: H.best().id });
    const mid = H.pe.getPowerSheet().systems[0].stage;
    for (let i = 0; i < 30 && H.pe.getPowerSheet().systems[0].stage === 2; i++) { H.ps().energy.haki = 200; state.enginesV6.combat.playerFatigue = 0; H.hit(foe, { powerTechniqueId: H.best().id }); }
    const won = H.pe.getPowerSheet().systems[0].stage;
    H.ps().mastery.haki = POWER_STAGES[3].xp - 1; H.ps().energy.haki = 0; H.calm();
    const f = H.pe.fightChoices(foe).technique;
    H.hit(foe, { powerTechniqueId: f.id, overexert: true });
    return { mid, won, forced: f.overexert, after: H.pe.getPowerSheet().systems[0].stage, hurt: state.injuries.length };`);
  assert.equal(r.won, 3);
  assert.equal(r.forced, true);
  assert.equal(r.after, 4);
  assert.ok(r.hurt > 0, 'forçar custa lesão');
});

t('PC-09: save de antes das vias continua com tudo o que já sabia', () => {
  const r = run(boot(), `
    H.sheet('chakra', 4); const ps = H.ps(); const known = getKnown();
    function getKnown() { return POWER_SYSTEMS_12.find(s => s.id === 'chakra').techniques.filter(x => x.stage <= 4).map(x => x.id); }
    ['path', 'secondPath', 'potential', 'birthright', 'birthrightAwake', 'pact', 'feats'].forEach(k => delete ps[k]); ps.version = 1; ps.learnedExtra = [];
    const sh = H.pe.getPowerSheet();
    return { path: sh.path && sh.path.rarity, lost: known.filter(id => H.pe.checkTechnique(id, { overexert: true }).ok !== true), stage: sh.systems[0].stage };`);
  assert.deepEqual(r, { path: 'comum', lost: [], stage: 4 });
});

t('PC-10: segunda via só no quarto estágio, uma vez, mais cara e mais tarde; poder de nascença não tem', () => {
  const r = run(boot(), `
    H.campaign('segunda'); H.sheet('haki', 3); const early = H.pe.secondPathOptions().length;
    H.sheet('fator_mutante', 5); const born = H.pe.secondPathOptions().length;
    H.sheet('haki', 4); const list = H.pe.secondPathOptions(); const p = powerPathById(list[0].id);
    const ok = H.pe.chooseSecondPath(p.id).ok; const again = H.pe.chooseSecondPath((list[1] || list[0]).id).ok;
    const own = H.pe.getPowerSheet().systems[0].techniques.find(x => x.id === p.techniques[0].id);
    return { early, born, ok, again, legend: list.some(x => x.rarity === 'lendaria'), dearer: own.cost > p.techniques[0].cost, later: own.stage - p.techniques[0].stage };`);
  assert.deepEqual(r, { early: 0, born: 0, ok: true, again: false, legend: false, dearer: true, later: 1 });
});

t('PC-11: pacto só no desespero, raro, um por capitão, com preço que fica; cena repetida não sela dois', () => {
  const r = run(boot(), `
    H.campaign('pacto'); H.sheet('haki', 3); H.calm();
    const scenes = (() => { let n = 0; for (let i = 1; i <= 2000; i++) if (H.pe.pactOffer(i)) n++; return n; });
    const calm = scenes(); state.enginesV6.combat.playerFatigue = 90; const hard = scenes();
    let scene = 1; while (!H.pe.pactOffer(scene)) scene++;
    const before = H.pe.getPowerSheet().systems[0].maxEnergy, axes = H.pe.computePlayerAxes();
    const a = H.pe.sealPact(scene), b = H.pe.sealPact(scene); const sh = H.pe.getPowerSheet();
    return { calm, hard, a: a.ok, b: b.ok, less: sh.systems[0].maxEnergy < before, changed: JSON.stringify(axes) !== JSON.stringify(H.pe.computePlayerAxes()), tech: H.pe.checkTechnique('HAK-99', { overexert: true }).ok, onSheet: captainSheetSkills({ sheet: sh, captain: state.captain }).some(s => s.kind === 'Pacto' && s.limit) };`);
  assert.equal(r.calm, 0);
  assert.ok(r.hard > 90 && r.hard < 190, 'ofertas em 2000 cenas: ' + r.hard);
  assert.deepEqual([r.a, r.b, r.less, r.changed, r.tech, r.onSheet], [true, false, true, true, true, true]);
});

// ---- 4. Quem afeta quem ----

t('PC-12: feiticeiro é de carne, espírito amaldiçoado não; forja solar e Trevas valem só onde devem', () => {
  const r = run(boot(), `
    const I = H.pe.resolveInteraction;
    return {
      human: I({ attackerNature: 'FISICO', defenderSystem: 'energia_amaldicoada', defenderBody: 'humano' }).touches,
      curse: I({ attackerNature: 'FISICO', defenderNature: 'MALDICAO', defenderBody: 'maldito' }).touches,
      hakiCurse: I({ attackerSystem: 'haki', defenderNature: 'MALDICAO', defenderBody: 'maldito' }).multiplier,
      jutsuCurse: I({ attackerSystem: 'chakra', defenderNature: 'MALDICAO', defenderBody: 'maldito' }).touches,
      solar: I({ attackerNature: 'FISICO', solarForge: true, defenderNature: 'MALDICAO', defenderBody: 'maldito' }).touches,
      darkFruit: I({ attackerNature: 'FISICO', nullifier: 'trevas', defenderSystem: 'akuma_no_mi', defenderFruit: { type: 'Logia' }, defenderBody: 'intangivel' }),
      darkKi: I({ attackerNature: 'FISICO', nullifier: 'trevas', defenderSystem: 'ki' }).cancelsDefenderPower
    };`);
  assert.deepEqual([r.human, r.curse, r.jutsuCurse, r.solar, r.darkKi], [true, false, false, true, false]);
  assert.ok(r.hakiCurse >= 1, 'Haki afeta maldição');
  assert.ok(r.darkFruit.cancelsDefenderPower && r.darkFruit.touches);
});

t('PC-13: água parada cala a fruta dos dois lados', () => {
  const r = run(boot(), `
    H.campaign('agua'); H.sheet('ki', 2); H.meet('CAN-CROCODILE'); H.calm();
    const dry = H.hit('CAN-CROCODILE', { techniqueId: 'TEC-001' }); H.calm();
    const wet = H.hit('CAN-CROCODILE', { techniqueId: 'TEC-001', inWater: true }); H.calm();
    const ps = H.ps(); ps.fruit = { name: 'Mera Mera no Mi', type: 'Logia', element: 'fogo' }; ps.mastery.akuma_no_mi = 0; ps.energy.akuma_no_mi = 100;
    const id = AKUMA_POWER_SYSTEM.techniquesByType.Logia.find(x => x.stage === 1).id;
    const own = H.hit('CAN-CROCODILE', { powerTechniqueId: id, inWater: true });
    return { dry: dry.physicalDamageApplied, wet: wet.physicalDamageApplied, flag: wet.inWater, own: own.blockedByRule };`);
  assert.equal(r.dry, 0);
  assert.ok(r.wet > 0 && r.flag);
  assert.equal(r.own, 'NULL-KAIROUSEKI');
});

// ---- 5. Cena, criação, ficha ----

t('PC-14: contra Logia ou maldição há sempre saída na cena, com qualquer via, e o aviso aparece', () => {
  const r = run(boot(), `
    H.campaign('saida'); const bad = [];
    H.meet('CAN-CROCODILE');
    POWER_PATHS.filter(p => p.rarity !== 'lendaria').forEach(p => { H.sheet(p.systemId, 1, p.id); const f = H.pe.fightChoices('CAN-CROCODILE'); if (!f.technique && !f.water) bad.push(p.id); if (f.technique && !f.technique.overexert) { H.calm(); const x = H.hit('CAN-CROCODILE', { powerTechniqueId: f.technique.id }); if (!(x.totalDamage > 0)) bad.push(p.id + ' não fere'); } });
    H.sheet('ki', 1); const ki = H.pe.fightChoices('CAN-CROCODILE'); H.sheet('haki', 1); const haki = H.pe.fightChoices('CAN-CROCODILE');
    H.ps().energy.haki = 0; const empty = H.pe.fightChoices('CAN-CROCODILE');
    return { bad, ki: [ki.steelTouches, ki.water], haki: Boolean(haki.technique), empty: empty.technique && empty.technique.overexert };`);
  assert.deepEqual(r.bad, []);
  assert.deepEqual(r.ki, [false, true]);
  assert.deepEqual([r.haki, r.empty], [true, true]);
});

t('PC-15: criação só aceita via sorteada, guarda a escolha e a ficha mostra caminho, estágio e virada', () => {
  const r = run(boot(), `
    const CC = UVP_CHARACTER_CREATION; const draw = CC.drawPathOptions(npcRng('x'));
    const base = { name: 'Rui Maré', age: 22, description: 'Arpoador.', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'nen', seed: 'cria' };
    const out = powerPathsOf('nen').find(p => !draw.nen.some(d => d.id === p.id)).id;
    const none = CC.validateCreation(base, null, draw).ok, wrong = CC.validateCreation(Object.assign({ path: out }, base), null, draw).ok;
    const other = CC.validateCreation(Object.assign({ path: draw.ki[0].id }, base), null, draw).ok;
    const pick = draw.nen[2]; const st = CC.startCampaign(Object.assign({ path: pick.id }, base), null, draw);
    const sh = H.pe.getPowerSheet(); const row = captainSheetSkills({ sheet: sh, captain: state.captain }).find(s => s.name.includes(pick.name));
    return { systems: Object.keys(draw).length, none, wrong, other, ok: st.ok, path: sh.path.id === pick.id, row: row && { status: row.status, limit: row.limit.includes(pick.limit) }, stage: powerStageName('nen', 1) };`);
  assert.deepEqual([r.systems, r.none, r.wrong, r.other, r.ok, r.path], [12, false, false, false, true, true]);
  assert.ok(r.row.status.includes(r.stage) && r.row.limit);
});

t('PC-16: 23 pessoas comuns têm dom miúdo; seguem civis, sem técnica de luta nem força de combatente', () => {
  const r = run(boot(), `
    H.campaign('gente'); const g = NPC_BANK.filter(n => n.common && n.gift);
    const card = g.map(n => { const rec = H.meet(n.id); return { id: n.id, kind: rec.kind, fights: rec.combatant, tech: npcTechniques(rec).length, text: UVP_NPC_ENGINE.dossierCard(rec).lines.some(l => l.startsWith('Dom: ' + n.gift)), axes: JSON.stringify(npcAxisLetters(rec, l => l)) }; });
    return { ok: npcBankIntegrity().issues, n: g.length, systems: new Set(g.map(n => n.affinityId)).size, axes: new Set(card.map(c => c.axes)).size, bad: card.filter(c => c.kind !== 'civil' || c.fights || c.tech || !c.text) };`);
  assert.deepEqual(r.ok, []);
  assert.equal(r.n, 23);
  assert.ok(r.systems >= 11);
  assert.equal(r.axes, 1);
  assert.deepEqual(r.bad, []);
});

t('PC-17: equilíbrio: por estágio, nenhuma via passa de 1,6x outra', () => {
  const r = run(boot(), `
    const rows = [];
    POWER_PATHS.forEach(p => [1, 2, 3, 4, 5].forEach(stage => {
      if (p.rarity === 'lendaria' && stage < POWER_BIRTHRIGHT.awakensAt) return;
      H.sheet(p.systemId, stage, p.rarity === 'lendaria' ? null : p.id);
      if (p.rarity === 'lendaria') Object.assign(H.ps(), { birthright: p.id, birthrightAwake: true });
      H.ps().energy[p.systemId] = 999; const id = H.best().id; H.calm();
      rows.push([p.id, stage, H.hit('NPC-004', { powerTechniqueId: id, defenderNature: 'FISICO' }).totalDamage]);
    }));
    return rows;`);
  [1, 2, 3, 4, 5].forEach(s => {
    const list = r.filter(x => x[1] === s).sort((a, b) => a[2] - b[2]);
    const ratio = list.at(-1)[2] / list[0][2];
    assert.ok(ratio <= 1.6, `estágio ${s}: ${list[0]} contra ${list.at(-1)} = ${ratio.toFixed(2)}`);
  });
});

t('PC-18: a cena oferece e executa técnica, guarda aberta, água, cura, segunda via e pacto, em prosa limpa', () => {
  const r = run(boot(), `
    H.campaign('cena', 'haki'); H.sheet('haki', 4); H.calm();
    state.enginesV6.arc1.status = 'concluido'; // sem o dono do cais, a briga é com quem está por perto
    // Gente das obras não entra em briga de rua: quem tem o corpo de areia aqui é um desconhecido.
    Object.assign(H.meet('CAN-CROCODILE'), { id: 'NPC-T-AREIA', name: 'Brás Duna', origin: 'Original' }); const seen = {}, prose = [], fails = [];
    const kind = (o) => { const e = o.engineAction || {}; return e.inWater ? 'agua' : e.overexert ? 'forcar' : e.powerTechniqueId ? (o.id.endsWith('-guarda') ? 'guarda' : 'tecnica') : ['heal_power', 'second_path', 'seal_pact', 'train_power'].includes(e.type) ? e.type : null; };
    for (let i = 0; i < 60; i++) {
      state.enginesV6.combat.actorVitals = {}; state.meta.supplies = 100;
      state.enginesV6.combat.playerFatigue = i > 20 ? 80 : 0;
      if (i <= 20) { state.injuries = []; H.ps().energy.haki = 200; } else H.ps().energy.haki = 0;
      const opts = (state.currentScene.options || []).filter(o => kind(o));
      const o = opts.sort((a, b) => (seen[kind(a)] || 0) - (seen[kind(b)] || 0))[0];
      // A briga prende a cena: de tempos em tempos o capitão recua, para sobrar vez ao resto.
      const leave = i % 4 === 3 && state.currentScene.options.find(x => x.id.endsWith('-luta-recuar'));
      const next = leave || o || { label: 'Olhar em volta', outcome: 'O capitão olha em volta.' };
      if (o && !leave) { seen[kind(o)] = (seen[kind(o)] || 0) + 1; prose.push(o.label, o.prioridade || '', o.risco || '', o.preco || ''); }
      const x = H.play(next); if (!x || x.ok === false) fails.push([next.label, x]);
      prose.push(...state.currentScene.paragraphs.map(p => p.text));
    }
    return { seen, fails, prose, scene: state.meta.sceneNumber };`);
  assert.deepEqual(r.fails, []);
  assert.ok(r.seen.tecnica && r.seen.guarda && r.seen.agua && r.seen.forcar && r.seen.second_path === 1 && r.seen.seal_pact === 1, JSON.stringify(r.seen));
  // Sem briga nem fadiga, sobra tempo para treinar; a virada fechada diz o que falta e a cena conta quando abre.
  const calm = run(boot(), `
    H.campaign('treino', 'haki'); H.sheet('haki', 2); H.ps().mastery.haki = POWER_STAGES[2].xp - 1; H.ps().potential = 'prodigio'; const solo = POWER_GATES[3].solo; const text = powerGateText('haki', 3); let offered = 0, gate = 0; const prose = [];
    for (let i = 0; i < 90 && H.pe.getPowerSheet().systems[0].stage === 2; i++) {
      state.meta.supplies = 100; const o = state.currentScene.options.find(x => x.engineAction && x.engineAction.type === 'train_power');
      if (o) { offered++; if (o.prioridade === text) gate++; }
      // Um treino por dia: no resto do tempo o capitão descansa quando a cena pede respiro.
      const rest = state.currentScene.options.find(x => x.engineAction && x.engineAction.type === 'rest_respiro');
      H.play(o || rest || { label: 'Olhar em volta', outcome: 'O capitão olha em volta.' }); if (o) prose.push(state.currentScene.premise + ' ' + state.currentScene.paragraphs.map(p => p.text).join(' '));
    }
    return { solo, offered, gate, stage: H.pe.getPowerSheet().systems[0].stage, sign: prose.filter(x => x.includes(POWER_POTENTIAL.prodigio.sign)).length, rise: /vira costume|passou de um ponto/.test(prose.at(-1)), prose };`);
  assert.deepEqual([calm.offered, calm.gate, calm.stage, calm.rise], [calm.solo, calm.solo, 3, true], JSON.stringify(calm));
  assert.ok(calm.sign >= 1, 'o sinal de talento aparece');
  const dirty = r.prose.filter(x => /undefined|null|\bestágio\b|\brank\b|(?:HAK|VIA|PACTO)-/i.test(x));
  assert.deepEqual(dirty.slice(0, 5), []);
});

t('PC-19: opções de luta do poder existem na cena e o golpe acontece como prometido', () => {
  const r = run(boot(), `
    H.campaign('briga', 'haki'); H.sheet('haki', 2); H.meet('CAN-CROCODILE'); H.calm();
    const seen = {}, log = [], notes = [];
    for (let i = 0; i < 40; i++) {
      state.enginesV6.combat.actorVitals = {}; state.enginesV6.combat.playerFatigue = 0; state.injuries = []; state.meta.supplies = 100;
      H.ps().energy.haki = i % 5 === 4 ? 0 : 200;
      const fight = (state.currentScene.options || []).filter(o => o.engineAction && o.engineAction.type === 'combat' && (o.engineAction.powerTechniqueId || o.engineAction.inWater));
      const o = fight.sort((a, b) => (seen[a.id.split('-').pop()] || 0) - (seen[b.id.split('-').pop()] || 0))[0];
      if (o) seen[o.id.split('-').pop()] = (seen[o.id.split('-').pop()] || 0) + 1;
      const before = state.enginesV6.combat.turnCount;
      H.play(o || { label: 'Olhar em volta', outcome: 'O capitão olha em volta.' });
      if (o) { const h = state.enginesV6.combat.history.find(x => x.attackerId === 'PLAYER') || { technique: '' }; if (state.enginesV6.combat.turnCount === before || (i % 5 !== 4 && o.engineAction.powerTechniqueId && !h.technique.startsWith(o.engineAction.powerTechniqueId))) log.push(o.id); }
    }
    return { seen, log };`);
  assert.ok(r.seen.tecnica && r.seen.guarda, JSON.stringify(r.seen));
  assert.deepEqual(r.log, []);
});

t('PC-20: resumo do poder para o narrador cabe no limite do servidor em toda via', () => {
  const r = run(boot(), `
    return POWER_PATHS.filter(p => p.rarity !== 'lendaria').flatMap(p => [1, 5].flatMap(s => { H.sheet(p.systemId, s, p.id); return H.pe.getNarrativeSummary().powers; }));`);
  assert.ok(r.length > 100);
  assert.deepEqual(r.filter(x => typeof x !== 'string' || x.length > 80), []);
});

t('PC-21: curar com o próprio poder adianta o ferimento e gasta energia; sem ferido, a opção some', () => {
  const r = run(boot(), `
    H.campaign('cura'); const p = powerPathsOf('chakra').find(x => x.techniques.concat(pathTechniques(x)).some(y => y.kind === 'cura')); H.sheet('chakra', 4, p.id); H.calm();
    const none = H.pe.healingAvailable(); addInjury('Capitão', 'Corte no braço', { part: 'braço', severity: 'grave', cause: 'TESTE' });
    const inj = state.injuries[0], before = inj.daysRemaining, energy = H.ps().energy.chakra; const h = H.pe.healingAvailable();
    const x = H.pe.healWithTechnique(h.id);
    return { none, ok: x.ok, less: state.injuries[0].daysRemaining < before, spent: H.ps().energy.chakra < energy };`);
  assert.deepEqual(r, { none: null, ok: true, less: true, spent: true });
});

console.log(`\nPoder por cultura: ${passed}/${total} testes passaram.`);
process.exit(passed === total ? 0 : 1);
