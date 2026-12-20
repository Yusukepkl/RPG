#!/usr/bin/env node
// Pacote R: rank único E → SSS para itens, técnicas, habilidades e frutas (RANK_RULES, módulo 02).
// Confere que tudo tem rank da escala, que o rank sai dos dados por uma regra só e que ele
// muda o jogo: preço na faixa, loot e sorteio com peso, choque de ranks no combate e maestria.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const SCALE = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)));

/** Gerador determinístico (o jogo usa crypto na criação e PRNG de contexto nos motores). */
const SEEDED_RAND = `(() => { let s = 11; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })()`;
/** Campanha mínima com poder, para os testes de combate e maestria. */
const START = (mode, fruitPick) => `(() => {
  const cc = window.UVP_CHARACTER_CREATION;
  const draw = cc.drawFruitOptions(${SEEDED_RAND});
  const fruit = ${fruitPick || "''"};
  return cc.startCampaign({ name: 'Teste Rank', age: 20, description: '', classId: 'combatente', subclass: 'Lutador', mode: '${mode}', affinityId: 'haki', fruit: typeof fruit === 'function' ? fruit(draw) : fruit }, draw);
})()`;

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
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : e);
  }
}

t('RNK-01: uma escala, pisos crescentes; rótulos antigos viram rank da escala', () => {
  const sb = boot();
  const r = run(sb, `(() => ({
    scale: RANK_TIERS.slice(),
    floors: RANK_TIERS.map(k => RANK_RULES.scoreFloor[k]),
    fromScore: [0, 14.9, 15, 44, 58, 81, 82, 92, 100].map(rankFromScore),
    labels: ['S+', 'a+', 'Grau Especial', 'Grau 4', 'Base', 'Hashira', 'Cortante', ''].map(normalizeRankLabel),
    rarity: ['Comum.', 'Incomum / Restrita.', 'Muito rara (ilegal)', 'Única (1/1).', 'Fraude recorrente.'].map(rankFromRarityText),
    price: [5000, 30000, 600000, 60000000].map(p => rankFromPrice('item', p))
  }))()`);
  assert.deepEqual(r.scale, SCALE);
  r.floors.forEach((f, i) => { if (i) assert.ok(f > r.floors[i - 1], 'piso crescente'); });
  assert.deepEqual(r.fromScore, ['E', 'E', 'D', 'C', 'A', 'S', 'SS', 'SSS', 'SSS']);
  assert.deepEqual(r.labels, ['S', 'A', 'S', 'D', 'E', 'S', null, null]);
  assert.deepEqual(r.rarity, ['E', 'C', 'A', 'SS', 'E']);
  assert.deepEqual(r.price, ['E', 'C', 'S', 'SSS']);
});

t('RNK-02: tudo tem rank da escala — frutas, itens, jutsus, técnicas amaldiçoadas, habilidades, técnicas de poder, Códex e mercado', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const scale = RANK_TIERS;
    const bad = (list, fn) => list.filter(x => !scale.includes(fn(x))).map(x => x.name || x.id || x.item || x.stage).slice(0, 3);
    const db = window.UVP_EXPANSAO_COLOSSAL.db;
    const techs = POWER_SYSTEMS_12.flatMap(s => s.techniques).concat(Object.values(AKUMA_POWER_SYSTEM.techniquesByType).flat());
    const reg = window.UVP_POWER_REGISTRY;
    const adapterBad = ['fruits', 'jutsus', 'jujutsu', 'universal_powers', 'power_systems_12'].map(id => {
      const p = reg.getProvider(id);
      const recs = p.getRecords().slice(0, 400);
      return [id, recs.filter(x => !scale.includes(p.toCombatAdapter(x, 0).tier)).length];
    });
    return {
      fruits: bad(FRUITS_CATALOG, f => f.tier), mythic: bad(MYTHIC_FRUITS_200, f => f.tier),
      items: bad(ensureItemsCatalog(), i => i.tier), curated: bad(CURATED_ICONIC_ITEMS, i => i.tier),
      jutsu: bad(JUTSUS_CANON_CORE, j => j.tier), jjk: bad(JUJUTSU_CATALOG, j => j.tier), univ: bad(UNIVERSAL_POWERS_4, u => u.tier),
      powerTechs: bad(techs, techniqueRank),
      dbTech: bad(db.techniques, x => rankOf('martial_technique', x)), dbPassive: bad(db.passives, x => rankOf('passive', x)), dbItems: bad(db.items, x => rankOf('item', x)),
      lots: bad(state.blackMarketLots, x => rankOf('item', x)),
      adapterBad, sPlusLeft: FRUITS_CATALOG.filter(f => f.tier === 'S+').length
    };
  })()`);
  ['fruits', 'mythic', 'items', 'curated', 'jutsu', 'jjk', 'univ', 'powerTechs', 'dbTech', 'dbPassive', 'dbItems', 'lots'].forEach(k => assert.deepEqual(r[k], [], k + ' sem rank da escala'));
  r.adapterBad.forEach(([id, n]) => assert.equal(n, 0, 'Códex ' + id + ' mostra rank da escala'));
  assert.equal(r.sPlusLeft, 0, '"S+" não existe na escala');
});

t('RNK-03: técnica de poder — rank sobe com o estágio; estágio 1 é E, estágio 5 é S ou SS', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const techs = POWER_SYSTEMS_12.flatMap(s => s.techniques).concat(Object.values(AKUMA_POWER_SYSTEM.techniquesByType).flat());
    const byStage = {};
    techs.forEach(t => { (byStage[t.stage] = byStage[t.stage] || []).push(RANK_TIERS.indexOf(techniqueRank(t))); });
    return Object.keys(byStage).sort().map(s => ({ stage: Number(s), min: Math.min(...byStage[s]), max: Math.max(...byStage[s]) }));
  })()`);
  r.forEach((row, i) => { if (i) assert.ok(row.min >= r[i - 1].min && row.max >= r[i - 1].max, 'estágio ' + row.stage + ' não fica abaixo do anterior'); });
  assert.deepEqual([r[0].min, r[0].max], [0, 0], 'estágio 1 = E');
  assert.ok(r[4].min >= SCALE.indexOf('S'), 'estágio 5 a partir de S');
});

t('RNK-04: preço segue o rank — faixas encostadas e crescentes, e todo preço cai na faixa do próprio rank', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const out = {};
    ['fruit', 'item'].forEach(kind => {
      const b = RANK_RULES.priceBand[kind];
      out[kind] = RANK_TIERS.map((k, i) => [b[k][0] < b[k][1], i === 0 || b[k][0] === b[RANK_TIERS[i - 1]][1]]);
    });
    const inBand = (kind, x, price) => { const b = RANK_RULES.priceBand[kind][x.tier]; return price >= b[0] && price < b[1]; };
    out.fruitsOut = FRUITS_CATALOG.filter(f => ['price', 'bmPrice'].some(k => k in f && !inBand('fruit', f, f[k]))).map(f => f.name).slice(0, 3);
    out.itemsOut = ensureItemsCatalog().filter(i => !inBand('item', i, i.price)).map(i => i.name).slice(0, 3);
    out.nikaVsMythic = [FRUITS_CATALOG.find(f => /Nika/.test(f.name)).bmPrice, Math.max(...MYTHIC_FRUITS_200.filter(f => f.tier === 'S').map(f => f.price))];
    return out;
  })()`);
  r.fruit.concat(r.item).forEach(([ok, touches]) => { assert.equal(ok, true); assert.equal(touches, true, 'faixas encostadas, sem buraco'); });
  assert.deepEqual(r.fruitsOut, []);
  assert.deepEqual(r.itemsOut, []);
  assert.ok(r.nikaVsMythic[0] > r.nikaVsMythic[1], 'fruta SSS sempre mais cara que qualquer S');
});

t('RNK-05: loot da ilha respeita o teto (rank da ilha + 2) e o mais forte sai menos; mercado negro vende fruta real do catálogo', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const pe = window.UVP_PROCEDURAL_ENGINE;
    // Mapa único: o local é uma ilha real do atlas; leva o navio a uma ilha de rank E da East Blue.
    state.islandCode = ALL_ISLANDS.find(i => i.tier === 'E' && i.sea === 'East Blue' && !i.locId).code;
    const ranks = [];
    for (let i = 0; i < 60; i++) { const g = pe.generateProceduralItem({ salt: 'loot-' + i, persist: false }); if (g.ok) ranks.push(g.item.tier); }
    const count = (k) => ranks.filter(x => x === k).length;
    const fruits = [];
    for (let i = 0; i < 12; i++) { const g = pe.generateProceduralItem({ allowBlackMarketFruit: true, salt: 'bm-' + i, persist: false }); if (g.ok) fruits.push(g.item); }
    const catalogNames = new Set(FRUITS_CATALOG.map(f => f.name));
    return {
      n: ranks.length, cap: maxLootRankForIsland('E'), above: ranks.filter(x => RANK_TIERS.indexOf(x) > RANK_TIERS.indexOf('C')).length,
      d: count('D'), c: count('C'),
      fruitsReal: fruits.every(f => catalogNames.has(f.name)),
      fruitRanks: fruits.every(f => ['A', 'S', 'SS'].includes(f.tier)),
      fruitPrices: fruits.every(f => { const b = RANK_RULES.priceBand.fruit[f.tier]; return f.price >= b[0] && f.price < b[1]; })
    };
  })()`);
  assert.ok(r.n >= 50);
  assert.equal(r.cap, 'C');
  assert.equal(r.above, 0, 'nada acima de C numa ilha E');
  assert.ok(r.d > r.c, 'D (mais fraco) sai mais que C: ' + r.d + ' x ' + r.c);
  assert.equal(r.fruitsReal, true);
  assert.equal(r.fruitRanks, true);
  assert.equal(r.fruitPrices, true);
});

t('RNK-06: sorteio de frutas da criação usa o peso do rank — SS aparece bem menos que S, e cada opção mostra o rank', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    const rnd = ${SEEDED_RAND};
    const seen = { S: 0, SS: 0 };
    let withRank = true;
    for (let i = 0; i < 150; i++) {
      Object.values(cc.drawFruitOptions(rnd)).flat().forEach(f => { if (!f.rank) withRank = false; if (f.rank in seen) seen[f.rank]++; });
    }
    const pool = { S: MYTHIC_FRUITS_200.filter(f => f.tier === 'S').length, SS: MYTHIC_FRUITS_200.filter(f => f.tier === 'SS').length };
    return { seen, pool, withRank };
  })()`);
  assert.equal(r.withRank, true);
  const perFruitS = r.seen.S / r.pool.S;
  const perFruitSS = r.seen.SS / r.pool.SS;
  assert.ok(perFruitSS * 2 < perFruitS, 'cada fruta SS sai bem menos que cada S: ' + perFruitSS.toFixed(2) + ' x ' + perFruitS.toFixed(2));
  assert.ok(r.seen.SS > 0, 'SS ainda pode sair');
});

t('RNK-07: choque de ranks — golpe muito abaixo do defensor fere menos; perto dele não muda nada', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const start = ${START('so_afinidade')};
    const cr = window.UVP_COMBAT_RESOLVER;
    const near = cr.resolveTurn({ powerTechniqueId: 'HAK-02', defenderId: 'NPC-004' });
    const far = cr.resolveTurn({ powerTechniqueId: 'HAK-02', defenderId: 'NPC-012' });
    return {
      start: start.ok,
      table: [['E', 'E'], ['E', 'B'], ['E', 'A'], ['E', 'SS'], ['SS', 'E']].map(([a, d]) => rankClashMult(a, d)),
      near: near.ok ? near.result.rankClash : near,
      far: far.ok ? far.result.rankClash : far
    };
  })()`);
  assert.equal(r.start, true);
  assert.deepEqual(r.table, [1, 0.8, 0.6, 0.4, 1]);
  assert.equal(r.near.multiplier, 1, 'NPC-004 está perto: ' + JSON.stringify(r.near));
  assert.ok(r.far.multiplier < 1, 'NPC-012 está muito acima: ' + JSON.stringify(r.far));
  assert.equal(r.far.technique, 'E');
});

t('RNK-08: fruta de rank alto se domina mais devagar', () => {
  const xpFor = (tier) => {
    const sb = boot();
    return run(sb, `(() => {
      const target = MYTHIC_FRUITS_200.find(f => f.tier === '${tier}' && /Paramecia/.test(f.type));
      const start = window.UVP_CHARACTER_CREATION.startCampaign({ name: 'Teste', age: 20, description: '', classId: 'combatente', subclass: 'Lutador', mode: 'fruta_e_afinidade', affinityId: 'haki', fruit: 'Paramecia — ' + target.name }, { Paramecia: [{ name: target.name, value: 'Paramecia — ' + target.name, type: 'Paramecia' }], Logia: [], Zoan: [] });
      // A fruta escolhida só é comida no fim do arco 1; aqui o teste a come direto.
      const eat = window.UVP_POWER_ENGINE.eatPendingFruit('teste de maestria');
      const tr = window.UVP_POWER_ENGINE.trainSystem('akuma_no_mi', 'teste');
      return { ok: start.ok && eat.ok && tr.ok, xp: tr.xp, rank: window.UVP_POWER_ENGINE.getPowerSheet().fruit.rank };
    })()`);
  };
  const s = xpFor('S');
  const ss = xpFor('SS');
  assert.equal(s.ok, true, JSON.stringify(s));
  assert.equal(ss.ok, true, JSON.stringify(ss));
  assert.deepEqual([s.rank, ss.rank], ['S', 'SS']);
  assert.ok(ss.xp < s.xp, 'SS ganha menos maestria por treino: ' + ss.xp + ' x ' + s.xp);
});

t('RNK-09: save antigo com "S+" e preço fora da faixa é corrigido ao carregar', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    state.fruits = [{ name: 'Fruta Velha do Save', type: 'Logia', tier: 'S+', price: 99 }, { name: 'Outra', type: 'Zoan', tier: 'A-', bmPrice: 9e12 }];
    hydrateCanonRulesAndSupernovas();
    return state.fruits.map(f => [f.tier, f.levelLabel, f.price || f.bmPrice]);
  })()`);
  assert.deepEqual(r[0].slice(0, 2), ['S', 'S+']);
  assert.equal(r[0][2], 1.2e9);
  assert.deepEqual(r[1].slice(0, 2), ['A', 'A-']);
  assert.equal(r[1][2], 1.2e9 - 1);
});

console.log(`\n=== PACOTE R (RANK ÚNICO E → SSS): ${passed}/${total} PASSARAM ===`);
process.exit(passed === total ? 0 : 1);
