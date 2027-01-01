#!/usr/bin/env node
// As 12 culturas na história: marcos no relógio do mundo com três fins, escolha do capitão com preço de
// verdade, eventos e festas de porto, gente comum, laços, arcos, narrador, painel e códex.
// CU_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { installTxWriteGuard, summarizeWrites } from './lib/tx-write-guard.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.CU_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
/** Prosa: sem número, código nem palavra de sistema. */
const FORBIDDEN = /\d|%|\b(?:NPC|CAN|ANT|CHAR|EVT|EVC|MARCO|LOC|GL)-\w|\brank\b|\bmissão\b|\bobjetivo\b|\[|\{|undefined|null|—/i;

const DRIVER = String.raw`(() => {
  H.quiet = () => { renderAll = function () {}; updateHeader = function () {}; };
  H.C = () => state.enginesV6.cultures;
  H.CE = UVP_CULTURE_ENGINE;
  H.mark = (key) => H.CE.schedule().find(m => m.key === key);
  /** Leva o navio à ilha do marco na véspera dele (ou d dias antes). */
  H.eve = (key, d) => { const m = H.mark(key); const go = m.day - (d || 1) - state.worldDay; if (go < 0) throw new Error('marco já passou: ' + key); H.days(go); H.go(m.code); H.rich(); return H.mark(key); };
  H.rich = () => { state.meta.supplies = 100; state.meta.berries = 9000000; state.meta.hull = 100; };
  /** O primeiro marco da agenda (outra cultura a cada semente). */
  H.first = (n) => H.CE.schedule()[n || 0].key;
  /** Força um evento no porto, como o passo de cena faria. */
  H.event = (id) => { const e = CULTURE_EVENTS.find(x => x.id === id); const isl = islandsOfRegion(e.regions[0]).find(i => cultureIndexOf(i) === e.culture) || islandsOfRegion(e.regions[0])[0]; H.go(isl.code); H.rich(); H.C().event = { id, code: isl.code, untilScene: state.meta.sceneNumber + 1 }; return H.CE.eventHere(); };
  H.play = (type, choice, label) => { const n = state.meta.sceneNumber; return advanceScene(label || 'Escolha', 'O capitão escolhe.', { silentRender: true, expectedSceneNumber: n, idempotencyKey: 'cu-' + n, engineAction: { type, choice } }); };
  H.nextScene = () => advanceScene('Olhar em volta', 'O capitão olha em volta.', { silentRender: true, expectedSceneNumber: state.meta.sceneNumber, idempotencyKey: 'cu-s' + state.meta.sceneNumber });
  return true;
})()`;

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(DRIVER, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => {${code}})()`, sb)) ?? 'null');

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

// ---- 1. Dados e contas puras ----

/**
 * Confere os dados das culturas: contagens, figuras, regiões, preços, efeitos e texto sem número nem código.
 * @returns {{ok: boolean, milestones: number, events: number, festas: number, issues: string[]}}
 */
const CULTURE_CHECK = String.raw`
function cultureDataIntegrity() {
  const issues = [];
  const facs = new Set(FACTION_SHEETS.map(s => s.id));
  const OPS = ['shock', 'heat', 'people', 'pact', 'fora', 'ferido', 'paz', 'paga', 'alegria'];
  const fxOk = (where, fx) => parseCultureFx(fx).forEach(e => {
    if (!OPS.includes(e.op)) issues.push(where + ': efeito desconhecido ' + e.op);
    [e.fac, e.a, e.b].filter(Boolean).forEach(f => { if (!facs.has(f)) issues.push(where + ': facção desconhecida ' + f); });
    if (e.id && !npcBankById(e.id)) issues.push(where + ': figura desconhecida ' + e.id);
    if (e.op === 'shock' && (!ECONOMY_TUNING.conflictKinds.includes(e.kind) || !(e.severity > 0))) issues.push(where + ': choque inválido');
    if ((e.op === 'heat' || e.op === 'people') && !e.delta) issues.push(where + ': efeito vazio ' + e.op);
  });
  const textOk = (where, text, figures) => {
    if (!text || typeof text !== 'string') { issues.push(where + ': texto vazio'); return; }
    (text.match(/\{[^}]*\}/g) || []).forEach(tok => { if (tok !== '{ilha}' && !figures[Number(tok.slice(1, -1)) - 1]) issues.push(where + ': marcador sem dono ' + tok); });
    const bare = text.replace(/\{[^}]*\}/g, '');
    if (/\d/.test(bare)) issues.push(where + ': número na prosa');
    if (/\b(rank|missão|objetivo|NPC|CAN-)\b/i.test(bare)) issues.push(where + ': palavra de sistema na prosa');
    if (/—/.test(bare)) issues.push(where + ': travessão');
  };
  const optionOk = (where, o, figures, paid) => {
    [0, 1, paid ? 3 : 2].forEach(i => textOk(where, o[i], figures));
    if (paid && !Object.prototype.hasOwnProperty.call(CULTURE_COSTS, o[2])) issues.push(where + ': preço desconhecido ' + o[2]);
  };
  const common = (where, x) => {
    x.figures.forEach(id => { if (!npcBankById(id)) issues.push(where + ': figura desconhecida ' + id); });
    textOk(where, x.t.sinal, x.figures);
  };
  CULTURES.forEach((_c, c) => {
    const list = CULTURE_MILESTONES.filter(m => m.culture === c);
    const want = c === 0 ? 0 : 6;
    if (list.length !== want || list.some((m, i) => m.n !== i + 1)) issues.push('cultura ' + c + ': marcos fora da ordem');
    ['local', 'local', 'local', 'regional', 'regional', 'raro', 'festa', 'festa'].forEach((scope, i, all) => {
      if (CULTURE_EVENTS.filter(e => e.culture === c && e.scope === scope).length !== all.filter(s => s === scope).length) issues.push('cultura ' + c + ': eventos ' + scope);
    });
  });
  CULTURE_MILESTONES.forEach(m => {
    const w = 'marco ' + m.key;
    common(w, m);
    if (!REGION_DIFFICULTY.regions[m.region]) issues.push(w + ': região inválida');
    if (m.t.at && !ALL_ISLANDS.some(i => i.code === m.t.at && regionOfPlace(i) === m.region)) issues.push(w + ': ilha fixa fora da região');
    textOk(w, m.t.boato, m.figures);
    if ((m.n > 1) !== (Array.isArray(m.t.antes) && m.t.antes.length === 2)) issues.push(w + ': elo com o marco anterior');
    (m.t.antes || []).forEach(x => textOk(w, x, m.figures));
    ['melhor', 'padrao', 'pior'].forEach(k => { textOk(w, m.t[k][0], m.figures); fxOk(w, m.t[k][1]); });
    ['ajudar', 'atrapalhar'].forEach(k => optionOk(w + ' ' + k, m.t[k], m.figures, true));
    optionOk(w + ' lucrar', m.t.lucrar, m.figures, false);
    m.t.assistir.forEach(x => textOk(w, x, m.figures));
  });
  CULTURE_EVENTS.forEach(e => {
    const w = 'evento ' + e.id;
    common(w, e);
    if (e.regions.some(r => !REGION_DIFFICULTY.regions[r])) issues.push(w + ': região inválida');
    ['a', 'b', 'c'].filter(k => e.t[k]).forEach(k => {
      optionOk(w + ' ' + k, e.t[k], e.figures, true);
      if (!(Math.abs(e.t[k][4]) <= 2)) issues.push(w + ': laço fora da escala');
      fxOk(w, e.t[k][5]);
    });
  });
  if (CULTURE_TIES.some((row, i) => row.length !== CULTURES.length - 1 - i || /[^acdex]/.test(row))) issues.push('laços entre culturas incompletos');
  return {
    ok: issues.length === 0, milestones: CULTURE_MILESTONES.length,
    events: CULTURE_EVENTS.filter(e => e.scope !== 'festa').length, festas: CULTURE_EVENTS.filter(e => e.scope === 'festa').length, issues
  };
}
`;

t('CU-01: 66 marcos, 72 eventos e 24 festas, com figura, região, preço e efeito que existem', () => {
  const r = run(boot(), CULTURE_CHECK + 'return cultureDataIntegrity();');
  assert.deepEqual(r.issues, []);
  assert.deepEqual([r.milestones, r.events, r.festas], [66, 72, 24]);
});

t('CU-02: agenda sai da semente: mesma semente igual, outra diferente, marcos da cultura em ordem e um por ilha', () => {
  const r = run(boot(), `
    const S = ['a', 'b', 'c', 'd'].map(cultureSchedule);
    return { same: cultureSchedule('a') === S[0], differ: JSON.stringify(S[0]) !== JSON.stringify(S[1]),
      rows: S.map((s, i) => ({ n: s.length, sorted: s.every((m, k) => !k || s[k - 1].day <= m.day), order: s.every(m => m.n === 1 || s.find(x => x.key === m.culture + '-' + (m.n - 1)).day < m.day),
        empty: s.filter(m => !m.codes.length).length, region: s.every(m => m.codes.every(c => regionOfPlace(ALL_ISLANDS.find(x => x.code === c)) === m.region)),
        hat: s.filter(m => strawHatSchedule('abcd'[i]).some(h => h.code === m.codes[0])).length, stage: s.filter(m => pickPassageStage('abcd'[i]).code === m.codes[0]).length,
        twice: s.map(m => m.codes[0]).filter((c, k, all) => !/^(GL-013|IF-001)$/.test(c) && all.indexOf(c) !== k).length })) };`);
  assert.ok(r.same && r.differ);
  r.rows.forEach(x => assert.deepEqual(x, { n: 66, sorted: true, order: true, empty: 0, region: true, hat: 0, stage: 0, twice: 0 }));
});

t('CU-03: ilha fixa do marco é respeitada', () => {
  const r = run(boot(), `return CULTURE_MILESTONES.filter(m => m.t.at).map(m => [m.key, m.t.at, cultureSchedule('fixa').find(x => x.key === m.key).codes[0]]);`);
  assert.ok(r.length >= 6);
  r.forEach(([k, at, code]) => assert.equal(code, at, k));
});

t('CU-04: o ato pesa no fim, o fim anterior puxa, a falta da figura atrapalha; nenhum fim é garantido nem impossível', () => {
  const r = run(boot(), `
    const W = cultureOutcomeWeights;
    const rate = (f, k) => { let n = 0; for (let i = 0; i < 600; i++) if (cultureOutcome('s' + i, '1-1', f) === k) n++; return n / 600; };
    return { none: W({}), help: W({ act: 'ajudar' }), hurt: W({ act: 'atrapalhar' }), prev: W({ prev: 'melhor' }), gone: W({ absent: true }),
      rates: [rate({ act: 'ajudar' }, 'melhor'), rate({}, 'melhor'), rate({ act: 'atrapalhar' }, 'pior'), rate({}, 'pior')] };`);
  assert.deepEqual(r.none, { melhor: 20, padrao: 60, pior: 20 });
  assert.equal(r.prev.melhor, 30); assert.equal(r.gone.pior, 40);
  [r.help, r.hurt].forEach(w => Object.values(w).forEach(x => assert.ok(x > 0)));
  assert.ok(r.rates[0] > 0.6 && r.rates[1] < 0.27 && r.rates[2] > 0.5 && r.rates[3] < 0.27, JSON.stringify(r.rates));
});

t('CU-05: texto troca nomes, contrai o artigo, põe maiúscula e diz quem ficou no lugar de quem falta', () => {
  const r = run(boot(), `return [
    cultureText('{1} chega. Perto de {1}, {2} ri em {ilha}.', { ilha: 'Porto X', figures: ['ANT-06', 'CAN-GAARA'] }),
    cultureText('{1} acena para {2}.', { figures: ['ANT-06', 'CAN-GAARA'], absent: ['ANT-06'] }),
    CULTURE_MILESTONES.concat(CULTURE_EVENTS).flatMap(m => { const v = { ilha: 'Porto', figures: m.figures }; const all = []; const walk = x => typeof x === 'string' ? all.push(x) : x && typeof x === 'object' && Object.values(x).forEach(walk); walk(m.t); return [v, Object.assign({ absent: m.figures }, v)].flatMap(vv => all.map(x => cultureText(x, vv))); }).filter(x => /\\{|undefined|alguém no lugar|\b(?:de|em|a|por) [oa] [A-Z]/.test(x))
  ];`);
  // CAN-GAARA ganhou nome próprio do jogo (versões originais): a prosa usa o primeiro nome dele.
  assert.equal(r[0], 'A Sombra do Cais chega. Perto da Sombra do Cais, Nabil ri em Porto X.');
  assert.equal(r[1], 'Quem ficou no lugar da Sombra do Cais acena para Nabil.');
  assert.deepEqual(r[2], []);
});

t('CU-06: laços: os 66 pares, iguais dos dois lados', () => {
  const r = run(boot(), `let n = 0; let bad = 0; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const a = cultureTie(i, j); if (i === j ? a !== null : (!a || a !== cultureTie(j, i) || !CULTURE_TIE_LABELS[a])) bad++; if (i < j && a) n++; } return [n, bad, cultureTie(0, 10), cultureTie(1, 11), cultureTie(8, 3)];`);
  assert.deepEqual(r, [66, 0, 'a', 'x', 'x']);
});

t('CU-07: 96 pessoas comuns: civis, 8 por cultura, com idade e ofício, em região válida; nenhuma vira boato', () => {
  const r = run(boot(), `
    const g = NPC_BANK.filter(e => e.common);
    H.start('CU-07', { crew: [] }); H.quiet(); H.go('EB-001');
    const by = CULTURES.map(c => g.filter(e => e.culture === c).length);
    const friend = UVP_NPC_ENGINE.meet('PESSOA-SHINJI-MATSUDA', {}); const heard = [];
    for (let i = 0; i < 25; i++) { const x = UVP_NPC_ENGINE.rumorFrom('PESSOA-SHINJI-MATSUDA'); if (x.ok) heard.push(x.npc.id); H.days(1); }
    return { n: g.length, by, bad: g.filter(e => e.kind !== 'civil' || !e.age || !e.ageGroup || !e.profession || !e.place).map(e => e.id), bank: npcBankIntegrity().issues, lore: UVP_CODEX_UNICO.loreDe('PESSOA-SHINJI-MATSUDA'), rec: [friend.npc.age, friend.npc.ageGroup, friend.npc.profession], heard: heard.length, common: heard.filter(x => /^PESSOA-/.test(x)).length,
      kids: g.filter(e => e.ageGroup === 'crianca').length, kidRoutine: npcRoutineIdOf(npcRecordFrom(g.find(e => e.ageGroup === 'crianca'), { day: 1 })), boat: npcRoutineIdOf(npcRecordFrom(NPC_BANK_BY_ID['PESSOA-MIKAEL-FUJIMOTO'], { day: 1 })) };`);
  assert.equal(r.n, 96); r.by.forEach(x => assert.equal(x, 8));
  assert.deepEqual(r.bad, []); assert.deepEqual(r.bank, []);
  assert.equal(r.rec[0], 74); assert.equal(r.rec[1], 'idoso');
  assert.ok(r.heard > 0); assert.equal(r.common, 0);
  assert.match(r.lore, /Costume/); assert.doesNotMatch(r.lore, /Após Marco/);
  assert.ok(r.kids > 0); assert.equal(r.kidRoutine, 'crianca'); assert.equal(r.boat, 'barqueiro');
});

// ---- 2. Marcos no relógio e a escolha do capitão ----

t('CU-08: o mundo resolve o marco sozinho: boato antes, fim no dia, notícia, histórico da ilha e causa', () => {
  const r = run(boot(), `
    H.start('CU-08', { crew: [] }); H.quiet(); const k = H.first(); const m = H.mark(k);
    H.days(m.day - 8 - state.worldDay); const rumor = state.rumors.some(x => x.source === 'Conversa de cais' && x.region === m.region); const early = H.C().results[k] || null;
    H.days(8);
    const rec = H.C().log[0];
    return { rumor, early, result: H.C().results[k], rec, news: state.morgansNews.filter(n => n.headline.startsWith(m.title)).map(n => [n.headline, n.subtitulo.length > 40]), isl: (state.enginesV6.living.islandLog[m.code] || []).some(e => e.text.startsWith(m.title)),
      cause: Object.values(state.txInfra.causalityGraph.nodes).some(n => n.type === 'CULTURE_MILESTONE') };`);
  assert.equal(r.rumor, true); assert.equal(r.early, null);
  assert.ok(['melhor', 'padrao', 'pior'].includes(r.result));
  assert.doesNotMatch(r.rec.text, FORBIDDEN);
  assert.equal(r.news.length, 1); assert.equal(r.news[0][1], true);
  assert.equal(r.isl, true); assert.equal(r.cause, true);
});

t('CU-09: a escolha abre três dias antes, some depois de feita, e quatro caminhos estão à mão', () => {
  const r = run(boot(), `
    H.start('CU-09', { crew: [] }); H.quiet(); const k = H.first(); H.eve(k, 4); const far = H.CE.milestoneHere(); H.days(1); H.rich(); const here = H.CE.milestoneHere(); const bad = H.CE.act('nada'); const a = H.CE.act('ajudar'); const again = H.CE.act('ajudar');
    return { far, here, bad, a, again, after: H.CE.milestoneHere() };`);
  assert.equal(r.far, null); assert.equal(r.after, null);
  assert.deepEqual(r.here.options.map(o => o.choice), ['ajudar', 'atrapalhar', 'lucrar', 'assistir']);
  assert.doesNotMatch(r.here.sign, FORBIDDEN);
  r.here.options.forEach(o => { assert.doesNotMatch(o.label + o.risco, FORBIDDEN); assert.ok(o.preco); });
  assert.equal(r.bad.ok, false); assert.equal(r.a.ok, true); assert.equal(r.again.ok, false);
  assert.doesNotMatch(r.a.prose, FORBIDDEN);
});

t('CU-10: todo preço mostrado é cobrado, e quem não pode pagar não vê a opção', () => {
  const sb = boot();
  const r = run(sb, `
    H.start('CU-10', { crew: [] }); H.quiet(); const out = {};
    for (const cost of Object.keys(CULTURE_COSTS)) {
      const e = CULTURE_EVENTS.find(x => ['a', 'b', 'c'].some(k => x.t[k] && x.t[k][2] === cost && !/paga|alegria/.test(x.t[k][5] || '')) && !x.figures.length) || CULTURE_EVENTS.find(x => ['a', 'b', 'c'].some(k => x.t[k] && x.t[k][2] === cost));
      const k = ['a', 'b', 'c'].find(q => e.t[q] && e.t[q][2] === cost && !/paga|alegria/.test(e.t[q][5] || '')) || ['a', 'b', 'c'].find(q => e.t[q] && e.t[q][2] === cost);
      H.event(e.id); const fac = UVP_LIVING_WORLD.weatherHere().region; const heat = () => JSON.stringify(state.enginesV6.living.regionHeat);
      const b = { s: state.meta.supplies, h: state.meta.hull, b: state.meta.berries, i: state.injuries.length, heat: heat() };
      const x = H.CE.actOnEvent(k);
      out[cost || 'nada'] = { ok: x.ok, hours: x.hours, s: state.meta.supplies - b.s, h: state.meta.hull - b.h, b: state.meta.berries - b.b, i: state.injuries.length - b.i, heat: heat() !== b.heat };
      if (['comida', 'casco', 'moedas'].includes(cost)) { H.event(e.id); state.meta.supplies = cost === 'comida' ? 12 : 100; state.meta.hull = cost === 'casco' ? 27 : 100; state.meta.berries = cost === 'moedas' ? 1 : 9000000; out[cost].poor = H.CE.eventHere().options.some(o => o.choice === k); out[cost].refused = H.CE.actOnEvent(k).ok; out[cost].neg = state.meta.supplies < 0 || state.meta.berries < 0; }
    }
    return out;`);
  Object.values(r).forEach(x => assert.equal(x.ok, true));
  assert.equal(r.comida.s, -8); assert.equal(r.casco.h, -8); assert.ok(r.moedas.b < 0); assert.equal(r.ferida.i, 1); assert.equal(r.dia.hours, 24); assert.equal(r.nome.heat, true);
  ['comida', 'casco', 'moedas'].forEach(k => assert.deepEqual([r[k].poor, r[k].refused, r[k].neg], [false, false, false], k));
});

t('CU-11: o que o capitão fez muda o laço, agrada as aliadas, irrita as rivais e fica na memória de quem viu', () => {
  const r = run(boot(), `
    H.start('CU-11', { crew: [] }); H.quiet(); const s = H.CE.schedule().find(m => /a/.test(CULTURES.map((_, j) => cultureTie(m.culture, j)).join('')) && CULTURE_MILESTONES.find(x => x.key === m.key).figures.length > 1); H.eve(s.key); const c = s.culture;
    const x = H.CE.act('ajudar'); const def = CULTURE_MILESTONES.find(q => q.key === s.key); const rec = UVP_NPC_ENGINE.findKnown(def.figures[0]);
    return { c, x, bonds: H.C().bonds, ties: CULTURES.map((_, j) => cultureTie(c, j)), rec: rec && [rec.relationScore, rec.status], deed: state.enginesV6.living.deeds[0].kind, act: H.C().acts[s.key] };`);
  assert.equal(r.x.ok, true, JSON.stringify(r.x));
  assert.equal(r.bonds[r.c], 2);
  r.ties.forEach((tie, j) => { if (j !== r.c) assert.equal(r.bonds[j] || 0, tie === 'a' ? 1 : tie === 'x' ? -1 : 0, 'cultura ' + j); });
  assert.deepEqual(r.rec, [2, "conhecido"], "ajuda direta e testemunha do salvamento");
  assert.equal(r.deed, 'salvamento'); assert.equal(r.act.choice, 'ajudar');
});

t('CU-12: lucrar paga e custa laço; atrapalhar vira briga e esfria com quem estava lá; assistir não muda nada', () => {
  const each = (choice) => run(boot(), `H.start('CU-12', { crew: [] }); H.quiet(); const k = H.first(); const m = H.eve(k); const b = state.meta.berries; const x = H.CE.act('${choice}'); return { ok: x.ok, bond: H.C().bonds[m.culture] || 0, gain: state.meta.berries - b, deed: (state.enginesV6.living.deeds[0] || {}).kind || null };`);
  const luc = each('lucrar'); const atr = each('atrapalhar'); const ass = each('assistir');
  assert.ok(luc.ok && luc.gain > 0 && luc.bond === -1 && luc.deed === null, JSON.stringify(luc));
  assert.ok(atr.ok && atr.bond === -2 && atr.deed === 'briga', JSON.stringify(atr));
  assert.deepEqual(ass, { ok: true, bond: 0, gain: 0, deed: null });
});

t('CU-13: morto, no bando ou fora de cena vira "quem ficou no lugar de"; os efeitos fora e ferido valem no mundo', () => {
  const r = run(boot(), `
    H.start('CU-13', { crew: [] }); H.quiet();
    const s = H.CE.schedule().find(m => CULTURE_MILESTONES.find(x => x.key === m.key).t.sinal.includes('{1}')); const def = CULTURE_MILESTONES.find(x => x.key === s.key); const id = def.figures[0];
    H.eve(s.key); const live = H.CE.milestoneHere().sign; state.crew.push({ id: 'X1', npcId: id, name: 'Fulano', role: 'Vigia', alive: true }); const crew = H.CE.milestoneHere().sign; state.crew.pop();
    H.C().out[id] = { how: 'fora', sinceDay: 1, untilDay: null }; const gone = H.CE.milestoneHere().sign; const away = H.CE.isAway(id); H.C().out[id] = { how: 'ferido', sinceDay: 1, untilDay: state.worldDay + 2 }; const hurt = [H.CE.isAway(id), H.CE.milestoneHere().sign === live]; H.C().out[id].untilDay = state.worldDay - 1; const healed = H.CE.isAway(id);
    return { live, crew, gone, away, hurt, healed, name: cultureShortName(id) };`);
  assert.doesNotMatch(r.live, /no lugar d/); assert.match(r.crew, /uem ficou no lugar d/); assert.equal(r.crew, r.gone);
  assert.equal(r.away, true); assert.deepEqual(r.hurt, [true, true]); assert.equal(r.healed, false);
});

t('CU-14: ilha do marco destruída: ele muda para outra da mesma região e acontece', () => {
  const r = run(boot(), `
    H.start('CU-14', { crew: [] }); H.quiet(); const k = H.first(); const a = H.mark(k); H.days(a.day - 5 - state.worldDay);
    const f = UVP_CAUSALITY_ENGINE.executeIslandDestruction({ locId: a.code, causeText: 'teste', worldDay: state.worldDay, headline: false }); const b = H.mark(k); H.days(5);
    return { ok: f.ok, a: a.code, b: b.code, region: [a.region, regionOfPlace(ALL_ISLANDS.find(i => i.code === b.code))], log: H.C().log[0].code };`);
  assert.equal(r.ok, true); assert.notEqual(r.a, r.b); assert.equal(r.region[0], r.region[1]); assert.equal(r.log, r.b);
});

t('CU-15: save antigo no dia 200: o passado vira memória em silêncio, sem enchente de notícia nem efeito', () => {
  const r = run(boot(), `
    H.start('CU-15', { crew: [] }); H.quiet(); H.days(200); delete state.enginesV6.cultures; const news = state.morgansNews.length; const out0 = JSON.stringify(state.enginesV6.living.relations);
    H.days(1); const C = H.C(); const past = C.log.filter(r => r.day < 200);
    return { past: past.length, titled: state.morgansNews.filter(n => n.day >= state.worldDay - 1 && past.some(p => n.headline.startsWith(p.title))).length, out: Object.keys(C.out).length, results: past.every(p => p.result === 'padrao'), next: C.done < 66, bonds: C.bonds, after: H.CE.aftermathHere() };`);
  assert.ok(r.past > 15); assert.equal(r.titled, 0); assert.equal(r.out, 0); assert.equal(r.results, true); assert.equal(r.next, true); assert.deepEqual(r.bonds, {});
});

t('CU-16: o boato vira viagem só quando dá tempo; amigo chama de longe, e quem fechou a porta não conta', () => {
  const r = run(boot(), `
    H.start('CU-16', { crew: [] }); H.quiet(); const k = H.first(); const m = H.mark(k); const near = islandsOfRegion(m.region).map(i => i.code).filter(c => c !== m.code);
    H.days(m.day - 7 - state.worldDay); let a = null; for (const c of near.slice(0, 60)) { H.go(c); a = H.CE.milestoneAhead(); if (a) break; }
    H.C().bonds[m.culture] = -3; const shut = H.CE.milestoneAhead(); H.C().bonds[m.culture] = 0; const at = state.islandCode; const go = H.CE.act('ir'); const v = state.enginesV6.voyage.active;
    return { a, key: k, shut, go: go.ok, to: v && (v.toCode || v.toLocId), at };`);
  assert.ok(r.a, 'boato alcançável'); assert.equal(r.a.key, r.key); assert.equal(r.shut, null); assert.equal(r.go, true); assert.equal(r.to, r.a.code);
});

t('CU-17: campanha inteira: os 66 marcos acontecem uma vez, os elos variam e o estado continua são', () => {
  const r = run(boot(), `
    H.start('CU-17', { crew: [] }); H.quiet(); H.days(520); const C = H.C(); const kinds = {}; Object.values(C.results).forEach(x => { kinds[x] = (kinds[x] || 0) + 1; });
    return { n: Object.keys(C.results).length, log: C.log.length, uniq: new Set(C.log.map(x => x.key)).size, kinds, texts: C.log.map(x => x.text), out: Object.keys(C.out).length, heat: state.factions.every(f => f.heat >= 0 && f.heat <= FACTION_TUNING.heatMax), audit: UVP_ENGINES_V6.selfAudit().ok };`);
  assert.deepEqual([r.n, r.log, r.uniq], [66, 66, 66]);
  assert.ok(r.kinds.melhor > 3 && r.kinds.padrao > 20 && r.kinds.pior > 3, JSON.stringify(r.kinds));
  r.texts.forEach(x => assert.doesNotMatch(x, FORBIDDEN));
  assert.equal(r.heat, true); assert.equal(r.audit, true);
});

// ---- 3. Eventos e festas de porto ----

t('CU-18: todo evento abre, mostra sinal limpo e responde a cada escolha', () => {
  const r = run(boot(), `
    H.start('CU-18', { crew: [] }); H.quiet(); const bad = []; const texts = [];
    CULTURE_EVENTS.forEach(e => ['a', 'b', 'c'].filter(k => e.t[k]).forEach(k => { const h = H.event(e.id); if (!h) { bad.push(e.id + ' não abre'); return; } texts.push(h.sign, ...h.options.map(o => o.label + ' ' + o.risco)); H.C().bonds = {}; const x = H.CE.actOnEvent(k); if (!x.ok) bad.push(e.id + k + ': ' + (x.msg || x.error)); else { texts.push(x.prose); if ((H.C().bonds[e.culture] || 0) !== e.t[k][4]) bad.push(e.id + k + ' laço'); } if (H.CE.eventHere()) bad.push(e.id + ' não fechou'); }));
    return { bad, texts };`);
  assert.deepEqual(r.bad, []);
  r.texts.forEach(x => assert.doesNotMatch(x, FORBIDDEN));
});

t('CU-19: no passo de cena os eventos aparecem com folga, na ilha certa, e nenhum se repete', () => {
  const r = run(boot(), `
    H.start('CU-19', { crew: [] }); H.quiet(); const own = islandsOfRegion('Mar do Oeste').find(i => cultureIndexOf(i) === 11 && !H.CE.schedule().some(m => m.code === i.code)); H.go(own.code); const seen = [];
    for (let n = 10; n < 150; n++) { state.meta.sceneNumber = n; const id = H.CE.sceneTick(n); if (id) { const c = UVP_LORE_MOTOR.eventById(id); const e = CULTURE_EVENTS.find(x => x.id === id) || { scope: 'codex', culture: CULTURES.indexOf(c.culture), regions: [c.sea] }; seen.push([n, id, e.scope, e.culture, e.regions.includes('Mar do Oeste')]); } }
    return seen;`);
  assert.ok(r.length >= 5, 'poucos eventos: ' + r.length);
  r.forEach(([, id, scope, c, region]) => { assert.equal(region, true, id); if (scope === 'local' || scope === 'festa' || scope === 'codex') assert.equal(c, 11, id); });
  const once = r.filter(x => x[2] !== 'festa').map(x => x[1]);
  assert.equal(new Set(once).size, once.length);
  r.slice(1).forEach((x, i) => assert.ok(x[0] - r[i][0] >= 4));
});

t('CU-20: festa tem calendário: abre alguns dias, volta no ciclo seguinte e anima o bando', () => {
  const r = run(boot(), `
    H.start('CU-20', { crew: [] }); H.quiet(); const e = CULTURE_EVENTS.find(x => x.scope === 'festa' && x.regions[0] === 'Mar do Oeste'); const seed = state.meta.campaignSeed; const open = []; for (let d = 1; d <= 120; d++) if (cultureFestaOpen(seed, e.id, d)) open.push(d);
    H.event(e.id); state.crewMorale.morale = 50; const x = H.CE.actOnEvent('b'); return { open, x: x.ok, morale: state.crewMorale.morale, host: UVP_NPC_ENGINE.findKnown(e.figures[0]) !== null };`);
  assert.equal(r.open.length, 10); assert.ok(r.open.includes(r.open[0] + 60)); assert.equal(r.x, true); assert.equal(r.morale, 56); assert.equal(r.host, true);
});

// ---- 4. Cena, arcos, narrador, painel e códex ----

t('CU-21: a cena mostra o marco, a escolha acontece na própria cena e o preço em tempo anda o relógio', () => {
  const r = run(boot(), `
    H.start('CU-21', { crew: [] }); H.quiet(); const s = H.CE.schedule().find(m => { const d = CULTURE_MILESTONES.find(x => x.key === m.key); return ['ajudar', 'atrapalhar'].some(k => d.t[k][2] === 'dia'); }); const def = CULTURE_MILESTONES.find(x => x.key === s.key); const choice = def.t.ajudar[2] === 'dia' ? 'ajudar' : 'atrapalhar';
    H.eve(s.key, 3); H.nextScene(); const sc = state.currentScene; const opts = sc ? sc.options.filter(o => o.engineAction && o.engineAction.type === 'culture_act' && o.engineAction.choice !== 'ir') : [];
    const said = sc ? sc.paragraphs.some(p => p.emotion === 'O assunto da ilha') : false; const abs = () => state.worldDay * 24 + UVP_CLOCK.getMinute() / 60; const t0 = abs(); const p = H.play('culture_act', choice); 
    return { opts: opts.map(o => [o.label, o.risco, o.preco, o.rumo]), said, ok: p && p.ok !== false, hours: Math.round(abs() - t0), act: H.C().acts[s.key] };`);
  assert.equal(r.opts.length, 4, JSON.stringify(r)); r.opts.forEach(o => o.forEach(x => assert.ok(x)));
  assert.equal(r.said, true); assert.equal(r.ok, true); assert.equal(r.hours, 24); assert.ok(r.act);
});

t('CU-22: o fim do marco é contado na cena de quem estava lá, uma vez só', () => {
  const r = run(boot(), `
    H.start('CU-22', { crew: [] }); H.quiet(); const k = H.first(); H.eve(k); H.CE.act('assistir'); H.days(1); const text = H.C().log[0].text; const told = []; for (let i = 0; i < 3; i++) { H.nextScene(); told.push(state.currentScene.paragraphs.filter(p => p.emotion === 'O que ficou').length); } return { told, text };`);
  assert.equal(r.told.reduce((a, b) => a + b, 0), 1, JSON.stringify(r.told));
});

t('CU-23: na crise do arco 5 a ilha só tem um assunto', () => {
  const r = run(boot(), `
    H.start('CU-23', { crew: [] }); H.quiet(); const k = H.first(); H.eve(k); const before = Boolean(H.CE.milestoneHere()); H.scene(); const A = H.A(); const keep = [A.phase, A.stage]; A.stage = { code: state.islandCode, name: 'X', region: 'Grande Linha' }; A.phase = 'crise'; const during = H.CE.milestoneHere(); const ev = H.CE.sceneTick(state.meta.sceneNumber + 50); A.phase = keep[0]; A.stage = keep[1]; return { before, during, ev };`);
  assert.deepEqual(r, { before: true, during: null, ev: null });
});

t('CU-24: cultura amiga ajuda no arco 5: o casco sofre menos na fuga e ela dá uma pista da verdade', () => {
  const go = (bond) => run(boot(), `
    H.start('CU-24', {}); H.quiet(); H.toCrisis(); const c = cultureIndexOf(ALL_ISLANDS.find(i => i.code === state.islandCode)); H.C().bonds[c] = ${bond};
    const act = H.beats().climax ? (H.beats().climax[0].id || H.beats().climax[0]) : climaxActsFor(H.A().typeId)[0].id; const x = UVP_ARCS.climax(act); let th = H.beats(); if (H.A().pendingThird) UVP_ARCS.chooseThird(H.A().pendingThird[0]); const e = UVP_ARCS.escape(H.beats().escape[0].code);
    const wear = H.A().escape && H.A().escape.wear; state.enginesV6.voyage.active = null; const isl = islandsOfRegion('Grande Linha').find(i => cultureIndexOf(i) === c && i.code !== H.A().stage.code); H.go(isl.code); const b = H.beats(); const seek = b.truth && b.truth.source === 'cultura' ? UVP_ARCS.seekTruth() : null;
    return { x: x.ok, e: e.ok, wear, storm: H.A().escape && H.A().escape.storm, truth: b.truth && b.truth.source, seek: seek && [seek.ok, seek.prose], score: H.A().truth.score };`);
  const cold = go(0); const warm = go(4);
  assert.equal(cold.x && cold.e && warm.x && warm.e, true, JSON.stringify([cold, warm]));
  assert.equal(cold.wear - warm.wear, 5);
  assert.notEqual(cold.truth, 'cultura'); assert.equal(warm.truth, 'cultura'); assert.equal(warm.seek[0], true); assert.doesNotMatch(warm.seek[1], FORBIDDEN); assert.ok(warm.score > cold.score);
});

t('CU-25: o narrador recebe o assunto da ilha e como a gente dali vê o bando', () => {
  const r = run(boot(), `H.start('CU-25', { crew: [] }); H.quiet(); const m = H.eve(H.first()); H.C().bonds[m.culture] = 3; const own = cultureIndexOf(ALL_ISLANDS.find(i => i.code === m.code)) === m.culture; return { own, title: m.title, lines: UVP_LIVING_WORLD.narratorSummary().lines };`);
  const line = r.lines.find(l => l.includes('Assunto da ilha'));
  assert.ok(line && line.includes(r.title), JSON.stringify(r.lines)); if (r.own) assert.match(line, /amigos/);
  assert.doesNotMatch(line, /\d/);
});

t('CU-26: painel e códex só contam o que já chegou, e desenhar não escreve nada', () => {
  const sb = boot();
  const r = run(sb, `
    H.start('CU-26', { crew: [] }); H.quiet(); H.go('EB-001'); const empty = culturesPanelHtml(); H.days(60); const v = H.CE.view(); const day = state.worldDay; const secret = H.C().log.filter(x => x.heardDay > day).map(x => x.title);
    UVP_CODEX_HUB.ui.cat = 'cultures'; UVP_CODEX_HUB.ui.q = ''; return { empty, panel: culturesPanelHtml(), v: v.map(c => [c.name, c.milestones.length, c.ties.length]), secret, told: v.flatMap(c => c.milestones.map(m => m.title)) };`);
  assert.match(r.empty, /mundo-culturas/); assert.equal(r.v.length, 12); r.v.forEach(c => assert.equal(c[2], 11));
  assert.ok(r.told.length > 0); r.secret.forEach(x => { assert.ok(!r.told.includes(x)); assert.ok(!r.panel.includes(x)); });
  const guard = installTxWriteGuard(vm, sb, { strict: true }); guard.reset();
  vm.runInContext('culturesPanelHtml(); UVP_CULTURE_ENGINE.view(); UVP_CULTURE_ENGINE.milestoneHere(); UVP_CULTURE_ENGINE.milestoneAhead(); UVP_CULTURE_ENGINE.eventHere(); UVP_CULTURE_ENGINE.aftermathHere();', sb);
  assert.deepEqual(summarizeWrites(guard.writes()), []); guard.uninstall();
});

t('CU-27: ato e passo do dia escrevem só dentro de transação, e ato que falha não deixa rastro', () => {
  const sb = boot();
  run(sb, `H.start('CU-27', { crew: [] }); H.quiet(); H.eve(H.first()); return 1;`);
  const guard = installTxWriteGuard(vm, sb); guard.reset();
  const r = run(sb, `const x = H.CE.act('ajudar'); H.days(2); return x.ok;`);
  const w = summarizeWrites(guard.writes()).filter(x => /cultures|berries|supplies|morale|injuries|people|regionHeat|npcs/.test(x)); guard.uninstall();
  assert.equal(r, true); assert.deepEqual(w, []);
  const f = run(boot(), `H.start('CU-27b', { crew: [] }); H.quiet(); const m = H.eve(H.first()); const b = state.meta.berries; const real = startVoyage; const keep = CULTURE_COSTS; const bad = UVP_RULES_AUTHORITY.playerGate; state.enginesV6.voyage.active = { fromLocId: 'LOC-001', toLocId: 'LOC-002', daysRemaining: 3, totalDays: 3 }; const x = H.CE.act('lucrar'); return { ok: x.ok, msg: x.msg, same: b === state.meta.berries };`.replace('const real = startVoyage; const keep = CULTURE_COSTS; const bad = UVP_RULES_AUTHORITY.playerGate; ', ''));
  assert.equal(f.ok, false); assert.ok(f.msg); assert.equal(f.same, true);
});

console.log(`\nCulturas na história: ${passed}/${total} testes passaram.`);
process.exit(passed === total ? 0 : 1);
