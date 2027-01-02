#!/usr/bin/env node
// Mapa de One Piece e dificuldade por região (REGION_DIFFICULTY, módulo 01).
// Confere as faixas de rank de cada região, as ilhas das 12 tradições (docs/lore/codex/ilhas/mapa-e-ilhas.md),
// a Ilha dos Homens-Peixe e o Inferno como lugares, as rotas novas e a migração dos nomes antigos de cultura.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { FAIXAS } from './codex/ilhas-do-mapa.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const SCALE = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
/** Faixas combinadas com o Jhon e com a lore (PR 14). */
const EXPECTED = {
  'Mar do Leste': ['E', 'C'], 'Mar do Oeste': ['E', 'B'], 'Mar do Norte': ['D', 'B'], 'Mar do Sul': ['D', 'B'],
  'Grande Linha': ['B', 'S'], 'Ilha dos Homens-Peixe': ['B', 'A'], 'Ilhas do Céu': ['B', 'SS'],
  'Novo Mundo': ['A', 'SSS'], 'Portal do Inferno': ['S', 'SS'], 'Inferno': ['SS', 'SSS']
};

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)));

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
    console.log('  ->', e && e.message ? e.message.split('\n').slice(0, 6).join('\n') : e);
  }
}

const sb = boot();

t('MAP-01 faixas de rank de cada região batem com o combinado', () => {
  const regions = run(sb, 'REGION_DIFFICULTY.regions');
  assert.deepEqual(Object.keys(regions).sort(), Object.keys(EXPECTED).sort());
  Object.entries(EXPECTED).forEach(([k, [min, max]]) => {
    assert.equal(regions[k].min, min, k + ' min');
    assert.equal(regions[k].max, max, k + ' max');
  });
});

t('MAP-02 toda ilha do códex fica dentro da faixa da sua região (Secreta +1, Lendária +2)', () => {
  const out = run(sb, `ALL_ISLANDS.filter(i => {
    const r = regionRankRange(i);
    const idx = RANK_TIERS.indexOf(i.tier);
    return idx < RANK_TIERS.indexOf(r.min) || idx > RANK_TIERS.indexOf(r.max) || i.region !== r.region;
  }).map(i => i.code + ':' + i.tier)`);
  assert.deepEqual(out, []);
  const eb = run(sb, `[...new Set(ALL_ISLANDS.filter(i => i.region === 'Mar do Leste' && i.specialZone === 'Superfície').map(i => i.tier))].sort()`);
  assert.deepEqual(eb, ['C', 'D', 'E'], 'Mar do Leste comum só tem E, D e C');
  const nm = run(sb, `[...new Set(ALL_ISLANDS.filter(i => i.region === 'Novo Mundo').map(i => i.tier))]`);
  nm.forEach(tr => assert.ok(SCALE.indexOf(tr) >= SCALE.indexOf('A'), 'Novo Mundo começa em A: ' + tr));
});

t('MAP-03 Ilhas do Céu só acima da Grande Linha e do Novo Mundo', () => {
  const seas = run(sb, `[...new Set(ALL_ISLANDS.filter(i => i.specialZone === 'Ilha do Céu').map(i => i.sea))].sort()`);
  assert.deepEqual(seas, ['Grande Linha', 'Novo Mundo']);
  assert.equal(run(sb, `ALL_ISLANDS.filter(i => i.specialZone === 'Ilha do Céu').every(i => i.region === 'Ilhas do Céu')`), true);
});

t('MAP-04 Ilha dos Homens-Peixe, Portal GL-013 e Inferno existem como lugares', () => {
  const r = run(sb, `({
    total: ALL_ISLANDS.length, expected: ISLANDS_TOTAL,
    hp: ALL_ISLANDS.find(i => i.code === 'HP-001'),
    gate: ALL_ISLANDS.find(i => i.code === 'GL-013'),
    inf: ALL_ISLANDS.find(i => i.code === 'IF-001'),
    names: new Set(ALL_ISLANDS.map(i => i.name)).size
  })`);
  assert.equal(r.total, 2608); // 2202 das cotas + 11 ilhas de marco (LOC) no fim do mar + 395 do Atlas, das culturas, das zonas perigosas e dos monumentos de Runeterra (ATLAS_NOVAS)
  assert.equal(r.total, r.expected);
  assert.equal(r.names, r.total, 'nomes únicos');
  assert.equal(r.hp.name, 'Ilha dos Homens-Peixe');
  assert.equal(r.hp.region, 'Ilha dos Homens-Peixe');
  assert.match(r.hp.background, /Linha Vermelha/);
  assert.equal(r.gate.region, 'Portal do Inferno');
  assert.ok(['S', 'SS'].includes(r.gate.tier));
  assert.equal(r.gate.culture, 'Fortalezas do Ferro Negro');
  assert.equal(r.inf.region, 'Inferno');
  assert.ok(['SS', 'SSS'].includes(r.inf.tier));
});

t('MAP-05 ilhas das 12 tradições, com peso por região, e só Secreta/Lendária como rumor', () => {
  const r = run(sb, `(() => {
    const per = {};
    ALL_ISLANDS.forEach(i => { per[i.region] = per[i.region] || {}; per[i.region][i.culture] = (per[i.region][i.culture] || 0) + 1; });
    return {
      cultures: CULTURES.length,
      unknown: ALL_ISLANDS.filter(i => !CULTURES.includes(i.culture)).length,
      rumorWrong: ALL_ISLANDS.filter(i => i.rumorOnly !== (i.specialZone === 'Ilha Secreta' || i.specialZone === 'Ilha Lendária')).length,
      north: per['Mar do Norte'], south: per['Mar do Sul'], east: per['Mar do Leste'], gl: Object.keys(per['Grande Linha']).length
    };
  })()`);
  assert.equal(r.cultures, 12);
  assert.equal(r.unknown, 0);
  assert.equal(r.rumorWrong, 0);
  const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(e => e[0]);
  // A terra natal aparece logo depois dos Corsários (seção 2 do mapa-e-ilhas.md).
  assert.ok(top(r.north).slice(0, 3).includes('Clãs de Selos'), 'Mar do Norte: selos');
  assert.ok(top(r.south).slice(0, 3).includes('Oficinas da Troca'), 'Mar do Sul: alquimia');
  assert.equal(top(r.east)[0], 'Corsários');
  assert.equal(r.gl, 12, 'Grande Linha tem as 12 tradições');
});

t('MAP-06 14 locais da viagem: Homens-Peixe na passagem para o Novo Mundo e Inferno só pelo portal', () => {
  const r = run(sb, `(() => {
    const db = window.UVP_EXPANSAO_COLOSSAL.db;
    const routes = db.routes.map(x => x.from.slice(0, 7) + '>' + x.to.slice(0, 7));
    const v = window.UVP_VOYAGE_ENGINE;
    return {
      locs: db.locations.length,
      regions: db.locations.map(l => l.id + ':' + l.region),
      routes,
      down: v.planVoyage('LOC-005', 'LOC-013'), up: v.planVoyage('LOC-013', 'LOC-010'), hell: v.planVoyage('LOC-007', 'LOC-014')
    };
  })()`);
  assert.equal(r.locs, 14);
  assert.ok(r.regions.includes('LOC-007:Portal do Inferno'));
  assert.ok(r.regions.includes('LOC-009:Ilhas do Céu'));
  assert.ok(r.regions.includes('LOC-013:Ilha dos Homens-Peixe'));
  assert.ok(r.regions.includes('LOC-014:Inferno'));
  assert.ok(!r.routes.includes('LOC-005>LOC-010'), 'sem atalho direto para o Novo Mundo');
  assert.ok(r.routes.includes('LOC-005>LOC-013') && r.routes.includes('LOC-013>LOC-010'));
  assert.deepEqual(r.routes.filter(x => x.endsWith('LOC-014')), ['LOC-007>LOC-014']);
  assert.equal(r.down.baseDays, 9);
  assert.equal(r.up.baseDays, 7);
  assert.equal(r.hell.baseDays, 2);
});

t('MAP-07 linhagem do background vem da tradição declarada do local', () => {
  const r = run(sb, `(() => {
    const db = window.UVP_EXPANSAO_COLOSSAL.db;
    const eng = window.UVP_BACKGROUND_ENGINE;
    return ['LOC-002', 'LOC-010', 'LOC-013'].map(id => eng.enrichEntity('island', db.locations.find(l => l.id === id), { forGm: false }).popInspiration);
  })()`);
  assert.match(r[0], /Portos de Detetives/);
  assert.match(r[1], /Guildas de Ca[cç]adores/);
  assert.match(r[2], /Corsários/);
});

t('MAP-08 saves antigos: nomes das 7 culturas viram as 12 tradições', () => {
  const r = run(sb, `(() => {
    const st = { factions: [{ culture: 'Shinobi (Naruto)' }], npcs: [{ culture: 'Alquimia/Espada (Outras)', origin: 'Original' }], shichibukai: [{ origin: 'One Piece (Clássica)' }], currentIsland: { culture: 'Vigília/Heroica (Marvel/DC)' } };
    const n = migrateLegacyCultures(st);
    return { n, st, norm: normalizeCulture('Mutante/Linhagem (X-Men)') };
  })()`);
  assert.equal(r.n, 4);
  assert.equal(r.st.factions[0].culture, 'Clãs de Selos');
  assert.equal(r.st.npcs[0].culture, 'Oficinas da Troca');
  assert.equal(r.st.npcs[0].origin, 'Original');
  assert.equal(r.st.shichibukai[0].origin, 'Corsários');
  assert.equal(r.st.currentIsland.culture, 'Portos de Detetives');
  assert.equal(r.norm, 'Atóis dos Despertos');
});

t('MAP-08b a cultura perdeu o nome da obra, e os lugares das ilhas seguem os mesmos', () => {
  const r = run(sb, `(() => {
    const i = ALL_ISLANDS.find(x => x.code === 'EB-002');
    const names = (culture) => generateDistinctIslandPlaces(Object.assign({}, i, { culture })).map(p => p.name);
    return CULTURES.map(c => [cultureSeedLabel(c), names(c).join('|') === names(cultureSeedLabel(c)).join('|')]);
  })()`);
  assert.equal(r.length, 12);
  r.forEach(([label, same]) => { assert.ok(label.endsWith(")"), label); assert.ok(same, label); });
});

t('MAP-09 outros bandos ficam no rank da região onde atuam', () => {
  const out = run(sb, `(typeof OTHER_CREWS_CATALOG !== 'undefined' ? OTHER_CREWS_CATALOG : LIVING_CREWS_600).filter(c => {
    const r = regionRankRange(c.sea); const i = RANK_TIERS.indexOf(c.tier);
    return i < RANK_TIERS.indexOf(r.min) || i > RANK_TIERS.indexOf(r.max);
  }).map(c => c.id + ':' + c.sea + ':' + c.tier)`);
  assert.deepEqual(out, []);
});

t('MAP-10 com o mundo andando, os bandos rivais só ficam em mares que comportam o rank deles', () => {
  const out = run(sb, `(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    cc.startCampaign({ name: 'Teste Mapa', age: 20, description: '', classId: 'navegador', mode: 'so_afinidade', affinityId: 'haki' }, cc.drawFruitOptions(() => 0.5));
    for (let d = 0; d < 24; d++) pulseLivingWorld();
    return state.otherCrews.filter(c => {
      const r = regionRankRange(c.sea); const i = RANK_TIERS.indexOf(c.tier);
      return i < RANK_TIERS.indexOf(r.min) || i > RANK_TIERS.indexOf(r.max);
    }).map(c => c.name + ':' + c.sea + ':' + c.tier);
  })()`);
  assert.deepEqual(out, []);
});

// ---- Mapa completo e travas de viagem (ADR 0014) ----

t('MAP-11 as ilhas do Atlas, das culturas e de Runeterra entram pelo ID do códex, cada uma no seu mar', () => {
  const novas = run(sb, 'ATLAS_NOVAS');
  const tabela = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'scripts', 'codex', 'ilhas-do-mapa.json'), 'utf8')).ilhas;
  assert.equal(novas.length, Object.keys(tabela).length);
  novas.forEach(i => {
    assert.deepEqual([i.code, i.pos], [tabela[i.ref].code, tabela[i.ref].pos], i.ref);
    assert.ok(FAIXAS[i.region].length && SCALE.indexOf(i.tier) >= 0, i.ref);
    assert.ok(i.authority && i.economy && i.background && i.rumorHook, i.ref + ' sem texto');
  });
  const by = (ref) => novas.find(i => i.ref === ref);
  assert.equal(by('atlas-vila-do-laranjal-costa-do-circo-vermelho').sea, 'Mar do Leste');
  assert.equal(by('atlas-porto-das-bolhas-duplas-entrada-do-reino').region, 'Ilha dos Homens-Peixe');
  assert.equal(by('atlas-praia-dos-anjos').region, 'Ilhas do Céu');
  assert.equal(by('atlas-nucleo-do-abismo-vermelho-o-campanario-submerso').region, 'Inferno');
  assert.equal(new Set(run(sb, 'ALL_ISLANDS.map(i => i.code)')).size, 2608, 'códigos únicos');
  // Zonas perigosas das culturas e monumentos e cerco do Vazio de Runeterra também são parada no mar (01/01).
  assert.equal(by('COR-ZNP-triangulo-florian').name, 'Mar da Névoa Muda', 'zona usa o nome em português');
  assert.equal(by('COR-ZNP-triangulo-florian').islandType, 'hostil');
  assert.equal(by('RUN-VZ-001').sea, 'Grande Linha', 'o cerco do Vazio fica na Grande Linha');
  assert.equal(by('RUN-MON-docas-da-matanca').sea, 'Mar do Leste');
  assert.equal(novas.filter(i => /-ZNP-/.test(i.ref)).length, 36, 'três zonas perigosas por cultura');
  assert.equal(novas.filter(i => /^RUN-(MON|VZ)-/.test(i.ref)).length, 90, 'monumentos e cerco do Vazio');
});

t('MAP-12 as faixas do gerador do códex são as de REGION_DIFFICULTY', () => {
  const regions = run(sb, 'REGION_DIFFICULTY.regions');
  assert.deepEqual(Object.fromEntries(Object.entries(regions).map(([k, v]) => [k, [v.min, v.max]])), FAIXAS);
  assert.deepEqual(run(sb, 'Object.keys(REGION_SEA_RULES).sort()'), Object.keys(regions).sort());
});

t('MAP-13 travas: agulha, Agulha Eterna, revestimento e Ponteiro de Rota do Novo Mundo, uma por uma', () => {
  const r = run(sb, `(() => {
    const at = (region, lo, hi) => baseIslandsOfRegion(region).find(i => atlasPos(i) >= lo && atlasPos(i) <= hi && !i.rumorOnly).code;
    const isl = (c) => ALL_ISLANDS.find(i => i.code === c);
    const why = (a, b, gear, own) => { const x = voyageBlockFor(voyageLegBetween(isl(a), isl(b)), own !== false, gear); return x ? x.code : null; };
    const g1 = at('Grande Linha', 14, 20), g2 = at('Grande Linha', 80, 95), g3 = at('Grande Linha', 200, 210), gEnd = at('Grande Linha', 340, 380);
    const n1 = at('Novo Mundo', 1, 60), n3 = at('Novo Mundo', 150, 200), n5 = at('Novo Mundo', 280, 300);
    const LP = { logPose: 'Ponteiro de Rota' }, NM = { logPose: 'Ponteiro de Rota do Novo Mundo' };
    const coat = (g) => Object.assign({ coated: true }, g);
    const skyGL = ALL_ISLANDS.find(i => i.region === 'Ilhas do Céu' && i.sea === 'Grande Linha').code;
    return {
      semAgulha: why(g1, g2, {}), comAgulha: why(g1, g2, LP), longe: why(g1, g3, LP), eterna: why(g1, g3, { eternal: [g3] }),
      blueLivre: why('EB-001', 'EB-300', {}), outroMarSemNavio: why('EB-001', 'WB-001', {}, false), passagem: why(g1, g2, {}, false),
      desceSemCasco: why(gEnd, 'HP-001', LP), desce: why(gEnd, 'HP-001', coat(LP)), desceCedo: why(g1, 'HP-001', coat(LP)),
      sobeSemAgulha: why('HP-001', n1, coat(LP)), sobe: why('HP-001', n1, coat(NM)), sobeSemCasco: why('HP-001', n1, NM),
      nmComum: why(n1, n3, LP), nmLonge: why(n1, n5, NM),
      ceuCascoFraco: why(g1, skyGL, { logPose: 'Ponteiro de Rota', hull: 40 }), ceu: why(g1, skyGL, { logPose: 'Ponteiro de Rota', hull: 90 }), ceuOutroMar: why(n1, skyGL, NM),
      inferno: why(g1, 'IF-001', LP), infernoPelaBoca: why('GL-013', 'IF-001', {}), infernoSaida: why('IF-001', g2, LP),
      travessia: why('EB-001', n1, coat(NM))
    };
  })()`);
  assert.deepEqual(r, {
    semAgulha: 'NEEDLE', comAgulha: null, longe: 'NEEDLE_FAR', eterna: null,
    blueLivre: null, outroMarSemNavio: 'NO_SHIP', passagem: null,
    desceSemCasco: 'COATING', desce: null, desceCedo: 'DIVE_FAR',
    sobeSemAgulha: 'NEEDLE', sobe: null, sobeSemCasco: 'COATING',
    nmComum: 'NEEDLE', nmLonge: 'NEEDLE_FAR',
    ceuCascoFraco: 'SKY_HULL', ceu: null, ceuOutroMar: 'SKY_SEA',
    inferno: 'HELL_GATE', infernoPelaBoca: null, infernoSaida: 'HELL_GATE',
    travessia: 'STOPOVER'
  });
});

const CAMPANHA = `UVP_CHARACTER_CREATION.startCampaign({ name: 'Rui Teste', age: 24, description: 'Capitão.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', seed: 'mapa-viagem' }, UVP_CHARACTER_CREATION.drawFruitOptions(() => 0.5));
  const V = UVP_VOYAGE_ENGINE; const sl = state.enginesV6.voyage; state.meta.shipName = 'Maré Alta'; state.meta.berries = 2000000; state.enginesV6.craft.wear.hull = 100;
  const go = (c) => { sl.active = null; setCurrentIsland(c); };
  const arrive = () => { const notes = []; for (let i = 0; i < 90 && sl.active; i++) { state.meta.supplies = 90; notes.push(...(UVP_WORLD_SIM.advanceDays(1, 'teste').voyageNotes || [])); } return notes.join(' '); };`;

t('MAP-14 a loja do porto vende só o que falta, cobra uma vez e a compra abre o caminho', () => {
  const r = run(boot(), `(() => { ${CAMPANHA}
    const b0 = state.meta.berries; const blue = V.navShop().map(x => x.id); const lp = V.buyNavGear('log-pose'); const paid = b0 - state.meta.berries; const twice = V.buyNavGear('log-pose');
    go('GL-345'); const end = V.navShop().map(x => x.kind); const c = V.buyNavGear('revestimento');
    const pose = V.navShop().find(x => x.kind === 'poseEterna'); const far = V.planVoyage(null, pose.code).block; const p = V.buyNavGear(pose.id); const after = V.planVoyage(null, pose.code).block;
    state.meta.berries = 10; const poor = V.buyNavGear('gravar'); const left = state.meta.berries;
    state.meta.shipName = ''; const noShip = V.navShop().length;
    return { blue, lp: lp.ok, paid, price: lp.cost, twice: twice.code, needle: state.logPose, end, c: c.ok, coated: V.navGear().coated, far: far && far.code, p: p.ok, after, poor: poor.code, left, noShip };
  })()`);
  assert.deepEqual([r.blue, r.lp, r.paid, r.twice, r.needle], [['log-pose'], true, r.price, 'NOT_FOR_SALE', 'Ponteiro de Rota']);
  assert.ok(r.end.includes('revestimento') && r.end.includes('gravarPose') && !r.end.includes('logPoseNovoMundo'), r.end.join());
  assert.deepEqual([r.c, r.coated, r.p, r.after, r.poor, r.left, r.noShip], [true, true, true, null, 'COST-BERRIES', 10, 0]);
});

t('MAP-15 a descida gasta o revestimento só na volta à superfície, e lá embaixo se vende a agulha do Novo Mundo', () => {
  const r = run(boot(), `(() => { ${CAMPANHA}
    state.logPose = 'Ponteiro de Rota'; sl.nav.coated = true; go('GL-385'); const down = V.startVoyage(null, 'HP-001', false); arrive(); const there = state.islandCode; const still = sl.nav.coated;
    const nm = baseIslandsOfRegion('Novo Mundo').find(i => !i.rumorOnly).code; const block = V.planVoyage(null, nm).block; const buy = V.buyNavGear('log-pose-nm');
    const up = V.startVoyage(null, nm, false); const notes = arrive();
    return { down: down.ok, there, still, block: block.code, buy: buy.ok, up: up.ok, sea: ALL_ISLANDS.find(i => i.code === state.islandCode).sea, coated: sl.nav.coated, burst: /revestimento do casco estourou/.test(notes) };
  })()`);
  assert.deepEqual(r, { down: true, there: 'HP-001', still: true, block: 'NEEDLE', buy: true, up: true, sea: 'Novo Mundo', coated: false, burst: true });
});

t('MAP-16 save de antes das travas ganha a agulha do mar onde já estava, e só uma vez', () => {
  const r = run(boot(), `(() => { ${CAMPANHA}
    const old = (code) => { go(code); state.logPose = 'Nenhum'; delete sl.nav; const first = V.grantOldSaveNeedle(); const g = V.navGear(); return [first, g.logPose, g.coated, V.grantOldSaveNeedle()]; };
    return { eb: old('EB-001'), gl: old('GL-100'), hp: old('HP-001'), nm: old('NM-100') };
  })()`);
  assert.deepEqual(r, { eb: [true, 'Nenhum', false, false], gl: [true, 'Ponteiro de Rota', false, false], hp: [true, 'Ponteiro de Rota', true, false], nm: [true, 'Ponteiro de Rota do Novo Mundo', false, false] });
});

t('MAP-17 o clima muda a rota: contorno custa dias e corta o risco, e tempestade ou neblina tiram do rumo', () => {
  const r = run(boot(), `(() => { ${CAMPANHA}
    state.logPose = 'Ponteiro de Rota'; go('GL-100'); const a = V.planVoyage(null, 'GL-130'); const b = V.planVoyage(null, 'GL-130', { route: 'contorno' });
    let drift = 0, max = 0;
    for (let k = 0; k < 24; k++) {
      go('GL-100');
      if (!V.startVoyage(null, 'GL-130', false).ok) { UVP_WORLD_SIM.advanceDays(1, 'espera'); continue; }
      const vg = sl.active; arrive(); max = Math.max(max, vg.driftDays); if (vg.driftDays) drift++;
    }
    return { days: b.days - a.days, risk: b.weatherRiskPct < a.weatherRiskPct, seen: a.outlook.seen.length, seenB: b.outlook.seen.every(d => d.label && d.region), danger: a.danger, drift, max };
  })()`);
  assert.ok(r.days >= 1 && r.risk && r.seen === 1 && r.seenB, JSON.stringify(r));
  assert.ok(['Baixo', 'Médio', 'Alto', 'Extremo'].includes(r.danger));
  assert.ok(r.drift > 0 && r.max <= 2, JSON.stringify(r));
});

t('MAP-18 toda ilha tem de 1 a 3 partes; explorar gasta os dias e os víveres dela, rende uma vez e não repete', () => {
  const s2 = boot();
  const all = run(s2, `ALL_ISLANDS.map(i => islandParts(i).map(p => p.id))`);
  assert.ok(all.every(p => p.length >= 1 && p.length <= 3 && new Set(p).size === p.length));
  assert.deepEqual([...new Set(all.flat())].sort(), ['gruta', 'ruina', 'vila']);
  const r = run(s2, `(() => { ${CAMPANHA}
    const out = {};
    for (const id of ['ruina', 'gruta', 'vila']) {
      const isl = ALL_ISLANDS.find(i => i.region === 'Mar do Leste' && islandParts(i).some(p => p.id === id)); go(isl.code); state.meta.supplies = 80; const p = V.partsHere().find(x => x.id === id);
      const d0 = state.worldDay, chest = JSON.stringify(state.meta).length, npcs = state.npcs.length, b0 = state.meta.berries; const x = V.explorePart(id); const again = V.explorePart(id);
      out[id] = { ok: x.ok, days: state.worldDay - d0 === p.days, food: state.meta.supplies <= 80 - p.supplies, paid: state.meta.berries >= b0, met: state.npcs.length - npcs, again: again.code, mark: V.partsHere().find(x => x.id === id).exploredDay > 0, found: x.found.length > 0, note: x.note };
    }
    state.meta.supplies = 1; go('EB-050'); const hungry = V.explorePart(V.partsHere()[0].id).code;
    return { out, hungry };
  })()`);
  Object.entries(r.out).forEach(([id, x]) => assert.deepEqual([x.ok, x.days, x.food, x.paid, x.again, x.mark, x.found], [true, true, true, true, 'ALREADY_DONE', true, true], id + ' ' + JSON.stringify(x)));
  assert.equal(r.out.vila.met, 1);
  assert.equal(r.hungry, 'COST-SUPPLIES');
});

t('MAP-19 ninguém fica preso: de qualquer ponto da Grande Linha e do Novo Mundo há sempre uma próxima parada', () => {
  const r = run(boot(), `(() => { ${CAMPANHA}
    const stuck = []; let hops = 0;
    for (const [needle, codes] of [['Nenhum', ['GL-001', 'GL-150', 'GL-300', 'GL-398']], ['Ponteiro de Rota', ['GL-001', 'GL-200', 'GL-398']], ['Ponteiro de Rota', ['NM-001', 'NM-200', 'NM-398']]]) {
      state.logPose = needle; codes.forEach(c => { go(c); if (!V.suggestDestinations().length) stuck.push(needle + ' ' + c); });
    }
    state.logPose = 'Ponteiro de Rota'; go('GL-010'); while (state.islandCode !== 'GL-300' && hops < 12) { const n = V.nextStopToward('GL-300'); if (!n) break; go(n.code); hops++; }
    return { stuck, at: state.islandCode, hops };
  })()`);
  assert.deepEqual(r.stuck, []);
  assert.equal(r.at, 'GL-300');
  assert.ok(r.hops >= 4 && r.hops <= 6, 'paradas: ' + r.hops);
});

t('MAP-20 o relatório de cada região traz a regra, a faixa, o tempo de hoje e o que falta ao bando', () => {
  const r = run(boot(), `(() => { ${CAMPANHA}
    const all = REGION_DIFFICULTY.order.map(x => V.seaReport(x)); const hp = V.seaReport('Ilha dos Homens-Peixe'); state.meta.shipName = ''; const noShip = V.seaReport('Grande Linha').needs;
    return { ok: all.every(x => x.rule && x.min && x.max && x.weather.label && x.islands > 0), here: all.filter(x => x.here).map(x => x.region), hp: hp.needs, noShip };
  })()`);
  assert.equal(r.ok, true);
  assert.deepEqual(r.here, ['Mar do Leste']);
  // Dos quatro mares, a porta da Grande Linha vem antes de tudo o que fica depois dela (ADR 0034).
  assert.deepEqual(r.hp.filter(n => ['Navio próprio', 'Revestimento do casco'].includes(n.label)), [{ label: 'Navio próprio', ok: true }, { label: 'Revestimento do casco', ok: false }]);
  assert.ok(r.hp.some(n => /ilhas lembram do bando/.test(n.label)) && r.hp.length === 7, JSON.stringify(r.hp));
  assert.deepEqual(r.noShip, [{ label: 'Navio próprio', ok: false }]);
});

console.log(`\n${passed}/${total} testes de mapa e regiões passaram.`);
if (passed !== total) process.exit(1);
