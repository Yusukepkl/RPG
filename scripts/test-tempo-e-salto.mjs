#!/usr/bin/env node
// Relógio lento e salto de tempo escolhido (0.22.0). Regras em 02 (SAGA_TUNING, TIME_SKIP), idades em 03 (openTimeSkip,
// closeTimeSkip), salto e resumo em UVP_ARCS.timeSkip (11), escolha na cena em 07.
// TS_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.TS_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  vm.runInContext(DRIVER, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, sb)) ?? 'null');

const DRIVER = `
  const T = {};
  renderAll = function () {};
  // Campanha com os arcos 2 a 5 já contados como fechados (save que chegou ao fim do arco 5).
  T.after = (seed) => {
    H.start(seed); H.go('GL-100'); UVP_ARCS.status();
    const A = H.A();
    ['arc2', 'arc3', 'arc4', 'arc5'].forEach(id => { A.arcs[id] = { status: 'concluido', startedDay: state.worldDay, completedDay: state.worldDay, late: false }; });
    A.current = 'arc5'; A.phase = null;
    ARC5_MILESTONES.forEach(m => { A.milestones[m.id] = { day: state.worldDay, text: 'teste', causeId: null }; });
  };
  T.S = () => H.A().sagas;
  /** Calma logo depois do desfecho de uma saga, da n-ésima em diante. Campanha encurtada: as sagas contam como vividas. */
  T.calmAfter = (n) => {
    T.after(T.seed); H.days(1);
    const day = state.worldDay;
    Object.assign(T.S(), { n, current: null, nextDay: day + 17 });
    T.S().history = [{ n, moldId: 'tirano', code: 'GL-110', name: 'Ilha', figure: 'Alguém', startedDay: 1, endDay: day, ending: 'semA' }];
  };
  T.morning = () => { state.enginesV6.worldSim.minuteOfDay = 480; UVP_CLOCK.getMinute(); };
  T.skips = () => (state.currentScene.options || []).filter(o => o.engineAction && o.engineAction.type === 'time_skip');
  T.fightOn = () => Boolean(state.currentScene.combatState && state.currentScene.combatState.active);
  T.pass = () => advanceScene('Olhar o mar', 'O capitão olha o mar.', { hours: 6, freeText: true });
  T.choose = (id) => { const o = T.skips().find(x => x.engineAction.choice === id); if (!o) throw new Error('sem a escolha ' + id); return advanceScene(o.label, o.outcome, Object.assign({}, o)); };
  /** Anda cenas até o convite aparecer. */
  T.untilOffer = (max) => { for (let i = 0; i < (max || 12); i++) { T.pass(); if (T.skips().length) return true; } return false; };
  T.ages = () => { const out = {}; walkAges((k, o, f) => { out[k] = o[f]; }); return out; };
  // Quem se ofereceu no cais e foi embora sai da lista: não envelheceu.
  T.diff = (a, b) => Object.keys(a).filter(k => k in b && String(a[k]) !== String(b[k]));
  T.seed = 'ts';
  window.T = T;
`;

let passed = 0;
let total = 0;
function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 10).join('\n') : e); }
}

t('TS-01 relógio lento: 20 sagas automáticas passam em perto de 2 anos, e nenhuma idade muda', () => {
  const r = run(boot(), `
    T.after('ts-01'); H.days(1);
    const day0 = state.worldDay; const before = T.ages();
    for (let i = 0; i < 400 && T.S().history.length < 20; i++) H.days(3);
    const sagas = T.S().history.length;
    return { sagas, days: state.worldDay - day0, mudou: T.diff(before, T.ages()), skipDays: state.timeControl.skipDays || 0, skip: T.S().skip || null, pessoas: Object.keys(before).length };
  `);
  assert.ok(r.sagas >= 20, 'fechou 20 sagas, fechou ' + r.sagas);
  assert.ok(r.days >= 640 && r.days <= 820, 'perto de 730 dias, foram ' + r.days);
  assert.ok(r.pessoas > 20, 'há gente com idade para conferir: ' + r.pessoas);
  assert.deepEqual(r.mudou, [], 'ninguém envelhece sem salto');
  assert.equal(r.skipDays, 0);
  assert.equal(r.skip, null, 'o relógio sozinho nunca pula nem marca salto');
});

t('TS-02 a oferta: fim de saga, de manhã, na frente da lista; e o jogo nunca escolhe sozinho', () => {
  const r = run(boot(), `
    T.seed = 'ts-02'; T.calmAfter(3);
    const ok = T.untilOffer(); const o = T.skips(); const day = state.worldDay;
    const where = state.currentScene.options.indexOf(o[0]);
    const manha = state.currentScene.dayPart;
    for (let i = 0; i < 45 && !T.fightOn(); i++) T.pass();
    return { ok, label: o.map(x => x.label), where, manha, dias: state.worldDay - day, skipDays: state.timeControl.skipDays || 0, ainda: T.skips().length, prazo: TIME_SKIP.offerDays };
  `);
  assert.ok(r.ok, 'a oferta aparece');
  assert.equal(r.label.length, 1);
  assert.match(r.label[0], /^Passar um tempo em .+ treinando$/);
  assert.equal(r.where, 0, 'na frente, senão ninguém vê');
  assert.equal(r.manha, 'manha');
  assert.equal(r.skipDays, 0, 'ignorar a oferta não pula nada');
  assert.ok(r.dias <= 13, 'os dias andam no passo da cena: ' + r.dias);
  if (r.dias > r.prazo) assert.equal(r.ainda, 0, 'a oferta passa');
});

t('TS-03 só em momento calmo: saga aberta, luta, prisão, viagem, gente presa, enterro, motim e sagas de menos escondem a oferta', () => {
  const r = run(boot(), `
    T.seed = 'ts-03'; T.calmAfter(3); T.morning();
    const see = () => { const b = UVP_ARCS.beats(state.meta.sceneNumber); return Boolean(b && b.skipOffer); };
    const v = state.enginesV6; const S = T.S(); const out = { calmo: see() };
    const during = (key, on, off) => { on(); out[key] = see(); off(); if (!see()) out[key + '-volta'] = 'não voltou'; };
    during('saga', () => { S.current = { n: 4 }; }, () => { S.current = null; });
    during('luta', () => { v.combat.fight = { defenderId: 'X' }; }, () => { v.combat.fight = null; });
    during('prisao', () => { v.living.prison = { place: 'x', sinceDay: 1 }; }, () => { v.living.prison = null; });
    during('viagem', () => { v.voyage.active = { toCode: 'GL-010' }; }, () => { v.voyage.active = null; });
    during('preso', () => { state.crew[0].captured = true; }, () => { state.crew[0].captured = false; });
    during('enterro', () => { v.living.fallen.unshift({ id: 'z', name: 'Z', day: 1, buriedDay: null }); }, () => { v.living.fallen.shift(); });
    during('motim', () => { v.crewLife.mutiny = { day: 1, ids: ['a'] }; }, () => { v.crewLife.mutiny = null; });
    during('sozinho', () => { T.keep = state.crew; state.crew = []; }, () => { state.crew = T.keep; });
    during('cedo', () => { S.n = 2; }, () => { S.n = 3; });
    during('salto-recente', () => { S.skip = { last: 3 }; S.n = 12; }, () => { S.n = 13; });
    during('chegada', () => { H.A().phase = 'chegada'; }, () => { H.A().phase = null; });
    during('tarde-demais', () => { S.history[0].endDay -= 30; }, () => { S.history[0].endDay += 30; });
    return out;
  `);
  assert.equal(r.calmo, true);
  delete r.calmo;
  for (const [k, v] of Object.entries(r)) assert.equal(v, false, k);
});

t('TS-04 o salto escolhido: o tempo passa, as idades andam, o bando treina, as feridas saram e tudo trava de novo', () => {
  const r = run(boot(), `
    T.seed = 'ts-04'; T.calmAfter(3); T.untilOffer();
    T.choose('pensar');
    const list = state.currentScene.options.map(o => o.engineAction && o.engineAction.choice);
    addInjury('Capitão', 'Corte fundo', { days: 9, severity: 'moderada' });
    const before = T.ages(); const day = state.worldDay; const S = T.S();
    const xp = () => state.crew.map(m => { const g = UVP_CREW_ENGINE.growthOf(m.id); return g.rankXp + g.systems.reduce((n, s) => n + s.xp, 0); });
    const pow = () => UVP_POWER_ENGINE.getPowerSheet().systems.reduce((n, s) => n + s.xp, 0);
    const x0 = xp(); const p0 = pow(); const news0 = state.morgansNews[0] && state.morgansNews[0].id; const last = T.S().n;
    const res = T.choose('tres-meses');
    const after = T.ages(); const changed = T.diff(before, after);
    const t1 = Object.assign({}, state.timeControl, { ageSnapshot: null });
    H.days(20);
    return { list, ok: res.ok, days: state.worldDay - 20 - day, changed: changed.length, one: changed.every(k => parseInt(after[k], 10) === parseInt(before[k], 10) + 1), pessoas: Object.keys(before).length,
      t1, depois: T.diff(after, T.ages()), cresceu: xp().map((x, i) => x > x0[i]), poder: pow() > p0, feridas: state.injuries.filter(i => i.label === 'Corte fundo').length,
      noticia: state.morgansNews[0].id !== news0, n: T.S().n - last, next: T.S().skip.last, locked: state.crew.every(m => m.lockedAge === undefined || m.lockedAge === m.age) };
  `);
  assert.deepEqual(r.list, ['um-mes', 'dois-meses', 'tres-meses', 'depois'], 'a cena vira a pergunta: por quanto tempo');
  assert.equal(r.ok, true);
  assert.ok(r.days >= 90 && r.days <= 91, 'noventa dias: ' + r.days);
  assert.ok(r.changed > r.pessoas * 0.12 && r.changed < r.pessoas * 0.4, 'perto de um quarto das pessoas fez aniversário: ' + r.changed + ' de ' + r.pessoas);
  assert.equal(r.one, true, 'um ano de cada vez');
  assert.equal(r.t1.agesLocked, true, 'travou no fim');
  assert.equal(r.t1.skip, undefined, 'sem marca de salto aberta');
  assert.equal(r.t1.skipDays, 90);
  assert.deepEqual(r.depois, [], 'depois do salto ninguém envelhece');
  assert.ok(r.cresceu.every(Boolean), 'todo mundo do bando treinou: ' + r.cresceu);
  assert.equal(r.poder, true, 'o capitão treinou');
  assert.equal(r.feridas, 0, 'a ferida sarou');
  assert.equal(r.noticia, true, 'o mundo andou');
  assert.ok(r.n <= 1, 'as sagas esperaram a volta');
  assert.equal(r.next, 3);
  assert.equal(r.locked, true);
});

t('TS-05 um ano inteiro de salto faz todo mundo envelhecer um ano, igual em toda lista onde a pessoa aparece', () => {
  const r = run(boot(), `
    T.seed = 'ts-05'; T.calmAfter(3);
    const m = state.crew[0];
    state.npcs.push({ id: 'dobro', name: m.name, age: m.age }, { id: 'texto', name: 'Seu Anselmo', age: '61 anos' }, { id: 'sem', name: 'Ninguém Sabe', age: 'desconhecida' }, { id: 'morta', name: 'Dona Lia', age: 50, alive: false });
    enforceLockedAges();
    const before = T.ages(); const mid = [];
    for (let i = 0; i < 73; i++) UVP_TRANSACTION_ENGINE.run({ name: 'salto de teste', engines: ['UVP_ARCS'], execute: () => {
      const o = openTimeSkip({ playerTimeOrder: true, choice: 'um-mes' }); if (!o.ok) throw new Error(o.code); closeTimeSkip(5);
      if (state.npcs.find(n => n.id === 'dobro').age !== m.age) mid.push(i); return { ok: true }; } });
    const after = T.ages(); const by = (id) => state.npcs.find(n => n.id === id).age;
    const off = Object.keys(before).filter(k => /^\\d+/.test(String(before[k])) && k !== 'npc:morta' && !k.startsWith('exp:') && parseInt(after[k], 10) !== parseInt(before[k], 10) + 1);
    return { off: off.slice(0, 5), mid, texto: by('texto'), sem: by('sem'), morta: by('morta'), dias: state.timeControl.skipDays };
  `);
  assert.equal(r.dias, 365);
  assert.deepEqual(r.off, [], 'todos um ano mais velhos');
  assert.deepEqual(r.mid, [], 'a mesma pessoa faz aniversário no mesmo dia nas duas listas');
  assert.equal(r.texto, '62 anos');
  assert.equal(r.sem, 'desconhecida');
  assert.equal(r.morta, 50, 'quem morreu não faz aniversário');
});

t('TS-06 só este salto passa: texto livre, marca falsa, escolha velha, abertura das idades e pacote são barrados', () => {
  const r = run(boot(), `
    T.seed = 'ts-06'; T.calmAfter(3);
    const day = state.worldDay; const code = (r) => r && r.gate ? r.gate.violations.map(v => v.code).join() : (r && r.ok ? 'passou' : JSON.stringify(r));
    const ea = { type: 'time_skip', choice: 'tres-meses' }; const out = {};
    out.texto = code(advanceScene('Fazer um time skip até o fim', 'x', {}));
    out.extenso = code(advanceScene('Passar dois anos treinando na montanha', 'x', {}));
    out.semMarca = code(advanceScene('Ficar aqui', 'x', { engineAction: ea }));
    out.marcaFalsa = code(advanceScene('Ficar aqui', 'x', { engineAction: ea, playerTimeOrder: true }));
    out.marcaEmOutra = code(advanceScene('Pular 30 dias', 'x', { engineAction: { type: 'rest_respiro' }, playerTimeOrder: true }));
    out.direto = UVP_ARCS.timeSkip('tres-meses').ok;
    out.inventada = UVP_ARCS.timeSkip('dez-anos').ok;
    const tx = (f) => { let x; UVP_TRANSACTION_ENGINE.run({ name: 't', engines: ['UVP_ARCS'], execute: () => { x = f(); return { ok: true }; } }); return x; };
    out.foraDeTx = openTimeSkip({ playerTimeOrder: true, choice: 'um-mes' }).code;
    out.semPedido = tx(() => openTimeSkip({ choice: 'um-mes' })).code;
    out.longo = tx(() => openTimeSkip({ playerTimeOrder: true, choice: 'um-ano' })).code;
    state.timeControl.agesLocked = false; const age = state.crew[0].age; state.crew[0].age = 90; H.days(1);
    out.forcada = [state.timeControl.agesLocked, state.crew[0].age === age];
    out.livre = UVP_NARRATIVE_ENGINE.readFreeMove('Quero passar cinco anos treinando').ok;
    out.dias = state.worldDay - day;
    // Escolha velha: pensou, seguiu a vida, e só então tenta usar a duração.
    T.untilOffer(); T.choose('pensar'); const old = T.skips().find(o => o.playerTimeOrder); T.pass();
    out.velha = code(advanceScene(old.label, old.outcome, Object.assign({}, old)));
    out.skipDays = state.timeControl.skipDays || 0;
    return out;
  `);
  for (const k of ['texto', 'extenso', 'semMarca', 'marcaFalsa', 'marcaEmOutra', 'velha']) assert.match(r[k], /LOCK-NO-TIMESKIP/, k + ': ' + r[k]);
  assert.equal(r.direto, false);
  assert.equal(r.inventada, false);
  assert.equal(r.foraDeTx, 'EXCL-AGE-PROGRESSION');
  assert.equal(r.semPedido, 'EXCL-FORCED-TIMESKIP');
  assert.equal(r.longo, 'EXCL-FORCED-TIMESKIP');
  assert.deepEqual(r.forcada, [true, true], 'idade aberta por fora fecha sozinha e a idade volta');
  assert.equal(r.livre, false, 'texto livre recebe uma resposta, não um salto');
  assert.ok(r.dias <= 1);
  assert.equal(r.skipDays, 0);
  const upd = fs.readFileSync('scripts/update-engine.mjs', 'utf8');
  assert.match(upd, /agesLocked\\s\*:\\s\*false/, 'pacote que abre as idades continua barrado');
});

t('TS-07 o resumo aparece uma vez, em prosa, com quem envelheceu, o bando, as ilhas, os cartazes e o rival, sem número', () => {
  const r = run(boot(), `
    T.seed = 'ts-07'; T.calmAfter(3); T.untilOffer(); T.choose('pensar'); T.choose('dois-meses');
    const one = state.currentScene; const ps = one.paragraphs.filter(p => ['O tempo que passou', 'Quem volta', 'O que mudou lá fora', 'Notícia velha'].includes(p.emotion));
    const saved = JSON.parse(JSON.stringify(T.S().skip.report.parts));
    T.pass();
    return { title: one.title, ps, luta: Boolean(one.combatState && one.combatState.active), crew: state.crew.map(m => m.name), rival: state.rivalCrew.captainName, saved,
      depois: state.currentScene.paragraphs.filter(p => ps.some(x => x.text === p.text)).length, guardado: T.S().skip.report };
  `);
  assert.match(r.title, /^Dois meses depois, em /);
  assert.equal(r.luta, false, 'ninguém chega atirando na cena da volta');
  assert.equal(r.ps.length, 4);
  const text = r.ps.map(p => p.text).join(' ');
  for (const n of r.crew) assert.ok(text.includes(n), 'conta de ' + n);
  assert.ok(text.includes(r.rival), 'conta do rival');
  assert.match(text, /anivers/, 'fala de idade');
  assert.match(text, /cartaz/, 'fala dos cartazes');
  assert.ok(!/\d|\brank\b|\bHP\b|\bXP\b|est[áa]gio|n[íi]vel|undefined|\{|\}|—|escolhid|herdeir|profec/i.test(text), 'sem número nem nome de sistema: ' + text);
  assert.ok(text.length < 1500, 'prosa curta: ' + text.length);
  assert.equal(r.depois, 0, 'não volta na cena seguinte');
  assert.equal(r.guardado, null);
});

t('TS-08 raro: outro salto só dez sagas depois, e recusar cala a oferta até a próxima saga', () => {
  const r = run(boot(), `
    T.seed = 'ts-08'; T.calmAfter(3); T.untilOffer(); T.choose('pensar'); T.choose('depois');
    const see = () => { T.morning(); const b = UVP_ARCS.beats(state.meta.sceneNumber); return Boolean(b && b.skipOffer); };
    const S = T.S(); const out = { recusou: see() };
    const close = (n) => { S.n = n; S.current = null; S.history[0] = Object.assign({}, S.history[0], { n, endDay: state.worldDay }); S.nextDay = state.worldDay + 17; };
    close(4); out.proxima = see();
    T.pass(); if (!T.skips().length) T.untilOffer(); T.choose('pensar'); T.choose('um-mes');
    out.feito = S.skip.last;
    for (const n of [5, 9, 13, 14]) { close(n); out['s' + n] = see(); }
    return out;
  `);
  assert.deepEqual(r, { recusou: false, proxima: true, feito: 4, s5: false, s9: false, s13: false, s14: true });
});

t('TS-09 se o salto quebra no meio, tudo volta: dia, idades e trava', () => {
  const r = run(boot(), `
    T.seed = 'ts-09'; T.calmAfter(3); T.untilOffer(); T.choose('pensar');
    const before = T.ages(); const day = state.worldDay; const o = T.skips().find(x => x.engineAction.choice === 'tres-meses');
    const real = tickInjuriesByDays; let calls = 0;
    tickInjuriesByDays = (n) => { calls += 1; if (calls === 9) throw new Error('quebra de teste'); return real(n); };
    let res; try { res = advanceScene(o.label, o.outcome, Object.assign({}, o)); } catch (e) { res = { ok: false, jogou: e.message }; }
    tickInjuriesByDays = real; enforceLockedAges();
    return { calls, dias: state.worldDay - day, mudou: T.diff(before, T.ages()), trava: state.timeControl.agesLocked, marca: state.timeControl.skip || null, skipDays: state.timeControl.skipDays || 0 };
  `);
  assert.equal(r.calls, 9);
  assert.ok(r.dias <= 1, 'o salto não valeu: ' + r.dias);
  assert.deepEqual(r.mudou, []);
  assert.equal(r.trava, true);
  assert.equal(r.marca, null);
  assert.equal(r.skipDays, 0);
});

t('TS-10 motim no meio da estada interrompe o salto, e só os dias vividos contam', () => {
  const r = run(boot(), `
    T.seed = 'ts-10'; T.calmAfter(3); T.untilOffer(); T.choose('pensar');
    const real = tickInjuriesByDays; let calls = 0;
    tickInjuriesByDays = (n) => { calls += 1; if (calls === 10) state.enginesV6.crewLife.mutiny = { day: state.worldDay, leaderId: state.crew[0].id, ids: state.crew.slice(0, 2).map(m => m.id) }; return real(n); };
    T.choose('tres-meses'); tickInjuriesByDays = real;
    return { skipDays: state.timeControl.skipDays, title: state.currentScene.title, text: state.currentScene.paragraphs.map(p => p.text).join(' '), motim: Boolean(state.enginesV6.crewLife.mutiny), trava: state.timeControl.agesLocked };
  `);
  assert.equal(r.skipDays, 30);
  assert.match(r.title, /^Antes do combinado, em /);
  assert.match(r.text, /a conversa azedou/);
  assert.equal(r.motim, true, 'o capitão ainda pode responder ao motim');
  assert.equal(r.trava, true);
});

t('TS-11 save antigo abre sem mudança; marca de salto presa no save some; idades do salto sobrevivem a salvar e abrir', () => {
  const r = run(boot(), `
    T.seed = 'ts-11'; T.calmAfter(3);
    const old = JSON.parse(JSON.stringify(state)); delete old.enginesV6.arcs.sagas.skip;
    const ages = T.ages();
    const back = migrateStateSchema(JSON.parse(JSON.stringify(old)));
    const st = back.state || back.data || back;
    const same = JSON.stringify(st.crew) === JSON.stringify(old.crew) && JSON.stringify(st.enginesV6.arcs.sagas) === JSON.stringify(old.enginesV6.arcs.sagas) && JSON.stringify(st.timeControl) === JSON.stringify(old.timeControl);
    const torn = JSON.parse(JSON.stringify(old)); torn.timeControl.agesLocked = false; torn.timeControl.skip = { choice: 'um-mes' };
    const fixed = migrateStateSchema(torn); const tc = (fixed.state || fixed.data || fixed).timeControl;
    T.untilOffer(); T.choose('pensar'); T.choose('tres-meses');
    const after = T.ages();
    const saveOk = saveState();
    const saved = localStorage.getItem(STORAGE_KEY);
    const savedSnapshot = saved ? JSON.parse(saved).timeControl.ageSnapshot : null;
    state = loadState();
    hydrateGameState();
    return {
      same, saveOk, snapshotMatches: Object.keys(savedSnapshot || {}).every(k => String(savedSnapshot[k]) === String(after[k])),
      tc: { locked: tc.agesLocked, skip: tc.skip || null }, andou: T.diff(ages, after).length, voltou: T.diff(after, T.ages())
    };
  `);
  assert.equal(r.same, true, 'o save antigo não muda');
  assert.equal(r.saveOk, true, 'o estado novo fica salvo pelo caminho normal');
  assert.equal(r.snapshotMatches, true, 'o save contém as idades atualizadas no snapshot');
  assert.deepEqual(r.tc, { locked: true, skip: null });
  assert.ok(r.andou > 0);
  assert.deepEqual(r.voltou, [], 'as idades do save valem ao abrir');
});

t('TS-12 na calma entre sagas o descanso toma dias; fora dela continua uma noite', () => {
  const r = run(boot(), `
    T.seed = 'ts-12'; T.calmAfter(1);
    const rest = () => { for (let i = 0; i < 12; i++) { T.pass(); const o = state.currentScene.options.find(x => x.engineAction && x.engineAction.type === 'rest_respiro'); if (o && !T.fightOn()) return o; } return null; };
    const a = rest(); const d = state.worldDay; advanceScene(a.label, a.outcome, Object.assign({}, a)); const dias = state.worldDay - d;
    T.S().nextDay = state.worldDay; H.days(1);
    const b = rest();
    return { a: [a.label, a.hours], dias, saga: Boolean(T.S().current), b: b && [b.label, b.hours || null] };
  `);
  assert.match(r.a[0], /dias/);
  assert.ok(r.dias >= 2 && r.dias <= 3, 'uns dias: ' + r.dias);
  assert.equal(r.saga, true);
  assert.ok(r.b, 'com saga aberta o descanso continua na lista');
  assert.equal(r.b[1], null);
});

console.log(`[test-tempo-e-salto] ${passed}/${total}`);
if (passed !== total) process.exit(1);
