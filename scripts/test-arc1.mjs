#!/usr/bin/env node
// Pacote A1: arco 1 com resultado fixo (ARC1_RULES no módulo 02, UVP_ARC1 no módulo 11).
// Cobre a maré e o relógio de horas dentro do relógio único, a trilha de relação com o bando
// rival (doc de lore, 11.2 e 11.3), a semente da campanha, a fruta que só é comida no fim do arco
// (ou o item da classe), as recusas de zarpar, o arco inteiro jogado pelas opções da cena com
// várias sementes, a rival que segue depois do arco e o save antigo sem o arco.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');

/** Teto de cenas só para o teste acabar: o arco anda pelo calendário e não tem prazo de cenas. */
const ARC_SCENE_BUDGET = 110;
/** Sementes fixas para as campanhas de teste (determinismo). */
const SEEDS = ['teste-a1-alfa', 'teste-a1-beta', 'teste-a1-gama'];
/** Palavras que não podem aparecer na fala do Narrador (mesma regra de test-narrator-tone). */
const FORBIDDEN = /\d|%|\b(?:NPC|CHAR|EVT|MYS|LOC|ORG|TEC|ANT|PROC)-\w|\bcena\b|\barco\b|\bmotor\b|\bnível\b|\brank\b|\bestágio\b|\bHP\b|\bXP\b|multiverso|\[/i;

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

/**
 * Código (no VM) que cria a campanha e joga o arco pelas opções que a cena oferece.
 * Política: zarpar/maré/tesouro > recrutar o companheiro do marco > respiro com fadiga alta >
 * enfrentar o antagonista > ato com a rival > primeira opção.
 */
const PLAY = `(function play(input, budget, rivalPolicy) {
  const cc = window.UVP_CHARACTER_CREATION;
  const draw = cc.drawFruitOptions(() => 0.3);
  const fruit = input.mode === 'fruta_e_afinidade' ? draw.Logia[0].value : undefined;
  const st = cc.startCampaign(Object.assign({ age: 22, description: 'Arpoador.', fruit }, input), draw);
  if (!st || !st.ok) return { st };
  const log = [];
  const prose = [];
  for (let i = 0; i < budget; i++) {
    const s = window.UVP_ARC1.status();
    if (s.status !== 'ativo') break;
    const sc = state.currentScene;
    const pick = (re) => sc.options.find(o => re.test(o.id));
    const fat = state.enginesV6.combat.playerFatigue;
    const rest = sc.options.find(o => /respiro/i.test(o.label));
    const recruit = sc.options.find(o => o.engineAction && o.engineAction.type === 'recruit');
    const rivalOpt = pick(/arc-rival/);
    const wantRival = rivalOpt && rivalPolicy && rivalPolicy(rivalOpt);
    const opt = pick(/arc-zarpar|arc-mare|arc-tesouro/) || recruit || (wantRival && rivalOpt) || (fat >= 50 && rest) || pick(/arc-antagonista/) || rivalOpt || sc.options[0];
    const before = { day: state.worldDay, min: state.enginesV6.worldSim.minute };
    const res = advanceScene(opt.label, opt.outcome, Object.assign({ silentRender: true }, opt));
    log.push({ scene: state.meta.sceneNumber, id: opt.id, ok: Boolean(res && res.ok), type: opt.engineAction ? opt.engineAction.type : '',
      dMin: (state.worldDay - before.day) * 1440 + state.enginesV6.worldSim.minute - before.min,
      notes: (state.currentScene.mechanicalNotes || []).join(' | ') });
    (state.currentScene.paragraphs || []).filter(p => p.speaker === 'Narrador').forEach(p => prose.push(p.text));
  }
  const s = window.UVP_ARC1.status();
  return {
    st: { ok: st.ok }, log, prose, status: s.status, milestones: s.milestones,
    rival: state.rivalCrew, antagonist: s.antagonist, objective: state.meta.objective, arcName: state.arc && state.arc.name, nextArc: state.enginesV6.arcs && state.enginesV6.arcs.current,
    crew: state.crew.map(m => ({ name: m.name, classId: m.classId, subclass: m.subclass, title: m.title || '' })),
    systems: window.UVP_POWER_ENGINE.getPowerSheet().systems.map(x => x.id),
    pendingFruit: window.UVP_POWER_ENGINE.getPowerSheet().pendingFruit,
    gear: Object.values((state.enginesV6.gear && state.enginesV6.gear.items) || {}).map(g => g.itemId + ':' + g.source),
    seed: state.meta.campaignSeed
  };
})`;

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
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 5).join('\n') : e);
  }
}

t('ARC-01: maré pelo relógio (cheia às 6h do dia 1, janela de 90 min, próxima cheia calculada)', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const T = ARC1_RULES.tide;
    const at = (d, m) => tideAt(d, m);
    return {
      first: at(1, T.firstHighMinute), edgeIn: at(1, T.firstHighMinute + T.fullWindowMinutes), edgeOut: at(1, T.firstHighMinute + T.fullWindowMinutes + 1),
      low: at(1, T.firstHighMinute + Math.round(T.periodMinutes / 2)), before: at(1, 0),
      second: at(1, T.firstHighMinute + T.periodMinutes), T
    };
  })()`);
  assert.equal(r.first.state, 'cheia');
  assert.equal(r.first.full, true);
  assert.equal(r.edgeIn.full, true, 'borda da janela ainda é cheia');
  assert.equal(r.edgeOut.full, false);
  assert.equal(r.low.state, 'baixa', 'meio do ciclo é baixa');
  assert.equal(r.second.full, true, 'um período depois volta a encher');
  // Meia-noite do dia 1: a próxima cheia abre 90 min antes das 6h.
  assert.equal(r.before.full, false);
  assert.deepEqual(r.before.nextFull, { day: 1, minute: r.T.firstHighMinute - r.T.fullWindowMinutes });
  assert.equal(r.before.minutesToFull, r.T.firstHighMinute - r.T.fullWindowMinutes);
});

t('ARC-02: horas no relógio único (vira o dia à meia-noite, apelido sceneTimeHour, corpo recupera)', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const ws = window.UVP_WORLD_SIM;
    const day0 = state.worldDay;
    UVP_CLOCK.setMinute(22 * 60);
    state.enginesV6.combat.playerFatigue = 60;
    const res = ws.advanceHours(3, 'teste de relógio');
    const after = { day: state.worldDay, hour: state.sceneTimeHour, minute: state.enginesV6.worldSim.minute, fatigue: state.enginesV6.combat.playerFatigue };
    state.sceneTimeHour = 'banana';
    const bad = state.sceneTimeHour;
    state.sceneTimeHour = '07:30';
    return { day0, res: { ok: res.ok, daysAdvanced: res.daysAdvanced }, after, bad, set: state.enginesV6.worldSim.minute, rate: COMBAT_RECOVERY_TUNING.fatiguePerHour };
  })()`);
  assert.equal(r.res.ok, true);
  assert.equal(r.res.daysAdvanced, 1);
  assert.equal(r.after.day, r.day0 + 1, 'passou da meia-noite: dia novo');
  assert.equal(r.after.hour, '01:00');
  assert.equal(r.after.minute, 60);
  assert.equal(r.after.fatigue, 60 - 3 * r.rate, 'fadiga cai pelas horas, sem contar a virada do dia duas vezes');
  assert.equal(r.bad, '01:00', 'hora inválida não muda o relógio');
  assert.equal(r.set, 7 * 60 + 30);
});

t('ARC-03: trilha da rival (aliada com +3 e confiança; traída vira inimiga; inimiga só volta a rival)', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const step = rivalRelationStep;
    let cur = { state: 'rival', score: 0 };
    const seq = [];
    ['honrarDuelo', 'provocar', 'cumprirPacto'].forEach(a => { const s = step(cur, a); cur = { state: s.state, score: s.score }; seq.push(s.state + ':' + s.score); });
    const allied = cur;
    const betrayed = step(allied, 'trair');
    const back = step({ state: 'inimiga', score: -5 }, 'salvarCapitao');
    const noJump = step({ state: 'inimiga', score: 2 }, 'devolver');
    const smallFromEnemy = step({ state: 'inimiga', score: -4 }, 'honrarDuelo');
    const lowNoBetrayal = step({ state: 'rival', score: -3 }, 'provocar');
    const highNoTrust = step({ state: 'rival', score: 2 }, 'disputarLimpo');
    return { seq, allied, betrayed, back, noJump, smallFromEnemy, lowNoBetrayal, highNoTrust, unknown: step(cur, 'xyz') };
  })()`);
  assert.deepEqual(r.seq, ['rival:2', 'rival:1', 'aliada:3']);
  assert.equal(r.betrayed.state, 'inimiga', 'aliada traída cai direto para inimiga');
  assert.equal(r.betrayed.declared, true);
  assert.ok(r.betrayed.score <= -3);
  assert.equal(r.back.state, 'rival', 'ato grande devolve a rival');
  assert.equal(r.noJump.state, 'rival', 'nunca pula de inimiga para aliada');
  assert.ok(r.noJump.score < 3);
  assert.equal(r.smallFromEnemy.state, 'inimiga', 'ato pequeno não tira da inimizade');
  assert.equal(r.lowNoBetrayal.state, 'rival', 'nota baixa sem traição não declara guerra');
  assert.equal(r.highNoTrust.state, 'rival', 'nota +3 sem ato de confiança não vira aliança');
  assert.equal(r.unknown.ok, false);
});

t('ARC-04: rival do mesmo Blue com afinidade diferente; recompensas iniciais dos bandos jovens até 10 mi', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pool = ARC1_RULES.rivalByBlue['Mar do Leste'];
    const crews = state.supernovaCrews;
    const capAff = (c) => { const cap = c.supernovas[0]; return cap.affinityId || (SUPERNOVA_LORE_CLASSES[cap.name] || {}).affinityId; };
    const picks = ['haki', 'chakra', 'nen', 'ki'].map(aff => {
      const c = pickArc1Rival(crews, 'Mar do Leste', { affinityId: aff, classId: 'combatente', subclass: 'Lutador' }, () => 0.5);
      return { aff, id: c.id, capAff: capAff(c) };
    });
    const young = crews.filter(c => pool.includes(c.id));
    return { pool, picks, bounties: young.map(c => ({ id: c.id, rev: c.loreRev, b: c.supernovas.map(m => Number(m.bounty) || 0) })),
      ranks: young.map(c => c.captainRank) };
  })()`);
  r.picks.forEach(p => {
    assert.ok(r.pool.includes(p.id), 'rival é do Mar do Leste');
    assert.notEqual(p.capAff, p.aff, 'capitão rival tem afinidade diferente (' + p.aff + ')');
  });
  r.bounties.forEach(c => {
    assert.equal(c.rev, 2, c.id + ' com lore aplicada');
    c.b.forEach(b => assert.ok(b <= 10_000_000, c.id + ' recompensa inicial ' + b));
  });
  r.ranks.forEach(k => assert.equal(k, 'C'));
});

t('ARC-05: início da campanha abre o arco (rival definida e não vista, fruta pendente, semente própria)', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    const draw = cc.drawFruitOptions(() => 0.3);
    const st = cc.startCampaign({ name: 'Iara Sal', age: 19, description: 'x', classId: 'navegador', subclass: 'Cartógrafo', mode: 'fruta_e_afinidade', affinityId: 'chakra', fruit: draw.Zoan[0].value }, draw);
    const ps = window.UVP_POWER_ENGINE.getPowerSheet();
    const s = window.UVP_ARC1.status();
    return { ok: st.ok, seed: state.meta.campaignSeed, status: s.status, done: s.milestones.filter(m => m.done).map(m => m.id),
      rival: state.rivalCrew, pending: Boolean(ps.pendingFruit), fruit: ps.fruit, systems: ps.systems.map(x => x.id),
      classId: state.captainCanon.classId, beats: window.UVP_ARC1.beats(2) };
  })()`);
  assert.equal(r.ok, true);
  assert.ok(/^Iara Sal#\w+/.test(r.seed), 'semente da campanha gravada');
  assert.equal(r.status, 'ativo');
  assert.deepEqual(r.done, [], 'nenhum marco feito no começo');
  assert.equal(r.rival.estado, 'rival');
  assert.equal(r.rival.met, false);
  assert.equal(r.pending, true, 'fruta da criação espera o fim do arco');
  assert.equal(r.fruit, null);
  assert.deepEqual(r.systems, ['chakra']);
  assert.equal(r.classId, 'navegador');
  assert.equal(r.beats.confront, null, 'confronto só depois de conhecer quem manda no cais');
});

t('ARC-06: duas campanhas com o mesmo nome não encontram as mesmas pessoas; a mesma semente repete', () => {
  const people = (seed) => {
    const sb = boot();
    return run(sb, `(() => {
      const out = ${PLAY}({ name: 'Rui Maré', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki'${seed ? ", seed: '" + seed + "'" : ''} }, 8);
      return { seed: out.seed, crew: out.crew.map(c => c.name), antagonist: out.antagonist && out.antagonist.name, rival: out.rival.id };
    })()`);
  };
  const a = people('mesma-semente');
  const b = people('mesma-semente');
  const c = people('outra-semente');
  assert.deepEqual(a, b, 'mesma semente, mesmo mundo');
  assert.notDeepEqual([a.crew, a.antagonist], [c.crew, c.antagonist], 'semente diferente, pessoas diferentes');
  const x = people(null);
  const y = people(null);
  assert.notEqual(x.seed, y.seed, 'sem semente informada, cada campanha sorteia a sua');
});

SEEDS.forEach((seed, i) => {
  const withFruit = i !== 1;
  t(`ARC-07.${i + 1}: arco inteiro pelas opções da cena (${withFruit ? 'com fruta' : 'só afinidade'}, semente ${seed})`, () => {
    const sb = boot();
    const input = withFruit
      ? { name: 'Capitã Teste', classId: 'vigia', subclass: 'Batedor', mode: 'fruta_e_afinidade', affinityId: 'haki', seed }
      : { name: 'Capitão Teste', classId: 'combatente', subclass: 'Lutador', mode: 'so_afinidade', affinityId: 'nen', seed };
    const r = run(sb, `${PLAY}(${JSON.stringify(input)}, ${ARC_SCENE_BUDGET})`);
    assert.equal(r.st.ok, true);
    assert.equal(r.status, 'concluido', 'arco fechou em até ' + ARC_SCENE_BUDGET + ' cenas: ' + r.log.map(l => l.id).join(','));
    assert.ok(r.log.every(l => l.ok), 'toda cena avançou');
    r.milestones.forEach(m => assert.equal(m.done, true, 'marco ' + m.id));
    // Companheiros do marco: Combatente braço direito e Navegador, sem repetir Classe/Subclasse do capitão.
    const right = r.crew.find(c => c.title === 'Braço direito');
    assert.ok(right, 'o primeiro companheiro é o braço direito, de qualquer função (ADR 0033)');
    if (input.classId === 'combatente') assert.notEqual(right.subclass, input.subclass, 'subclasse do capitão não se repete');
    assert.ok(r.crew.some(c => c.classId === 'navegador'), 'navegador a bordo');
    // Tesouro: fruta comida agora, ou peça da classe.
    if (withFruit) {
      assert.equal(r.pendingFruit, null);
      assert.ok(r.systems.includes('akuma_no_mi'), 'fruta comida no fim do arco');
    } else {
      assert.deepEqual(r.systems, ['nen']);
      const t1 = r.milestones.find(m => m.id === 'tesouro');
      assert.ok(t1.text, 'peça da classe entregue');
      assert.ok(r.gear.some(g => /Tesouro do arco 1/.test(g)), 'peça guardada no baú como tesouro: ' + r.gear.join(','));
    }
    // Gancho para fora do mar inicial; a rival segue no mundo.
    // O arco 2 (Pacote A5) abre na mesma cena em que o arco 1 fecha.
    assert.equal(r.arcName, 'Bandeira própria');
    assert.equal(r.nextArc, 'arc2');
    assert.ok(r.objective && !/^Livre/.test(r.objective));
    assert.equal(r.rival.met, true);
    // O relógio anda pela ação: recrutar 1 h, briga 1 h; nenhuma cena para o tempo.
    r.log.forEach(l => assert.ok(l.dMin > 0, 'cena ' + l.scene + ' passou tempo'));
    r.log.filter(l => l.type === 'combat').forEach(l => assert.equal(l.dMin, /8 horas desacordado/.test(l.notes) ? 480 : 60, 'combate dura 1 hora, e a derrota deixa 8 horas desacordado'));
    // Prosa do Narrador sem número, código nem palavra de sistema.
    const bad = r.prose.map(p => p.replace(/"[^"]*"/g, '""')).filter(p => FORBIDDEN.test(p)).map(p => p.match(FORBIDDEN)[0] + ' ← ' + p.slice(0, 90));
    assert.deepEqual(bad, []);
  });
});

t('ARC-08: zarpar é recusado sem os marcos e fora da maré cheia; esperar a maré destrava', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    ${PLAY}({ name: 'Rui Maré', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: 'zarpar' }, 0);
    const A = window.UVP_ARC1;
    const early = A.depart();
    const treasureEarly = A.claimTreasure();
    // Fecha os marcos pelo caminho do jogo: rival, companheiros, antagonista vencido, tesouro.
    A.meetRival();
    A.introduceAntagonist();
    const ant = A.status().antagonist;
    const roster = [['combatente', 'Espadachim'], ['navegador', 'Cartógrafo']];
    roster.forEach(([classId, sub], k) => {
      const g = window.UVP_PROCEDURAL_ENGINE.generateCrewCandidate({ classId, free: true, salt: 'zarpar-' + k });
      window.UVP_CREW_ENGINE.recruitCandidate(g.candidate.id);
    });
    let hp = 1, guard = 0;
    while (hp > 0 && guard++ < 40) {
      const res = window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: ant.npcId, techniqueId: 'TEC-001' });
      hp = res.result.defenderHpAfter;
    }
    const treasure = A.claimTreasure();
    UVP_CLOCK.setMinute(12 * 60);
    const tideNow = A.status().tide;
    const offTide = tideNow.full ? null : A.depart();
    const wait = A.waitTide();
    const go = A.depart();
    const again = A.depart();
    return { early, treasureEarly, treasure: { ok: treasure.ok, kind: treasure.kind }, tideNow, offTide, wait: { ok: wait.ok, full: wait.tide.full }, go, again,
      beatsAfter: A.beats(state.meta.sceneNumber + 1), status: A.status().status };
  })()`);
  assert.equal(r.early.ok, false);
  assert.equal(r.early.code, 'ARC1_MISSING');
  assert.ok(r.early.missing.includes('antagonista') && r.early.missing.includes('tesouro'));
  assert.equal(r.treasureEarly.ok, false, 'tesouro só depois do antagonista');
  assert.equal(r.treasure.ok, true);
  assert.equal(r.treasure.kind, 'item');
  if (r.offTide) { assert.equal(r.offTide.ok, false); assert.equal(r.offTide.code, 'TIDE'); }
  assert.equal(r.wait.ok, true);
  assert.equal(r.wait.full, true);
  assert.equal(r.go.ok, true);
  assert.equal(r.again.ok, false, 'arco não fecha duas vezes');
  assert.equal(r.beatsAfter, null, 'sem opções do arco depois de concluído');
  assert.equal(r.status, 'concluido');
});

t('ARC-09: relação com a rival pede motivo, vira inimiga declarada e persiste depois do arco e do save', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    ${PLAY}({ name: 'Rui Maré', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: 'rival-inimiga' }, 0);
    const A = window.UVP_ARC1;
    const notMet = A.rivalAct('provocar', 'zombou no cais');
    A.meetRival();
    const noReason = A.rivalAct('provocar', '  ');
    const steps = ['provocar', 'humilhar', 'trair'].map(a => A.rivalAct(a, 'teste: ' + a));
    const rc = JSON.parse(JSON.stringify(state.rivalCrew));
    const npc = state.npcs.find(n => n.id === rc.captainNpcId);
    // A notícia entra na lista única do jornal na hora e chega ao navio numa edição (Pacote V, etapa 4).
    const heads = (state.morgansNews || []).filter(n => /jura caçar/.test(n.headline) && n.tipo === 'rival-confronto' && n.aboutPlayer);
    const saved = JSON.stringify(state);
    state.rivalCrew = null;
    const load = applyStateTransactional(saved, { label: 'teste' });
    return { notMet, noReason, steps: steps.map(s => s.estado + ':' + s.nota), declared: steps[2].declared || steps[1].declared,
      rc, npcScore: npc && npc.relationScore, heads: heads.length, loaded: load.ok, after: state.rivalCrew && state.rivalCrew.estado,
      arcAfter: window.UVP_ARC1.status().milestones.find(m => m.id === 'rival').done };
  })()`);
  assert.equal(r.notMet.ok, false, 'sem encontro, sem relação');
  assert.equal(r.noReason.ok, false, 'sem motivo, sem mudança');
  assert.deepEqual(r.steps, ['rival:-1', 'inimiga:-3', 'inimiga:-5']);
  assert.equal(r.declared, true);
  assert.equal(r.npcScore, r.rc.nota, 'capitão rival espelha a nota do bando');
  assert.ok(r.heads >= 1, 'manchete da inimizade declarada');
  assert.ok(r.rc.history.length >= 4);
  assert.equal(r.loaded, true);
  assert.equal(r.after, 'inimiga', 'estado da rival volta no save');
  assert.equal(r.arcAfter, true);
});

t('ARC-10: save antigo sem o arco ganha o arco na carga, com o que o estado já prova', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    cc.startCampaign({ name: 'Velho Save', age: 30, description: 'x', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'ki', seed: 'legado' }, cc.drawFruitOptions());
    delete state.enginesV6.arc1;
    state.rivalCrew = null;
    state.crew.push({ id: 'old-1', name: 'Tomás Velho', role: 'Combatente/Espadachim', classId: 'combatente', subclass: 'Espadachim', age: 25, lockedAge: 25, alive: true });
    state.meta.sceneNumber = 9;
    const v0 = state._uvpTxVersion;
    const s = window.UVP_ARC1.status();
    return { status: s.status, done: s.milestones.filter(m => m.done).map(m => m.id), rival: state.rivalCrew && state.rivalCrew.estado,
      title: state.crew[0].title, derivedKeepsVersion: state._uvpTxVersion === v0 };
  })()`);
  assert.equal(r.status, 'ativo');
  assert.deepEqual(r.done, ['bracoDireito'], 'tripulante Combatente já a bordo conta como braço direito');
  assert.equal(r.rival, 'rival');
  assert.equal(r.title, 'Braço direito');
  assert.equal(r.derivedKeepsVersion, true, 'escrita derivada não conta como ação do jogador');
});

t('ARC-11: classe na criação é obrigatória e Combatente exige subclasse', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    const base = { name: 'Sem Classe', age: 20, description: 'x', mode: 'so_afinidade', affinityId: 'haki' };
    return {
      none: cc.validateCreation(base).ok,
      captain: cc.validateCreation(Object.assign({ classId: 'capitao' }, base)).ok,
      noSub: cc.validateCreation(Object.assign({ classId: 'combatente' }, base)).ok,
      badSub: cc.validateCreation(Object.assign({ classId: 'combatente', subclass: 'Cartógrafo' }, base)).ok,
      okSub: cc.validateCreation(Object.assign({ classId: 'combatente', subclass: 'Espadachim' }, base)).ok,
      navNoSub: cc.validateCreation(Object.assign({ classId: 'navegador' }, base)).ok,
      classes: cc.listClasses().length
    };
  })()`);
  assert.equal(r.none, false);
  assert.equal(r.captain, false, 'Capitão é do jogador por definição, não escolha de classe');
  assert.equal(r.noSub, false);
  assert.equal(r.badSub, false);
  assert.equal(r.okSub, true);
  assert.equal(r.navNoSub, true, 'subclasse é opcional fora do Combatente');
  assert.equal(r.classes, 11);
});

console.log(`\n=== PACOTE A1 (ARCO 1): ${passed}/${total} PASSARAM ===`);
process.exit(passed === total ? 0 : 1);
