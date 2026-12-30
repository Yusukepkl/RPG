#!/usr/bin/env node
// Raça na criação e elementos na luta (ADR 0020). RE-01 a RE-08: raça. RE-09 a RE-15: elementos. RE-16: saves antigos.
// RE-17: equilíbrio entre raças. RE-N01 e RE-N02 jogam a criação e uma luta no Chromium real, 390 x 844, com o servidor na porta 3000.
// RE_ONLY=ID[,ID] roda só os testes com esses prefixos. RE_SHOTS=pasta grava as imagens do navegador.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { FIGHT_SETUP } from './lib/fight-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const ONLY = (process.env.RE_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
const ELEMENT_IDS_T = ['fogo', 'agua', 'gelo', 'raio', 'vento', 'terra', 'luz', 'sombra'];
const HUMAN = 'COR-RAC-01', CORAL = 'COR-RAC-02', WING = 'COR-RAC-03', FUR = 'COR-RAC-04', GIANT = 'COR-RAC-05', CLAY = 'SEL-RAC-04';

/** Jogo novo na VM. start: null só abre; objeto começa a campanha de luta com essas escolhas. */
function run(code, start) {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(ARCS_DRIVER, r.sandbox);
  if (start) vm.runInContext(FIGHT_SETUP(undefined, start), r.sandbox);
  return JSON.parse(JSON.stringify(vm.runInContext(`(() => { const mean = (l) => l.reduce((s, n) => s + n, 0) / Math.max(1, l.length); const F = UVP_COMBAT_RESOLVER; const dealt = (o) => (o.result ? Number(o.result.totalDamage) || 0 : 0); const taken = (o) => (o.reply ? Number(o.reply.totalDamage) || 0 : 0); ${code} })()`, r.sandbox)) ?? 'null');
}

let passed = 0;
let total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try {
    await fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 12).join('\n') : e);
  }
}

await t('RE-01 raças: todas as das culturas do códex, cada uma com corpo, uma vantagem e uma desvantagem', () => {
  const r = run(`return RACES.map(x => ({ id: x.id, name: x.name, culture: x.culture, look: x.look, good: x.good, bad: x.bad, body: x.body, world: x.world, lines: x.lines, rules: x.rules, neutral: x.neutral }));`);
  const base = 'docs/lore/codex/culturas';
  const lore = fs.readdirSync(base).filter(c => fs.existsSync(`${base}/${c}/racas.md`))
    .flatMap(c => [...fs.readFileSync(`${base}/${c}/racas.md`, 'utf8').matchAll(/^## ([A-Z]{3}-RAC-\d+)\b/gm)]).map(m => m[1]);
  assert.ok(lore.length >= 13, 'o códex tem raças das culturas');
  assert.deepEqual(r.map(x => x.id).sort(), [...new Set(lore)].sort(), 'nenhuma inventada, nenhuma de fora');
  assert.equal(r[0].id, HUMAN);
  // Cada cultura vem junta, com nome e sem o nome da obra.
  const vistas = [];
  r.forEach((x, i) => { if (i === 0 || x.culture !== r[i - 1].culture) { assert.ok(!vistas.includes(x.culture), 'cultura separada: ' + x.culture); vistas.push(x.culture); } });
  vistas.forEach(c => assert.ok(c && !/\(/.test(c), 'cultura com nome limpo: ' + c));
  r.forEach(x => {
    ['name', 'look', 'good', 'bad', 'body', 'world'].forEach(k => assert.ok(x[k], x.id + ' sem ' + k));
    const said = JSON.stringify([x.name, x.look, x.good, x.bad, x.lines]);
    assert.ok(!/escolhid|herdeir|linhagem|sangue especial|dom de|destinad|profecia/i.test(said), x.id + ' fala de nascença: ' + said);
    assert.ok(Math.abs(x.rules.hp) <= 6 && Object.values(x.rules.elem).every(m => m >= 0.85 && m <= 1.15), x.id + ' tem traço grande demais');
    assert.ok(x.lines.every(l => l.text.includes('{cap}') || l.text.length > 20));
  });
  const loose = r.filter(x => x.neutral).map(x => x.name);
  if (loose.length) console.log('    ainda sem regra (entram neutras):', loose.join(', '));
  // Toda raça com regra, menos o humano, muda alguma coisa para melhor e alguma para pior na conta; ofício e região existem.
  const jobs = run(`return NPC_PROFESSIONS.map(p => p.id);`);
  const lands = run(`return ATLAS_LANDMARKS.map(x => x.region);`);
  r.filter(x => x.id !== HUMAN && !x.neutral).forEach(x => {
    const u = x.rules; const places = [u.base].concat(Object.values(u.grounds), Object.values(u.skies));
    const steps = places.flatMap(m => Object.entries(m).map(([k, v]) => (k === 'breath' ? -v : v))).concat(u.hp, -u.food, u.swim === 'bem' ? 1 : u.swim === 'mal' ? -1 : 0, ...Object.values(u.elem).map(m => 1 - m), u.clearSight.length);
    assert.ok(steps.some(n => n > 0), x.id + ' sem vantagem na regra'); assert.ok(steps.some(n => n < 0), x.id + ' sem desvantagem na regra');
    assert.ok(places.every(m => Object.values(m).every(n => Math.abs(n) <= 8)), x.id + ' tem peso grande demais');
    u.meet.likes.concat(u.meet.dislikes).forEach(j => assert.ok(jobs.includes(j), `${x.id}: ofício ${j} não existe`));
    Object.keys(u.prices).filter(k => k !== 'rest').concat(x.lines.flatMap(l => l.at || [])).forEach(k => assert.ok(lands.includes(k), `${x.id}: região ${k} não existe`));
    assert.ok(x.lines.length >= 2 && !/[—–]/.test(JSON.stringify(x.lines)), x.id + ' sem falas do porto');
  });
  assert.deepEqual([r[0].rules.hp, r[0].rules.elem, r[0].rules.prices, r[0].lines], [0, {}, {}, []], 'humano não ganha nem perde');
});

await t('RE-02 criação: sem raça fica humano, a escolhida entra na ficha, código que não existe é recusado', () => {
  const code = (race) => `const cc = UVP_CHARACTER_CREATION; const st = cc.startCampaign({ name: 'Rui Maré', age: 22, description: 'Arpoador.', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'chakra', path: 'VIA-CHK-AGUA', race: ${race}, seed: 'raca' }, cc.drawFruitOptions(() => 0.3));
    const me = st.ok ? getAllSheetMembers().find(m => m.isCaptain) : null; return { ok: st.ok, errors: st.errors, race: state.captainCanon.race, el: state.captainCanon.element, sheet: me && [me.race.name, me.element], started: Boolean(state.started) };`;
  const none = run(code('undefined'));
  assert.deepEqual([none.ok, none.race, none.sheet], [true, HUMAN, ['Humano', 'agua']]);
  assert.deepEqual(run(code(`'${GIANT}'`)).sheet, ['Gigante das Correntes', 'agua']);
  const bad = run(code(`'RAC-LIXO'`));
  assert.deepEqual([bad.ok, bad.errors, bad.started], [false, ['Raça desconhecida.'], false]);
});

await t('RE-03 corpo: vida, esquiva, fôlego, visão e fome mudam pouco, e só pela raça', () => {
  const read = `return { hp: F.getActorVitals('PLAYER').maxHp, axes: Math.round(F.getActorVitals(T.foe.id).maxHp),
    dodge: battleMods('porto', [], captainRace().rules).esquiva, deck: battleMods('conves', ['vento'], captainRace().rules).esquiva, heat: battleMods('porto', ['calor'], captainRace().rules).breath, cold: battleMods('porto', ['frio'], captainRace().rules).breath, slow: battleMods('porto', ['neblina'], captainRace().rules).slowWatch };`;
  const h = run(read, { race: HUMAN }), g = run(read, { race: GIANT }), w = run(read, { race: WING }), f = run(read, { race: FUR }), c = run(read, { race: CLAY });
  assert.ok(g.hp > h.hp && g.hp <= h.hp * 1.07, `${g.hp} x ${h.hp}`);
  assert.ok(w.hp < h.hp || h.hp === 80, `${w.hp} x ${h.hp}`);
  assert.equal(g.axes, h.axes, 'a vida do inimigo não muda');
  assert.deepEqual([g.dodge - h.dodge, w.deck - h.deck, f.heat - h.heat], [-5, 12, 3]);
  assert.deepEqual([h.slow, f.slow], [true, false], 'quem enxerga na neblina observa no tempo normal');
  assert.equal(c.heat, 0, 'fôlego nunca vira ganho');
});

await t('RE-04 água: quem nada bem bate melhor lá dentro e pesca mais; com fruta comida, afunda como qualquer um', () => {
  const code = `const wet = () => { T.set(T.foe.id, 100); return mean(T.many({ inWater: true }, 60).map(dealt)); };
    const one = [captainSwim(), wet()]; T.tx(() => { state.captainCanon.powerSheet.fruit = { name: 'Fruta de Teste', type: 'Paramecia', element: null }; }); return { one, two: captainSwim() };`;
  const h = run(code, { race: HUMAN }), c = run(code, { race: CORAL });
  assert.deepEqual([h.one[0], c.one[0]], ['comum', 'bem']);
  assert.ok(c.one[1] > h.one[1], `${c.one[1]} x ${h.one[1]}`);
  assert.deepEqual([h.two, c.two], ['mal', 'mal']);
  const fish = (race) => run(`const got = []; for (let i = 0; i < 40 && !got.length; i++) { H.scene(); T.hour(13); const s = UVP_NARRATIVE_ENGINE.generateScene({ sceneNumber: state.meta.sceneNumber, worldDay: state.worldDay, label: 'Teste', outcome: 'Tarde.', state, cap: 'Rui Maré', sideCrew: null, snap: null }); s.options.filter(o => /^Pescar/.test(o.label)).forEach(o => got.push(o.suppliesDelta)); } return { got: got[0], base: DAY_PART_JOBS.pesca.supplies };`, { race });
  const a = fish(HUMAN), b = fish(CORAL);
  assert.deepEqual([a.got, b.got], [a.base, a.base + 1]);
});

await t('RE-05 o mundo trata diferente: preço com motivo escrito, e ofício que gosta ou não gosta', () => {
  const code = `const view = islandMarketView(state); const all = JSON.stringify(view);
    const mk = (id, prof) => { const e = { id, name: 'Pessoa ' + id, role: prof, profession: prof, kind: 'civil', rank: 'E', origin: 'Original' }; const r = UVP_NPC_ENGINE.meet(e, { id }); const n = state.npcs.find(x => x.id === id); return [r.ok, n && n.relationScore]; };
    return { said: /Como tratam um/.test(all), who: (all.match(/Como tratam um [^"]+/) || [])[0], like: mk('NPC-X1', 'pescador'), hate: mk('NPC-X2', 'guarda_cais'), meh: mk('NPC-X3', 'tecelao'), again: mk('NPC-X1', 'pescador') };`;
  const h = run(code, { race: HUMAN }), c = run(code, { race: CORAL });
  assert.equal(h.said, false);
  assert.equal(c.who, 'Como tratam um Coralino aqui');
  assert.deepEqual([h.like[1], h.hate[1]], [h.meh[1], h.meh[1]]);
  assert.deepEqual([c.like, c.hate, c.meh, c.again], [[true, 1], [true, -1], [true, h.meh[1]], [true, 1]], 'um passo, uma vez só');
});

await t('RE-06 o porto repara no corpo, de vez em quando, sem repetir a frase', () => {
  const code = `const seen = []; for (let i = 0; i < 60; i++) { H.scene(); const s = UVP_NARRATIVE_ENGINE.generateScene({ sceneNumber: state.meta.sceneNumber, worldDay: state.worldDay, label: 'Teste', outcome: 'O dia anda.', state, cap: 'Rui Maré', sideCrew: null, snap: null }); s.paragraphs.filter(p => p.emotion === 'Quem olha').forEach(p => seen.push([i, p.text])); } return seen;`;
  assert.deepEqual(run(code, { race: HUMAN }), []);
  const c = run(code, { race: GIANT });
  assert.ok(c.length >= 2 && c.length <= 15, 'apareceu ' + c.length);
  assert.ok(c.every(x => !x[1].includes('{')), JSON.stringify(c));
  c.slice(1).forEach((x, i) => { assert.notEqual(x[1], c[i][1]); assert.ok(x[0] - c[i][0] >= 5, 'espaço entre as falas'); });
});

await t('RE-07 imagem e narrador: o pedido leva o corpo da raça; o do humano continua o mesmo de antes', () => {
  const code = `const s = illustrationSubject('pessoa', getAllSheetMembers().find(m => m.isCaptain)); return { look: s.data.raceLook, key: s.key, ask: JSON.stringify(UVP_ILLUSTRATIONS.fichaOf(s)), prose: captainLookForProse(state) };`;
  const h = run(code, { race: HUMAN }), g = run(code, { race: GIANT });
  assert.deepEqual([h.look, h.prose], ['', '']);
  assert.match(g.look, /ossatura descomunal/);
  assert.ok(/ossatura descomunal/.test(g.ask) && !/ossatura/.test(h.ask), 'pedido de imagem: ' + g.ask);
  assert.match(g.prose, /^Gigante das Correntes: ossatura/);
  assert.notEqual(h.key, g.key, 'raça nova pede imagem nova');
});

await t('RE-08 nenhum nome de obra nas raças, nos elementos nem na ficha do capitão', () => {
  const c = run(`return POWER_SYSTEMS_12.map(systemCultureName);`);
  assert.ok(new Set(c).size === 12 && c.every(Boolean), 'cada poder com o nome da cultura dele: ' + c);
  const r = run(`return JSON.stringify([RACES, ELEMENT_TABLE, POWER_SYSTEMS_12.map(systemCultureName), captainSheetSkills()]);`, { race: HUMAN });
  assert.ok(!/one piece|naruto|bleach|marvel|\bdc\b|mink|skypie|tontatta|buccaneer|lunari/i.test(r));
});

await t('RE-09 códex: todo elemento de técnica, caminho e fruta existe na tabela; o resto fica sem', () => {
  const r = run(`const techs = POWER_SYSTEMS_12.flatMap(s => s.techniques.map(x => [x.id, x.element || null])); return { techs, fruits: FRUITS_CATALOG.map(f => [f.name, f.element || null]), paths: POWER_PATHS.map(p => [p.id, p.element || null]), ids: ELEMENT_IDS };`);
  assert.deepEqual(r.ids, ['fogo', 'agua', 'gelo', 'raio', 'vento', 'terra', 'luz', 'sombra']);
  [r.techs, r.fruits, r.paths].forEach(list => {
    list.forEach(([id, el]) => assert.ok(el === null || r.ids.includes(el), id + ': ' + el));
    assert.ok(list.some(x => x[1]) && list.some(x => !x[1]), 'uns têm, outros não');
  });
});

await t('RE-10 tabela de tipos: nada zera, todo elemento fere bem algum e é aguentado por algum, e a natureza da energia continua mandando', () => {
  const r = run(`const all = ELEMENT_IDS.flatMap(a => ELEMENT_IDS.concat([null, 'lixo']).map(b => [a, b, elementEdge(a, b)])); const m = ELEMENT_IDS.map(id => [id, elementMatchups(id)]);
    const P = UVP_POWER_ENGINE; const hit = (el, d) => P.resolveInteraction({ systemId: 'haki', nature: 'FISICO', element: el, defenderNature: 'FISICO', defenderElement: d }).multiplier; return { all, m, base: hit(null, 'fogo'), strong: hit('agua', 'fogo'), weak: hit('vento', 'fogo') };`);
  r.all.forEach(([a, b, v]) => assert.ok([0.75, 1, 1.25].includes(v), `${a}>${b}: ${v}`));
  ELEMENT_IDS_T.forEach(a => { const row = r.all.filter(x => x[0] === a && ELEMENT_IDS_T.includes(x[1])); assert.ok(row.some(x => x[2] > 1) && row.some(x => x[2] < 1), a + ': fere bem algum e é aguentado por algum'); });
  assert.equal(r.all.find(x => x[0] === 'luz' && x[1] === 'sombra')[2], 1.25); assert.equal(r.all.find(x => x[0] === 'sombra' && x[1] === 'luz')[2], 1.25);
  [['fogo', 'gelo'], ['gelo', 'agua'], ['agua', 'fogo'], ['terra', 'raio'], ['raio', 'agua']].forEach(([a, b]) => assert.equal(r.all.find(x => x[0] === a && x[1] === b)[2], 1.25, a + '>' + b));
  r.m.forEach(([id, m]) => assert.ok(m.weakTo.length >= 1 && m.weakTo.length <= 3, id));
  assert.ok(Math.abs(r.strong / r.base - 1.25) < 0.01 && Math.abs(r.weak / r.base - 0.75) < 0.01, JSON.stringify(r));
});

const WATER = { affinityId: 'chakra', path: 'VIA-CHK-AGUA' };
/** Técnica do capitão com elemento próprio, no estágio 3. */
const PICK = `T.stage(3); const tech = UVP_POWER_ENGINE.combatTechniques().find(x => x.element === 'agua' && x.power > 0); if (!tech) throw new Error('sem técnica de água'); T.seek(s => s.ground === 'mata' && !s.goal && !s.skies.length);
  const power = (el, patch) => { T.element(el); T.stage(3); T.set(T.foe.id, 200); T.set('PLAYER', 100); T.fight(Object.assign({ habit: {}, intent: 'golpe', foeOpen: false }, patch)); return T.many({ powerTechniqueId: tech.id }, 60).filter(o => o.element); };`;

await t('RE-11 golpe do capitão: contra o elemento fraco rende mais, contra o que resiste rende menos, e nunca zera; técnica que não fere não conta elemento', () => {
  const r = run(`${PICK} const avg = (l) => mean(l.map(dealt)); const a = power('fogo'), b = power('raio'), c = power('vento'); return { fire: avg(a), none: avg(b), earth: avg(c), edge: [a[0].element, c[0].element], min: Math.min(...c.map(dealt)), step: (T.element('fogo'), T.stage(3), T.fight({ habit: {} }), T.many({ powerTechniqueId: 'CHK-60' }, 5).some(o => o.element)) };`, WATER);
  assert.ok(r.fire > r.none && r.none > r.earth, JSON.stringify(r));
  assert.ok(r.min > 0);
  assert.equal(r.step, false, 'Névoa Baixa só ajuda a se mexer');
  assert.deepEqual([r.edge[0].id, r.edge[0].foe, r.edge[0].edge, r.edge[1].edge], ['agua', 'fogo', 1.25, 0.75]);
});

await t('RE-12 lugar e tempo: a chuva segura o fogo e ajuda a água; o teto vale com tudo somado', () => {
  const r = run(`const el = (g, s) => battleMods(g, s).elements; const all = Object.keys(BATTLE_GROUNDS).flatMap(g => { const k = Object.keys(BATTLE_SKIES); return Array.from({ length: 2 ** k.length }, (_, i) => Object.values(el(g, k.filter((_, j) => i >> j & 1)))).flat(); });
    return { dry: el('ruina', []), rain: el('ruina', ['chuva']), cold: el('ruina', ['frio']), night: el('ruina', ['noite']), min: Math.min(...all), max: Math.max(...all) };`);
  assert.ok(r.rain.fogo < 1 && r.rain.agua > 1 && r.rain.raio > 1, JSON.stringify(r.rain));
  assert.ok(r.cold.gelo > 1 && r.cold.fogo < 1);
  assert.ok(r.night.sombra > r.dry.sombra);
  assert.ok(r.min >= 0.7 && r.max <= 1.3, `${r.min} a ${r.max}`);
});

await t('RE-13 golpe do inimigo: pega mais em quem é fraco ao elemento, menos em quem aguenta, dentro do teto da rodada', () => {
  const code = `T.seek(s => s.ground === 'mata' && !s.goal && !s.skies.length); const at = (el) => { T.element(el); T.set(T.foe.id, 100); T.set('PLAYER', 100); T.fight({ intent: 'golpe', habit: {}, captainOpen: false }); const l = T.many({ act: 'guarda' }, 80).concat(T.many({}, 80)).filter(o => o.foeElement); return { mult: l.length ? l[0].foeElement.mult : null, hit: mean(l.map(taken)) }; };
    return { el: state.captainCanon.element, raio: at('raio'), fogo: at('fogo'), max: COMBAT_ROUND.foeTurn.maxMult };`;
  const r = run(code, WATER);
  assert.equal(r.el, 'agua');
  assert.ok(r.raio.mult > 1 && r.fogo.mult < 1, JSON.stringify(r));
  assert.ok(r.raio.hit > r.fogo.hit, JSON.stringify(r));
  const coral = run(code, Object.assign({ race: CORAL }, WATER));
  assert.ok(coral.fogo.mult > r.fogo.mult, 'fogo dói mais no Coralino: ' + JSON.stringify(coral));
});

await t('RE-14 observar: o elemento só aparece depois de lido, com o que fere mais e menos; sem poder, "nenhum"', () => {
  const r = run(`T.element('fogo'); T.seek(s => !s.skies.length && !s.goal); T.fight({ read: 0 }); const blind = F.roundChoices(T.foe.id).sight; const hidden = JSON.stringify(state.currentScene || {}); let o = null; for (let i = 0; i < 4 && !(o && o.sight.element); i++) { T.set('PLAYER', 100); o = T.go({ act: 'observar' }); } const seen = o.sight.element; T.element(null); return { blind: blind.element, here: blind.here, seen, none: F.roundChoices(T.foe.id).sight.element };`, WATER);
  assert.equal(r.blind, null);
  assert.deepEqual([r.seen.id, r.seen.weakTo, r.seen.resists], ['fogo', ['agua', 'terra'], ['fogo', 'gelo', 'vento', 'luz']]);
  assert.deepEqual([r.none.id, r.none.weakTo, r.none.onMe], [null, [], 1]);
});

await t('RE-15 cena: o elemento entra na prosa sem número e na conta com motivo, sem marca de texto sobrando', () => {
  const r = run(`${PICK} const out = []; const skies = ['', 'chuva', 'neblina', 'frio', 'calor', 'vento', 'noite'];
    ['fogo', 'vento', 'raio', null].forEach(el => { for (let i = 0; i < 6; i++) { T.element(el); T.stage(3); T.set(T.foe.id, 100); T.set('PLAYER', 100); if (state.enginesV6.combat.fight) T.fight({ foeOpen: false, intent: 'golpe', goal: null }); const s = T.scene({ type: 'combat', powerTechniqueId: tech.id }); out.push([el, s.paragraphs.map(p => p.text).join(' '), (s.mechanicalNotes || []).join(' ')]); } });
    return out;`, WATER);
  const of = (el) => r.filter(x => x[0] === el);
  assert.ok(of('fogo').some(x => /Água contra fogo: o golpe rende mais/.test(x[2])), of('fogo').map(x => x[2]).join('\n'));
  assert.ok(of('vento').some(x => /Água contra vento: o golpe rende menos/.test(x[2])));
  assert.ok(of('fogo').some(x => /chia e some em vapor|a chama se afoga/.test(x[1])), of('fogo').map(x => x[1]).join('\n'));
  assert.ok(!r.some(x => /\{\w+\}|undefined|null|NaN|×/.test(x[1])), 'marca sobrando na prosa');
});

await t('RE-16 saves antigos: vira humano sem elemento, lixo no campo não quebra, e a luta no meio segue', () => {
  const r = run(`T.element('fogo'); T.fight({ read: 1 }); T.tx(() => { state.captainCanon.race = 'RAC-LIXO'; delete state.captainCanon.element; });
    hydrateCanonRulesAndSupernovas(); const old = [state.captainCanon.race, state.captainCanon.element]; T.tx(() => { delete state.captainCanon.race; }); hydrateCanonRulesAndSupernovas(); T.set('PLAYER', 100);
    const o = T.go({}); return { old, again: state.captainCanon.race, ok: o.ok, mult: o.foeElement && o.foeElement.mult, name: captainRace().name };`, WATER);
  assert.deepEqual([r.old, r.again, r.ok, r.name], [[HUMAN, null], HUMAN, true, 'Humano']);
  assert.ok(r.mult === null || r.mult > 0.7);
});

/** 60 lutas de até 6 rodadas, em lugar, tempo, hora e elemento variados: a média da vida que o capitão tirou menos a que perdeu, em parte da vida cheia de cada um. */
const BALANCE = `let score = 0, n = 0, rounds = 0; const acts = [{}, { act: 'tentar', tryKind: 'esquiva' }, { heavy: true }, { act: 'guarda' }, { act: 'tentar', tryKind: 'engano' }, { act: 'tentar', tryKind: 'ambiente' }];
  for (let d = 0; d < 60; d++) {
    T.tx(() => { state.enginesV6.worldSim.day += 3; state.enginesV6.combat.fight = null; state.enginesV6.combat.playerStamina = 100; state.enginesV6.combat.playerFatigue = 0; state.injuries = []; state.enginesV6.combat.turnCount = 5000 + d * 20; });
    T.hour([9, 15, 22][d % 3]); T.element(['fogo', 'agua', 'raio', 'vento', 'terra', null][d % 6]);
    const max = F.getActorVitals('PLAYER').maxHp; T.set('PLAYER', max); T.set(T.foe.id, 100);
    for (let i = 0; i < 6 && T.hp('PLAYER') > 25 && T.hp(T.foe.id) > 25; i++) { const o = T.go(acts[(i + d) % 6]); if (o.ok) rounds += 1; else T.go({}); if (o.ended) break; }
    score += (100 - T.hp(T.foe.id)) / 100 - (max - T.hp('PLAYER')) / max; n += 1;
  } return { s: score / n, n, rounds, name: captainRace().name };`;
if (process.env.RE_BALANCE) {
  console.log(JSON.stringify(run(BALANCE, { race: process.env.RE_BALANCE })));
  process.exit(0);
}

await t('RE-17 equilíbrio: nenhuma raça sai muito melhor nem muito pior do que o humano', async () => {
  // Uma raça por processo, quatro de cada vez: um jogo por raça em fila levariam minutos.
  const ids = run(`return RACES.map(x => x.id);`);
  const list = [];
  let queue = 0;
  const next = async () => {
    for (let i = queue++; i < ids.length; i = queue++) {
      const { stdout } = await promisify(execFile)(process.execPath, [fileURLToPath(import.meta.url)], { env: Object.assign({}, process.env, { RE_ONLY: 'nenhum', RE_BALANCE: ids[i] }) });
      list[i] = JSON.parse(stdout.trim().split('\n').pop());
    }
  };
  await Promise.all([next(), next(), next(), next()]);
  const human = list[0].s;
  console.log('   ', list.map(x => `${x.name} ${((x.s - human) * 100).toFixed(1)}`).join(' | '));
  list.forEach(x => { assert.ok(x.n === 60 && x.rounds > 120, x.name + ': lutas curtas demais'); assert.ok(Math.abs(x.s - human) <= 0.05, `${x.name}: ${x.s} x ${human}`); });
});

// --- No celular: a criação com raça e uma luta com fraqueza de elemento ---

const SHOTS = process.env.RE_SHOTS || '';
async function phone(play) {
  const { page, close } = await openRealBrowser();
  try {
    await page.size(390, 844, true);
    await page.openGame();
    const shoot = async (file, target) => {
      if (!SHOTS) return;
      await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await page.eval(`new Promise(ok => { const b = document.getElementById('toast-box'); if (b) b.innerHTML = ''; ${target}.scrollIntoView({ block: 'start', behavior: 'instant' }); window.scrollBy({ top: -80, behavior: 'instant' }); setTimeout(ok, 500); })`);
      const shot = await page.send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SHOTS, file + '.png'), Buffer.from(shot.data, 'base64'));
      await page.size(390, 844, true);
    };
    await play(page, shoot);
    assert.ok(await page.eval('document.documentElement.scrollWidth - innerWidth') <= 0, 'sobra de largura');
    assert.deepEqual(page.exceptions, [], 'sem erro na página');
  } finally {
    close();
  }
}

await t('RE-N01 no celular: criação com raça, sem perder o nome digitado, em poucos toques, até a ficha', () => phone(async (page, shoot) => {
  const start = Date.now();
  const first = await page.eval(`(() => { const d = document.querySelector('details[data-fold="raca"]'); return { open: d.open, picked: d.querySelector('summary strong').textContent, n: d.querySelectorAll('input[name="init-race"]').length, all: RACES.length, groups: [...new Set(RACES.map(x => x.culture))].filter(c => !d.textContent.includes(c)) }; })()`);
  assert.deepEqual([first.open, first.picked, first.groups], [false, 'Humano', []], 'começa em Humano, com a lista fechada e o nome de cada cultura');
  assert.ok(first.n >= 13 && first.n === first.all, `${first.n} raças na tela, ${first.all} no jogo (RE-01 confere com o códex)`);
  const picked = await page.eval(`(() => {
    document.getElementById('init-cap-only').value = 'Nara Quilha'; document.getElementById('init-desc').value = 'Mergulhadora de poucas palavras.';
    document.querySelector('details[data-fold="raca"] summary').click();
    document.querySelector('input[name="init-race"][value="COR-RAC-02"]').click();
    const d = document.querySelector('details[data-fold="raca"]'); const small = [...d.querySelectorAll('label')].filter(l => l.getBoundingClientRect().height < 44).length;
    return { name: document.getElementById('init-cap-only').value, desc: document.getElementById('init-desc').value, title: d.querySelector('summary strong').textContent, open: d.open, focus: document.activeElement.value, small, text: d.textContent };
  })()`);
  assert.deepEqual([picked.name, picked.desc, picked.title, picked.open, picked.focus, picked.small], ['Nara Quilha', 'Mergulhadora de poucas palavras.', 'Coralino', true, 'COR-RAC-02', 0]);
  assert.match(picked.text, /Bom: Nada como peixe/);
  assert.match(picked.text, /Ruim: /);
  await shoot('01-criacao-raca', `document.querySelector('details[data-fold="raca"]')`);
  const sheet = await page.eval(`(async () => {
    document.getElementById('btn-start-campaign').click(); for (let i = 0; i < 80 && !state.started; i++) await new Promise(ok => setTimeout(ok, 50));
    selectedCrewSheetName = 'Nara Quilha'; jumpToTab('tripulacao'); for (let i = 0; i < 80 && !document.getElementById('ficha-raca'); i++) await new Promise(ok => setTimeout(ok, 50));
    const f = document.getElementById('ficha-raca'); return { race: state.captainCanon.race, text: f ? f.textContent : '' };
  })()`);
  assert.equal(sheet.race, CORAL);
  assert.match(sheet.text, /Raça: Coralino[\s\S]*guelras[\s\S]*Bom:[\s\S]*Ruim:[\s\S]*Elemento do corpo:/);
  await shoot('02-ficha-raca', `document.getElementById('ficha-raca')`);
  assert.ok(Date.now() - start < 60000, 'a criação cabe em menos de um minuto');
}));

await t('RE-N02 no celular: observar mostra o elemento e a tabela, e a técnica certa fere mais', () => phone(async (page, shoot) => {
  await page.eval(ARCS_DRIVER);
  await page.eval(FIGHT_SETUP(undefined, Object.assign({ race: CORAL }, WATER)));
  await page.eval(`UVP_PACOTES.pedir('mundo', cultureTechniquePack('chakra'))`);
  const r = await page.eval(`(async () => {
    const text = (id) => (document.getElementById(id) || { textContent: '' }).textContent.replace(/\\s+/g, ' ').trim();
    const draw = () => { state.currentScene = UVP_NARRATIVE_ENGINE.generateScene({ sceneNumber: state.currentScene.id, worldDay: state.worldDay, label: 'Teste', outcome: state.currentScene.premise, state, cap: state.meta.captainName, sideCrew: null, snap: null, fight: state.currentScene.combatState }); renderJogar(); jumpToTab('jogar'); };
    const tap = async (find) => { const n = state.meta.sceneNumber; const o = state.currentScene.options.find(find); if (!o) throw new Error('escolha ausente: ' + state.currentScene.options.map(x => x.label).join(' | ')); const b = document.querySelector('[data-opt="' + o.id + '"]'); const box = b.closest('details'); if (box) box.open = true; b.click(); for (let i = 0; i < 80 && state.meta.sceneNumber === n; i++) await new Promise(ok => setTimeout(ok, 50)); return o; };
    T.element('fogo'); T.stage(3); T.hour(10); T.seek(s => s.skies.includes('chuva') && !s.goal); T.set('PLAYER', 100); T.set(T.foe.id, 100); T.scene({ type: 'combat' }); T.fight({ goal: null, read: 0 }); T.set('PLAYER', 100); T.set(T.foe.id, 100); draw();
    const before = text('cena-luta-elemento');
    for (let i = 0; i < 4 && !document.getElementById('cena-luta-elemento'); i++) { T.set('PLAYER', 100); T.set(T.foe.id, 100); await tap(o => o.engineAction.type === 'combat_watch'); }
    const after = text('cena-luta-elemento'); T.stage(3); T.set('PLAYER', 100); T.set(T.foe.id, 100); T.fight({ intent: 'golpe' }); draw();
    document.getElementById('cena-luta-elemento').open = true; const lugar = document.getElementById('cena-luta-lugar').closest('details'); lugar.open = true;
    window.RE_tap = tap;
    return { before, after, rows: document.querySelectorAll('#cena-luta-elemento tbody tr').length, here: text('cena-luta-lugar-elementos'), hint: state.currentScene.options.filter(o => o.engineAction && o.engineAction.powerTechniqueId).map(o => o.label + ' / ' + o.prioridade), wide: document.documentElement.scrollWidth - innerWidth };
  })()`);
  assert.equal(r.before, '', 'antes de observar, a tela não conta o elemento');
  assert.match(r.after, /fogo\. Fere mais: água e terra\. Fere menos: fogo, gelo, vento e luz/);
  assert.equal(r.rows, 8);
  assert.match(r.here, /Mais força para .*água.*; menos força para .*fogo/);
  assert.ok(r.hint.some(x => /Água contra fogo: fere mais/.test(x)), r.hint.join(' | '));
  assert.ok(r.wide <= 0);
  await shoot('03-luta-elemento', `document.getElementById('cena-luta')`);
  const hit = await page.eval(`(async () => { await window.RE_tap(o => /Água contra fogo/.test(o.prioridade || '')); return { notes: state.currentScene.mechanicalNotes.join(' '), story: document.getElementById('cena-narracao').textContent }; })()`);
  assert.match(hit.notes, /Água contra fogo: o golpe rende mais\./);
  await shoot('04-luta-golpe', `document.getElementById('cena-atual')`);
}));

console.log(`\n${passed}/${total} testes de raça e elementos passaram.`);
process.exit(passed === total ? 0 : 1);
