#!/usr/bin/env node
// Ideias do jogo anterior: tripulação que age por conta própria com custo real, vida e relações do
// bando, habilidade e peça com origem, custo, limite e contramedida, procedência, memória da ilha e
// pessoas no Local. IJ_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { installTxWriteGuard, summarizeWrites } from './lib/tx-write-guard.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.IJ_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
/** Prosa: sem número, código nem palavra de sistema. */
const FORBIDDEN = /\d|%|\b(?:NPC|CHAR|EVT|MYS|LOC|ORG|TEC|ANT|PROC|ARC|GL)-\w|\bcena\b|\barco\b|\bmotor\b|\bnível\b|\brank\b|\bestágio\b|\bHP\b|\bXP\b|\[|\{|undefined|null/i;

const DRIVER = String.raw`(() => {
  H.quiet = () => { renderAll = function () {}; updateHeader = function () {}; };
  /** Situação do navio antes de um ato. */
  H.ship = (o) => {
    const p = Object.assign({ hull: 100, supplies: 100, morale: 100, fatigue: 0, berries: 0 }, o);
    state.meta.hull = p.hull; state.meta.supplies = p.supplies; state.meta.berries = p.berries;
    state.crewMorale.morale = p.morale; state.crewMorale.fatigue = p.fatigue;
  };
  H.snap = () => ({ hull: state.meta.hull, supplies: state.meta.supplies, berries: state.meta.berries, morale: state.crewMorale.morale, fatigue: state.crewMorale.fatigue, stamina: state.crew.map(c => c.stamina) });
  H.acts = (n) => { state.meta.sceneNumber = n; return UVP_CREW_ENGINE.runFreeWill(n); };
  H.scenePlay = (label) => {
    const n = state.meta.sceneNumber;
    const r = advanceScene(label, 'O capitão faz do jeito dele.', { silentRender: true, expectedSceneNumber: n, idempotencyKey: 'ij-' + n });
    return !r || r.ok !== false;
  };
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

// ---- 1. A tripulação age por conta própria ----

t('IJ-01: dados: todo ato tem quem o puxe, custo conhecido e prosa limpa; todo gênio puxa ato que existe', () => {
  const r = run(boot(), `return {
    acts: CREW_FREE_ACTS.map(a => ({ id: a.id, act: a.activity, known: !a.activity || CREW_ACTIVITIES.some(x => x.id === a.activity), classes: a.classes.every(c => CREW_CLASSES.some(k => k.id === c)), text: a.action.concat(a.why), pulled: a.classes.length > 0 || CREW_TEMPERAMENTS.some(t => t.pulls[a.id]) })),
    pulls: CREW_TEMPERAMENTS.flatMap(t => Object.keys(t.pulls)), texts: CREW_TEMPERAMENTS.flatMap(t => [t.personality, t.want, t.limit, t.disagree]),
    life: CREW_LIFE_SCENES.flatMap(x => x.text),
    same: crewTemperament({ id: 'A', name: 'X' }).id === crewTemperament({ id: 'A', name: 'Outro' }).id,
    idle: CREW_CLASSES.filter(c => !c.captainOnly && !CREW_FREE_ACTS.some(a => a.classes.includes(c.id))).map(c => c.id)
  };`);
  const ids = r.acts.map(a => a.id);
  r.acts.forEach(a => { assert.ok(a.known && a.classes && a.pulled, a.id); a.text.forEach(x => assert.doesNotMatch(x.replace(/\{(ferido|peca)\}/g, 'X'), FORBIDDEN)); });
  r.pulls.forEach(p => assert.ok(ids.includes(p), p));
  r.texts.forEach(x => assert.doesNotMatch(x, FORBIDDEN));
  r.life.forEach(x => assert.doesNotMatch(x.replace(/\{[ab]\}/g, 'X'), FORBIDDEN));
  assert.equal(r.same, true);
  assert.deepEqual(r.idle, []);
});

t('IJ-02: cada ato cobra e rende de verdade, e o registro diz o mesmo que mudou', () => {
  const sb = boot();
  const r = run(sb, `H.start('IJ-02', { crew: ['carpinteiro', 'cozinheiro', 'medico', 'musico'] }); H.go('EB-001'); const out = [];
    for (let n = 2; n < 60; n++) {
      H.ship({ hull: 60, supplies: 60, morale: 55, fatigue: 30, berries: 100000 }); state.crew.forEach(c => { c.stamina = 90; c.lastActivity = ''; c.restedThisScene = false; });
      const before = H.snap(); const acts = H.acts(n); const after = H.snap();
      out.push({ before, after, acts, order: acts.map(a => state.crew.findIndex(c => c.id === a.memberId)) });
    } return out;`);
  const seen = new Set();
  r.forEach(x => {
    assert.ok(x.acts.length <= 2 && x.acts.length >= 1);
    assert.equal(new Set(x.acts.map(a => a.actId)).size, x.acts.length, 'sem ato repetido na mesma cena');
    let hull = 0; let sup = 0; let mor = 0; let ber = 0;
    const num = (s, re) => { const m = s.match(re); return m ? Number(m[1].replace(/\./g, '')) : 0; };
    x.acts.forEach((a, i) => {
      seen.add(a.actId);
      assert.doesNotMatch(a.action + ' ' + a.why, FORBIDDEN);
      assert.ok(a.cost && a.result && a.mark && a.who);
      hull += num(a.result, /\+(\d+) de casco/);
      sup += num(a.result, /\+(\d+) de mantimentos/) - num(a.cost, /(\d+) de mantimentos/);
      mor += num(a.result, /\+(\d+) de moral/) - num(a.cost, /(\d+) de moral/);
      ber += num(a.result, /\+([\d.]+) B\$/) - num(a.cost, /([\d.]+) B\$/);
      const spent = num(a.cost, /(\d+)% de estamina/);
      assert.equal(x.before.stamina[x.order[i]] - x.after.stamina[x.order[i]], spent, a.actId);
    });
    assert.deepEqual([x.after.hull - x.before.hull, x.after.supplies - x.before.supplies, x.after.morale - x.before.morale, x.after.berries - x.before.berries], [hull, sup, mor, ber], JSON.stringify(x.acts));
  });
  ['consertar_casco', 'cozinhar', 'tocar_musica'].forEach(id => assert.ok(seen.has(id), id + ' em ' + [...seen]));
});

t('IJ-03: mesma semente, mesmos atos; outra semente, outra história; a mesma cena não roda duas vezes', () => {
  const go = (seed) => run(boot(), `H.start('${seed}', { crew: ['carpinteiro', 'vigia', 'musico'] }); H.go('EB-001'); const out = []; for (let n = 2; n < 10; n++) { H.ship({ hull: 70, supplies: 70, morale: 70, fatigue: 20, berries: 50000 }); H.acts(n).forEach(a => out.push([n, a.who, a.actId])); }
    const len = state.enginesV6.crewLife.acts.length; const again = H.acts(9); return { out, again: again.length, same: state.enginesV6.crewLife.acts.length === len };`);
  const a = go('IJ-03'); const b = go('IJ-03'); const c = go('IJ-03-outra');
  assert.deepEqual(a.out, b.out);
  assert.notDeepEqual(a.out, c.out);
  assert.deepEqual([a.again, a.same], [0, true]);
});

t('IJ-04: não age quem está preso, morto, com tarefa pedida ou descansando; bando vazio não gasta nada', () => {
  const r = run(boot(), `H.start('IJ-04', { crew: ['carpinteiro', 'vigia', 'musico', 'medico'] }); H.go('EB-001'); H.ship({ hull: 40, supplies: 30, morale: 50, fatigue: 50, berries: 50000 });
    state.crew[0].captured = true; state.crew[1].lastActivity = 'Vigiou.'; state.crew[2].alive = false; state.crew[3].restedThisScene = true;
    const before = JSON.stringify(H.snap()); const none = H.acts(2); const same = JSON.stringify(H.snap()) === before;
    state.crew.length = 0; const empty = H.acts(3); return { none: none.length, same, empty: empty.length, life: state.crewLifeEvents.length, weights: null };`);
  assert.deepEqual([r.none, r.same, r.empty, r.life], [0, true, 0, 0]);
});

t('IJ-05: nas pontas ninguém passa do limite: casco e porão cheios, cofre vazio, sem ferido', () => {
  const r = run(boot(), `H.start('IJ-05', { crew: ['carpinteiro', 'cozinheiro', 'medico', 'vigia', 'musico', 'combatente'] }); H.go('EB-001'); const ids = []; let bad = 0;
    for (let n = 2; n < 50; n++) { const low = n % 2; H.ship(low ? { hull: 1, supplies: 0, morale: 1, fatigue: 100, berries: 0 } : {}); state.crew.forEach(c => { c.stamina = 100; }); H.acts(n).forEach(a => ids.push([low, a.actId]));
      const s = H.snap(); if (s.hull > 100 || s.supplies < 0 || s.supplies > 100 || s.morale > 100 || s.morale < 0 || s.fatigue < 0 || s.berries < 0) bad++; }
    return { bad, ids };`);
  assert.equal(r.bad, 0);
  const full = r.ids.filter(x => !x[0]).map(x => x[1]);
  ['consertar_casco', 'pescar', 'cozinhar', 'cuidar_feridos', 'apostar', 'ouvir_rumor', 'conferir_rota'].forEach(id => assert.ok(!full.includes(id), 'sem necessidade: ' + id));
  const low = r.ids.filter(x => x[0]).map(x => x[1]);
  ['cozinhar', 'dar_comida', 'apostar', 'ouvir_rumor'].forEach(id => assert.ok(!low.includes(id), 'sem recurso: ' + id));
});

t('IJ-06: exausto descansa; na crise e na fuga do arco cinco ninguém sai para pescar', () => {
  const r = run(boot(), `H.start('IJ-06', { crew: ['vigia'] }); H.go('EB-001'); state.crew[0].stamina = 10; const rest = H.acts(2)[0]; const st = state.crew[0].stamina;
    state.crew[0].restedThisScene = false; state.enginesV6.arcs.phase = 'crise'; const crisis = H.acts(3).length; state.enginesV6.arcs.phase = 'fuga'; const run = H.acts(4).length; return { id: rest.actId, st, crisis, run };`);
  assert.deepEqual(r, { id: 'descansar', st: 55, crisis: 0, run: 0 });
});

t('IJ-07: contrariar o capitão sobe a tensão e nunca derruba a afinidade; o tempo e a mesa boa acalmam', () => {
  const r = run(boot(), `H.start('IJ-07', { crew: ['combatente', 'especialista', 'vigia', 'navegador'] }); H.go('EB-001'); const who = state.crew.find(c => ['reclamar', 'apostar', 'dar_comida'].some(k => crewTemperament(c).pulls[k])); state.crew.forEach(c => { if (c !== who) c.captured = true; }); let hit = null;
    for (let n = 2; n < 80 && !hit; n++) { H.ship({ hull: 100, supplies: 100, morale: 30, fatigue: 0, berries: 9999999 }); state.crew.forEach(c => { c.stamina = 100; }); const d = H.acts(n).find(a => a.defies); if (d) hit = { d, n }; }
    const rel = Object.assign({}, crewRelationOf('Rui Maré', hit.d.who)); state.crew.forEach(c => { c.lastActivity = 'x'; }); H.acts(hit.n + 1); const later = crewRelationOf('Rui Maré', hit.d.who); return { rel, later, hit };`);
  assert.equal(r.rel.tension, 6);
  assert.ok(r.rel.affinity >= 50 && r.rel.note);
  assert.equal(r.later.tension, 5);
  assert.equal(r.later.affinity, r.rel.affinity);
});

t('IJ-08: vigia tira calor da ronda até a cena seguinte, e só até lá', () => {
  const r = run(boot(), `H.start('IJ-08', { crew: ['vigia'] }); H.go('EB-001'); const p = UVP_LIVING_WORLD.presenceIn('Mar do Leste')[0]; const rh = state.enginesV6.living.regionHeat; rh['Mar do Leste'] = Object.assign({}, rh['Mar do Leste'], { [p.id]: 3 }); const heat = () => UVP_LIVING_WORLD.encounterPressureHere().heat[p.id] || 0;
    const base = heat(); state.meta.sceneNumber = 5; state.enginesV6.crewLife.watchUntilScene = 6; const watched = heat(); state.meta.sceneNumber = 7; return { base, watched, after: heat() };`);
  assert.ok(r.base > 0);
  assert.deepEqual([r.watched, r.after], [r.base - 1, r.base]);
});

t('IJ-09: cena inteira: o cartão mostra os atos do motor, sem ato inventado, e tudo escreve em transação', () => {
  const sb = boot();
  run(sb, `H.start('IJ-09', { crew: ['carpinteiro', 'cozinheiro', 'vigia'] }); H.go('EB-001'); H.quiet(); H.ship({ hull: 60, supplies: 60, morale: 60, fatigue: 20, berries: 5000 }); return 1;`);
  const guard = installTxWriteGuard(vm, sb);
  const r = run(sb, `const out = []; for (let i = 0; i < 4; i++) { H.scenePlay('Seguir o dia ' + i); const s = state.currentScene; out.push({ id: s.id, n: state.meta.sceneNumber, acts: UVP_CREW_ENGINE.actsOfScene(state.meta.sceneNumber), card: s.autonomousActions, line: s.crewAction, html: crewActsCardHtml(s) }); } return out;`);
  assert.deepEqual(summarizeWrites(guard.writes()).filter(w => /crew|islandLog|gear|meta\.(hull|supplies|berries)/.test(w)), []);
  r.forEach(x => {
    const crew = x.card.filter(a => a.link !== 'Mundo Vivo');
    assert.deepEqual(crew.map(a => [a.who, a.action, a.cost]), x.acts.map(a => [a.who, a.action, a.cost]));
    assert.ok(x.acts.length >= 1);
    x.acts.forEach(a => { assert.ok(x.line.includes(a.action)); assert.ok(x.html.includes('Resultado:')); });
    assert.doesNotMatch(x.html, /undefined|NaN|Avalia as rotas/);
  });
});

t('IJ-09b: cartão some com o bando vazio e, com ninguém livre, diz isso em vez de inventar', () => {
  const r = run(boot(), `H.start('IJ-09b', { crew: [] }); const a = crewActsCardHtml({ autonomousActions: [] }); H.join('vigia', 0); return { a, b: crewActsCardHtml({}) };`);
  assert.equal(r.a, '', 'sem bando, o cartão não ocupa a tela');
  assert.match(r.b, /Ninguém agiu sozinho/);
});

// ---- 2. Vida e relações ----

t('IJ-10: relação antiga em número vira ficha, sem perder ninguém e sem repetir', () => {
  const r = run(boot(), `H.start('IJ-10', { crew: ['vigia'] }); state.crewRelations = { 'Bia Corda::Rui Maré': 40, 'Rui Maré | Téo': 7, 'Ana | Beto': { affinity: 80, tension: 3, note: 'x' }, quebrado: 4 }; const n = migrateCrewRelations(); return { n, rel: state.crewRelations, again: migrateCrewRelations() };`);
  assert.equal(r.n, 3);
  assert.equal(r.again, 0);
  assert.equal(r.rel['Bia Corda | Rui Maré'].affinity, 70);
  assert.deepEqual(r.rel['Ana | Beto'], { affinity: 80, tension: 3, note: 'x' });
  assert.equal(Object.values(r.rel).every(v => Number.isFinite(v.affinity) && Number.isFinite(v.tension)), true);
});

t('IJ-11: convívio acontece entre duas pessoas livres, mexe na relação e nunca baixa a afinidade', () => {
  const r = run(boot(), `H.start('IJ-11', { crew: ['vigia', 'musico', 'medico', 'navegador'] }); H.go('EB-001'); let drop = 0; const last = {};
    for (let n = 2; n < 60; n++) { state.crew.forEach(c => { c.stamina = 100; }); H.acts(n); Object.entries(state.crewRelations).forEach(([k, v]) => { if (last[k] !== undefined && v.affinity < last[k]) drop++; last[k] = v.affinity; if (v.tension < 0 || v.tension > 100 || v.affinity > 100) drop++; }); }
    return { drop, ev: state.crewLifeEvents, names: state.crew.map(c => c.name) };`);
  assert.equal(r.drop, 0);
  assert.ok(r.ev.length >= 5 && r.ev.length <= 40, String(r.ev.length));
  r.ev.forEach(e => { assert.doesNotMatch(e.text, FORBIDDEN); assert.equal(r.names.filter(n => e.pair.includes(n)).length, 2); });
});

t('IJ-12: treino por conta própria sobe de nível e a função passa a render mais, até o teto', () => {
  const r = run(boot(), `H.start('IJ-12', { crew: ['combatente'] }); const m = state.crew[0]; const at = (p) => { state.enginesV6.crewLife.training[m.id] = p; return [UVP_CREW_ENGINE.trainingOf(m.id).label, UVP_CREW_ENGINE.memberWeight(m)]; };
    return { a: at(0), b: at(3), c: at(4), d: at(10), e: at(999), junk: crewTrainingLevel('x').points };`);
  assert.deepEqual(r, { a: ['Em formação', 1], b: ['Em formação', 1], c: ['Firme', 1.1], d: ['Afiado', 1.2], e: ['Afiado', 1.2], junk: 0 });
});

t('IJ-13: treino feito entra na aba Treinos', () => {
  const r = run(boot(), `H.start('IJ-13', { crew: ['combatente', 'artilheiro'] }); H.go('EB-001'); for (let n = 2; n < 40; n++) { H.ship({ berries: 0 }); state.crew.forEach(c => { c.stamina = 100; }); H.acts(n); } const cl = state.enginesV6.crewLife; return { n: state.crewTrainings.length, sum: Object.values(cl.training).reduce((a, b) => a + b, 0), acts: cl.acts.length };`);
  assert.ok(r.n > 0 && r.n === Math.min(40, r.sum));
  assert.ok(r.acts <= 40);
});

// ---- 3. Habilidade ----

t('IJ-14: todo sistema de poder tem contramedida tirada das regras do combate', () => {
  const r = run(boot(), `return { sys: Object.fromEntries(POWER_SYSTEMS_12.map(s => [s.id, powerCounterText(s.id, null)])), f: ['Logia', 'Paramecia', 'Zoan'].map(x => powerCounterText('akuma_no_mi', x)), none: powerCounterText('akuma_no_mi', null), cls: CREW_CLASSES.filter(c => !c.captainOnly && !CREW_CLASS_COUNTERS[c.id]).map(c => c.id) };`);
  Object.values(r.sys).concat(r.f, r.none).forEach(x => { assert.ok(x.length > 10); assert.doesNotMatch(x, /undefined|null/); });
  assert.match(r.sys.mana, /Anti-Magia/);
  assert.match(r.sys.nen, /Zetsu/);
  assert.match(r.sys.energia_amaldicoada, /espírito/);
  assert.match(r.sys.chakra, /Não alcança maldição/);
  r.f.forEach(x => assert.match(x, /Pedra do Mar/));
  assert.deepEqual(r.cls, []);
});

t('IJ-15: habilidade de tripulante e de capitão tem origem, custo, limite, contramedida e o que falta', () => {
  const r = run(boot(), `H.start('IJ-15', { crew: ['medico', 'vigia'] }); state.crew[0].affinityId = 'mana'; const s = getAllSheetMembers(); return s.map(m => ({ n: m.name, cap: m.isCaptain, skills: m.skills, bond: m.bond, attrs: 'attrs' in m, p: m.personality }));`);
  assert.equal(r.length, 3);
  assert.equal(r[1].skills.length, 2);
  assert.equal(r[2].skills.length, 1);
  r.forEach(m => { assert.equal(m.attrs, false); assert.ok(m.p); m.skills.forEach(s => ['name', 'status', 'origin', 'domain', 'cost', 'limit', 'counter', 'toEvolve'].forEach(k => assert.ok(s[k] && !/undefined|NaN/.test(s[k]), m.n + ' ' + s.name + ' ' + k))); });
});

t('IJ-16: a ficha desenha estamina, ferimento e contramedida, sem atributo inventado', () => {
  const r = run(boot(), `H.start('IJ-16', { crew: ['vigia'] }); state.crew[0].stamina = 20; state.injuries.push({ id: 'i1', target: state.crew[0].name, label: 'Corte no braço', daysRemaining: 3 }); return getAllSheetMembers().map(renderCrewFullSheetHtml);`);
  assert.match(r[1], /Estamina/); assert.match(r[1], /Corte no braço \(3 d\)/); assert.match(r[1], /Contramedida/);
  r.forEach(h => assert.doesNotMatch(h, /undefined|NaN|>FOR<|10\/10/));
});

// ---- 4. Peça e procedência ----

t('IJ-18: toda peça do catálogo tem ficha e procedência completas', () => {
  const r = run(boot(), `H.start('IJ-18', { crew: [] }); const bad = []; ensureItemsCatalog().forEach(it => { const inst = { source: 'achado no mar', durability: 1, maxDurability: 1 }; const s = gearSheet(it, inst, {}); const p = itemProvenance(it, inst); const all = Object.values(s).concat([p.got, p.maker, p.before, p.now, p.hunter, p.state]); if (all.some(x => typeof x !== 'string' || !x || /undefined|NaN|null/.test(x))) bad.push(it.id); }); return bad;`);
  assert.deepEqual(r, []);
});

t('IJ-19: procedência sai do que aconteceu: compra provada, saque e mar como boato, save antigo sem quebrar', () => {
  const r = run(boot(), `H.start('IJ-19', { crew: [] }); H.go('EB-001'); const E = UVP_EQUIPMENT_ENGINE; const it = ensureItemsCatalog().find(i => i.slot === 'arma' && !i.curated); const mk = (s) => { const g = E.acquire(it.id, s ? { source: s } : undefined); const inst = E.getState().items[g.instId]; return Object.assign({ inst: JSON.parse(JSON.stringify(inst)), sell: E.sellValue(g.instId, 'LOC-001') }, itemProvenance(it, inst)); };
    return { buy: mk('compra em Porto Azul'), loot: mk('saque de Barba Rala'), sea: mk('achado no mar'), none: mk(), old: itemProvenance(it, { source: 'Relíquia velha' }), bare: itemProvenance(it, {}) };`);
  assert.equal(r.buy.confirmed, true); assert.match(r.buy.got, /Porto Azul/);
  assert.equal(r.loot.confirmed, false); assert.equal(r.loot.before, 'Barba Rala');
  assert.equal(r.sea.how, 'mar'); assert.equal(r.buy.inst.registro.length, 1); assert.equal(r.buy.inst.origem.code, 'EB-001');
  assert.ok(r.loot.sell < r.buy.sell && r.loot.sell >= Math.floor(r.buy.sell * 0.89));
  assert.match(r.old.got, /Relíquia velha/); assert.ok(r.bare.got && r.none.got);
});

t('IJ-20: quem estuda a peça confirma a origem, o preço volta ao normal e o registro guarda quem foi', () => {
  const r = run(boot(), `H.start('IJ-20', { crew: ['inventor'] }); H.go('EB-001'); const E = UVP_EQUIPMENT_ENGINE; const it = ensureItemsCatalog().find(i => i.slot === 'arma' && !i.curated); const g = E.acquire(it.id, { source: 'achado no mar' }); const low = E.sellValue(g.instId, 'LOC-001'); let act = null;
    for (let n = 2; n < 60 && !act; n++) { H.ship({}); state.crew[0].stamina = 100; act = H.acts(n).find(a => a.actId === 'estudar_peca') || null; } const inst = E.getState().items[g.instId]; return { act, low, high: E.sellValue(g.instId, 'LOC-001'), p: itemProvenance(it, inst), name: it.name };`);
  assert.ok(r.act && r.act.action.includes(r.name));
  assert.equal(r.p.confirmed, true); assert.match(r.p.state, /Bia Corda/); assert.equal(r.p.registry.length, 2);
  assert.ok(r.high > r.low);
});

t('IJ-21: registro guarda conserto e tem teto; saque mostra nome, nunca código', () => {
  const r = run(boot(), `H.start('IJ-21', { crew: [] }); H.go('EB-001'); state.meta.berries = 1e9; const E = UVP_EQUIPMENT_ENGINE; const it = ensureItemsCatalog().find(i => i.slot === 'arma' && !i.curated); const g = E.acquire(it.id, { source: 'achado no mar' }); const inst = () => E.getState().items[g.instId];
    for (let i = 0; i < 12; i++) { inst().durability = 1; const x = E.repair(g.instId); if (!x.ok) throw new Error(x.msg); } return inst().registro;`);
  assert.equal(r.length, 8); assert.match(r[0].text, /Reparada/);
});

t('IJ-22: peça com dono à mostra chama caçador; guardada, não; peça de loja nunca', () => {
  const r = run(boot(), `H.start('IJ-22', { crew: [] }); H.go('EB-001'); const E = UVP_EQUIPMENT_ENGINE; const h = () => UVP_LIVING_WORLD.encounterPressureHere().heat['fac-hun'] || 0; const it = ensureItemsCatalog().find(i => i.owner === 'Jiro Kagawa'); const g = E.acquire(it.id, { source: 'Relíquia' });
    const a = h(); const q = E.equip(g.instId); const b = h(); E.unequip('arma'); const c = h(); return { a, b, c, ok: q.ok, hunter: itemHunter(it), shop: ensureItemsCatalog().filter(i => ITEM_TUNING.shopMethods.includes(i.method) && itemHunter(i)).length, base: ensureItemsCatalog().filter(i => !i.curated && itemHunter(i)).length };`);
  assert.equal(r.ok, true);
  assert.deepEqual([r.b - r.a, r.c - r.a, r.shop, r.base, r.hunter], [1, 0, 0, 0, 'Jiro Kagawa']);
});

t('IJ-23: painel de equipamento desenha ficha, contramedida e procedência', () => {
  const r = run(boot(), `H.start('IJ-23', { crew: [] }); H.go('EB-001'); const E = UVP_EQUIPMENT_ENGINE; ['arma', 'defesa', 'acessorio', 'consumivel'].forEach(s => { const it = ensureItemsCatalog().find(i => i.slot === s && !i.curated); const g = E.acquire(it.id, { source: 'achado no mar' }); if (s === 'arma') E.equip(g.instId); }); return renderCaptainGearHtml();`);
  assert.equal((r.match(/data-gear-sheet/g) || []).length, 4);
  ['Contramedida', 'Quem fez', 'Quem procura', 'Falta evoluir'].forEach(x => assert.ok(r.includes(x), x));
  assert.doesNotMatch(r, /undefined|NaN/);
});

// ---- 5. Ilha com memória ----

t('IJ-24: postura segue a reputação, com motivo, e cobre os extremos', () => {
  const r = run(boot(), `return [100, 40, 15, 0, -10, -11, -30, -31, -60, -61, -100, NaN].map(n => islandPosture(n).posture).concat(ISLAND_POSTURE_STEPS.every(s => ATLAS_POSTURES.includes(s.posture) && ISLAND_ADVICE[s.posture]));`);
  assert.deepEqual(r, ['Aliada', 'Aliada', 'Amigável', 'Neutra', 'Neutra', 'Desconfiada', 'Desconfiada', 'Hostil', 'Hostil', 'Proibida', 'Proibida', 'Neutra', true]);
});

t('IJ-25: ato do bando muda postura, histórico, quem sofreu e quem ganhou, com teto de linhas', () => {
  const r = run(boot(), `H.start('IJ-25', { crew: [] }); H.go('EB-002'); const isl = state.currentIsland; const a = enrichIslandMetadata(isl); const d = UVP_LIVING_WORLD.recordDeed({ kind: 'libertar-ilha', key: 'x' }); const b = enrichIslandMetadata(isl);
    for (let i = 0; i < 30; i++) UVP_LIVING_WORLD.noteIsland('EB-002', { text: 'linha ' + i }); UVP_LIVING_WORLD.noteIsland('EB-002', { text: 'linha 29' }); const log = state.enginesV6.living.islandLog['EB-002']; UVP_LIVING_WORLD.noteIsland('XX-999', { text: 'x' });
    return { ok: d.ok, known: d.deed && d.deed.knownDay, a: a.history, b: b.history, pa: a.posture, pb: b.posture, len: log.length, ghost: 'XX-999' in state.enginesV6.living.islandLog, html: renderIslandHistoryHtml(b) };`);
  assert.equal(r.ok, true); assert.notEqual(r.known, null);
  assert.equal(r.pa, 'Neutra'); assert.equal(r.pb, 'Amigável');
  assert.match(r.a.entries[0].text, /primeira vez/);
  assert.match(r.b.entries[0].text, /derrubou quem oprimia/);
  assert.equal(r.b.gained, 'O povo da ilha.');
  assert.match(r.b.pending, /ainda está chegando/);
  assert.equal(r.len, 12); assert.equal(r.ghost, false);
  assert.match(r.html, /O que a ilha lembra/); assert.doesNotMatch(r.html, /undefined/);
});

t('IJ-26: ilha nunca visitada não mostra histórico nem postura decidida', () => {
  const r = run(boot(), `H.start('IJ-26', { crew: [] }); const isl = ALL_ISLANDS.find(i => i.code === 'GL-100') || ALL_ISLANDS[90]; UVP_LIVING_WORLD.noteIsland(isl.code, { text: 'Segredo.' }); const m = enrichIslandMetadata(isl); return { h: m.history, p: m.posture, s: m.whoSuffered, html: renderIslandHistoryHtml(m) };`);
  assert.deepEqual(r, { h: null, p: 'Neutra', s: 'O bando ainda não pisou aqui.', html: '' });
});

t('IJ-27: save antigo ganha a memória das ilhas pelo que já era público, uma vez só', () => {
  const r = run(boot(), `H.start('IJ-27', { crew: ['vigia'] }); H.go('EB-002'); UVP_LIVING_WORLD.recordDeed({ kind: 'salvamento', key: 'x' }); UVP_LIVING_WORLD.recordDeed({ kind: 'mercado-negro', key: 'y' });
    delete state.enginesV6.living.islandLog; delete state.enginesV6.crewLife; state.crewRelations = { 'Bia Corda::Rui Maré': 10 }; hydrateGameState(); const one = JSON.stringify(state.enginesV6.living.islandLog); hydrateGameState(); return { one: JSON.parse(one)['EB-002'].map(e => e.text), same: JSON.stringify(state.enginesV6.living.islandLog) === one, cl: state.enginesV6.crewLife, rel: Object.keys(state.crewRelations) };`);
  assert.equal(r.one.length, 2); assert.match(r.one[0], /tirou civis do perigo/); assert.equal(r.same, true);
  assert.deepEqual(r.cl, { acts: [], training: {}, watchUntilScene: 0 });
  assert.deepEqual(r.rel, ['Bia Corda | Rui Maré']);
});

t('IJ-28: passo público de facção fica na memória da ilha, uma linha só', () => {
  const r = run(boot(), `H.start('IJ-28', { crew: [] }); H.days(90); const L = state.enginesV6.living; const pub = L.moves.filter(m => m.publico && m.code); const miss = pub.slice(0, 20).filter(m => !(L.islandLog[m.code] || []).some(e => e.text === m.texto)); const dup = Object.values(L.islandLog).filter(l => new Set(l.map(e => e.day + e.text)).size !== l.length).length; return { pub: pub.length, miss: miss.length, dup };`);
  assert.ok(r.pub > 0); assert.deepEqual([r.miss, r.dup], [0, 0]);
});

// ---- 6. Local e narrador ----

t('IJ-29: o narrador recebe o que a tripulação fez, sem número', () => {
  const r = run(boot(), `H.start('IJ-29', { crew: ['carpinteiro'] }); H.go('EB-001'); let line = null; for (let n = 2; n < 20 && !line; n++) { H.ship({ hull: 40, berries: 0 }); state.crew[0].stamina = 100; H.acts(n); line = UVP_LIVING_WORLD.narratorSummary().lines.find(l => /^Por conta própria/.test(l)) || null; } return line;`);
  assert.ok(r); assert.doesNotMatch(r, FORBIDDEN);
});

console.log(`\nIdeias do jogo anterior: ${passed}/${total} testes passaram.`);
process.exit(passed === total ? 0 : 1);
