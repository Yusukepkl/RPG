#!/usr/bin/env node
// Arcos sem trilho (ADR 0008): o narrador nunca força marco, as escolhas mudam as sementes e a forma
// dos marcos, e quem sai do caminho encontra um mundo que seguiu sem ele.
// ST_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { installTxWriteGuard, summarizeWrites } from './lib/tx-write-guard.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.ST_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
/** Prosa do narrador: sem número, código nem palavra de sistema (mesma regra de test-arcs-2-5). */
const FORBIDDEN = /\d|%|\b(?:NPC|CHAR|EVT|MYS|LOC|ORG|TEC|ANT|PROC|ARC|GL)-\w|\bcena\b|\barco\b|\bmotor\b|\bnível\b|\brank\b|\bestágio\b|\bHP\b|\bXP\b|multiverso|\[|\{|undefined|null/i;

/** Atalhos do arco 1: campanha nova com o arco aberto e um passo do diretor por cena. */
const ARC1_DRIVER = String.raw`(() => {
  H.start1 = (seed, crew) => { H.start(seed, { crew: crew || [] }); const a = state.enginesV6.arc1; a.status = 'ativo'; a.completedDay = null; return a; };
  H.a1 = () => state.enginesV6.arc1;
  H.scene1 = () => {
    state.meta.sceneNumber += 1; let notes = [];
    const r = UVP_TRANSACTION_ENGINE.run({ name: 'cena de teste', engines: ['UVP_NARRATOR'], execute: (tx) => { notes = UVP_ARC1.tick(state.meta.sceneNumber, tx); return { ok: true }; } });
    if (!r.ok) throw new Error('cena: ' + r.error);
    return notes;
  };
  H.toAntagonist = () => { const notes = []; for (let i = 0; i < 10 && !(H.a1().antagonist && state.rivalCrew.met); i++) H.scene1().forEach(n => notes.push(n)); return notes; };
  H.b1 = () => UVP_ARC1.beats(state.meta.sceneNumber + 1);
  H.deed = (kind, n) => { for (let i = 0; i < (n || 1); i++) { const r = UVP_LIVING_WORLD.recordDeed({ kind, key: 'st' + i }); if (!r.ok) throw new Error(JSON.stringify(r)); } };
  H.quiet = () => { renderAll = function () {}; updateHeader = function () {}; };
  H.pick = (find) => {
    const o = state.currentScene.options.find(find); if (!o) throw new Error('sem opção: ' + state.currentScene.options.map(x => x.id).join(','));
    const n = state.meta.sceneNumber; const r = advanceScene(o.label, o.outcome, Object.assign({}, o, { silentRender: true, expectedSceneNumber: n, idempotencyKey: 'st-' + n }));
    return { ok: !r || r.ok !== false, scene: state.currentScene };
  };
  H.free = (text) => { const n = state.meta.sceneNumber; const r = advanceScene(text, 'O capitão faz do jeito dele.', { silentRender: true, expectedSceneNumber: n, idempotencyKey: 'livre-' + n }); return !r || r.ok !== false; };
  return true;
})()`;

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(ARC1_DRIVER, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => {${code}})()`, sb)) ?? 'null');
const clean = (list) => list.forEach(x => assert.doesNotMatch(x, FORBIDDEN, x));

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
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 14).join('\n') : e);
  }
}

// ---- Etapa 1: fama e sementes ----

t('ST-01: a fama sai só dos atos; pouco ato é gente discreta, e empate é estável', () => {
  const r = run(boot(), `return {
    none: arcPathOf({}), bad: arcPathOf(null), one: arcPathOf({ briga: 1 }), junk: arcPathOf({ 'ato-inventado': 9 }), neg: arcPathOf({ salvamento: -4 }),
    def: arcPathOf({ salvamento: 1 }), tem: arcPathOf({ 'vitoria-marinha': 2 }), neg2: arcPathOf({ 'mercado-negro': 1, 'servico-entregue': 1 }), col: arcPathOf({ 'entregar-procurado': 1 }),
    tie: arcPathOf({ salvamento: 1, 'base-atacada': 1 }),
    keys: Object.keys(ARC_PATH_WEIGHTS).filter(k => !DEED_TYPES[k] && !/^arc1:|^servico-/.test(k)), how: Object.keys(ARC_PATH_WEIGHTS).filter(k => /^arc1:/.test(k) && !ARC1_RULES.antagonist.howLabels[k.slice(5)]),
    contracts: ARC_PATHS.flatMap(p => p.contracts).filter(id => !ARC_CONTRACTS.some(c => c.id === id)), orphan: ARC_CONTRACTS.filter(c => !ARC_PATHS.some(p => p.contracts.includes(c.id))).map(c => c.id),
    texts: ARC_PATHS.flatMap(p => [p.label, p.motto, p.approach || '', p.promote, p.greet, p.reaction]).concat(ARC_OFFPATH_SIGNS, Object.values(WITNESS_ENTRANCES).map(x => x.replace('{nome}', 'Ana')), Object.values(ARC1_RULES.antagonist.ways.povo.prose), [ARC1_RULES.antagonist.ways.acordo.prose], Object.values(ARC_FAR_ACTS).flatMap(a => [a.label, a.deed, a.prose])) };`);
  assert.deepEqual([r.none, r.bad, r.one, r.junk, r.neg], ['discreto', 'discreto', 'discreto', 'discreto', 'discreto']);
  assert.deepEqual([r.def, r.tem, r.neg2, r.col, r.tie], ['defensor', 'temido', 'negociante', 'colaborador', 'defensor']);
  assert.deepEqual([r.keys, r.how, r.contracts, r.orphan], [[], [], [], []]);
  clean(r.texts);
});

/** Mesma semente, atos diferentes: joga até o serviço e a promoção. */
const seeds = (deeds, answer) => run(boot(), `
  H.start('mesma-semente'); ${deeds}
  const notes = []; const push = (x) => x.forEach(n => notes.push(n));
  for (let i = 0; i < 3; i++) push(H.scene());
  H.go('GL-010'); for (let i = 0; i < 6 && !H.beats().contractOffer; i++) push(H.scene());
  const model = H.A().contract.modelId; ${answer || ''}
  H.go('GL-230'); for (let i = 0; i < 8; i++) push(H.scene());
  const a = H.A(); const promo = state.morgansNews.find(n => n.tipo === 'marinha-comando' && n.envolvidos.includes(a.conspirator.npcId));
  return { path: UVP_ARCS.status().path.id, forms: Object.keys(a.seeds).map(k => k + ':' + a.seeds[k].form), side: a.conspirator.ladder[0], model, c: a.contract.status, promo: promo && promo.subtitulo, facts: a.facts.map(f => f.kind), witness: notes.find(n => a.witness && n.includes(a.witness.name)), notes, type: a.typeId };`);

t('ST-02: a mesma semente com atos diferentes dá conspirador, serviço e promoção diferentes', () => {
  const hero = seeds(`H.deed('salvamento', 2);`);
  const brute = seeds(`H.deed('base-atacada', 2);`);
  const snitch = seeds(`H.deed('entregar-procurado', 2);`);
  assert.deepEqual([hero.path, brute.path, snitch.path], ['defensor', 'temido', 'colaborador']);
  [hero, brute, snitch].forEach(r => { assert.ok(r.forms.every(f => f.endsWith(':' + r.path)), r.forms.join()); clean(r.notes); });
  assert.ok(['remedio', 'pessoa'].includes(hero.model) && ['cobranca', 'carga'].includes(brute.model) && ['oficio', 'pessoa'].includes(snitch.model), [hero.model, brute.model, snitch.model].join());
  assert.equal(new Set([hero.promo, brute.promo, snitch.promo]).size, 3);
});

t('ST-03: recusar, largar e não responder ao serviço viram fatos e reações diferentes', () => {
  const no = seeds('', `UVP_ARCS.contract('recusar');`);
  const yes = seeds('', `UVP_ARCS.contract('aceitar');`);
  const mute = seeds('');
  assert.deepEqual([no.c, yes.c, mute.c], ['recusado', 'aceito', 'ignorado']);
  assert.ok(no.facts.includes('recusa') && !no.facts.includes('contrato'));
  assert.ok(yes.facts.includes('contrato') && !yes.facts.includes('recusa'));
  assert.ok(!mute.facts.includes('contrato') && !mute.facts.includes('recusa'));
  assert.match(no.witness, /por ter dito não/);
  assert.match(yes.witness, /lacre/);
  assert.match(mute.witness, /começa a contar/);
});

t('ST-04: ato sem testemunha não faz fama; a fama trava na catástrofe', () => {
  const r = run(boot(), `
    H.start('t04'); H.scene(); const p = () => UVP_ARCS.status().path.id;
    UVP_LIVING_WORLD.recordDeed({ kind: 'base-atacada', witnessed: false }); const hidden = p();
    H.deed('salvamento'); const seen = p(); H.toCrisis({ contract: false }); const at = p(); H.deed('base-atacada', 4);
    return { hidden, seen, at, after: p() };`);
  assert.deepEqual(r, { hidden: 'discreto', seen: 'defensor', at: 'defensor', after: 'defensor' });
});

t('ST-05: a fama muda como o mundo reage aos cartazes, e serviço não entregue vira prova', () => {
  const go = (deed) => run(boot(), `
    H.start('t05'); H.deed('${deed}', 3); H.toCrisis(); const kinds = H.A().proofs.map(p => p.kind); const rep0 = JSON.stringify(state.factions.map(f => [f.id, f.playerRep]));
    UVP_ARCS.climax('tirar-civis'); if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id);
    return { kinds, c6: H.A().milestones.C6.text, motto: state.supernovaCrews.find(c => c.player).motto };`);
  const a = go('salvamento');
  const b = go('entregar-procurado');
  assert.ok(a.kinds.includes('contrato') && a.kinds.includes('sumico'), a.kinds.join());
  assert.notEqual(a.c6, b.c6);
  assert.notEqual(a.motto, b.motto);
  assert.match(b.c6, /traição/);
});

// ---- Etapa 2: arco 1 sem trava ----

t('ST-06: dá para sair do mar inicial com o arco 1 aberto; o marco da partida vale e o arco segue', () => {
  const r = run(boot(), `
    H.start1('t06'); H.toAntagonist(); state.meta.shipName = 'Maré Alta'; state.meta.berries = 500000; const from = state.islandCode;
    let v = null; for (let i = 0; i < 15; i++) { v = UVP_VOYAGE_ENGINE.startVoyage(from, 'GL-010'); if (v.ok || v.code === 'ARC1_ACTIVE') break; H.days(1); }
    H.go('GL-010'); const n = H.scene1(); const early = Boolean(H.a1().milestones.gancho && H.a1().milestones.gancho.early);
    delete H.a1().homeSea; H.a1().milestones.gancho = null; H.scene1(); const legacy = Boolean(H.a1().milestones.gancho);
    return { ok: v.ok, msg: v.msg, legacy, code: v.code || null, early, st: H.a1().status, arcs: UVP_ARCS.status(), dep: UVP_ARC1.beats(9).depart, n };`);
  assert.equal(r.ok, true, r.code + ' ' + r.msg);
  assert.deepEqual([r.early, r.legacy, r.st, r.arcs, r.dep], [true, true, 'ativo', null, null]);
  clean(r.n);
});

t('ST-07: porto unido em passos, acordo pago e luta: três fins, cada um com seu rastro', () => {
  const end = (code) => run(boot(), `H.start1('t07'); H.toAntagonist(); const ant = H.a1().antagonist; const b0 = H.b1(); state.meta.berries = 7000; const out = []; ${code}
    const npc = state.npcs.find(n => n.id === ant.npcId);
    return { b0, out, how: H.a1().milestones.antagonista && H.a1().milestones.antagonista.how, label: UVP_ARC1.status().antagonist.howLabel, left: npc.islandCode !== ant.islandCode, b1: H.b1(), berries: state.meta.berries, deeds: state.enginesV6.living.deeds.map(d => d.kind), again: UVP_ARC1.dealWithAntagonist('povo').ok, bad: UVP_ARC1.dealWithAntagonist('constructor').ok };`);
  const povo = end(`for (let i = 0; i < 3; i++) { const r = UVP_ARC1.dealWithAntagonist('povo'); out.push(r); }`);
  assert.deepEqual(povo.out.map(x => [x.ok, x.done]), [[true, false], [true, false], [true, true]]);
  assert.deepEqual([povo.how, povo.left, povo.berries, povo.again, povo.bad], ['povo', true, 7000, false, false]);
  assert.ok(povo.deeds.includes('salvamento') && povo.b1.treasure && !povo.b1.rally && !povo.b1.confront);
  clean(povo.out.map(x => x.prose));
  const paid = end(`out.push(UVP_ARC1.dealWithAntagonist('acordo'));`);
  assert.deepEqual([paid.how, paid.left, paid.berries, paid.label], ['acordo', true, 1000, 'pago para ir embora']);
  const poor = end(`state.meta.berries = 5999; out.push(UVP_ARC1.dealWithAntagonist('acordo'));`);
  assert.deepEqual([poor.out[0].ok, poor.out[0].code, poor.berries, poor.how], [false, 'NO_MONEY', 5999, null]);
});

t('ST-08: quem muda de ilha é seguido por ele, e o confronto só existe onde ele está', () => {
  const r = run(boot(), `
    H.start1('t08'); H.toAntagonist(); UVP_ARC1.dealWithAntagonist('povo'); const home = state.islandCode;
    const other = ALL_ISLANDS.find(i => i.sea === 'East Blue' && i.code !== home && !i.rumorOnly).code; H.go(other); const n0 = H.scene1(); const gone = H.b1(); const refuse = UVP_ARC1.dealWithAntagonist('povo').ok;
    const notes = []; for (let i = 0; i < 3; i++) H.scene1().forEach(n => notes.push(n));
    const ant = H.a1().antagonist; return { gone: [gone.confront, gone.rally, gone.bribe], refuse, notes: n0.concat(notes), at: ant.islandCode === other, rally: ant.rally, back: Boolean(H.b1().rally), npc: state.npcs.find(n => n.id === ant.npcId).islandCode === other };`);
  assert.deepEqual([r.gone, r.refuse, r.at, r.rally, r.back, r.npc], [[null, null, null], false, true, 0, true, true]);
  assert.ok(r.notes.some(n => /atrás do bando/.test(n)));
  clean(r.notes);
});

t('ST-09: quem deixa para lá vê a rival resolver, e o cofre fica com ela; mexer com ele zera a conta', () => {
  const r = run(boot(), `
    H.start1('t09'); H.toAntagonist(); const notes = []; const push = () => H.scene1().forEach(n => notes.push(n));
    for (let i = 0; i < 9; i++) push(); UVP_ARC1.dealWithAntagonist('povo'); for (let i = 0; i < 9; i++) push(); const mid = Boolean(H.a1().milestones.antagonista);
    for (let i = 0; i < 6; i++) push();
    const b = H.b1(); const c = UVP_ARC1.claimTreasure();
    return { mid, how: H.a1().milestones.antagonista && H.a1().milestones.antagonista.how, holder: b.treasure && b.treasure.holder, cap: state.rivalCrew.captainName, claim: c.ok, msg: c.msg, notes };`);
  assert.deepEqual([r.mid, r.how, r.holder, r.claim], [false, 'rival', r.cap, true], r.msg);
  clean(r.notes);
});

t('ST-10: antagonista morto por outra mão, mesmo seguindo o bando, não trava o arco', () => {
  const r = run(boot(), `
    H.start1('t10'); H.toAntagonist(); const ant = H.a1().antagonist; H.go(ALL_ISLANDS.find(i => i.sea === 'East Blue' && i.code !== state.islandCode && !i.rumorOnly).code); H.scene1();
    UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: ant.npcId, killerId: 'MUNDO', causeText: 'teste' }); const notes = H.scene1();
    return { how: H.a1().milestones.antagonista.how, notes, t: Boolean(H.b1().treasure) };`);
  assert.deepEqual([r.how, r.t], ['outro', true]);
  clean(r.notes);
});

t('ST-11: arco 1 fecha longe de casa quando o último marco se cumpre, e o arco 2 abre', () => {
  const r = run(boot(), `
    H.start1('t11'); H.toAntagonist(); H.go('GL-010'); H.scene1(); const a = H.a1(); const st0 = a.status;
    for (let i = 0; i < 4; i++) H.scene1(); for (let i = 0; i < 3; i++) UVP_ARC1.dealWithAntagonist('povo'); UVP_ARC1.claimTreasure();
    for (let k = 0; k < 20 && a.status === 'ativo'; k++) { H.scene1(); const id = H.b1() && H.b1().companionId; if (id) UVP_CREW_ENGINE.recruitCandidate(id, {}); }
    H.scene(); return { st0, st: a.status, miss: UVP_ARC1.status().milestones.filter(m => !m.done).map(m => m.id), cur: H.A().current, seq: Object.keys(H.A().arcs) };`);
  assert.deepEqual([r.st0, r.st, r.miss, r.cur], ['ativo', 'concluido', [], 'arc3']);
  assert.deepEqual(r.seq, ['arc2', 'arc3']);
});

// ---- Etapa 3: tragédia à distância e fora do caminho ----

t('ST-12: quem fica nos Blues recebe um sinal, e depois o mundo anda sem ele', () => {
  const r = run(boot(), `
    H.start('t12'); H.scene(); const O = ARC_TUNING.offPathDays; const start = state.worldDay; const seen = [];
    H.days(O.arc2 / 2); const sign = H.scene(); H.days(3); const again = H.scene();
    H.days(O.arc2 - 5 - (state.worldDay - start)); const before = [H.A().phase, H.A().current]; H.days(5); const far = [H.A().phase, H.A().current, H.A().stage.code !== state.islandCode];
    H.days(5); const a = H.A(); const notes = H.scene();
    return { sign, again, before, far, now: a.phase, siege: a.siege && a.siege.code === state.islandCode, arcs: Object.values(a.arcs).map(x => x.status), notes, crises: UVP_ARCS.beats(5) };`);
  assert.equal(r.sign.filter(n => /farda|paga por notícia/.test(n)).length, 1, r.sign.join(' | '));
  assert.equal(r.again.filter(n => /farda andam|paga por notícia/.test(n)).length, 0);
  assert.deepEqual(r.before, [null, 'arc2']);
  assert.deepEqual(r.far, ['longe', 'arc5', true]);
  assert.deepEqual([r.now, r.siege, r.arcs], ['crise', true, ['concluido', 'concluido', 'concluido', 'ativo']]);
  assert.ok(r.crises.far && r.crises.replace && r.crises.hold);
  clean(r.sign.concat(r.notes));
});

t('ST-13: voltar para casa depois do arco 2 também não para o mundo; voltar ao rumo zera o prazo', () => {
  const r = run(boot(), `
    H.start('t13'); H.scene(); H.go('GL-010'); H.scene(); const home = ALL_ISLANDS.find(i => i.sea === 'East Blue' && !i.rumorOnly).code; const B = ARC_TUNING.offPathDays.back;
    H.go(home); H.days(B - 5); const p1 = H.A().phase; H.go('GL-011'); H.days(1); const off = H.A().offSince; H.go(home); H.days(B - 5); const p2 = H.A().phase; H.days(6);
    return { p1, off, p2, p3: H.A().phase, cur: H.A().current };`);
  assert.deepEqual([r.p1, r.off, r.p2, r.p3, r.cur], [null, null, null, 'longe', 'arc5']);
});

t('ST-14: bando no mar quando a tragédia acontece: o cerco espera o porto, e a tela não conta antes', () => {
  const r = run(boot(), `
    H.start('t14'); H.go('GL-230'); H.scene(); H.go('GL-385'); H.scene(); state.enginesV6.voyage.nav.eternal.push('GL-010'); const v = UVP_VOYAGE_ENGINE.startVoyage('GL-385', 'GL-010');
    H.days(5); const a = H.A(); const sea = { active: Boolean(state.enginesV6.voyage.active), c1: Boolean(a.milestones.C1), phase: a.phase, st: UVP_ARCS.status(), card: renderArcsCard(), line: UVP_ARCS.narratorLine() };
    H.go('GL-010'); H.days(2); return { ok: v.ok, sea, now: a.phase, line: UVP_ARCS.narratorLine(), siege: a.siege && a.siege.code, stage: a.stage.code, obj: UVP_ARCS.status().objective, back: (() => { UVP_ARCS.climax('tirar-civis'); if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id); return H.beats().escape.some(d => d.code === a.stage.code); })(), who: state.npcs.find(n => n.id === a.conspirator.npcId).islandCode };`);
  assert.equal(r.ok, true);
  assert.deepEqual([r.sea.active, r.sea.c1, r.sea.phase], [true, true, 'longe']);
  assert.deepEqual([r.sea.st.phase, r.sea.st.milestones, r.sea.st.proofs, r.sea.st.truth.mysteryId], [null, [], [], null]);
  assert.doesNotMatch(r.sea.card + r.sea.line, /tragédia|longe/);
  assert.deepEqual([r.now, r.siege, r.stage, r.who], ['crise', 'GL-010', 'GL-385', 'GL-010']);
  assert.match(r.line, /nem estava/);
  assert.match(r.obj, /acredita no jornal/);
  assert.equal(r.back, false, 'a fuga não oferece a ilha da tragédia');
  clean([r.line]);
});

t('ST-15: ilha que cai longe do bando cai uma vez só, mesmo com o navio a caminho dela', () => {
  const r = run(boot(), `
    H.start('t15'); H.go('GL-230'); H.scene(); H.go('GL-385'); H.scene(); const a = H.A(); a.typeId = CATASTROPHE_TYPES.find(x => x.destroysIsland).id;
    H.go('GL-390'); H.days(1); const p = a.phase; const v = UVP_VOYAGE_ENGINE.startVoyage('GL-390', 'GL-385'); H.days(6);
    const down = UVP_WORLD_SYNC.isLocationDestroyed(ALL_ISLANDS.find(i => i.code === 'GL-385')); const siege = a.siege && a.siege.code; const off = state.islandCode;
    const c = UVP_ARCS.climax(H.beats().acts[0].id); if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id); const e = UVP_ARCS.escape(H.beats().escape[0].code); H.days(5);
    return { p, v: v.ok, vmsg: v.msg, down, siege: siege === off && off !== 'GL-385', c: c.ok, cm: c.msg, e: e.ok, em: e.msg, end: a.arcs.arc5.status, audit: UVP_WORLD_CODEX.auditReferences().ok };`);
  assert.deepEqual([r.p, r.down, r.siege, r.c, r.e, r.end, r.audit], ['longe', true, true, true, true, 'concluido', true], JSON.stringify(r));
});

t('ST-16: voltar ao palco antes da data retoma a tensão; o preparo feito não se perde', () => {
  const r = run(boot(), `
    H.start('t16'); H.go('GL-230'); H.scene(); H.go('GL-385'); H.scene(); UVP_ARCS.prepare('avisar'); H.go('GL-390'); H.days(1); const p = H.A().phase;
    H.go('GL-385'); H.scene(); const back = [H.A().phase, H.A().far, H.A().prep.length]; for (let i = 0; i < 6 && H.A().phase !== 'crise'; i++) H.scene();
    return { p, back, now: H.A().phase, siege: H.A().siege, saved: H.A().saved };`);
  assert.deepEqual([r.p, r.back, r.now, r.siege], ['longe', ['escalada', false, 1], 'crise', null]);
  assert.ok(r.saved > 0);
});

t('ST-17: capitão sozinho: três convites no máximo, e depois a história segue com o cartaz só dele', () => {
  const r = run(boot(), `
    H.start('t17', { crew: [] }); H.go('GL-230'); H.scene(); H.go('GL-390'); const notes = []; const push = (x) => x.forEach(n => notes.push(n));
    for (let i = 0; i < 40; i++) { state.recruitCandidates = []; push(H.scene()); } const invites = notes.filter(n => /cabe gente no navio/.test(n)).length; const wait = H.A().phase;
    H.days(ARC_TUNING.shortCrewDays + 1); const phase = H.A().phase; for (let i = 0; i < 8 && H.A().phase !== 'crise'; i++) push(H.scene());
    const c = UVP_ARCS.climax('tirar-civis'); const e = UVP_ARCS.escape(H.beats().escape[0].code); H.days(5); const a = H.A();
    return { invites, wait, phase, c: c.ok, prose: c.prose, e: e.ok, msg: c.msg || e.msg, sn: a.supernovas.length, end: a.arcs.arc5.status, log: state.supernovaCrews.find(x => x.player).historyLog[0].text, card: renderArcsCard() + renderWorstGenerationCard(), news: state.morgansNews.filter(n => n.aboutPlayer).map(n => n.headline + ' ' + n.subtitulo).join(' | '), notes };`);
  assert.deepEqual([r.invites, r.wait, r.phase !== null, r.c, r.e, r.sn, r.end], [3, null, true, true, true, 1, 'concluido'], r.msg);
  assert.equal(r.log, 'O Governo publicou o cartaz.');
  assert.doesNotMatch(r.card + r.news + r.prose, /três (?:cartazes|nomes|novatos|capit)/i);
  clean(r.notes.concat(r.prose));
});

// ---- Etapa 4: crise, fuga e convites ----

t('ST-18: ficar calado: a primeira vez espera, a segunda é o ato; ação livre nunca conta', () => {
  const r = run(boot(), `
    H.quiet(); H.start('t18'); H.toCrisis(); const free = [H.free('Procurar o cozinheiro'), H.free('Contar quem falta'), H.free('Olhar o mar')]; const p0 = [H.A().phase, H.A().holds];
    const o = (re) => (x) => re.test(x.id); const a = H.pick(o(/arcos-calar/)); const p1 = [H.A().phase, H.A().act, H.A().holds]; const label = state.currentScene.options.find(o(/arcos-calar/)).label;
    const b = H.pick(o(/arcos-calar/)); const prose = [a, b].flatMap(x => x.scene.paragraphs.filter(p => p.speaker === 'Narrador').map(p => p.text.replace(/"[^"]*"/g, '')));
    if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id);
    return { free, p0, p1, label, ok: [a.ok, b.ok], act: H.A().act, phase: H.A().phase, nick: H.A().nickname, c3: Boolean(H.A().milestones.C3), late: UVP_ARCS.holdStill().ok, prose };`);
  assert.deepEqual([r.free, r.p0], [[true, true, true], ['crise', 0]]);
  assert.deepEqual([r.ok, r.p1], [[true, true], ['crise', null, 1]]);
  assert.match(r.label, /de pé/);
  assert.deepEqual([r.act, r.phase, r.c3, r.late], ['silencio', 'fuga', true, false]);
  assert.ok(r.nick);
  clean(r.prose);
});

t('ST-19: esconder-se até três vezes poupa casco e passa um dia; depois a opção some', () => {
  const go = (n) => run(boot(), `
    H.start('t19', { crew: ['combatente'] }); H.join('navegador', 1); H.toCrisis(); UVP_ARCS.climax('tirar-civis'); if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id);
    const prose = []; const early = Boolean(H.beats().hide); for (let i = 0; i < ${n}; i++) { const r = UVP_ARCS.hide(); if (r.ok) prose.push(r.prose); } const left = Boolean(H.beats().hide); const e = UVP_ARCS.escape(H.beats().escape[0].code);
    return { early, left, prose, e: e.ok, msg: e.msg, wear: H.A().escape.wear, storm: H.A().escape.storm, hours: ARC1_RULES.hoursByAction.arc_hide };`);
  const a = go(0);
  const b = go(4);
  assert.deepEqual([a.early, a.left, a.e], [true, true, true], a.msg);
  assert.deepEqual([b.left, b.prose.length, b.e, b.hours], [false, 3, true, 24], b.msg);
  assert.equal(a.wear > b.wear, true, a.wear + ' > ' + b.wear);
  clean(b.prose);
});

t('ST-20: quem fica muito na mesma ilha recebe menos convites de viagem', () => {
  const r = run(boot(), `
    H.start('t20'); H.scene(); const hints = [];
    for (let i = 0; i < 24; i++) { H.scene(); hints.push(H.beats().voyage ? 1 : 0); }
    return { early: hints.slice(0, 6), late: hints.slice(12), phase: H.A().phase };`);
  const sum = (l) => l.reduce((x, y) => x + y, 0);
  assert.ok(sum(r.late) <= 2 && sum(r.late) < sum(r.early) + 2, JSON.stringify(r));
  assert.ok(sum(r.early) >= 2, JSON.stringify(r));
});

// ---- Etapa 5: cenas, telas, saves e transações ----

t('ST-21: as opções novas aparecem na cena e o cerco longe tem cena e cartão próprios', () => {
  const r = run(boot(), `
    H.quiet(); H.start1('t21', []); H.toAntagonist(); state.meta.berries = 9000; H.free('Olhar o cais'); const o1 = state.currentScene.options.map(o => o.id.replace(/^opt-\\d+-/, '')); const types = state.currentScene.options.map(o => (o.engineAction || {}).type);
    const p = H.pick(x => /arc-porto/.test(x.id)); const rally = H.a1().antagonist.rally;
    H.a1().status = 'concluido'; ['combatente', 'medico'].forEach((c, i) => H.join(c, i)); H.go('GL-230'); H.scene(); H.go('GL-385'); H.scene(); H.go('GL-390'); H.days(5); H.free('Ler o jornal');
    const s = state.currentScene; return { o1, types, ok: p.ok, rally, phase: H.A().phase, title: s.title, ids: s.options.map(o => o.id), texts: s.options.flatMap(o => [o.label, o.rumo, o.risco, o.preco, o.outcome]), card: renderArcsCard(), prose: s.paragraphs.filter(x => x.speaker === 'Narrador').map(x => x.text.replace(/"[^"]*"/g, '')) };`);
  ['arc-porto', 'arc-acordo'].forEach(id => assert.ok(r.o1.includes(id), id + ' em ' + r.o1.join()));
  assert.ok(r.types.includes('arc_antagonist'));
  assert.deepEqual([r.ok, r.rally, r.phase], [true, 1, 'crise']);
  assert.ok(r.ids.every(id => /-arcos-/.test(id)) && r.ids.some(id => /arcos-calar/.test(id)));
  assert.match(String(r.title) + r.card, /jornal/i);
  assert.match(r.card, /Fama do bando/);
  clean(r.texts.concat(r.prose));
});

t('ST-22: save antigo no meio da história abre igual, e o prazo começa no dia em que ele abre', () => {
  const NEW = `['siege','far','farDay','pathId','holds','hidden','shortSince','offSince','offSign','invites','harbor'].forEach(k => delete H.A()[k]);`;
  const crisis = run(boot(), `
    H.start('t22'); H.toCrisis(); ${NEW} H.scene(); const card = renderArcsCard(); const h = UVP_ARCS.holdStill(); const c = UVP_ARCS.climax('tirar-civis'); if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id);
    const hide = UVP_ARCS.hide(); const e = UVP_ARCS.escape(H.beats().escape[0].code); H.days(5); return { ok: [h.ok, c.ok, hide.ok, e.ok], end: H.A().arcs.arc5.status, card: /undefined|NaN/.test(card), wear: H.A().escape.wear };`);
  assert.deepEqual([crisis.ok, crisis.end, crisis.card, Number.isFinite(crisis.wear)], [[true, true, true, true], 'concluido', false, true]);
  const old = run(boot(), `
    H.start('t22b'); H.scene(); H.days(100); ${NEW} H.A().arcs.arc2.startedDay -= 300; H.days(2); const p = H.A().phase; H.days(50); const q = H.A().phase; H.days(75); return { p, q, z: H.A().phase };`);
  assert.deepEqual([old.p, old.q], [null, null]);
  assert.ok(['longe', 'crise'].includes(old.z), String(old.z));
  const esc = run(boot(), `H.start('t22c'); H.go('GL-230'); H.scene(); H.go('GL-385'); H.scene(); H.scene(); ${NEW} for (let i = 0; i < 6 && H.A().phase !== 'crise'; i++) H.scene(); return H.A().phase;`);
  assert.equal(esc, 'crise');
});

t('ST-23: toda escrita nova passa por transação', () => {
  const sb = boot();
  vm.runInContext(`H.start1('t23'); H.toAntagonist(); state.meta.berries = 9000;`, sb);
  const guard = installTxWriteGuard(vm, sb, { ignore: [/^state\._uvpTxVersion$/, /^state\.txInfra(\.|$)/, /^state\.rulesAuditLog(\.|$)/, /^state\.timeControl(\.|$)/, /^state\.meta\.sceneNumber$/] });
  const leaks = [];
  const step = (name, code) => { guard.reset(); const v = vm.runInContext(code, sb); const w = guard.writes(); if (w.length) leaks.push(name + ': ' + summarizeWrites(w).slice(0, 4).join(' | ')); return v; };
  const inTx = (code) => vm.runInContext(`UVP_TRANSACTION_ENGINE.run({ name: 'teste: preparo', engines: ['TEST'], execute: () => { ${code}; return { ok: true }; } })`, sb);
  step('porto', `UVP_ARC1.dealWithAntagonist('povo')`);
  step('acordo', `UVP_ARC1.dealWithAntagonist('acordo')`);
  inTx(`state.enginesV6.arc1.status = 'concluido'; H.join('combatente', 0); H.join('medico', 1); H.go('GL-230')`);
  step('cena', `H.scene()`);
  inTx(`H.go('GL-385')`);
  step('chegada', `H.scene()`);
  inTx(`H.go('GL-390')`);
  step('longe', `H.days(5)`);
  step('leitura', `UVP_ARCS.beats(4); UVP_ARCS.status(); UVP_ARCS.narratorLine()`);
  step('calar', `UVP_ARCS.holdStill()`);
  step('ato', `UVP_ARCS.holdStill()`);
  step('terceiro', `H.beats().third && UVP_ARCS.chooseThird(H.beats().third[0].id)`);
  step('esconder', `UVP_ARCS.hide()`);
  assert.equal(vm.runInContext(`H.A().hidden`, sb), 1);
  guard.uninstall();
  assert.deepEqual(leaks, []);
});

console.log(`\n=== ARCOS SEM TRILHO: ${passed}/${total} PASSARAM ===`);
process.exit(passed === total ? 0 : 1);
