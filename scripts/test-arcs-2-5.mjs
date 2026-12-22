#!/usr/bin/env node
// Pacote A5: arcos 2 a 5, catástrofe e Supernovas (docs/lore/arcos-2-a-5-e-a-catastrofe.md).
// COD: códex e mistérios criados na partida. ARCS: diretor dos arcos (UVP_ARCS, módulo 11).
// A5_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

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
    L.posters = { 'crew:capitao': { id: 'BNT-001', nomeImpresso: 'Fulana', alcunha: 'a Maré', valor: 5000000, mar: 'East Blue', diaEmissao: 3, crime: 'Enfrentou uma patrulha.', retrato: '' } };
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

console.log(`\n=== PACOTE A5 (ARCOS 2 A 5): ${passed}/${total} PASSARAM ===`);
process.exit(passed === total && total > 0 ? 0 : 1);
