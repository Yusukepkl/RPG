#!/usr/bin/env node
// Mapa de One Piece e dificuldade por região (REGION_DIFFICULTY, módulo 01).
// Confere as faixas de rank de cada região, as ilhas das 12 tradições (docs/lore/codex/ilhas/mapa-e-ilhas.md),
// a Ilha dos Homens-Peixe e o Inferno como lugares, as rotas novas e a migração dos nomes antigos de cultura.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const SCALE = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
/** Faixas combinadas com o Jhon e com a lore (PR 14). */
const EXPECTED = {
  'East Blue': ['E', 'C'], 'West Blue': ['E', 'B'], 'North Blue': ['D', 'B'], 'South Blue': ['D', 'B'],
  'Grand Line': ['B', 'S'], 'Ilha dos Homens-Peixe': ['B', 'A'], 'Ilhas do Céu': ['B', 'SS'],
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
  const eb = run(sb, `[...new Set(ALL_ISLANDS.filter(i => i.region === 'East Blue' && i.specialZone === 'Superfície').map(i => i.tier))].sort()`);
  assert.deepEqual(eb, ['C', 'D', 'E'], 'East Blue comum só tem E, D e C');
  const nm = run(sb, `[...new Set(ALL_ISLANDS.filter(i => i.region === 'Novo Mundo').map(i => i.tier))]`);
  nm.forEach(tr => assert.ok(SCALE.indexOf(tr) >= SCALE.indexOf('A'), 'Novo Mundo começa em A: ' + tr));
});

t('MAP-03 Ilhas do Céu só acima da Grand Line e do Novo Mundo', () => {
  const seas = run(sb, `[...new Set(ALL_ISLANDS.filter(i => i.specialZone === 'Ilha do Céu').map(i => i.sea))].sort()`);
  assert.deepEqual(seas, ['Grand Line', 'Novo Mundo']);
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
  assert.equal(r.total, 2213); // 2202 das cotas + 11 ilhas de marco (LOC) acrescentadas no fim do mar
  assert.equal(r.total, r.expected);
  assert.equal(r.names, r.total, 'nomes únicos');
  assert.equal(r.hp.name, 'Ilha dos Homens-Peixe');
  assert.equal(r.hp.region, 'Ilha dos Homens-Peixe');
  assert.match(r.hp.background, /Red Line/);
  assert.equal(r.gate.region, 'Portal do Inferno');
  assert.ok(['S', 'SS'].includes(r.gate.tier));
  assert.equal(r.gate.culture, 'Fortalezas do Ferro Negro (Berserk)');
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
      north: per['North Blue'], south: per['South Blue'], east: per['East Blue'], gl: Object.keys(per['Grand Line']).length
    };
  })()`);
  assert.equal(r.cultures, 12);
  assert.equal(r.unknown, 0);
  assert.equal(r.rumorWrong, 0);
  const top = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(e => e[0]);
  // A terra natal aparece logo depois dos Corsários (seção 2 do mapa-e-ilhas.md).
  assert.ok(top(r.north).slice(0, 3).includes('Clãs de Selos (Naruto)'), 'North Blue: selos');
  assert.ok(top(r.south).slice(0, 3).includes('Oficinas da Troca (Fullmetal Alchemist)'), 'South Blue: alquimia');
  assert.equal(top(r.east)[0], 'Corsários (One Piece)');
  assert.equal(r.gl, 12, 'Grand Line tem as 12 tradições');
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
  assert.match(r[0], /DC/);
  assert.match(r[1], /Hunter/);
  assert.match(r[2], /One Piece/);
});

t('MAP-08 saves antigos: nomes das 7 culturas viram as 12 tradições', () => {
  const r = run(sb, `(() => {
    const st = { factions: [{ culture: 'Shinobi (Naruto)' }], npcs: [{ culture: 'Alquimia/Espada (Outras)', origin: 'Original' }], shichibukai: [{ origin: 'One Piece (Clássica)' }], currentIsland: { culture: 'Vigília/Heroica (Marvel/DC)' } };
    const n = migrateLegacyCultures(st);
    return { n, st, norm: normalizeCulture('Mutante/Linhagem (X-Men)') };
  })()`);
  assert.equal(r.n, 4);
  assert.equal(r.st.factions[0].culture, 'Clãs de Selos (Naruto)');
  assert.equal(r.st.npcs[0].culture, 'Oficinas da Troca (Fullmetal Alchemist)');
  assert.equal(r.st.npcs[0].origin, 'Original');
  assert.equal(r.st.shichibukai[0].origin, 'Corsários (One Piece)');
  assert.equal(r.st.currentIsland.culture, 'Portos de Detetives (DC / Vertigo)');
  assert.equal(r.norm, 'Atóis dos Despertos (X-Men / Marvel)');
});

t('MAP-09 outros bandos ficam no rank da região onde atuam', () => {
  const out = run(sb, `(typeof OTHER_CREWS_CATALOG !== 'undefined' ? OTHER_CREWS_CATALOG : generateOtherCrewsCatalog()).filter(c => {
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

console.log(`\n${passed}/${total} testes de mapa e regiões passaram.`);
if (passed !== total) process.exit(1);
