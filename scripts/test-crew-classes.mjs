#!/usr/bin/env node
// Pacote C2: classes e subclasses da tripulação (CREW_CLASSES, UVP_CREW_ENGINE).
// Cobre a leitura de "Classe/Subclasse", o efeito de cada classe nos motores (viagem, reparo,
// cura, combate, moral), o recrutamento pela cena dentro de uma transação, o teto de 12 com o
// capitão e as classes de lore dos aliados e dos rivais (doc de lore, seções 5 e 7).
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

/** Fábrica de tripulante de teste (só os campos que o motor lê). */
const MEMBER = `(id, name, role, extra) => Object.assign({ id, name, role, age: 20, lockedAge: 20, alive: true }, extra || {})`;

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

t('CC-01: 12 classes; "Classe/Subclasse" e função livre viram classe; capitão não é classe de tripulante', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const ce = window.UVP_CREW_ENGINE;
    const c = (txt) => ce.classifyRole(txt);
    return {
      ids: ce.listClasses().map(x => x.id),
      captainOnly: ce.listClasses().filter(x => x.captainOnly).map(x => x.id),
      sword: c('Combatente/Espadachim'),
      navFree: c('Navegadora'),
      medicSpaced: c('Médico / Boticário'),
      cookFighter: c('Cozinheiro/Combatente'),
      captain: c('Capitão').classId,
      unknown: c('Contador de histórias'),
      helmswoman: c('Timoneira'),
      chef: c('Chef de bordo'),
      text: ce.crewClassText({ classId: 'timoneiro', subclass: 'Amarrador' })
    };
  })()`);
  assert.deepEqual(r.ids, ['capitao', 'combatente', 'artilheiro', 'navegador', 'inventor', 'carpinteiro', 'cozinheiro', 'medico', 'timoneiro', 'vigia', 'musico', 'especialista']);
  assert.deepEqual(r.captainOnly, ['capitao']);
  assert.deepEqual(r.sword, { classId: 'combatente', classLabel: 'Combatente', subclass: 'Espadachim' });
  assert.equal(r.navFree.classId, 'navegador');
  assert.deepEqual([r.medicSpaced.classId, r.medicSpaced.subclass], ['medico', 'Boticário']);
  assert.deepEqual([r.cookFighter.classId, r.cookFighter.subclass], ['cozinheiro', 'Combatente']);
  assert.notEqual(r.captain, 'capitao');
  assert.equal(r.unknown.classId, 'especialista');
  assert.deepEqual([r.helmswoman.classId, r.helmswoman.subclass], ['timoneiro', '']);
  assert.deepEqual([r.chef.classId, r.chef.subclass], ['cozinheiro', 'Chef de bordo'], 'função com algo a mais vira subclasse');
  assert.equal(r.text, 'Timoneiro/Amarrador');
});

t('CC-02: navegador encurta a viagem e o risco de clima; vigia reduz emboscada; cozinheiro faz a comida render', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const M = ${MEMBER};
    const plan = () => window.UVP_VOYAGE_ENGINE.planVoyage('LOC-002', 'LOC-003'); // rota de 12 dias
    state.crew = [M('a', 'Ana', 'Carregadora', { classId: 'especialista' }), M('b', 'Bia', 'Ajudante', { classId: 'especialista' })];
    const base = plan();
    state.crew = [M('a', 'Ana', 'Navegador/Cartógrafo', { classId: 'navegador' }), M('b', 'Bia', 'Vigia', { classId: 'vigia' })];
    const navVigia = plan();
    state.crew = [M('a', 'Ana', 'Cozinheira', { classId: 'cozinheiro' }), M('b', 'Bia', 'Ajudante', { classId: 'especialista' })];
    const cook = plan();
    return { base, navVigia, cook };
  })()`);
  assert.ok(r.navVigia.days < r.base.days, 'navegador encurta: ' + r.navVigia.days + ' vs ' + r.base.days);
  assert.ok(r.navVigia.days >= 1);
  assert.equal(r.navVigia.baseDays, r.base.days);
  assert.ok(r.navVigia.weatherRiskPct < r.base.weatherRiskPct);
  assert.ok(r.navVigia.ambushRiskPct < r.base.ambushRiskPct);
  assert.deepEqual(r.navVigia.crewEffects.sort(), ['Navegador', 'Vigia']);
  assert.equal(r.cook.days, r.base.days);
  assert.ok(r.cook.foodNeeded < r.base.foodNeeded, 'cozinheiro: ' + r.cook.foodNeeded + ' vs ' + r.base.foodNeeded);
  assert.equal(r.cook.waterNeeded, r.base.waterNeeded);
});

t('CC-03: carpinteiro naval barateia o reparo e recupera mais casco', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const M = ${MEMBER};
    window.UVP_WORLD_SIM.getState(); // garante state.enginesV6
    const v = state.enginesV6;
    state.meta.berries = 1000000;
    state.meta.shipName = 'Maré Alta';
    v.craft.wear.hull = 40;
    state.crew = [];
    const plain = window.UVP_CRAFT_ENGINE.repairPart('hull');
    v.craft.wear.hull = 40;
    state.crew = [M('c', 'Caio', 'Carpinteiro Naval/Mestre de Casco', { classId: 'carpinteiro', subclass: 'Mestre de Casco' })];
    const carp = window.UVP_CRAFT_ENGINE.repairPart('hull');
    return { plain, carp };
  })()`);
  assert.equal(r.plain.ok, true, JSON.stringify(r.plain));
  assert.equal(r.carp.ok, true, JSON.stringify(r.carp));
  assert.ok(r.carp.cost < r.plain.cost, r.carp.cost + ' vs ' + r.plain.cost);
  assert.ok(r.carp.gain > r.plain.gain);
  assert.equal(r.carp.value, 40 + r.carp.gain);
});

t('CC-04: médico a bordo acelera a cura de lesão temporária; sem médico ela segue o prazo', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const M = ${MEMBER};
    const heal = (crew) => {
      state.crew = crew;
      state.injuries = [];
      addInjury('Capitão', 'Ombro torcido', { part: 'braço', severity: 'moderada', days: 2, cause: 'teste' });
      const before = state.injuries.length;
      tickInjuriesByDays(1);
      return { before, after: state.injuries.length };
    };
    return {
      noMedic: heal([]),
      medic: heal([M('m', 'Lia', 'Médica/Boticária', { classId: 'medico', subclass: 'Boticária' })])
    };
  })()`);
  assert.deepEqual(r.noMedic, { before: 1, after: 1 });
  assert.deepEqual(r.medic, { before: 1, after: 0 });
});

t('CC-05: apoio de combate tem teto; subclasse que é classe conta pela metade; ferido grave e morto pesam menos', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const M = ${MEMBER};
    const ce = window.UVP_CREW_ENGINE;
    const tuning = CREW_CLASS_TUNING;
    state.injuries = [];
    state.crew = Array.from({ length: 11 }, (_, i) => M('f' + i, 'Lutador ' + i, 'Combatente', { classId: 'combatente' }));
    const full = ce.getCrewModifiers().crewSupportPct;
    state.crew = [M('k', 'Kim', 'Cozinheiro/Combatente', { classId: 'cozinheiro', subclass: 'Combatente' })];
    const hybrid = ce.getCrewModifiers();
    state.crew = [M('n', 'Nilo', 'Navegador', { classId: 'navegador' })];
    const healthy = ce.getCrewModifiers().voyageDaysMult;
    addInjury('Nilo', 'Costelas partidas', { part: 'tronco', severity: 'grave', days: 4, cause: 'teste' });
    const hurt = ce.getCrewModifiers().voyageDaysMult;
    state.crew = [M('d', 'Duda', 'Vigia', { classId: 'vigia', alive: false })];
    const dead = ce.getCrewModifiers();
    return {
      full, max: tuning.maxCrewSupportPct,
      hybridSupport: hybrid.crewSupportPct, hybridFood: hybrid.foodMult,
      hybridClasses: hybrid.activeClasses.map(a => [a.id, a.weight]).sort(),
      healthy, hurt, deadAmbush: dead.ambushRiskMult, deadActive: dead.activeClasses.length
    };
  })()`);
  assert.equal(r.full, r.max, 'apoio não passa do teto');
  assert.equal(r.hybridSupport, 3, 'Combatente como subclasse rende metade de 6%');
  assert.equal(r.hybridFood, 0.75);
  assert.deepEqual(r.hybridClasses, [['combatente', 0.5], ['cozinheiro', 1]]);
  assert.equal(r.healthy, 0.85);
  assert.ok(r.hurt > r.healthy && r.hurt < 1, 'ferido grave pesa metade: ' + r.hurt);
  assert.equal(r.deadAmbush, 1);
  assert.equal(r.deadActive, 0);
});

t('CC-06: recrutar pelo motor grava classe, histórico e evento; não duplica; teto de 11 tripulantes + capitão', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const M = ${MEMBER};
    const ce = window.UVP_CREW_ENGINE;
    state.crew = [];
    state.meta.berries = 50000;
    state.recruitCandidates = [
      { id: 'cand-nav', name: 'Rosa Bússola', role: 'Navegadora', age: 24, cost: 2000 },
      { id: 'cand-sora', name: 'Sora Maré-Alta', role: 'Leitora de ventos', age: 21, cost: 0 }
    ];
    const first = ce.recruitCandidate('cand-nav', { source: 'teste' });
    const again = ce.recruitCandidate('cand-nav', { source: 'teste' });
    const sora = ce.recruitCandidate('cand-sora');
    const crewAfter = state.crew.map(m => [m.name, m.classId, m.subclass, m.affinityId]);
    const history = state.playerCrewHistory.filter(h => h.event === 'Entrada').length;
    state.crew = Array.from({ length: 11 }, (_, i) => M('x' + i, 'Gente ' + i, 'Ajudante', { classId: 'especialista' }));
    state.recruitCandidates.push({ id: 'cand-12', name: 'Doze Demais', role: 'Músico', age: 30, cost: 0 });
    const over = ce.recruitCandidate('cand-12');
    const ra = window.UVP_RULES_AUTHORITY.validateRecruitOrder({ name: 'Treze', combatant: false });
    return {
      first: first.ok, firstClass: first.crewClass, berries: state.meta.berries, again: again.ok,
      sora: sora.ok, crewAfter, history,
      over: over.ok, overMsg: over.msg, crewNow: state.crew.length, ra: ra.ok
    };
  })()`);
  assert.equal(r.first, true);
  assert.equal(r.firstClass, 'Navegador', 'forma feminina da classe não vira subclasse');
  assert.equal(r.berries, 48000, 'custo cobrado uma vez');
  assert.equal(r.again, false, 'segunda chamada não recruta de novo');
  assert.equal(r.sora, true);
  assert.deepEqual(r.crewAfter, [
    ['Rosa Bússola', 'navegador', '', null],
    ['Sora Maré-Alta', 'navegador', 'Meteorologista', 'haki']
  ]);
  assert.equal(r.history, 2);
  assert.equal(r.over, false);
  assert.match(r.overMsg, /12/);
  assert.equal(r.crewNow, 11);
  assert.equal(r.ra, false, 'Autoridade de Regras também barra o 13º');
});

t('CC-07: trocar de classe exige motivo da história e fica no histórico', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const M = ${MEMBER};
    const ce = window.UVP_CREW_ENGINE;
    state.crew = [M('t', 'Teo', 'Ajudante', { classId: 'especialista' })];
    const noReason = ce.setMemberClass('t', 'medico', 'Cirurgião', '  ');
    const captain = ce.setMemberClass('t', 'capitao', '', 'quer mandar');
    const ok = ce.setMemberClass('t', 'medico', 'Cirurgião', 'Aprendeu com a curandeira de Vento Sul.');
    return {
      noReason: noReason.ok, captain: captain.ok, ok: ok.ok, to: ok.to,
      stored: [state.crew[0].classId, state.crew[0].subclass],
      log: state.playerCrewHistory[0].event
    };
  })()`);
  assert.equal(r.noReason, false);
  assert.equal(r.captain, false);
  assert.equal(r.ok, true);
  assert.equal(r.to, 'Médico/Cirurgião');
  assert.deepEqual(r.stored, ['medico', 'Cirurgião']);
  assert.equal(r.log, 'Nova função');
});

t('CC-08: a cena oferece convite a quem o capitão conheceu; escolher a opção recruta pela transação', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    state.crew = [];
    state.meta.berries = 10000;
    if (state.v6 && state.v6.voyage) state.v6.voyage.active = null;
    state.recruitCandidates = [{ id: 'cand-cena', name: 'Iara Remo', role: 'Timoneira/Amarradora', age: 26, cost: 0 }];
    advanceScene('Andar pelo cais', 'O capitão anda pelo cais.', {});
    const opts = (state.currentScene && state.currentScene.options) || [];
    const invite = opts.find(o => o.engineAction && o.engineAction.type === 'recruit');
    const res = invite ? advanceScene(invite.label, invite.outcome, Object.assign({}, invite, { expectedSceneNumber: state.meta.sceneNumber })) : null;
    return {
      invite: invite ? { label: invite.label, cand: invite.engineAction.candidateId } : null,
      res: res && res.ok !== false,
      crew: state.crew.map(m => [m.name, m.classId, m.subclass]),
      pool: state.recruitCandidates.length
    };
  })()`);
  assert.ok(r.invite, 'opção de convite na cena');
  assert.equal(r.invite.cand, 'cand-cena');
  assert.match(r.invite.label, /Iara Remo \(Timoneiro\/Amarradora\)/);
  assert.equal(r.res, true);
  assert.deepEqual(r.crew, [['Iara Remo', 'timoneiro', 'Amarradora']]);
  assert.equal(r.pool, 0);
});

t('CC-09: procurar companhia pela cena traz candidato com classe; Mina vem com a classe da lore', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    state.crew = [];
    state.recruitCandidates = [];
    // Procurar nem sempre acha (ADR 0033): a busca seguinte à última falha permitida sempre traz alguém.
    state.enginesV6.crewLife.meet = { lastDay: null, since: 0, misses: CREW_MEET.seek.maxMisses, seeks: {} };
    advanceScene('Procurar companhia', 'O capitão procura gente capaz.', { engineAction: { type: 'seek_companion' } });
    const found = state.recruitCandidates.slice();
    const ids = CREW_CLASSES.filter(c => !c.captainOnly).map(c => c.id);
    state.recruitCandidates = [];
    const mina = window.UVP_PROCEDURAL_ENGINE.generateCrewCandidate({ preferMina: true, salt: 'mina' });
    const many = [];
    for (let i = 0; i < 6; i++) {
      const g = window.UVP_PROCEDURAL_ENGINE.generateCrewCandidate({ preferMina: false, salt: 'lote-' + i });
      if (g.ok) many.push(g.candidate);
    }
    return {
      found: found.length, foundClassOk: found.every(c => ids.includes(c.classId)),
      mina: mina.ok ? [mina.candidate.classId, mina.candidate.subclass, mina.candidate.affinityId] : null,
      manyOk: many.length > 0 && many.every(c => ids.includes(c.classId)),
      // Candidato é um NPC do Pacote N: a afinidade vem da tradição de origem (ou nenhuma).
      affinityOk: many.every(c => c.affinityId === null || POWER_SYSTEMS_12.some(sys => sys.id === c.affinityId)),
      // Todo candidato é uma pessoa conhecida (state.npcs) e cabe no bando pela regra de classes.
      allKnown: many.every(c => Boolean(window.UVP_NPC_ENGINE.findKnown(c.npcId))),
      noPlaceholderName: many.every(c => !/#\d|Candidato /.test(c.name))
    };
  })()`);
  assert.ok(r.found >= 1, 'a cena apresenta alguém');
  assert.equal(r.foundClassOk, true);
  assert.deepEqual(r.mina, ['inventor', 'Alquimista', 'alquimia']);
  assert.equal(r.manyOk, true);
  assert.equal(r.affinityOk, true);
  assert.equal(r.allKnown, true, 'candidato entra em state.npcs');
  assert.equal(r.noPlaceholderName, true, 'nada de "Candidato X #n"');
});

t('CC-10: rivais recebem Classe/Subclasse e afinidade da lore sem apagar o que a história já definiu', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const all = (state.supernovaCrews || []).flatMap(c => c.supernovas || []);
    const known = all.filter(s => SUPERNOVA_LORE_CLASSES[s.name]);
    const riven = all.find(s => s.name === 'Riven Kael');
    const fake = [{ supernovas: [{ name: 'Riven Kael', crewClass: 'Navegador/Definido' }, { name: 'Corvo Bell' }] }];
    const n = applySupernovaLoreClasses(fake);
    return {
      known: known.length, allClassed: known.every(s => s.crewClass && s.affinityId === SUPERNOVA_LORE_CLASSES[s.name].affinityId),
      riven: riven ? [riven.crewClass, riven.affinityId] : null,
      n, kept: fake[0].supernovas[0].crewClass, corvo: [fake[0].supernovas[1].crewClass, fake[0].supernovas[1].affinityId]
    };
  })()`);
  assert.ok(r.known >= 10, 'rivais da lore presentes: ' + r.known);
  assert.equal(r.allClassed, true);
  assert.deepEqual(r.riven, ['Capitão/Duelista', 'reiatsu']);
  assert.equal(r.n, 1);
  assert.equal(r.kept, 'Navegador/Definido');
  assert.deepEqual(r.corvo, ['Combatente/Atirador', 'energia_amaldicoada']);
});

t('CC-11: narração recebe a tripulação como texto e a ficha mostra Classe/Subclasse', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const M = ${MEMBER};
    state.crew = [M('a', 'Ana', 'Navegadora', { classId: 'navegador', subclass: 'Cartógrafa' })];
    const d = window.UVP_CREW_ENGINE.describeForNarration();
    const sheet = (typeof getAllSheetMembers === 'function') ? getAllSheetMembers() : [];
    const ana = sheet.find(m => m.name === 'Ana');
    const html = (typeof renderCrewClassesPanelHtml === 'function') ? renderCrewClassesPanelHtml() : '';
    return {
      members: d.members, missing: d.missingRoles.length,
      role: ana && ana.role, classId: ana && ana.classId,
      panel: /trip-class-grid/.test(html), panelNav: /Navegador/.test(html) && /Ana/.test(html)
    };
  })()`);
  assert.deepEqual(r.members, [{ name: 'Ana', crewClass: 'Navegador/Cartógrafa', affinityId: null }]);
  assert.equal(r.missing, 10);
  assert.equal(r.role, 'Navegador/Cartógrafa');
  assert.equal(r.classId, 'navegador');
  assert.equal(r.panel, true);
  assert.equal(r.panelNav, true);
});

t('CC-12: regra do bando — Classe/Subclasse única e no máximo 2 da mesma classe (o capitão conta)', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const M = ${MEMBER};
    state.captainCanon.classId = 'combatente';
    state.captainCanon.subclass = 'Espadachim';
    state.crew = [];
    state.recruitCandidates = [
      M('c1', 'Duda', 'Combatente/Espadachim', { classId: 'combatente', subclass: 'Espadachim' }),
      M('c2', 'Lia', 'Combatente/Lutador', { classId: 'combatente', subclass: 'Lutador' }),
      M('c3', 'Teo', 'Combatente/Atirador', { classId: 'combatente', subclass: 'Atirador' }),
      M('c4', 'Bia', 'Navegador/Cartógrafo', { classId: 'navegador', subclass: 'Cartógrafo' }),
      M('c5', 'Rafa', 'Navegador/Cartógrafo', { classId: 'navegador', subclass: 'Cartógrafo' }),
      M('c6', 'Ivo', 'Capitão/Duelista', { classId: 'capitao', subclass: 'Duelista' })
    ];
    const ce = window.UVP_CREW_ENGINE;
    const sameAsCaptain = ce.recruitCandidate('c1');
    const second = ce.recruitCandidate('c2');
    const third = ce.recruitCandidate('c3');
    const nav = ce.recruitCandidate('c4');
    const navTwin = ce.recruitCandidate('c5');
    const captainClass = ce.recruitCandidate('c6');
    const slots = ce.openClassSlots();
    const swap = ce.setMemberClass('c4', 'combatente', 'Brutamontes', 'Treino');
    return {
      sameAsCaptain: [sameAsCaptain.ok, sameAsCaptain.blockedByRule], second: second.ok,
      third: [third.ok, third.blockedByRule], nav: nav.ok, navTwin: [navTwin.ok, navTwin.blockedByRule],
      captainClass: [captainClass.ok, captainClass.blockedByRule],
      crew: state.crew.map(m => m.name), stillWaiting: state.recruitCandidates.map(c => c.id).sort(),
      combatenteOpen: slots.some(x => x.classId === 'combatente'),
      navOpen: (slots.find(x => x.classId === 'navegador') || { subclasses: [] }).subclasses,
      swap: [swap.ok, swap.blockedByRule]
    };
  })()`);
  assert.deepEqual(r.sameAsCaptain, [false, 'CLASS_SUBCLASS_TAKEN'], 'Combatente/Espadachim já é o capitão');
  assert.equal(r.second, true, 'segunda pessoa da classe Combatente, com outra subclasse, entra');
  assert.deepEqual(r.third, [false, 'CLASS_FULL'], 'terceiro Combatente não entra (máximo 2, capitão incluído)');
  assert.equal(r.nav, true);
  assert.deepEqual(r.navTwin, [false, 'CLASS_SUBCLASS_TAKEN']);
  assert.deepEqual(r.captainClass, [false, 'CLASS_CAPTAIN_ONLY']);
  assert.deepEqual(r.crew, ['Lia', 'Bia']);
  assert.deepEqual(r.stillWaiting, ['c1', 'c3', 'c5', 'c6'], 'recusado continua como encontro, sem perder nada');
  assert.equal(r.combatenteOpen, false);
  assert.deepEqual(r.navOpen, ['Meteorologista', 'Astrônomo']);
  assert.deepEqual(r.swap, [false, 'CLASS_FULL'], 'trocar de classe também segue a regra');
});

t('CC-13: a classe do capitão rende a bordo, mas o apoio de combate vem só dos outros', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    state.crew = [];
    state.captainCanon.classId = null;
    const none = window.UVP_CREW_ENGINE.getCrewModifiers();
    state.captainCanon.classId = 'navegador';
    state.captainCanon.subclass = 'Cartógrafo';
    const nav = window.UVP_CREW_ENGINE.getCrewModifiers();
    state.captainCanon.classId = 'combatente';
    state.captainCanon.subclass = 'Lutador';
    const fighter = window.UVP_CREW_ENGINE.getCrewModifiers();
    return { none: none.voyageDaysMult, nav: nav.voyageDaysMult, navWeather: nav.weatherRiskMult, fighterSupport: fighter.crewSupportPct, roster: window.UVP_CREW_ENGINE.crewRoster().map(x => x.classId) };
  })()`);
  assert.equal(r.none, 1);
  assert.equal(r.nav, 0.85, 'capitão Navegador encurta a viagem');
  assert.equal(r.navWeather, 0.6);
  assert.equal(r.fighterSupport, 0, 'o capitão não cobre a si mesmo');
  assert.deepEqual(r.roster, ['combatente']);
});

console.log(`\n=== PACOTE C2 (CLASSES DA TRIPULAÇÃO): ${passed}/${total} PASSARAM ===`);
process.exit(passed === total ? 0 : 1);
