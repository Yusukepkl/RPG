#!/usr/bin/env node
// Pacote A5: arcos 2 a 5, catástrofe e Supernovas (docs/lore/codex/mundo/arcos-2-a-5-e-a-catastrofe.md).
// COD: códex e mistérios criados na partida. ARCS: diretor dos arcos (UVP_ARCS, módulo 11).
// A5_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { installTxWriteGuard, summarizeWrites } from './lib/tx-write-guard.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.A5_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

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
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e);
  }
}

t('COD-01: sem entradas da partida, o códex continua como antes', () => {
  const r = run(boot(), `(() => {
    const C = UVP_WORLD_CODEX;
    const a = C.getAudit ? C.getAudit() : C.auditReferences();
    C.search({}); const b0 = C.getCacheStats().buildCount;
    for (let i = 0; i < 50; i++) C.search({ q: 'a' });
    return { a, dyn: C.listDynamic().length, grew: C.getCacheStats().buildCount - b0, total: UVP_EXPANSAO_COLOSSAL.entityTotal };
  })()`);
  assert.equal(r.a.ok, true);
  assert.equal(r.a.dynamicEntries, 0);
  assert.equal(r.a.totalEntries, r.total);
  assert.equal(r.dyn, 0);
  assert.equal(r.grew, 0);
});

t('COD-02: entrada nova ganha id da camada, atualiza sem duplicar e recusa dado inválido', () => {
  const r = run(boot(), `(() => {
    const C = UVP_WORLD_CODEX;
    const n1 = C.writeDynamic({ kind: 'NPC', name: 'Comissário de Teste', summary: 'Assina ordens de carga.' }, { discover: 'rumor' });
    const n2 = C.writeDynamic({ kind: 'NPC', name: 'Outra Pessoa', summary: 'x' });
    const arc = C.writeDynamic({ kind: 'ARC', id: 'ARC-002', name: 'As águas de casa', summary: 'Começo.', links: [n1.id] });
    const up = C.writeDynamic({ kind: 'NPC', id: n1.id, summary: 'Agora manda no porto.' });
    const bad = [
      C.writeDynamic({ kind: 'XYZ', name: 'a' }), C.writeDynamic({ kind: 'NPC' }),
      C.writeDynamic({ kind: 'NPC', id: 'NPC-D099', name: 'fantasma' }), C.writeDynamic({ kind: 'ARC', name: 'sem id' }), C.writeDynamic(null)
    ].map(x => x.ok);
    const b0 = C.getCacheStats().buildCount;
    const e = C.getEntry('NPC-D001');
    for (let i = 0; i < 30; i++) C.getEntry('ARC-002');
    return { n1, n2, arc, up, bad, e, rel: C.getRelated('NPC-D001'), audit: C.auditReferences(), grew: C.getCacheStats().buildCount - b0,
      found: C.search({ q: 'comissário' }).map(x => x.id), list: C.listDynamic().length };
  })()`);
  assert.equal(r.n1.id, 'NPC-D001');
  assert.equal(r.n2.id, 'NPC-D002');
  assert.equal(r.arc.id, 'ARC-002');
  assert.equal(r.up.created, false);
  assert.deepEqual(r.bad, [false, false, false, false, false]);
  assert.equal(r.e.name, 'Comissário de Teste');
  assert.equal(r.e.summary, 'Agora manda no porto.');
  assert.equal(r.e.discoveryStatus, 'rumor');
  assert.deepEqual(r.rel.reverse, ['ARC-002']);
  assert.deepEqual(r.found, ['NPC-D001']);
  assert.equal(r.list, 3);
  assert.equal(r.audit.ok, true);
  assert.equal(r.audit.dynamicEntries, 3);
  assert.ok(r.grew <= 1, 'índice refeito no máximo uma vez: ' + r.grew);
});

t('COD-03: a verdade só aparece na Mesa do Mestre, e a auditoria acusa vazamento', () => {
  const r = run(boot(), `(() => {
    const C = UVP_WORLD_CODEX;
    const truth = 'Foi o comissário quem mandou abrir as comportas.';
    const w = C.writeDynamic({ kind: 'EVT', name: 'A cheia', summary: 'Ninguém sabe a causa.', authorTruth: truth });
    const pub = JSON.stringify([C.getEntry(w.id), C.search({ q: 'cheia' }), C.listDynamic()]);
    const noFlag = C.getEntry(w.id, 'MESA_MESTRE').authorTruth || null;
    UVP_EXPANSAO_COLOSSAL.ensureExpansaoState().gmRevealTruth = true;
    const gm = C.getEntry(w.id, 'MESA_MESTRE').authorTruth || null;
    const ok1 = C.auditReferences().ok;
    C.writeDynamic({ kind: 'NPC', name: 'Fofoca', summary: 'Dizem: ' + truth });
    const a2 = C.auditReferences();
    return { leak: pub.includes('comportas'), noFlag, gm, ok1, ok2: a2.ok, leaks: a2.spoilerLeaks, truth };
  })()`);
  assert.equal(r.leak, false);
  assert.equal(r.noFlag, null);
  assert.equal(r.gm, r.truth);
  assert.equal(r.ok1, true);
  assert.equal(r.ok2, false);
  assert.equal(r.leaks.length, 1);
});

t('COD-04: transação revertida e ida e volta do save mantêm a camada certa', () => {
  const r = run(boot(), `(() => {
    const C = UVP_WORLD_CODEX;
    C.writeDynamic({ kind: 'EVT', name: 'Primeiro', summary: 'a' }, { discover: 'rumor' });
    const tx = UVP_TRANSACTION_ENGINE.run({ name: 'falha', engines: ['UVP_WORLD_CODEX'], execute: () => { C.writeDynamic({ kind: 'EVT', name: 'Segundo', summary: 'b' }); C.listDynamic(); throw new Error('de propósito'); } });
    const afterFail = C.listDynamic().map(e => e.name);
    const next = C.writeDynamic({ kind: 'EVT', name: 'Terceiro', summary: 'c' });
    saveState();
    const L = loadState();
    return { txOk: tx.ok, afterFail, next: next.id, saved: L.codexDynamic.entries.map(e => e.id + ':' + e.name) };
  })()`);
  assert.equal(r.txOk, false);
  assert.deepEqual(r.afterFail, ['Primeiro']);
  assert.equal(r.next, 'EVT-D002');
  assert.deepEqual(r.saved, ['EVT-D001:Primeiro', 'EVT-D002:Terceiro']);
});

t('COD-05: mistério da partida vai da pergunta à prova; o do banco segue sem revelar a verdade', () => {
  const r = run(boot(), `(() => {
    const M = UVP_MYSTERY_ENGINE; const C = UVP_WORLD_CODEX;
    const truth = 'O comissário vendeu as peças e culpou o bando.';
    const o = M.openMystery({ question: 'Quem quebrou o dique?', publicKnowledge: 'O jornal culpa o bando.', authorTruth: truth });
    const id = o.mysId;
    const first = M.listPublicMysteries()[0].id;
    const early = M.confirmMystery(id).ok;
    M.collectClue(id, 'Uma nota de venda', 'Doca');
    M.collectClue(id, 'Um selo trocado', 'Arquivo');
    const cross = M.crossReference(id).ok;
    const before = JSON.stringify([M.getPublicMysteryView(id), C.getEntry(id)]).includes('vendeu');
    const conf = M.confirmMystery(id);
    M.collectClue(id, 'Mais um papel', 'Mar'); M.crossReference(id);
    const view = M.getPublicMysteryView(id);
    const bank = UVP_WORLD_CODEX.search({ kind: 'MYS' }).find(e => !e.dynamic).id;
    M.collectClue(bank, 'Pista A', 'Rua');
    return { id, first, early, cross, before, conf: conf.ok, status: view.status, truth: view.revealedTruth, entry: C.getEntry(id), expected: truth,
      bankStatus: C.getEntry(bank).discoveryStatus, bankConfirm: M.confirmMystery(bank).ok, bankTruth: M.getPublicMysteryView(bank).revealedTruth, empty: M.openMystery({ question: 'x' }).ok };
  })()`);
  assert.equal(r.id, 'MYS-D001');
  assert.equal(r.first, 'MYS-D001');
  assert.equal(r.early, false);
  assert.equal(r.cross, true);
  assert.equal(r.before, false);
  assert.equal(r.conf, true);
  assert.equal(r.status, 'Confirmado');
  assert.equal(r.truth, r.expected);
  assert.equal(r.entry.discoveryStatus, 'confirmed');
  assert.equal(r.entry.revealedTruth, r.expected);
  assert.equal(r.bankStatus, 'rumor');
  assert.equal(r.bankConfirm, false);
  assert.equal(r.bankTruth, null);
  assert.equal(r.empty, false);
});

t('COD-06: cartaz do bando aparece no códex sem cópia e a entrada da partida abre na tela', () => {
  const r = run(boot(), `(() => {
    const L = state.enginesV6.living;
    L.posters = { 'crew:capitao': { id: 'BNT-001', nomeImpresso: 'Fulana', alcunha: 'a Maré', valor: 5000000, mar: 'Mar do Leste', diaEmissao: 3, crime: 'Enfrentou uma patrulha.', retrato: '' } };
    const C = UVP_WORLD_CODEX;
    const e = C.getEntry('BNT-001');
    L.posters['crew:capitao'].valor = 9000000;
    const e2 = C.getEntry('BNT-001');
    const w = C.writeDynamic({ kind: 'EVT', name: 'O dique', summary: 'Rompeu à noite.', links: ['BNT-001'] }, { discover: 'rumor' });
    UVP_EXPANSAO_COLOSSAL.openEntityModal(w.id);
    return { name: e.name, s1: e.summary, s2: e2.summary, copied: JSON.stringify(state.codexDynamic).includes('Procurado'), audit: C.auditReferences() };
  })()`);
  assert.match(r.name, /Fulana/);
  assert.match(r.s1, /5\.000\.000/);
  assert.match(r.s2, /9\.000\.000/);
  assert.equal(r.copied, false);
  assert.equal(r.audit.ok, true);
});

/** Partida com o arco 1 fechado e os atalhos do motorista (window.H). */
function bootArcs() {
  const sb = boot();
  vm.runInContext(ARCS_DRIVER, sb);
  return sb;
}
/** Prosa do narrador: sem número, código nem palavra de sistema (mesma regra de test-arc1). */
const FORBIDDEN = /\d|%|\b(?:NPC|CHAR|EVT|MYS|LOC|ORG|TEC|ANT|PROC|ARC|GL)-\w|\bcena\b|\barco\b|\bmotor\b|\bnível\b|\brank\b|\bestágio\b|\bHP\b|\bXP\b|multiverso|\[|\{|undefined|null/i;
/** Do ato à fuga pelas opções: escolhe o terceiro se houver empate e zarpa para o primeiro porto. */
const FLEE = `(actId) => {
  const c = UVP_ARCS.climax(actId);
  if (!c.ok) return { c };
  let b = H.beats(); let t3 = null;
  if (b.third) { t3 = UVP_ARCS.chooseThird(b.third[0].id); b = H.beats(); }
  const e = UVP_ARCS.escape(b.escape[0].code);
  return { c, t3, e: { ok: e.ok, msg: e.msg, prose: e.prose } };
}`;

t('ARCS-01: antes do fim do arco 1 o diretor não existe; depois, abre o arco 2 e o códex mostra', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t01'); state.enginesV6.arc1.status = 'ativo';
    const before = [H.scene().length, Boolean(H.A()), UVP_ARCS.status(), UVP_ARCS.beats(3)];
    state.enginesV6.arc1.status = 'concluido'; H.scene();
    return { before, cur: H.A().current, codex: UVP_WORLD_CODEX.getEntry('ARC-002'), obj: state.meta.objective, audit: UVP_WORLD_CODEX.auditReferences().ok };
  })()`);
  assert.deepEqual(r.before, [0, false, null, null]);
  assert.equal(r.cur, 'arc2');
  assert.equal(r.codex.name, 'Bandeira própria');
  assert.equal(r.audit, true);
  assert.match(r.obj, /Grande Linha/);
});

t('ARCS-02: arcos fecham pelo mapa e pelo calendário, em ordem', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t02'); H.scene(); const seq = [H.A().current];
    H.go('GL-010'); H.scene(); seq.push(H.A().current);
    H.go('GL-150'); H.scene(); seq.push(H.A().current);
    H.go('GL-201'); H.scene(); seq.push(H.A().current);
    return { seq, done: Object.values(H.A().arcs).map(x => x.status) };
  })()`);
  assert.deepEqual(r.seq, ['arc2', 'arc3', 'arc3', 'arc4']);
  assert.deepEqual(r.done, ['concluido', 'concluido', 'ativo']);
  const days = run(bootArcs(), `(() => { H.start('t02b'); H.scene(); H.go('GL-010'); H.scene(); H.days(39); const a = H.A().current; H.days(1); return [a, H.A().current]; })()`);
  assert.deepEqual(days, ['arc3', 'arc4'], 'quarenta dias no começo do Paraíso também viram o arco');
});

t('ARCS-03: save antigo já na passagem abre tudo em ordem, com escrita derivada', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t03'); H.go(islandsOfRegion('Grande Linha').find(i => isPassageIsland(i) && !clashesWithStrawHat(i.code, state.worldDay, state.meta.campaignSeed)).code);
    const v0 = state._uvpTxVersion; delete state.enginesV6.arcs; const s = UVP_ARCS.status();
    return { cur: s.current, phase: s.phase, arcs: s.arcs.map(x => x.id + ':' + x.status), same: state._uvpTxVersion === v0, consp: Boolean(H.A().conspirator), type: Boolean(H.A().typeId) };
  })()`);
  assert.equal(r.cur, 'arc5');
  assert.equal(r.phase, 'chegada');
  assert.deepEqual(r.arcs, ['arc2:concluido', 'arc3:concluido', 'arc4:concluido', 'arc5:ativo']);
  assert.equal(r.consp && r.type, true);
});

t('ARCS-04: sementes S2-a a S4-b, uma por vez, com intervalo', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t04'); const seen = []; const step = (n) => { for (let i = 0; i < n; i++) { H.scene(); seen.push(Object.keys(H.A().seeds).length); } };
    step(4); H.go('GL-010'); step(6); H.go('GL-230'); step(6);
    const jumps = seen.slice(1).map((x, i) => x - seen[i]);
    return { seeds: Object.keys(H.A().seeds), jumps, stage: H.A().stage, role: state.npcs.find(n => n.id === H.A().conspirator.npcId).role, ladder: H.A().conspirator.ladder,
      news: state.morgansNews.filter(n => /marinha-comando|festival-torneio|supernova/.test(n.tipo)).map(n => n.tipo) };
  })()`);
  ['S2-a', 'S3-a', 'S3-b', 'S4-a', 'S4-b'].forEach(s => assert.ok(r.seeds.includes(s), s));
  assert.ok(r.jumps.every(j => j <= 1), 'uma semente por cena: ' + r.jumps);
  assert.ok(r.jumps.every((j, i) => !(j && r.jumps[i + 1])), 'nunca em cenas seguidas: ' + r.jumps);
  assert.equal(r.role, r.ladder[1], 'a promoção muda o cargo da pessoa');
  assert.ok(r.news.includes('marinha-comando') && r.news.includes('festival-torneio'));
});

t('ARCS-05: arcos livres nunca trocam as opções nem travam a viagem', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t05'); const out = [];
    ['EB-001', 'GL-010', 'GL-230'].forEach(c => { if (c !== 'EB-001') H.go(c); for (let i = 0; i < 4; i++) { H.scene(); out.push(H.beats().replace); } });
    const v = UVP_VOYAGE_ENGINE.startVoyage(state.islandCode, 'GL-240');
    return { out, sail: v.ok, msg: v.msg, back: H.A().current };
  })()`);
  assert.ok(r.out.every(x => x === false));
  assert.equal(r.sail, true, r.msg);
});

t('ARCS-06: contrato é escolha: recusar não pune, aceitar paga só na entrega certa', () => {
  const setup = `H.start('t06'); H.scene(); H.scene(); H.scene(); H.go('GL-010'); for (let i = 0; i < 4 && !H.beats().contractOffer; i++) H.scene();`;
  const r = run(bootArcs(), `(() => {
    ${setup}
    const b0 = state.meta.berries, rep0 = JSON.stringify(state.enginesV6.living.playerRep);
    const early = UVP_ARCS.contract('entregar'); const ac = UVP_ARCS.contract('aceitar'); const again = UVP_ARCS.contract('aceitar');
    const quest = state.quests.filter(q => q.id === H.A().contract.id && q.status === 'ativa').length;
    const wrong = UVP_ARCS.contract('entregar'); H.go(H.A().contract.toCode); H.scene();
    const offer = Boolean(H.beats().contractDeliver); const d = UVP_ARCS.contract('entregar'); const twice = UVP_ARCS.contract('entregar');
    return { early: early.ok, ac: ac.ok, again: again.ok, quest, wrong: wrong.ok, offer, d, twice: twice.ok, gain: state.meta.berries - b0, rep: rep0 === JSON.stringify(state.enginesV6.living.playerRep), done: state.quests.find(q => q.id === H.A().contract.id).status };
  })()`);
  assert.deepEqual([r.early, r.ac, r.again, r.quest, r.wrong, r.offer, r.d.ok, r.twice], [false, true, false, 1, false, true, true, false]);
  assert.equal(r.gain, r.d.payout);
  assert.ok(r.gain > 0 && r.rep);
  assert.equal(r.done, 'concluída');
  const no = run(bootArcs(), `(() => { ${setup} const q0 = state.quests.length; const x = UVP_ARCS.contract('recusar'); return { ok: x.ok, status: H.A().contract.status, q: state.quests.length - q0, offer: Boolean(H.beats().contractOffer) }; })()`);
  assert.deepEqual(no, { ok: true, status: 'recusado', q: 0, offer: false });
});

t('ARCS-07: feito público é de quem fez, e o choque com a Marinha vira fato para o conspirador', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t07'); H.scene(); const id = state.crew[0].id;
    UVP_LIVING_WORLD.recordDeed({ kind: 'vitoria-marinha', oficial: 'o tenente', memberId: id });
    UVP_LIVING_WORLD.recordDeed({ kind: 'briga', key: 'x' });
    UVP_LIVING_WORLD.recordDeed({ kind: 'salvamento' });
    const s = UVP_LIVING_WORLD.recordDeed({ kind: 'briga', key: 'y', witnessed: false });
    let ok = 0; for (let i = 0; i < 12; i++) { state.meta.sceneNumber += 1; UVP_WORLD_SIM.advanceDays(1, 't'); const m = UVP_ARCS.memberDeed(id); if (m.ok && m.success) ok += 1; }
    return { feats: H.A().feats, id, ok, seeds: Object.keys(H.A().seeds), facts: H.A().facts.map(f => f.kind + '|' + Boolean(f.causeId)), truth: state.enginesV6.living.deeds.filter(d => d.kind === 'feito-tripulante').map(d => d.verdade)[0] };
  })()`);
  assert.equal(r.feats.PLAYER, 1, 'salvamento e ato escondido não contam');
  assert.ok(r.ok > 0);
  assert.equal(r.feats[r.id], 1 + r.ok);
  assert.ok(r.seeds.includes('S2-b'));
  assert.ok(r.facts.includes('choque|true'));
  assert.match(r.truth, /^Bia Corda, do bando/);
});

t('ARCS-08: nenhum cartaz do bando passa do limiar antes do arco 5', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t08'); H.go('GL-230'); H.scene(); const id = state.crew[0].id;
    for (let i = 0; i < 40; i++) { UVP_LIVING_WORLD.recordDeed({ kind: 'base-atacada', rank: 'S', memberId: id, key: 'k' + i }); H.days(1); if (H.A().current === 'arc5') break; }
    return Object.values(state.enginesV6.living.posters).map(p => [p.alvo, p.valor]);
  })()`);
  assert.equal(r.length, 2);
  r.forEach(([alvo, v]) => assert.ok(v <= 99000000 && v > 50000000, alvo + ' ' + v));
});

t('ARCS-09: bandos jovens convergem com o cartaz da lore, um por dia, sem contar o do capitão', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t09'); H.go('GL-230'); H.scene(); const c0 = H.A().converged.length; H.days(1); const c1 = H.A().converged.length; H.days(12);
    return { c0, c1, all: H.A().converged.length, low: state.supernovaCrews.filter(c => c.supernovas[0].bounty < SUPERNOVA_CREW_LORE[c.id].bounties[c.supernovas[0].name][1]).length, regions: state.supernovaCrews.map(c => c.region) };
  })()`);
  assert.equal(r.c0, 1);
  assert.equal(r.c1, 2);
  assert.equal(r.all, 10);
  assert.equal(r.low, 0);
  assert.ok(r.regions.every(x => !/East|West|North|South/.test(String(x))));
});

t('ARCS-10: duzentas sementes: palco nunca é o do marco 15, tipo varia e pesa pela história, tudo repete', () => {
  const r = run(boot(), `(() => {
    const none = {}, hist = {}; let clash = 0, bad = 0, diff = 0; const stages = new Set(); const all = Object.fromEntries(CATASTROPHE_TYPES.map(t => [t.id, 0]));
    for (let i = 0; i < 200; i++) {
      const s = 'varre-' + i; const st = pickPassageStage(s); stages.add(st.code); if (!isPassageIsland(st)) bad++;
      if (strawHatSchedule(s).some(m => m.n === 15 && m.code === st.code)) clash++;
      const a = generateCatastrophe(s, {}).id, b = generateCatastrophe(s, { soltou: true, choque: true }).id;
      if (a !== generateCatastrophe(s, {}).id || st.code !== pickPassageStage(s).code) diff++;
      none[a] = (none[a] || 0) + 1; hist[b] = (hist[b] || 0) + 1;
    }
    return { none, hist, clash, bad, diff, stages: stages.size };
  })()`);
  assert.deepEqual([r.clash, r.bad, r.diff], [0, 0, 0]);
  assert.equal(Object.keys(r.none).length, 6, 'os seis tipos saem');
  assert.ok(Object.values(r.none).every(n => n >= 10), JSON.stringify(r.none));
  assert.ok(r.hist['prisao-aberta'] > r.none['prisao-aberta'] * 1.5, 'soltar presos puxa a prisão aberta');
  assert.ok(r.stages >= 10);
});

t('ARCS-11: mesma semente, mesma catástrofe (tipo, lugar, conspirador e provas)', () => {
  const play = (seed) => run(bootArcs(), `(() => { H.start('${seed}'); H.toCrisis(); const a = H.A(); return [a.typeId, a.stage, a.conspirator.name, a.conspirator.motiveId, a.proofs, a.victims, a.saved]; })()`);
  const a = play('igual');
  assert.deepEqual(a, play('igual'));
  assert.notDeepEqual(a, play('outra'));
});

t('ARCS-12: provas saem de fatos reais com causa no grafo, mesmo com jogador pacífico', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t12'); H.toCrisis({ contract: false }); const a = H.A(); const g = state.txInfra.causalityGraph.nodes;
    return { proofs: a.proofs.map(p => ({ k: p.kind, fact: a.facts.some(f => f.id === p.factId && f.text === p.truth), node: Boolean(g[p.causeId]), child: Object.values(g).some(n => n.type === 'FORGED_EVIDENCE' && n.parentId === p.causeId) })), visited: state.visitedIslands.map(v => v.name), truth: a.proofs.map(p => p.truth) };
  })()`);
  assert.equal(r.proofs.length, 2);
  r.proofs.forEach(p => assert.deepEqual([p.k, p.fact, p.node, p.child], ['chegada', true, true, true]));
  r.truth.forEach(x => assert.ok(r.visited.some(v => x.includes(v)), x));
});

t('ARCS-13: gatilho atrasado: Novo Mundo, Ilha dos Homens-Peixe e noventa dias, só passando dias', () => {
  const late = (code) => run(bootArcs(), `(() => { H.start('t13'); H.go('${code}'); H.days(1); const p = H.A().phase; H.days(3); return [H.A().current, p, H.A().phase, H.A().arcs.arc5.late, H.A().stage.code]; })()`);
  assert.deepEqual(late('NM-003'), ['arc5', 'chegada', 'crise', true, 'NM-003']);
  assert.deepEqual(late('HP-001'), ['arc5', 'chegada', 'crise', true, 'HP-001']);
  const r = run(bootArcs(), `(() => { H.start('t13b'); H.go('GL-230'); H.days(1); H.days(89); const a = H.A().current; H.days(6); return [a, H.A().current, H.A().phase, H.A().stage.code]; })()`);
  assert.deepEqual(r, ['arc4', 'arc5', 'crise', 'GL-230']);
});

t('ARCS-14: bando de menos de três espera sem convite por piedade; um feito novo chama gente e nada trava', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t14', { crew: ['combatente'] }); H.go('GL-230'); H.scene(); H.go('GL-390'); const notes = [];
    for (let i = 0; i < 4; i++) H.scene().forEach(n => notes.push(n));
    const wait = [H.A().current, H.A().arcs.arc5.status, H.A().phase, H.beats().replace, state.recruitCandidates.length]; const quiet = notes.some(n => /cabe gente no navio/.test(n));
    UVP_LIVING_WORLD.ensure(); state.enginesV6.living.posters['BNT-900'] = { id: 'BNT-900', alvo: 'crew:capitao', nomeImpresso: 'Rui Maré', alcunha: null, valor: 3000000, valorAntigo: null, condicao: 'vivo-ou-morto', estado: 'ativo', erro: null, rank: 'C', mar: 'Mar do Leste', bando: '', diaEmissao: 1, diaAtualizado: 1, retrato: null }; UVP_LIVING_WORLD.recordDeed({ kind: 'briga', key: 'fama' });
    for (let i = 0; i < 6 && !state.recruitCandidates.length; i++) { H.days(1); H.scene().forEach(n => notes.push(n)); }
    const cand = state.recruitCandidates[0]; const j = cand ? UVP_CREW_ENGINE.recruitCandidate(cand.id, {}) : { ok: false, msg: 'sem candidato' }; H.scene();
    return { wait, quiet, j: j.ok, msg: j.msg, phase: H.A().phase, notes };
  })()`);
  assert.deepEqual(r.wait, ['arc5', 'esperando', null, false, 0]);
  assert.equal(r.quiet, false);
  assert.equal(r.j, true, r.msg);
  assert.equal(r.phase, 'chegada');
  assert.ok(r.notes.some(n => /cabe gente no navio/.test(n)));
});

t('ARCS-15: sair antes da crise não leva a tragédia junto; o cerco alcança o bando pelo jornal', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t15'); H.go('GL-230'); H.scene(); H.go('GL-385'); H.scene(); const type = H.A().typeId; const p0 = H.A().phase;
    const v = UVP_VOYAGE_ENGINE.startVoyage('GL-385', 'GL-390'); const mid = [H.A().phase, H.A().arcs.arc5.status]; H.days(1); const sea = [H.A().phase, H.A().milestones.C1 || null];
    H.go('GL-390'); H.days(ARC_TUNING.farDelayDays); const c1 = Boolean(H.A().milestones.C1); H.days(1);
    return { p0, sail: v.ok, msg: v.msg, mid, sea, c1, now: H.A().phase, st: H.A().stage.code, siege: (H.A().siege || {}).code, same: H.A().typeId === type };
  })()`);
  assert.equal(r.sail, true, r.msg);
  assert.deepEqual([r.p0, r.mid, r.sea, r.c1], ['chegada', ['longe', 'ativo'], ['longe', null], true]);
  assert.deepEqual([r.now, r.st, r.siege, r.same], ['crise', 'GL-385', 'GL-390', true]);
});

t('ARCS-16: a catástrofe não cai na ilha do marco 15 naqueles dias', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t16'); const m = strawHatSchedule(state.meta.campaignSeed).find(x => x.n === 15);
    // O arco 1 só termina no dia do marco: assim nenhum prazo de fora do caminho corre antes.
    const a1 = state.enginesV6.arc1; a1.status = 'ativo'; H.days(m.day - state.worldDay); a1.status = 'concluido'; H.go(m.code); H.scene(); H.scene(); const near = [state.worldDay === m.day, isPassageIsland(islandByRef(m.code)), H.A().phase];
    H.days(ARC_TUNING.strawHatGuardDays); const edge = H.A().phase; H.days(1); return { near, edge, after: H.A().phase, region: m.region };
    function islandByRef(c) { return ALL_ISLANDS.find(i => i.code === c); }
  })()`);
  assert.equal(r.near[0], true);
  assert.equal(r.near[2], null, 'nada começa no dia do marco');
  assert.equal(r.edge, null);
  if (r.near[1] || r.region === 'Novo Mundo') assert.equal(r.after, 'chegada', 'passada a janela, o lugar volta a servir');
});

t('ARCS-17: crise fecha C1, C2 e C8; o códex mostra a versão oficial e guarda a verdade', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t17'); const notes = H.toCrisis({ prep: ['avisar', 'vigiar'] }); const a = H.A(); const C = UVP_WORLD_CODEX;
    const news = state.morgansNews.find(n => n.tipo === 'catastrofe-culpa');
    const dyn = C.listDynamic(); const pub = JSON.stringify([dyn, C.search({ q: a.stage.name }), UVP_ARCS.status(), UVP_ARCS.narratorLine(), C.getEntry(a.mysteryId), C.getEntry(a.conspirator.entryId)]);
    return { ms: Object.keys(a.milestones), news, name: a.conspirator.name, truthLeak: pub.includes(CATASTROPHE_TYPES.find(t => t.id === a.typeId).truth), kinds: dyn.map(x => x.id.split('-')[0]), audit: C.auditReferences(), acts: H.beats().acts.length, rep: H.beats().replace, victims: [a.victims, a.saved, a.lost], notes };
  })()`);
  assert.deepEqual(r.ms, ['C1', 'C2', 'C8']);
  assert.equal(r.news.fonte, 'Governo Mundial');
  assert.equal(r.news.lugar, 'extra');
  assert.equal(r.truthLeak, false);
  ['EVT', 'MYS', 'PROP', 'NPC', 'ARC'].forEach(k => assert.ok(r.kinds.includes(k), k));
  assert.equal(r.audit.ok, true, JSON.stringify(r.audit).slice(0, 600));
  assert.ok(r.rep && r.acts >= 4);
  assert.ok(r.victims[1] > 0 && r.victims[2] > 0 && r.victims[1] + r.victims[2] === r.victims[0]);
  r.notes.forEach(n => assert.doesNotMatch(n, FORBIDDEN, n));
});

t('ARCS-18: preparar salva gente, nunca impede; tem limite', () => {
  const go = (prep) => run(bootArcs(), `(() => {
    H.start('t18'); H.scene(); const no = UVP_ARCS.prepare('avisar').ok; H.toCrisis({ prep: ${JSON.stringify(prep)} });
    return { no, x: [H.A().phase, H.A().saved, H.A().fallenId ? 1 : 0, H.A().savedIds.length], n: H.A().prep.length, late: UVP_ARCS.prepare('avisar').ok };
  })()`);
  const none = go([]);
  const all = go(['avisar', 'vigiar', 'seguir', 'avisar']);
  const r = { no: none.no, a: none.x, b: all.x, late: all.late };
  assert.equal(all.n, 3);
  assert.equal(r.no, false);
  assert.equal(r.a[0], 'crise');
  assert.equal(r.a[1], 0);
  assert.equal(r.b[0], 'crise');
  assert.ok(r.b[1] > 0 && r.b[2] === 0 && r.b[3] > 0);
  assert.equal(r.late, false);
});

t('ARCS-19: toda saída do clímax é um ato contra o Governo, dá alcunha própria e fecha C1 a C8', () => {
  const nick = new Set();
  const seen = new Set();
  ['a19', 'b19', 'c19'].forEach(seed => {
    const acts = run(bootArcs(), `(() => { H.start('${seed}'); H.toCrisis(); return H.beats().acts.map(x => x.id); })()`);
    acts.filter(x => !seen.has(x)).forEach(act => {
      seen.add(act);
      const r = run(bootArcs(), `(() => {
        H.start('${seed}'); H.toCrisis(); const f = (${FLEE})('${act}'); const a = H.A();
        return { f, ms: Object.keys(a.milestones).sort(), nick: a.nickname, deed: state.enginesV6.living.deeds.find(d => d.kind === 'ato-contra-governo'), poster: Object.values(state.enginesV6.living.posters).find(p => p.alvo === 'crew:capitao') };
      })()`);
      assert.equal(r.f.c.ok, true, act + ' ' + r.f.c.msg);
      assert.equal(r.f.e.ok, true, act + ' ' + r.f.e.msg);
      assert.deepEqual(r.ms, ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'], act);
      assert.equal(r.poster.alcunha, r.nick);
      assert.ok(r.poster.crime);
      assert.ok(r.deed && r.deed.verdade.length > 20);
      [r.f.c.prose, r.f.e.prose].forEach(p => assert.doesNotMatch(p, FORBIDDEN, p));
      nick.add(r.nick);
    });
  });
  assert.equal(seen.size, 6, 'as seis saídas: ' + [...seen]);
  assert.equal(nick.size, 6, 'alcunhas diferentes: ' + [...nick]);
});

t('ARCS-20: exatamente três acima do limiar, capitão no topo, isSupernova e bando na Pior Geração', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t20', { crew: ['combatente', 'navegador', 'medico', 'cozinheiro', 'musico'] }); H.toCrisis(); (${FLEE})('tirar-civis');
    const P = Object.values(state.enginesV6.living.posters); const w = UVP_ARCS.worstGeneration();
    H.days(5);
    for (let i = 0; i < 6; i++) { UVP_LIVING_WORLD.recordDeed({ kind: 'base-atacada', rank: 'S', memberId: state.crew[4].id, key: 'z' + i }); H.days(1); }
    const P2 = Object.values(state.enginesV6.living.posters);
    return { P: P.map(p => [p.alvo, p.valor]), P2: P2.map(p => [p.alvo, p.valor]), sn: state.captainCanon.isSupernova, crews: w.crews.length, player: w.player, n: state.supernovaCrews.length, seasoned: state.supernovaCrews.filter(c => c.player).length, total: ensureOk() };
    function ensureOk() { return UVP_WORLD_CODEX.auditReferences().ok; }
  })()`);
  [r.P, r.P2].forEach(list => {
    const over = list.filter(x => x[1] >= 100000000);
    assert.equal(over.length, 3, JSON.stringify(list));
    const cap = list.find(x => x[0] === 'crew:capitao')[1];
    assert.ok(list.every(x => x[0] === 'crew:capitao' || x[1] < cap));
  });
  assert.equal(r.P.length, 6, 'o bando inteiro ganha cartaz');
  assert.equal(r.sn, true);
  assert.deepEqual([r.crews, r.n, r.seasoned], [10, 11, 1]);
  assert.equal(r.player.supernovas.length, 3);
  assert.equal(r.total, true);
});

t('ARCS-21: empate pelo terceiro nome é escolha do jogador; sem escolha, a semente decide na fuga', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t21'); H.toCrisis(); UVP_ARCS.climax('tirar-civis'); const tie = H.beats().third.map(x => x.id); const before = [H.A().supernovas, state.captainCanon.isSupernova === true];
    const bad = UVP_ARCS.chooseThird('PLAYER').ok; const pick = UVP_ARCS.chooseThird(tie[1]);
    return { tie: tie.length, before, bad, pick: pick.ok, chosen: H.A().supernovas[2].id === tie[1] };
  })()`);
  Object.assign(r, run(bootArcs(), `(() => {
    H.start('t21'); H.toCrisis(); UVP_ARCS.climax('tirar-civis'); const v = UVP_VOYAGE_ENGINE.startVoyage(state.islandCode, 'GL-370');
    return { sail: v.ok, msg: v.msg, auto: H.A().supernovas.length, phase: H.A().phase };
  })()`));
  assert.deepEqual([r.tie, r.before, r.bad, r.pick, r.chosen], [2, [null, false], false, true, true]);
  assert.deepEqual([r.sail, r.auto, r.phase], [true, 3, 'eco'], r.msg);
});

t('ARCS-22: feitos públicos decidem os dois nomes do bando sem pergunta, e o combatente sem feito fica de fora', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t22'); H.scene(); [[2, 'q1'], [2, 'q2'], [1, 'q3']].forEach(([i, key]) => UVP_LIVING_WORLD.recordDeed({ kind: 'briga', memberId: state.crew[i].id, key })); H.toCrisis(); UVP_ARCS.climax('tirar-civis');
    return { third: H.beats().third || null, trio: H.A().supernovas.map(s => s.name) };
  })()`);
  assert.equal(r.third, null);
  assert.deepEqual(r.trio, ['Rui Maré', 'Nina Sal', 'Téo Farol']);
});

t('ARCS-23: zarpar pelo mapa na crise é furar o cerco; tempestade não prende o bando no palco', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t23'); H.toCrisis(); const h0 = state.enginesV6.craft.wear.hull; const v = UVP_VOYAGE_ENGINE.startVoyage(state.islandCode, 'GL-370'); const a = H.A();
    return { ok: v.ok, msg: v.msg, act: a.act, ms: Object.keys(a.milestones).length, hull: h0 - state.enginesV6.craft.wear.hull, wear: a.escape.wear, inj: state.injuries.length, hunts: state.enginesV6.living.hunts.filter(h => h.target === 'crew:PLAYER').map(h => h.fac).sort(), block: UVP_LIVING_WORLD.blockadesActive().some(b => b.id === 'bloqueio-arco5') };
  })()`);
  assert.equal(r.ok, true, r.msg);
  assert.equal(r.act, 'furar-cerco');
  assert.equal(r.ms, 8);
  assert.equal(r.hull, r.wear);
  assert.ok(r.inj >= 1);
  assert.deepEqual(r.hunts, ['fac-hun', 'fac-mar']);
  assert.equal(r.block, true);
});

t('ARCS-24: morte do braço direito antes do arco 5: o mais conhecido entra no cartaz, com o cargo que tem', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t24', { crew: ['combatente', 'navegador', 'medico', 'cozinheiro'] }); H.scene();
    state.crew[0].alive = false; state.crew[0].status = 'morto'; UVP_LIVING_WORLD.recordDeed({ kind: 'briga', memberId: state.crew[3].id, key: 'w' });
    H.toCrisis(); const f = (${FLEE})('tirar-civis'); return { ok: f.e.ok, msg: f.e.msg, trio: H.A().supernovas.map(s => s.name + '/' + s.role) };
  })()`);
  assert.equal(r.ok, true, r.msg);
  assert.match(r.trio[1], /^Davi Proa\/Cozinheiro/);
  assert.equal(r.trio.length, 3);
});

t('ARCS-25: conspirador morto antes: um herdeiro assume e a morte vira prova', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t25'); H.scene(); H.scene(); H.scene(); const c0 = H.A().conspirator;
    UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: c0.npcId, killerId: 'PLAYER', causeText: 'teste' }); const notes = H.scene(); const c1 = H.A().conspirator;
    H.toCrisis(); const f = (${FLEE})('enfrentar');
    return { diff: c0.npcId !== c1.npcId, old: c0.name, notes, proofs: H.A().proofs.map(p => p.kind), ok: f.e && f.e.ok, msg: f.c.msg, audit: UVP_WORLD_CODEX.auditReferences().ok };
  })()`);
  assert.equal(r.diff, true);
  assert.ok(r.notes.some(n => n.includes(r.old)));
  assert.ok(r.proofs.includes('morte'));
  assert.equal(r.ok, true, r.msg);
  assert.equal(r.audit, true);
});

t('ARCS-26: preso guarda a vaga, sai do apoio, e o resgate devolve', () => {
  let r = null;
  for (let i = 0; i < 10 && !r; i++) r = run(bootArcs(), `(() => {
    H.start('t26-${i}', { crew: ['combatente', 'navegador', 'medico', 'cozinheiro', 'musico'] }); H.toCrisis(); (${FLEE})('tirar-civis');
    const k = H.A().captured; if (!k) return null; const m = state.crew.find(x => x.id === k.memberId);
    const inSn = H.A().supernovas.some(s => s.id === k.memberId); const roster = UVP_CREW_ENGINE.crewRoster().some(x => x.id === k.memberId); const poster = Object.values(state.enginesV6.living.posters).find(p => p.alvo === 'crew:' + m.id).estado;
    const far = UVP_ARCS.rescue().ok; const owner = UVP_LIVING_WORLD.controllerOf(k.code).fac; H.go(k.code); H.scene(); const offer = Boolean(H.beats().rescue); let tries = 0, last;
    while (tries < 15) { tries += 1; state.meta.sceneNumber += 1; last = UVP_ARCS.rescue(); if (last.success) break; }
    return { inSn, roster, poster, far, owner, offer, ok: last.success, back: !m.captured, status: m.status, deed: state.enginesV6.living.deeds.some(d => d.kind === 'resgate-preso'), poster2: Object.values(state.enginesV6.living.posters).find(p => p.alvo === 'crew:' + m.id).estado, again: UVP_ARCS.rescue().ok };
  })()`);
  assert.ok(r, 'alguma semente captura alguém');
  assert.deepEqual([r.inSn, r.roster, r.poster, r.far, r.owner, r.offer, r.ok, r.back, r.deed, r.poster2, r.again], [false, true, 'capturado', false, 'fac-mar', true, true, true, true, 'ativo', false]);
});

t('ARCS-27: eco em três dias fecha o arco; a verdade se prova com pistas e vira pública', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t27'); H.toCrisis({ prep: ['avisar', 'vigiar'] }); (${FLEE})('tirar-civis'); const C = UVP_WORLD_CODEX; const name = H.A().conspirator.name;
    H.days(3); const st = [H.A().arcs.arc5.status, H.A().phase, state.morgansNews.filter(n => /catastrofe-(eco|panfleto)/.test(n.tipo)).length];
    const hidden = C.getEntry(H.A().mysteryId).summary.includes(name); const steps = []; const gm0 = UVP_MYSTERY_ENGINE.getPublicMysteryView(H.A().mysteryId);
    ['GL-300', 'GL-301', 'GL-302', 'GL-303', 'GL-304'].forEach(c => { H.go(c); if (H.beats().truth) steps.push(UVP_ARCS.seekTruth()); });
    return { st, hidden, steps: steps.map(s => [s.ok, s.proven]), prose: steps.map(s => s.prose), done: H.A().truth.done, ms: state.enginesV6.mysteries[H.A().mysteryId].status, leak: state.morgansNews.some(n => n.tipo === 'segredo-vazado'), entry: C.getEntry(H.A().conspirator.entryId).summary, audit: C.auditReferences().ok, more: UVP_ARCS.seekTruth().ok, name };
  })()`);
  assert.deepEqual(r.st, ['concluido', null, 2]);
  assert.equal(r.hidden, false);
  assert.deepEqual(r.steps, [[true, false], [true, false], [true, false], [true, true]]);
  assert.deepEqual([r.done, r.ms, r.leak, r.audit, r.more], [true, 'Confirmado', true, true, false]);
  assert.match(r.entry, /armou a tragédia/);
  r.prose.forEach(p => assert.doesNotMatch(p, FORBIDDEN, p));
});

t('ARCS-28: toda escrita dos arcos passa por transação; falha no clímax não deixa nada pela metade', () => {
  const sb = bootArcs();
  run(sb, `(() => { renderAll = function () {}; updateHeader = function () {}; H.start('t28'); return 1; })()`);
  const guard = installTxWriteGuard(vm, sb, { ignore: [/^state\._uvpTxVersion$/, /^state\.txInfra(\.|$)/, /^state\.rulesAuditLog(\.|$)/, /^state\.timeControl(\.|$)/, /^state\.meta\.sceneNumber$/] });
  const leaks = [];
  [['nascer', `UVP_ARCS.status()`], ['cenas', `for (let i = 0; i < 5; i++) H.scene()`], ['dias', `H.days(2)`], ['leitura', `UVP_ARCS.beats(4); UVP_ARCS.status(); UVP_ARCS.narratorLine(); UVP_ARCS.worstGeneration()`],
    ['feito', `UVP_ARCS.memberDeed(state.crew[0].id)`]].forEach(([n, code]) => {
    guard.reset(); vm.runInContext(code, sb); const w = guard.writes(); if (w.length) leaks.push(n + ': ' + summarizeWrites(w).slice(0, 4).join(' | '));
  });
  vm.runInContext(`UVP_TRANSACTION_ENGINE.run({ name: 'teste: ir', engines: ['TEST'], execute: () => { H.go('GL-230'); return { ok: true }; } }); H.scene(); UVP_TRANSACTION_ENGINE.run({ name: 'teste: ir', engines: ['TEST'], execute: () => { H.go('GL-385'); return { ok: true }; } });`, sb);
  [['escalada', `for (let i = 0; i < 6 && H.A().phase !== 'crise'; i++) H.scene()`], ['ato', `UVP_ARCS.climax('tirar-civis')`], ['terceiro', `H.beats().third && UVP_ARCS.chooseThird(H.beats().third[0].id)`], ['fuga', `UVP_ARCS.escape(H.beats().escape[0].code)`], ['eco', `H.days(4)`]].forEach(([n, code]) => {
    guard.reset(); vm.runInContext(code, sb); const w = guard.writes(); if (w.length) leaks.push(n + ': ' + summarizeWrites(w).slice(0, 4).join(' | '));
  });
  assert.equal(vm.runInContext(`H.A().arcs.arc5.status`, sb), 'concluido');
  guard.uninstall();
  assert.deepEqual(leaks, []);
  const r = run(bootArcs(), `(() => {
    H.start('t28b'); H.toCrisis(); const pick = () => JSON.stringify([state.enginesV6.arcs, state.enginesV6.living, state.supernovaCrews, state.captainCanon, state.crew]); const a = pick();
    const res = UVP_TRANSACTION_ENGINE.run({ name: 'teste: quebra', engines: ['TEST'], execute: () => { UVP_ARCS.climax('tirar-civis'); UVP_ARCS.chooseThird(H.beats().third[0].id); throw new Error('quebra'); } });
    return { failed: res.ok === false, same: pick() === a, still: UVP_ARCS.climax('tirar-civis').ok };
  })()`);
  assert.deepEqual(r, { failed: true, same: true, still: true });
});


// ---- Etapa 4: cena, narrador e telas ----

/** Joga só pelas opções da cena (como o jogador), com uma ordem de preferência por tipo de ação. */
const PLAY = `(pri, max, stop) => {
  renderAll = function () {}; updateHeader = function () {};
  const log = [];
  for (let i = 0; i < max; i++) {
    const opts = (state.currentScene && state.currentScene.options) || []; let o = null;
    for (const p of pri) { o = opts.find(x => x.engineAction && (x.engineAction.type === p || x.id.includes(p))); if (o) break; }
    o = o || opts.find(x => !x.engineAction || x.engineAction.type !== 'combat') || opts[0];
    const n = state.meta.sceneNumber;
    const r = advanceScene(o.label, o.outcome, Object.assign({}, o, { silentRender: true, expectedSceneNumber: n, idempotencyKey: 'fluxo-' + n }));
    const s = state.currentScene; const a = state.enginesV6.arcs;
    log.push({ n, type: o.engineAction ? o.engineAction.type : '', id: o.id, ok: !r || r.ok !== false, arc: a.current, phase: a.phase, day: state.worldDay, moment: s.arcMoment || null, premise: s.premise, notes: s.mechanicalNotes || [],
      arcs: s.options.filter(x => x.id.includes('-arcos-')).map(x => ({ id: x.id, type: x.engineAction.type, texts: [x.label, x.rumo, x.risco, x.preco, x.outcome] })), total: s.options.length, paragraphs: s.paragraphs.map(p => p.speaker + ': ' + p.text) });
    if (stop(a, s)) break;
  }
  return log;
}`;
const STORY = `['arc_climax', 'arc_third', 'arc_escape', 'arc_rescue', 'arc_contract', 'arc_prep', 'voyage_day', 'arc_voyage', 'arc_member_deed']`;

['fluxo-a', 'fluxo-b', 'fluxo-c'].forEach((seed, i) => t('ARCS-' + (29 + i) + ': a história inteira jogada só pelas opções da cena (semente ' + seed + ')', () => {
  const r = run(bootArcs(), `(() => {
    H.start('${seed}'); const log = (${PLAY})(${STORY}, 200, a => a.arcs.arc5 && a.arcs.arc5.status === 'concluido');
    const wg = UVP_ARCS.worstGeneration();
    return { log, st: UVP_ARCS.status(), mine: wg.player && wg.player.supernovas.length, crews: wg.crews.length, audit: UVP_WORLD_CODEX.auditReferences().ok, bad: UVP_MEGA_UPGRADE_V2.runVerificationSuiteV2().checks.filter(c => /Supernova/.test(c.name) && !c.ok).map(c => c.name) };
  })()`);
  const last = r.log[r.log.length - 1];
  assert.equal(r.st.arcs.find(a => a.id === 'arc5').status, 'concluido', 'parou em ' + last.arc + '/' + last.phase + ' na cena ' + last.n);
  assert.deepEqual(r.log.filter(l => !l.ok), []);
  assert.deepEqual([...new Set(r.log.map(l => l.arc))], ['arc2', 'arc3', 'arc4', 'arc5']);
  assert.deepEqual([r.mine, r.crews, r.audit], [3, 10, true]);
  assert.deepEqual(r.bad, []);
  assert.ok(r.st.milestones.every(m => m.done) && r.st.nickname);
  // Crise e fuga: a cena só oferece as saídas do diretor e não fala de feira nem de gazeta.
  const heat = r.log.filter(l => l.moment);
  assert.ok(heat.length >= 2);
  heat.forEach(l => {
    assert.equal(l.arcs.length, l.total, l.n + ': opção de fora da crise');
    assert.ok(l.total >= 2 && l.total <= 7);
    assert.doesNotMatch(l.paragraphs.join(' '), /gazeta|feira|Os velhos de|rua do mercado/);
  });
  // Texto das escolhas dos arcos sem número nem código (o valor do serviço fica só na prioridade).
  r.log.forEach(l => l.arcs.forEach(o => o.texts.forEach(x => assert.doesNotMatch(x, FORBIDDEN, x))));
  r.log.filter(l => /^arc_/.test(l.type)).forEach(l => assert.doesNotMatch(l.premise, FORBIDDEN, l.premise));
  assert.ok(r.log.filter(l => /^arc_/.test(l.type)).every(l => l.notes.length), 'toda ação dos arcos deixa registro');
}));

t('ARCS-32: convites são opcionais: ignorar, recusar e escrever ação livre nunca trava nem força', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t32'); H.scene(); H.scene(); H.scene(); H.go('GL-010');
    const log = (${PLAY})(['contrato-nao'], 14, () => false);
    const c = H.A().contract;
    return { status: c && c.status, arc: H.A().current, code: state.islandCode, voyage: Boolean(state.enginesV6.voyage.active), normal: log.every(l => l.moment || l.total > l.arcs.length), quests: (state.quests || []).filter(q => /^ARC-/.test(q.id)).length };
  })()`);
  assert.deepEqual(r, { status: 'recusado', arc: 'arc3', code: 'GL-010', voyage: false, normal: true, quests: 0 });
  const free = run(bootArcs(), `(() => {
    renderAll = function () {}; updateHeader = function () {}; H.start('t32b'); H.toCrisis();
    const n = state.meta.sceneNumber; const res = advanceScene('Procurar o cozinheiro no meio da fumaça', 'O capitão procura o cozinheiro.', { silentRender: true, expectedSceneNumber: n, idempotencyKey: 'livre' });
    return { ok: !res || res.ok !== false, phase: H.A().phase, act: H.A().act || null, acts: state.currentScene.options.map(o => o.engineAction.type) };
  })()`);
  assert.equal(free.ok, true);
  assert.deepEqual([free.phase, free.act], ['crise', null]);
  assert.ok(free.acts.filter(x => x === 'arc_climax').length >= 4 && free.acts.filter(x => x === 'arc_hold').length === 1 && free.acts.every(x => x === 'arc_climax' || x === 'arc_hold'));
});

t('ARCS-33: o narrador recebe o arco em uma linha curta, sem número e sem a verdade', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t33'); const out = []; const grab = () => { const s = UVP_LIVING_WORLD.narratorSummary(); out.push({ line: UVP_ARCS.narratorLine(), first: s.lines[0], n: s.lines.length }); };
    H.scene(); grab(); H.go('GL-010'); H.scene(); grab(); H.toCrisis(); grab(); const who = H.A().conspirator; const label = UVP_NPC_ENGINE.presenceLabel(who.npcId); UVP_ARCS.climax('tirar-civis'); grab();
    if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id); UVP_ARCS.escape(H.beats().escape[0].code); H.days(4); grab();
    return { out, name: who.name, label };
  })()`);
  assert.equal(new Set(r.out.map(o => o.line)).size, 5);
  r.out.forEach(o => {
    assert.equal(o.first, o.line);
    assert.ok(o.line.length > 20 && o.line.length <= 160 && o.n <= 6, o.line);
    assert.doesNotMatch(o.line, FORBIDDEN, o.line);
    assert.ok(!o.line.includes(r.name));
  });
  assert.match(r.label, /Marinha|Governo/);
});

t('ARCS-34: telas: cartão do arco, Pior Geração e viagem pelo nome do porto', () => {
  const r = run(bootArcs(), `(() => {
    H.start('t34'); H.scene(); const early = renderArcsCard(); const wg0 = renderWorstGenerationCard();
    H.toCrisis(); const mid = renderArcsCard(); const who = H.A().conspirator.name; UVP_ARCS.climax('tirar-civis');
    if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id); UVP_ARCS.escape('GL-370');
    const n = state.meta.sceneNumber; renderAll = function () {}; updateHeader = function () {};
    advanceScene('Seguir', 'O barco segue.', { silentRender: true, expectedSceneNumber: n, idempotencyKey: 'v' });
    const sail = state.currentScene.options.find(o => o.engineAction && o.engineAction.type === 'voyage_day').label;
    return { early, wg0, mid, late: renderArcsCard(), wg1: renderWorstGenerationCard(), who, nick: H.A().nickname, crew: H.A().supernovas.map(s => s.name), sail, port: ALL_ISLANDS.find(i => i.code === 'GL-370').name, sea: state.currentScene.paragraphs.map(p => p.text).join(' ') };
  })()`);
  assert.match(r.early, /Arco 2 · Bandeira própria/);
  assert.match(r.wg0, /10 tripulações/);
  assert.doesNotMatch(r.wg0, /seu bando</);
  assert.match(r.mid, /⚠ A ilha está caindo/);
  assert.ok(!r.mid.includes(r.who), 'o cartão não entrega o conspirador');
  assert.ok(r.late.includes(r.nick));
  r.crew.forEach(n => { assert.ok(r.late.includes(n)); assert.ok(r.wg1.includes(n)); });
  assert.match(r.wg1, /11 tripulações/);
  assert.match(r.wg1, /seu bando</);
  [r.early, r.wg0, r.mid, r.late, r.wg1].forEach(h => assert.doesNotMatch(h, /undefined|NaN|null|\[object/));
  assert.ok(r.sail.endsWith('rumo a ' + r.port), r.sail);
  assert.doesNotMatch(r.sea, /rua do mercado|direção de o /);
});

console.log(`\n=== PACOTE A5 (ARCOS 2 A 5): ${passed}/${total} PASSARAM ===`);
process.exit(passed === total && total > 0 ? 0 : 1);
