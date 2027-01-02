#!/usr/bin/env node
// Bloco 6 — Tarefa 1: Testes unitários do subsistema genérico de Zonas de Alto Risco / Fendas
// (36 Zonas Perigosas *-ZNP-* + 9 Portal do Vazio RUN-VZ-001..009 + Portal do Inferno GL-013/IF-001).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const r = bootGameInIsolatedVm(html);
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
const sb = r.sandbox;
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, sb)) ?? 'null');

let pass = 0; let total = 0;
async function t(name, fn) {
  total++;
  try { await fn(); pass++; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name, '\n  ->', e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e); process.exitCode = 1; }
}

await t('B6-ZNP-01 todas as 36 ZNPs (3 por cultura), 9 Portal do Vazio e 2 Portal do Inferno existem no runtime', () => {
  const res = run(`
    const st = UVP_HIGH_RISK_ZONES.stats();
    const all = UVP_HIGH_RISK_ZONES.listZones();
    const znps = UVP_HIGH_RISK_ZONES.listZones({ kind: 'zona_perigosa' });
    const vzs = UVP_HIGH_RISK_ZONES.listZones({ kind: 'portal_vazio' });
    const inf = UVP_HIGH_RISK_ZONES.listZones({ kind: 'portal_inferno' });
    const byCult = {};
    znps.forEach(z => { byCult[z.culture] = (byCult[z.culture] || 0) + 1; });
    const anyFallback = all.some(z => z.fallbackToNovoMundo !== false);
    return { st, total: all.length, znpCount: znps.length, vzCount: vzs.length, infCount: inf.length, byCult, anyFallback };
  `);
  assert.equal(res.znpCount, 36, '36 Zonas Perigosas');
  assert.equal(res.vzCount, 9, '9 entradas do Portal do Vazio');
  assert.equal(res.infCount, 2, 'Portal do Inferno (GL-013) + Inferno (IF-001)');
  assert.equal(res.total, 47, '47 zonas de alto risco no total');
  assert.equal(Object.keys(res.byCult).length, 12, '12 culturas com 3 ZNPs cada');
  for (const [cult, n] of Object.entries(res.byCult)) {
    assert.equal(n, 3, `${cult} deve ter exatamente 3 ZNPs`);
  }
  assert.equal(res.anyFallback, false, 'nenhuma zona cai em fallback genérico para Novo Mundo');
});

await t('B6-ZNP-02 zonas fora do Novo Mundo preservam mar/região reais e teto de rank canônico até SSS', () => {
  const res = run(`
    const checks = [
      'CON-ZNP-cratera-de-shibuya',
      'SEL-ZNP-floresta-da-morte',
      'SER-ZNP-caverna-da-glicinia-negra',
      'TKI-ZNP-sala-do-tempo-branco',
      'OFI-ZNP-portao-da-verdade-abismo',
      'COR-ZNP-impel-down-fossa',
      'DET-ZNP-arkham-pavilhao-fundo',
      'RUN-VZ-001',
      'RUN-VZ-006',
      'RUN-VZ-009',
      'GL-013',
      'IF-001'
    ];
    return checks.map(id => {
      const z = UVP_HIGH_RISK_ZONES.getZone(id);
      const isl = ALL_ISLANDS.find(i => i.ref === id || i.code === id);
      const rng = regionRankRange(isl);
      return { id, code: z.code, kind: z.kind, sea: z.sea, region: z.region, originZone: z.originZone, minRank: z.minRank, maxRank: z.maxRank, rangeMax: rng.max, containment: z.containment.level, status: z.containment.status, fallback: z.fallbackToNovoMundo };
    });
  `);
  const byId = Object.fromEntries(res.map(x => [x.id, x]));
  assert.equal(byId['CON-ZNP-cratera-de-shibuya'].sea, 'Mar do Oeste');
  assert.equal(byId['CON-ZNP-cratera-de-shibuya'].maxRank, 'SS');
  assert.equal(byId['CON-ZNP-cratera-de-shibuya'].rangeMax, 'SS');
  assert.equal(byId['SEL-ZNP-floresta-da-morte'].sea, 'Mar do Norte');
  assert.equal(byId['SEL-ZNP-floresta-da-morte'].maxRank, 'S');
  assert.equal(byId['SER-ZNP-caverna-da-glicinia-negra'].sea, 'Mar do Sul');
  assert.equal(byId['SER-ZNP-caverna-da-glicinia-negra'].maxRank, 'S');
  assert.equal(byId['TKI-ZNP-sala-do-tempo-branco'].region, 'Ilhas do Céu');
  assert.equal(byId['OFI-ZNP-portao-da-verdade-abismo'].sea, 'Grande Linha');
  assert.equal(byId['OFI-ZNP-portao-da-verdade-abismo'].maxRank, 'SSS');
  assert.equal(byId['COR-ZNP-impel-down-fossa'].maxRank, 'SSS');
  assert.equal(byId['RUN-VZ-001'].sea, 'Grande Linha');
  assert.equal(byId['RUN-VZ-001'].originZone, 'Cratera da Areia Roxa');
  assert.equal(byId['RUN-VZ-001'].maxRank, 'SSS');
  assert.equal(byId['RUN-VZ-009'].originZone, 'O Vazio');
  assert.equal(byId['RUN-VZ-009'].maxRank, 'SSS');
  assert.equal(byId['IF-001'].maxRank, 'SSS');
  for (const row of res) {
    assert.equal(row.fallback, false, `${row.id} não pode usar fallback para Novo Mundo`);
    assert.ok(row.containment >= 0 && row.containment <= 100, `${row.id} tem contenção válida`);
  }
});

await t('B6-ZNP-03 bestiário nativo de cada zona respeita cultura/origem própria e teto de rank (sem fallback Novo Mundo)', () => {
  const res = run(`
    const targets = [
      'COR-ZNP-triangulo-florian',
      'SEL-ZNP-floresta-da-morte',
      'CON-ZNP-cratera-de-shibuya',
      'DOJ-ZNP-garganta-entre-mares',
      'SER-ZNP-caverna-da-glicinia-negra',
      'OFI-ZNP-laboratorio-cinco-subsolo',
      'DET-ZNP-arkham-pavilhao-fundo',
      'RUN-VZ-001',
      'RUN-VZ-005',
      'RUN-VZ-009',
      'GL-013',
      'IF-001'
    ];
    const scale = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
    return targets.map(id => {
      const z = UVP_HIGH_RISK_ZONES.getZone(id);
      const beasts = UVP_HIGH_RISK_ZONES.nativeBestiary(id);
      const overCap = beasts.filter(b => scale.indexOf(b.tier) > scale.indexOf(z.maxRank)).length;
      const wrongCulture = z.kind === 'zona_perigosa'
        ? beasts.filter(b => !String(b.culture || '').toLowerCase().includes(z.culture.toLowerCase())).length
        : (z.kind === 'portal_vazio' ? beasts.filter(b => String(b.culture || '').toLowerCase() !== 'runeterra').length : 0);
      return { id, kind: z.kind, count: beasts.length, overCap, wrongCulture, sample: beasts.slice(0, 2).map(b => b.id + ':' + b.tier) };
    });
  `);
  for (const row of res) {
    assert.ok(row.count > 0, `${row.id} deve ter bestiário nativo não vazio`);
    assert.equal(row.overCap, 0, `${row.id} não pode gerar criatura acima do teto`);
    assert.equal(row.wrongCulture, 0, `${row.id} só deve selecionar criaturas da própria cultura/origem`);
  }
});

await t('B6-ZNP-04 contenção e gatilho determinístico de invasões periódicas funcionam no estado vivo', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Breno Mar', age: 23, description: 'Bússola riscada.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', seed: 'b6-hrz-seed' });
    const z0 = UVP_LIVING_WORLD.highRiskZone('RUN-VZ-001');
    const adj1 = UVP_LIVING_WORLD.adjustZoneContainment('RUN-VZ-001', -40, 'Selo rachado em teste');
    const z1 = UVP_LIVING_WORLD.highRiskZone('RUN-VZ-001');
    const evA = UVP_LIVING_WORLD.evaluateZoneInvasion('RUN-VZ-001', 14);
    const evB = UVP_LIVING_WORLD.evaluateZoneInvasion('RUN-VZ-001', 14);
    const L = state.enginesV6.living;
    let totalInvasions = 0;
    let voidInvasions = 0;
    let znpInvasions = 0;
    for (let d = 1; d <= 40; d++) {
      const step = UVP_HIGH_RISK_ZONES.stepZones(L, d, 'b6-hrz-seed');
      totalInvasions += step.invasions.length;
      voidInvasions += step.invasions.filter(i => i.kind === 'portal_vazio').length;
      znpInvasions += step.invasions.filter(i => i.kind === 'zona_perigosa').length;
    }
    return {
      beforeLevel: z0.containment.level,
      afterLevel: z1.containment.level,
      afterStatus: z1.containment.status,
      adjOk: adj1.ok,
      deterministic: JSON.stringify(evA) === JSON.stringify(evB),
      totalInvasions,
      voidInvasions,
      znpInvasions
    };
  `);
  assert.equal(res.adjOk, true);
  assert.ok(res.afterLevel <= res.beforeLevel, 'ajuste negativo reduz contenção');
  assert.equal(res.deterministic, true, 'evaluateZoneInvasion é 100% determinístico');
  assert.ok(res.totalInvasions > 0, 'invasões periódicas disparam ao longo dos dias');
  assert.ok(res.voidInvasions > 0, 'Portal do Vazio dispara invasões periódicas');
  assert.ok(res.znpInvasions > 0, 'Zonas Perigosas disparam surtos periódicos');
});

console.log(`[test-bloco6-zonas-alto-risco] ${pass}/${total}`);
