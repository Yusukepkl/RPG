#!/usr/bin/env node
// Pacote C: criação rápida de personagem, fim das travas de história (migração v4 do save,
// recrutamento livre) e lesões temporárias de combate e de técnica (poucos dias).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { EXPECTED_CANON_LOCKS } from './lib/canon-locks.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)));

/** Gerador determinístico para sortear frutas nos testes (o jogo usa crypto). */
const SEEDED_RAND = `(() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })()`;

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
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : e);
  }
}

t('CRE-01: sorteio de frutas traz 3 opções por tipo, sem repetição, e muda entre sorteios', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    const rules = cc.rules();
    const a = cc.drawFruitOptions();
    const draws = Array.from({ length: 6 }, () => JSON.stringify(cc.drawFruitOptions()));
    return {
      types: Object.keys(a), perType: Object.values(a).map(x => x.length),
      unique: Object.values(a).flat().map(f => f.value).length === new Set(Object.values(a).flat().map(f => f.value)).size,
      valuesOk: Object.entries(a).every(([type, list]) => list.every(f => f.type === type && f.value === type + ' — ' + f.name)),
      distinctDraws: new Set(draws.concat(JSON.stringify(a))).size,
      expectedTypes: rules.fruitTypes, perTypeRule: rules.fruitDrawPerType
    };
  })()`);
  assert.deepEqual(r.types, r.expectedTypes);
  r.perType.forEach(n => assert.equal(n, r.perTypeRule));
  assert.equal(r.unique, true);
  assert.equal(r.valuesOk, true);
  assert.ok(r.distinctDraws >= 2, 'sorteio deve variar (crypto), não ser sempre o mesmo');
});

t('CRE-02: validação recusa nome vazio, idade fora da faixa, fruta não sorteada e afinidade inválida', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    const draw = cc.drawFruitOptions(${SEEDED_RAND});
    const fruit = draw.Paramecia[0].value;
    const base = { name: 'Rui', age: 18, description: 'Pescador teimoso.', classId: 'navegador', subclass: '', mode: 'fruta_e_afinidade', affinityId: 'haki', fruit };
    return {
      ok: cc.validateCreation(base, draw),
      noName: cc.validateCreation(Object.assign({}, base, { name: '  ' }), draw).ok,
      young: cc.validateCreation(Object.assign({}, base, { age: 9 }), draw).ok,
      old: cc.validateCreation(Object.assign({}, base, { age: 90 }), draw).ok,
      fakeFruit: cc.validateCreation(Object.assign({}, base, { fruit: 'Logia — Fruta Inventada' }), draw).ok,
      noFruit: cc.validateCreation(Object.assign({}, base, { fruit: '' }), draw).ok,
      akumaAsAffinity: cc.validateCreation(Object.assign({}, base, { affinityId: 'akuma_no_mi' }), draw).ok,
      onlyAffinity: cc.validateCreation({ name: 'Rui', age: 18, classId: 'medico', mode: 'so_afinidade', affinityId: 'chakra', fruit: 'ignorada' }, draw),
      noClass: cc.validateCreation(Object.assign({}, base, { classId: '' }), draw).ok,
      captainClass: cc.validateCreation(Object.assign({}, base, { classId: 'capitao', subclass: 'Duelista' }), draw).ok,
      fighterNoSub: cc.validateCreation(Object.assign({}, base, { classId: 'combatente', subclass: '' }), draw).ok,
      fighterSub: cc.validateCreation(Object.assign({}, base, { classId: 'combatente', subclass: 'Espadachim' }), draw),
      wrongSub: cc.validateCreation(Object.assign({}, base, { classId: 'navegador', subclass: 'Espadachim' }), draw).ok,
      classes: cc.listClasses().map(c => c.id),
      longDesc: cc.validateCreation(Object.assign({}, base, { description: 'x'.repeat(cc.rules().descriptionMax + 1) }), draw).ok,
      affinities: cc.listAffinities().length
    };
  })()`);
  assert.equal(r.ok.ok, true, JSON.stringify(r.ok));
  assert.equal(r.noName, false);
  assert.equal(r.young, false);
  assert.equal(r.old, false);
  assert.equal(r.fakeFruit, false);
  assert.equal(r.noFruit, false);
  assert.equal(r.akumaAsAffinity, false);
  assert.equal(r.onlyAffinity.ok, true);
  assert.equal(r.onlyAffinity.data.fruit, null, 'modo só afinidade ignora fruta');
  assert.equal(r.longDesc, false);
  assert.equal(r.affinities, 12);
  // Classe na criação (Pacote A1): uma das 11, nunca Capitão; Combatente pede subclasse da lista.
  assert.equal(r.noClass, false, 'sem classe não começa');
  assert.equal(r.captainClass, false, 'Capitão é o cargo, não a classe do jogador');
  assert.equal(r.fighterNoSub, false, 'Combatente precisa de subclasse');
  assert.equal(r.fighterSub.ok, true);
  assert.equal(r.fighterSub.data.subclass, 'Espadachim');
  assert.equal(r.wrongSub, false, 'subclasse de outra classe é recusada');
  assert.equal(r.classes.length, 11);
  assert.ok(!r.classes.includes('capitao'));
});

t('CRE-03: startCampaign cria ficha neutra (sem bando, navio ou recrutas), idade travada, idempotente', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    const draw = cc.drawFruitOptions(${SEEDED_RAND});
    const fruit = draw.Zoan[1].value;
    const input = { name: 'Rui Maré', age: 22, description: 'Ex-arpoador.', classId: 'combatente', subclass: 'Espadachim', mode: 'fruta_e_afinidade', affinityId: 'chakra', fruit };
    const first = cc.startCampaign(input, draw);
    const second = cc.startCampaign(input, draw);
    const ps = window.UVP_POWER_ENGINE.getPowerSheet();
    state.captainCanon.age = 50; state.meta.captainAge = 50;
    enforceLockedAges();
    return {
      first: first.ok, second: second.ok, duplicate: Boolean(second.duplicate),
      captainName: state.meta.captainName, crewName: state.meta.crewName, shipName: state.meta.shipName,
      crewLabel: crewDisplayName(), shipLabel: shipDisplayName(),
      crew: (state.crew || []).length, hasShip: state.captainCanon.hasShip,
      ageAfterTamper: state.captainCanon.age, metaAgeAfterTamper: state.meta.captainAge,
      description: state.captainCanon.description, powerMode: state.captainCanon.powerMode,
      affinity: ps && ps.affinityId, fruitName: ps && ps.fruit && ps.fruit.name,
      pendingFruitName: ps && ps.pendingFruit && ps.pendingFruit.name,
      systems: ps ? ps.systems.map(x => x.id) : [],
      crewClass: state.captainCanon.crewClass,
      arc1: window.UVP_ARC1.status() && window.UVP_ARC1.status().status,
      rival: state.rivalCrew && state.rivalCrew.estado,
      title: state.currentScene && state.currentScene.title,
      journal: state.journal.filter(j => /Início de Rui Maré/.test(j.text)).length,
      retiredKeys: ['recruitOrder', 'maxCombatants', 'futureShipName', 'futureEpithetsCanon'].filter(k => k in state.captainCanon)
    };
  })()`);
  assert.equal(r.first, true);
  assert.equal(r.second, true);
  assert.equal(r.duplicate, true, 'duplo clique não recria a campanha');
  assert.equal(r.journal, 1);
  assert.equal(r.captainName, 'Rui Maré');
  assert.equal(r.crewName, '');
  assert.equal(r.shipName, '');
  assert.equal(r.crewLabel, 'Bando sem nome');
  assert.equal(r.shipLabel, 'Sem navio próprio');
  assert.equal(r.crew, 0);
  assert.equal(r.hasShip, false);
  assert.equal(r.ageAfterTamper, 22, 'idade escolhida fica travada');
  assert.equal(r.metaAgeAfterTamper, 22);
  assert.equal(r.description, 'Ex-arpoador.');
  assert.equal(r.powerMode, 'fruta_e_afinidade');
  assert.equal(r.affinity, 'chakra');
  assert.ok(!r.fruitName, 'a fruta escolhida não é comida na criação');
  assert.ok(r.pendingFruitName, 'a fruta escolhida fica guardada para o fim do arco 1');
  assert.deepEqual(r.systems, ['chakra'], 'até o fim do arco 1 o capitão luta só com a afinidade');
  assert.equal(r.crewClass, 'Combatente/Espadachim');
  assert.equal(r.arc1, 'ativo', 'o arco 1 começa junto com a campanha');
  assert.equal(r.rival, 'rival', 'a tripulação rival já está escolhida, ainda como rival');
  assert.match(r.title, /^O primeiro dia em /);
  assert.deepEqual(r.retiredKeys, []);
});

t('LCK-01: migração v4 apaga travas de história de saves antigos e renomeia maxCrew12MaxCombat4', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const old = JSON.parse(JSON.stringify(state));
    old.schemaVersion = 3;
    delete old.meta.schemaMigratedFrom;
    delete old.locks.maxCrew12;
    old.locks.maxCrew12MaxCombat4 = true;
    RETIRED_STORY_LOCKS.forEach(k => { old.locks[k] = true; });
    old.captainCanon.recruitOrder = [{ name: 'Kaelen Vento-Cortado', age: 19 }];
    old.captainCanon.maxCombatants = 4;
    const m = migrateStateSchema(old);
    const again = migrateStateSchema(JSON.parse(JSON.stringify(m)));
    return {
      version: m.schemaVersion,
      retiredLeft: RETIRED_STORY_LOCKS.filter(k => k in m.locks),
      hasOld: 'maxCrew12MaxCombat4' in m.locks, hasNew: m.locks.maxCrew12 === true,
      count: Object.keys(m.locks).length, expected: canonLocksExpected(),
      idempotentCount: Object.keys(again.locks).length,
      retiredCount: RETIRED_STORY_LOCKS.length
    };
  })()`);
  assert.equal(r.version, 4);
  assert.deepEqual(r.retiredLeft, []);
  assert.equal(r.hasOld, false);
  assert.equal(r.hasNew, true);
  assert.equal(r.expected, EXPECTED_CANON_LOCKS);
  assert.equal(r.count, EXPECTED_CANON_LOCKS);
  assert.equal(r.idempotentCount, EXPECTED_CANON_LOCKS);
  assert.ok(r.retiredCount >= 16);
});

t('LCK-02: hydrate limpa chaves de ordem fixa do captainCanon e abre as 11 vagas pela narração', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    state.captainCanon.recruitOrder = [{ name: 'X' }];
    state.captainCanon.maxCombatants = 4;
    state.captainCanon.shipSlots12 = [{ slot: 2, category: 'Combatente · Ordem Travada' }];
    hydrateCanonRulesAndSupernovas();
    const slots = state.captainCanon.shipSlots12;
    return {
      left: RETIRED_CAPTAIN_CANON_KEYS.filter(k => k in state.captainCanon),
      slots: slots.length, first: slots[0].role,
      open: slots.slice(1).every(s => s.category === 'Vaga aberta'),
      mainQuest: (state.quests || []).some(q => q.id === 'q-main-navio-amaldicoado')
    };
  })()`);
  assert.deepEqual(r.left, []);
  assert.equal(r.slots, 12);
  assert.equal(r.first, 'Capitão');
  assert.equal(r.open, true);
  assert.equal(r.mainQuest, false, 'sem missão principal pronta');
});

t('LCK-03: Haki e qualquer recruta são permitidos desde o início; só 12 e duplicata bloqueiam', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const ra = window.UVP_RULES_AUTHORITY;
    state.crew = [];
    const haki = ra.validateAction('Usar Ryuo e dominar Haki no cais', {});
    const anyone = ra.validateRecruitOrder({ name: 'Mina Forja-Fina', combatant: true });
    return { hakiRule: haki.blockedByRule || null, anyone: anyone.ok, mode: anyone.mode };
  })()`);
  assert.notEqual(r.hakiRule, 'LOCK-NO-EARLY-HAKI');
  assert.equal(r.anyone, true);
  assert.equal(r.mode, 'free');
});

t('INJ-01: forçar técnica sem energia machuca o braço por 2 dias, enfraquece a força e sara com o relógio', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_POWER_ENGINE;
    pe.setupPowerSheet({ affinityId: 'haki' });
    const sys = pe.getSystem('haki');
    const tech = sys.techniques.find(tc => tc.stage === 1 && tc.kind === 'ataque' && tc.cost > 0);
    window.UVP_TRANSACTION_ENGINE.run({ name: 'zera energia (teste)', engines: ['UVP_POWER_ENGINE'], execute: () => { state.captainCanon.powerSheet.energy.haki = 0; return { ok: true }; } });
    const refused = pe.useTechnique(tech.id);
    const forced = pe.useTechnique(tech.id, { overexert: true });
    const injuryAtStart = forced.injury ? JSON.parse(JSON.stringify(forced.injury)) : null;
    const penaltyNow = getInjuryPenalty('Capitão', 'forca').multiplier;
    window.UVP_WORLD_SIM.advanceDays(1, 'teste');
    const afterOne = state.injuries.filter(i => /Esforço além do limite/.test(i.label)).length;
    window.UVP_WORLD_SIM.advanceDays(1, 'teste');
    const afterTwo = state.injuries.filter(i => /Esforço além do limite/.test(i.label)).length;
    return {
      techKind: tech.kind, refusedRule: refused.blockedByRule, forcedOk: forced.ok, overexert: forced.overexert,
      injury: injuryAtStart, penaltyNow, afterOne, afterTwo,
      penaltyHealed: getInjuryPenalty('Capitão', 'forca').multiplier
    };
  })()`);
  assert.equal(r.refusedRule, 'POWER-ENERGY', 'sem pedir para forçar, a técnica é recusada');
  assert.equal(r.forcedOk, true);
  assert.equal(r.overexert, true);
  assert.equal(r.injury.part, 'braço');
  assert.equal(r.injury.severity, 'moderada');
  assert.equal(r.injury.daysRemaining, 2);
  assert.ok(r.penaltyNow < 1, 'braço machucado tira força');
  assert.equal(r.afterOne, 1, 'ainda machucado no dia seguinte');
  assert.equal(r.afterTwo, 0, 'sara em 2 dias');
  assert.equal(r.penaltyHealed, 1);
});

t('INJ-02: nenhuma lesão temporária passa do teto de dias; só a gravidade "permanente" fica', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const out = {};
    window.UVP_TRANSACTION_ENGINE.run({ name: 'lesões (teste)', engines: ['UVP_ENGINES_V6'], execute: () => {
      out.leve = addInjury('Capitão', 'a', { part: 'perna', severity: 'leve' });
      out.grave = addInjury('Capitão', 'b', { part: 'tronco', severity: 'grave' });
      out.pedida = addInjury('Capitão', 'c', { part: 'braço', severity: 'grave', days: 30 });
      out.perm = addInjury('Capitão', 'd', { part: 'tronco', severity: 'permanente' });
      return { ok: true };
    } });
    return { max: INJURY_RULES.maxDays, out };
  })()`);
  assert.equal(r.out.leve.daysRemaining, 1);
  assert.equal(r.out.grave.daysRemaining, 4);
  assert.ok(r.out.pedida.daysRemaining <= r.max, 'pedido de 30 dias vira o teto');
  assert.equal(r.out.perm.permanent, true);
});

t('INJ-03: golpe pesado no combate gera lesão temporária no defensor; sem sequela para golpe comum', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const tune = COMBAT_INJURY_TUNING;
    const res = [];
    for (let i = 0; i < 6; i++) {
      const tr = window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'NPC-004', defenderId: 'PLAYER', techniqueId: 'TEC-001' });
      if (tr.ok) res.push({ dmg: tr.result.physicalDamageApplied, injuries: tr.result.injuries, newInjury: tr.result.newInjury });
    }
    return { tune, res };
  })()`);
  assert.ok(r.res.length > 0, 'combate deve resolver turnos');
  r.res.forEach(x => {
    const dmg = Number(x.dmg || 0);
    const hits = (x.injuries || []).filter(i => /Golpe pesado|Sequela/.test(i.label));
    if (dmg >= r.tune.permanentAt) assert.ok(hits.some(i => i.severity === 'permanente'));
    else if (dmg >= r.tune.temporaryAt) {
      assert.ok(hits.length === 1 && hits[0].daysRemaining >= 1 && hits[0].daysRemaining <= 5, 'golpe pesado = lesão de poucos dias');
      assert.equal(x.newInjury, null);
    } else assert.equal(hits.length, 0, 'golpe comum não fere por dias');
  });
});

console.log(`\n=== PACOTE C (CRIAÇÃO + TRAVAS + LESÕES): ${passed}/${total} PASSARAM ===`);
if (passed !== total) process.exit(1);
