#!/usr/bin/env node
// Pacote N: NPCs vivos. Banco de figuras das obras e originais (NPC_BANK, módulo 02), gerador
// procedural (rollProceduralNpc), motor de pessoas conhecidas (UVP_NPC_ENGINE, módulo 11) e
// gerador de cena (UVP_PROCEDURAL_ENGINE.generateLocalNpc / generateEncounter, módulo 12).
// Cobre: integridade do banco, ~70% de civis, crianças e idosos sempre civis, rank dentro da
// região, figura do banco presa à região e ao local, persistência e reencontro, boato que vira
// conhecido, morto que não volta, civil que vira combatente, relação -5..+5, Chapéu de Palha,
// aparições raras, invariante de rank dos eixos, migração de saves antigos e perfis de narração.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)));

/** Quantas rolagens usar nas contagens de proporção (semente fixa, resultado determinístico). */
const ROLLS = 2000;
/** Converte letras de eixo em notas (AXIS_SCORE do módulo 11) e devolve o rank calculado. */
const RANK_OF_LETTERS = `(L) => {
  const score = { E: 18, 'E+': 25, D: 34, 'D+': 42, C: 50, 'C+': 58, B: 68, 'B+': 75, A: 84, 'A+': 90, S: 97 };
  const o = {}; Object.keys(L).forEach(k => { o[k] = score[L[k]]; });
  return actorRankFromScores(o);
}`;
const STEP = `(l, s) => { const A = ['E','E+','D','D+','C','C+','B','B+','A','A+','S']; const i = A.indexOf(l); return A[Math.max(0, Math.min(A.length - 1, i + s))]; }`;

let passed = 0;
let total = 0;
function t(name, fn) {
  total += 1;
  try {
    fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 14).join('\n') : e);
  }
}

t('NPC-01: banco íntegro — obras e originais, ids únicos, rank dentro da região (com exceções nomeadas)', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const i = npcBankIntegrity();
    const ids = NPC_BANK.map(e => e.id);
    return {
      i, unique: new Set(ids).size === ids.length,
      hasStrawHats: strawHatMembers().length,
      originals: NPC_BANK.filter(e => e.origin === 'Original').map(e => e.id),
      noRetired: NPC_BANK.every(e => e.classId !== 'atirador'),
      sealed: NPC_BANK.filter(e => e.sealed).map(e => e.name)
    };
  })()`);
  assert.equal(r.i.ok, true, JSON.stringify(r.i.issues));
  assert.equal(r.unique, true);
  assert.ok(r.i.canon > 100, 'muitas figuras das obras: ' + r.i.canon);
  assert.ok(r.originals.includes('NPC-001') && r.originals.includes('ORIG-VESPERA'), 'originais mantidos');
  assert.ok(r.hasStrawHats >= 9, 'bando do Chapéu de Palha no banco');
  assert.equal(r.noRetired, true, 'nenhuma figura usa a classe Atirador aposentada');
  assert.ok(r.sealed.length >= 2, 'selados (Sukuna, Aizen) existem mas não circulam');
});

t('NPC-02: gerador procedural — ~70% civis, crianças e idosos sempre civis, rank dentro da região', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const out = {};
    ['Mar do Leste', 'Grande Linha', 'Novo Mundo'].forEach(region => {
      const rnd = npcRng(npcHash32('teste-' + region));
      let civ = 0, kidsArmed = 0, oldArmed = 0, outOfRange = 0, noName = 0;
      const range = regionRankRange(region);
      const order = RANK_TIERS;
      for (let k = 0; k < ${ROLLS}; k++) {
        const n = rollProceduralNpc(rnd, { place: region });
        if (n.kind === 'civil') civ++;
        if (n.ageGroup === 'crianca' && n.kind !== 'civil') kidsArmed++;
        if (n.ageGroup === 'idoso' && n.kind !== 'civil') oldArmed++;
        if (!n.name) noName++;
        if (n.kind !== 'civil') {
          const i = order.indexOf(n.rank);
          if (i < order.indexOf(range.min) || i > order.indexOf(range.max)) outOfRange++;
        }
      }
      out[region] = { civPct: Math.round(civ * 100 / ${ROLLS}), kidsArmed, oldArmed, outOfRange, noName };
    });
    return out;
  })()`);
  Object.entries(r).forEach(([region, v]) => {
    assert.ok(v.civPct >= 64 && v.civPct <= 76, region + ': civis ' + v.civPct + '%');
    assert.equal(v.kidsArmed, 0, region + ': criança armada');
    assert.equal(v.oldArmed, 0, region + ': idoso combatente');
    assert.equal(v.outOfRange, 0, region + ': rank fora da faixa');
    assert.equal(v.noName, 0);
  });
});

t('NPC-03: eixos de combate do NPC dão exatamente o rank dele (banco e procedurais)', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const rankOf = ${RANK_OF_LETTERS};
    const step = ${STEP};
    const bad = [];
    NPC_BANK.filter(e => e.combatant).forEach(e => {
      const got = rankOf(npcAxisLetters(e, step));
      if (got !== e.rank) bad.push(e.id + ':' + e.rank + '->' + got);
    });
    const rnd = npcRng(42);
    for (let k = 0; k < 500; k++) {
      const n = rollProceduralNpc(rnd, { place: 'Novo Mundo', forceKind: 'combatente' });
      const got = rankOf(npcAxisLetters(n, step));
      if (got !== n.rank) bad.push('proc:' + n.rank + '->' + got);
    }
    const civ = npcAxisLetters({ kind: 'civil' }, step);
    return { bad: bad.slice(0, 10), civ };
  })()`);
  assert.deepEqual(r.bad, []);
  assert.deepEqual(Object.values(r.civ), ['E', 'E', 'E', 'E', 'E'], 'civil luta como E');
});

t('NPC-04: figura do banco só aparece na própria região e no próprio local; mortos e presentes ficam de fora', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const regionsOk = ['Mar do Leste', 'Grande Linha', 'Novo Mundo'].every(region =>
      npcBankResidentsOf(region).every(e => e.regionBase === region && !e.sealed && !e.strawHat));
    const withLoc = NPC_BANK.find(e => e.locId);
    const elsewhere = npcBankResidentsOf(withLoc.regionBase, { locId: 'LOC-999' }).some(e => e.id === withLoc.id);
    const home = npcBankResidentsOf(withLoc.regionBase, { locId: withLoc.locId }).some(e => e.id === withLoc.id);
    const all = npcBankResidentsOf('Mar do Leste').map(e => e.id);
    const rnd = npcRng(7);
    let hitDead = 0;
    for (let k = 0; k < 300; k++) {
      const p = pickBankResident(rnd, { region: 'Mar do Leste', deadIds: all.slice(0, all.length - 1), excludeIds: [] });
      if (p && p.id !== all[all.length - 1]) hitDead++;
    }
    return { regionsOk, elsewhere, home, hitDead };
  })()`);
  assert.equal(r.regionsOk, true);
  assert.equal(r.elsewhere, false, 'figura com local fixo não aparece em outro local');
  assert.equal(r.home, true);
  assert.equal(r.hitDead, 0, 'pickBankResident nunca devolve morto');
});

t('NPC-05: cena na ilha — generateLocalNpc grava em state.npcs, entra na presença e persiste; prévia não grava', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_PROCEDURAL_ENGINE;
    const before = state.npcs.length;
    const prev = pe.generateLocalNpc({ salt: 'previa', persist: false });
    const afterPreview = state.npcs.length;
    const a = pe.generateLocalNpc({ salt: 'n1', forceKind: 'civil' });
    const b = pe.generateLocalNpc({ salt: 'n2', profession: 'pescador' });
    const pres = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({});
    const inPres = (pres.presentOnIsland || []).some(p => p.id === a.npc.id);
    const saved = JSON.parse(JSON.stringify(state.npcs)).find(n => n.id === a.npc.id);
    return {
      prevOk: prev.ok && prev.preview === true, afterPreview, before, now: state.npcs.length,
      aCivil: a.npc.kind === 'civil' && a.npc.rank === null, bProf: b.npc.profession,
      inPres, saved: Boolean(saved && saved.timesMet === 1 && saved.status === 'conhecido' && saved.relationScore === 0),
      noLocal: state.proceduralWorld.localNpcs === undefined,
      audit: pe.auditProceduralIntegrity()
    };
  })()`);
  assert.equal(r.prevOk, true);
  assert.equal(r.afterPreview, r.before, 'prévia não grava');
  assert.equal(r.now, r.before + 2);
  assert.equal(r.aCivil, true);
  assert.match(r.bProf, /pescador/i);
  assert.equal(r.inPres, true);
  assert.equal(r.saved, true);
  assert.equal(r.noLocal, true, 'não existe mais segunda lista de NPCs locais');
  assert.equal(r.audit.ok, true, JSON.stringify(r.audit.issues));
});

t('NPC-06: no mar — barco civil sem ameaça, com mestre registrado como pessoa conhecida', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_PROCEDURAL_ENGINE;
    state.enginesV6.voyage.active = { toLocId: 'EB-003', toName: 'Outra ilha', daysRemaining: 2 };
    const blocked = pe.generateLocalNpc({ salt: 'mar' });
    const enc = pe.generateEncounter({ salt: 'civil-1', civil: true });
    const hostile = pe.generateEncounter({ salt: 'hostil-1', civil: false });
    const skipper = enc.encounter && state.npcs.find(n => n.id === enc.encounter.skipperId);
    state.enginesV6.voyage.active = null;
    return {
      blocked: blocked.ok === false,
      kind: enc.encounter && enc.encounter.kind, threat: enc.encounter && enc.encounter.threat,
      vessel: Boolean(enc.encounter && CIVIL_VESSELS.some(v => v.id === enc.encounter.vesselId)),
      crew: enc.encounter && enc.encounter.crewCount,
      skipper: Boolean(skipper && skipper.kind === 'civil'),
      hostileKind: hostile.encounter && hostile.encounter.kind
    };
  })()`);
  assert.equal(r.blocked, true);
  assert.equal(r.kind, 'civil');
  assert.equal(r.threat, 'Nenhum');
  assert.equal(r.vessel, true);
  assert.ok(r.crew >= 1);
  assert.equal(r.skipper, true, 'mestre do barco civil vira pessoa conhecida');
  assert.notEqual(r.hostileKind, 'civil');
});

t('NPC-07: boato vira conhecido no encontro; reencontro soma; morto não volta', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const E = window.UVP_NPC_ENGINE;
    const rumor = E.findKnown('CAN-SATORU-GOJO');
    const wasRumor = rumor && rumor.status === 'rumor';
    const m1 = E.meet('CAN-SATORU-GOJO', { island: 'Ilha Teste' });
    const m2 = E.meet('CAN-SATORU-GOJO', { island: 'Ilha Teste' });
    const rec = E.findKnown('CAN-SATORU-GOJO');
    const h = E.hearRumor('CAN-SHANKS', 'Ouviram falar dele no porto.');
    const dup = E.hearRumor('CAN-SHANKS');
    const target = E.meet('CAN-BUGGY', { island: 'Ilha Teste' }).npc.id;
    window.UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: target, killerId: 'PLAYER', causeText: 'Duelo', worldDay: state.worldDay });
    const again = E.meet('CAN-BUGGY', { island: 'Ilha Teste' });
    const pick = pickBankResident(npcRng(1), { region: 'Mar do Leste', deadIds: [target], excludeIds: [] });
    return {
      wasRumor, m1New: m1.isNew, status: rec.status, timesMet: rec.timesMet, hist: rec.historyLog.length,
      rumorNew: h.isNew, rumorStatus: h.npc.status, dupNew: dup.isNew,
      deadRefused: again.ok === false, deadPick: Boolean(pick && pick.id === target)
    };
  })()`);
  assert.equal(r.wasRumor, true, 'Gojo começa como boato');
  assert.equal(r.m1New, false, 'boato já estava na lista, não duplica');
  assert.equal(r.status, 'conhecido');
  assert.equal(r.timesMet, 2);
  assert.ok(r.hist >= 2);
  assert.equal(r.rumorNew, true);
  assert.equal(r.rumorStatus, 'rumor');
  assert.equal(r.dupNew, false);
  assert.equal(r.deadRefused, true);
  assert.equal(r.deadPick, false);
});

t('NPC-08: civil vira combatente só com motivo, nunca criança, e com rank preso à região', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_PROCEDURAL_ENGINE;
    const E = window.UVP_NPC_ENGINE;
    const adult = pe.generateLocalNpc({ salt: 'adulto', forceKind: 'civil' }).npc;
    adult.ageGroup = 'adulto';
    const noReason = E.promoteToCombatant(adult.id, { classId: 'combatente', subclass: 'Lutador', rank: 'D' });
    const ok = E.promoteToCombatant(adult.id, { classId: 'combatente', subclass: 'Lutador', rank: 'SSS', reason: 'Treinou com o bando por semanas.' });
    const kid = pe.generateLocalNpc({ salt: 'crianca', forceKind: 'civil' }).npc;
    kid.ageGroup = 'crianca';
    const kidRes = E.promoteToCombatant(kid.id, { classId: 'combatente', subclass: 'Lutador', rank: 'E', reason: 'Quis lutar.' });
    const rec = E.findKnown(adult.id);
    return {
      noReason: noReason.ok, ok: ok.ok, kid: kidRes.ok, kind: rec.kind, rank: rec.rank,
      max: regionRankRange(regionOfPlace(rec.sea)).max
    };
  })()`);
  assert.equal(r.noReason, false);
  assert.equal(r.ok, true);
  assert.equal(r.kid, false, 'criança não vira combatente');
  assert.equal(r.kind, 'combatente');
  assert.equal(r.rank, r.max, 'rank preso ao teto da região');
});

t('NPC-09: relação -5..+5 — texto derivado do número, motivo obrigatório, limite por acontecimento', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const E = window.UVP_NPC_ENGINE;
    const id = E.meet('CAN-TASHIGI', { island: 'Ilha Teste' }).npc.id;
    const noWhy = E.adjustRelation(id, 2, '');
    const big = E.adjustRelation(id, 5, 'Salvou a vida dele.');
    const a = E.adjustRelation(id, 2, 'Dividiu comida com ele.');
    const b = E.adjustRelation(id, 3, 'Salvou a vida dele.');
    const c = E.adjustRelation(id, 3, 'Lutou ao lado dele.');
    const rumor = E.adjustRelation('CAN-SASUKE-UCHIHA', 1, 'Ouviu falar bem.');
    const labels = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(npcRelationLabel);
    return { noWhy: noWhy.ok, big: big.ok, a: [a.score, a.relation], b: [b.score, b.relation], c: [c.score, c.relation], rumor: rumor.ok, labels };
  })()`);
  assert.equal(r.noWhy, false);
  assert.equal(r.big, false);
  assert.deepEqual(r.a, [2, 'amizade']);
  assert.deepEqual(r.b, [5, 'aliado']);
  assert.deepEqual(r.c, [5, 'aliado'], 'preso em +5');
  assert.equal(r.rumor, false, 'boato não tem relação');
  assert.deepEqual(r.labels, ['inimigo', 'inimigo', 'rival', 'rival', 'neutro', 'neutro', 'neutro', 'amizade', 'amizade', 'aliado', 'aliado']);
});

t('NPC-10: Chapéu de Palha começa neutro; inimigo só com motivo forte; marcos em ordem', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const E = window.UVP_NPC_ENGINE;
    const start = E.strawHatRelation();
    const weak = E.setStrawHatRelation('inimigo', 'Não gostei do chapéu.');
    const ally = E.setStrawHatRelation('aliado', 'Lutamos juntos.');
    const strong = E.setStrawHatRelation('inimigo', STRAW_HAT_RELATION_RULES.strongMotives[0]);
    const steps = STRAW_HAT_MILESTONES.map(m => m.n);
    return { start, weak: weak.ok, ally: ally.ok, strong: strong.ok, count: STRAW_HAT_MILESTONES.length,
      inOrder: steps.every((v, i) => i === 0 || v > steps[i - 1]) };
  })()`);
  assert.equal(r.start, 'neutro');
  assert.equal(r.weak, false);
  assert.equal(r.ally, true);
  assert.equal(r.strong, true);
  assert.equal(r.count, 24);
  assert.equal(r.inOrder, true);
});

t('NPC-11: aparição rara fora da região — no máximo 1 por arco, com intervalo de arcos', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const E = window.UVP_NPC_ENGINE;
    const a1 = E.canRareAppear(2);
    E.recordRareAppearance(RARE_APPEARANCE_EVENTS[0].id, 2);
    const sameArc = E.canRareAppear(2);
    const nextArc = E.canRareAppear(3);
    const gapOk = E.canRareAppear(2 + RARE_APPEARANCE_RULES.minArcGap);
    return { a1: Boolean(a1 && (a1.ok !== undefined ? a1.ok : a1)), sameArc: Boolean(sameArc && (sameArc.ok !== undefined ? sameArc.ok : sameArc)),
      nextArc: Boolean(nextArc && (nextArc.ok !== undefined ? nextArc.ok : nextArc)), gapOk: Boolean(gapOk && (gapOk.ok !== undefined ? gapOk.ok : gapOk)) };
  })()`);
  assert.equal(r.a1, true);
  assert.equal(r.sameArc, false);
  assert.equal(r.nextArc, false);
  assert.equal(r.gapOk, true);
});

t('NPC-12: save antigo — fig-*, localNpcs, relação em texto e classe Atirador migram sem perda', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const st = {
      npcs: [
        { id: 'fig-1', name: 'Jiro Kagawa (rumor)', status: 'rumor', relation: 'neutro', alive: true },
        { id: 'npc-x', name: 'Aliado #7', status: 'ativo', relation: 'aliado', alive: true },
        { id: 'npc-y', name: 'Velho rival', status: 'conhecido', relation: 'rival', alive: true }
      ],
      proceduralWorld: { localNpcs: [{ id: 'PROC-NPC-EB-1', name: 'Rosa Mar', role: 'Pescadora', island: 'Vila', sea: 'Mar do Leste', generatedDay: 3 }] },
      crew: [{ id: 'c1', name: 'Tiro', crewClass: 'Atirador/Franco-atirador' }, { id: 'c2', name: 'Bum', crewClass: 'Atirador/Artilheiro' }]
    };
    const n = migrateNpcsToBank(st);
    const c = migrateRetiredCrewClasses(st);
    const again = migrateNpcsToBank(st);
    const sasuke = st.npcs.filter(x => x.id === 'CAN-SASUKE-UCHIHA');
    return {
      n, c, again, sasuke: sasuke.length, sasukeStatus: sasuke[0] && sasuke[0].status,
      noFig: st.npcs.every(x => !/^fig-/.test(x.id)),
      ally: st.npcs.find(x => x.id === 'npc-x'), rival: st.npcs.find(x => x.id === 'npc-y'),
      moved: st.npcs.some(x => x.id === 'PROC-NPC-EB-1' && x.procedural),
      noLocal: st.proceduralWorld.localNpcs === undefined,
      crew: st.crew.map(x => x.crewClass)
    };
  })()`);
  assert.equal(r.sasuke, 1, 'fig-1 virou a entrada do banco, sem duplicar com o boato inicial');
  assert.equal(r.sasukeStatus, 'rumor');
  assert.equal(r.noFig, true);
  assert.deepEqual([r.ally.relationScore, r.ally.relation], [4, 'aliado']);
  assert.doesNotMatch(r.ally.name, /Aliado #/, 'contato antigo ganha nome de gente');
  assert.deepEqual([r.rival.relationScore, r.rival.relation], [-2, 'rival']);
  assert.equal(r.moved, true);
  assert.equal(r.noLocal, true);
  assert.deepEqual(r.crew, ['Combatente/Atirador', 'Artilheiro/Canhoneiro']);
  assert.equal(r.again.seeded, 0, 'boatos iniciais só uma vez');
  assert.equal(r.again.moved, 0, 'migração idempotente');
});

t('NPC-13: narração recebe pessoas como prosa curta, sem números nem siglas de rank', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const E = window.UVP_NPC_ENGINE;
    const pe = window.UVP_PROCEDURAL_ENGINE;
    const ids = [pe.generateLocalNpc({ salt: 'p1' }).npc.id, E.meet('CAN-SMOKER', { island: 'Ilha Teste' }).npc.id, pe.generateLocalNpc({ salt: 'p2', forceKind: 'combatente' }).npc.id];
    const profiles = E.narrationProfiles(ids);
    const label = E.presenceLabel(ids[0]);
    const card = E.dossierCard(E.findKnown(ids[1]));
    return { profiles, label, card: Boolean(card && card.title === 'Álvaro Trindade' && card.lines.length >= 2) };
  })()`);
  assert.ok(r.profiles.length >= 2 && r.profiles.length <= 4);
  r.profiles.forEach(p => {
    assert.ok(p.length <= 120, 'curto: ' + p);
    assert.doesNotMatch(p, /\d/, 'sem números: ' + p);
    assert.doesNotMatch(p, /\b(rank|SSS|SS)\b/, 'sem rank: ' + p);
    assert.doesNotMatch(p, /One Piece|Naruto|Marvel|DC\b/, 'sem nome de obra: ' + p);
  });
  assert.ok(r.label && !/\d/.test(r.label));
  assert.equal(r.card, true);
});

console.log(`\nResumo: ${passed}/${total} testes passaram.`);
if (passed !== total) process.exit(1);
