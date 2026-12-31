#!/usr/bin/env node
// Pacote I: catálogo de itens dos 12 universos (ITEMS_CATALOG, módulo 02) e equipamento do
// capitão (UVP_EQUIPMENT_ENGINE, módulo 11). Cobre a integridade do catálogo, a faixa de rank por
// região (ilha de origem, loja, saque e achado), a regra de rendimento (afinidade, desgaste,
// estágio), equipar e desequipar sem deixar resto nos eixos, a tabela de dano por rank da arma,
// o desgaste no combate, consumíveis, compra, venda, reparo e forja dentro de transação.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)));

/** Prepara o capitão: afinidade e XP de domínio (0 = estágio 1). */
const SETUP = `(affinityId, xp) => {
  window.UVP_POWER_ENGINE.setupPowerSheet({ affinityId });
  state.captainCanon.powerSheet.mastery[affinityId] = xp;
  return window.UVP_ENGINES_V6.ensureState();
}`;
/** Zera o combate para medir um golpe isolado. */
const RESET_COMBAT = `(v) => { v.combat.playerFatigue = 0; v.combat.playerStamina = 100; v.combat.playerMental = 100; v.combat.actorVitals = {}; }`;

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

t('IT-01: catálogo íntegro — curados + 12 sistemas × 5 bases × 4 graus + equipamento do mar, Manopla 1/1', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const L = ensureItemsCatalog();
    const bySystem = {};
    L.filter(i => !i.curated).forEach(i => { const k = i.system || 'mar'; bySystem[k] = (bySystem[k] || 0) + 1; });
    return {
      integrity: itemsCatalogIntegrity(),
      count: L.length,
      expected: CURATED_ICONIC_ITEMS.length + ITEM_BASES.length * ITEM_GRADES.length,
      bySystem,
      systems: POWER_SYSTEMS_12.map(s => s.id),
      ranks: RANK_TIERS.filter(r => L.some(i => i.tier === r)),
      slots: Array.from(new Set(L.map(i => i.slot))).sort(),
      curatedIds: L.filter(i => i.curated).map(i => i.id),
      kusanagiOwner: L.find(i => i.id === 'IT-0001').owner,
      gauntlets: L.filter(i => i.kind === 'Manopla').length,
      names: new Set(L.map(i => i.name)).size,
      legacyGone: typeof ITEMS_5000 === 'undefined' && typeof ensureItems5000 === 'undefined'
    };
  })()`);
  assert.equal(r.integrity.ok, true, JSON.stringify(r.integrity.problems));
  assert.equal(r.count, r.expected);
  r.systems.forEach(s => assert.equal(r.bySystem[s], 20, 'sistema ' + s));
  assert.equal(r.bySystem.mar, 40);
  assert.deepEqual(r.ranks, ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS']);
  assert.deepEqual(r.slots, ['acessorio', 'arma', 'consumivel', 'defesa']);
  assert.equal(r.curatedIds[0], 'IT-0001');
  assert.equal(r.kusanagiOwner, 'Jiro Kagawa');
  assert.equal(r.gauntlets, 1);
  assert.equal(r.names, r.count, 'nomes únicos');
  assert.equal(r.legacyGone, true, 'enchimento ITEMS_5000 retirado');
});

t('IT-02: região rege o item — ilha de origem, loja de cada porto e achado no mar ficam na faixa', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const eq = window.UVP_EQUIPMENT_ENGINE;
    const ri = (x) => RANK_TIERS.indexOf(x);
    const homeOut = ensureItemsCatalog().filter(i => {
      const isl = ALL_ISLANDS.find(x => x.code === i.islandCode);
      const rg = regionRankRange(isl);
      return !isl || ri(i.tier) < ri(rg.min) || ri(i.tier) > ri(rg.max) || rg.region === 'Inferno';
    }).map(i => i.id);
    const db = window.UVP_EXPANSAO_COLOSSAL.db;
    const shops = db.locations.map(loc => {
      const s = eq.shopStock(loc.id);
      const rg = eq.locationRankRange(loc.id);
      return { loc: loc.id, region: s.region, n: s.items.length, out: s.items.filter(i => ri(i.rank) < ri(rg.min) || ri(i.rank) > ri(rg.max)).length, unique: new Set(s.items.map(i => i.itemId)).size };
    });
    const again = JSON.stringify(eq.shopStock('LOC-001'));
    const sameDay = again === JSON.stringify(eq.shopStock('LOC-001'));
    const v = window.UVP_ENGINES_V6.ensureState();
    const first = eq.shopStock('LOC-001').items.map(i => i.itemId).join(',');
    v.worldSim.day += ITEM_TUNING.shopRestockDays;
    const restocked = eq.shopStock('LOC-001').items.map(i => i.itemId).join(',') !== first;
    v.worldSim.day -= ITEM_TUNING.shopRestockDays;
    const finds = [];
    for (let k = 0; k < 20; k++) { const g = eq.grantSeaFind('teste|' + k); finds.push(g.rank); }
    return { homeOut, shops, sameDay, restocked, finds, eastRange: eq.locationRankRange('LOC-001') };
  })()`);
  assert.deepEqual(r.homeOut, []);
  r.shops.forEach(s => {
    assert.equal(s.out, 0, s.loc + ' vende fora da faixa');
    assert.equal(s.unique, s.n, s.loc + ' repete peça');
    if (!['Inferno', 'Portal do Inferno'].includes(s.region)) assert.equal(s.n, 6, s.loc + ' loja incompleta');
    else assert.equal(s.n, 0, s.loc + ': sem mercador nesse lugar');
  });
  assert.equal(r.sameDay, true);
  assert.equal(r.restocked, true);
  const order = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
  r.finds.forEach(x => assert.ok(order.indexOf(x) <= order.indexOf(r.eastRange.max), 'achado acima do Mar do Leste: ' + x));
});

t('IT-03: equipar e desequipar cada peça devolve eixos, arma e armadura exatamente ao que eram', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const eq = window.UVP_EQUIPMENT_ENGINE, cr = window.UVP_COMBAT_RESOLVER;
    (${SETUP})('chakra', 0);
    const snap = () => { const b = eq.getGearBoost(); return JSON.stringify({ axes: cr.getActorAxes('PLAYER').letters, power: b.weaponPower, armor: b.armor }); };
    const base = snap();
    const drift = [];
    let changed = 0, tested = 0;
    ensureItemsCatalog().filter(i => i.slot !== 'consumivel' && i.kind !== 'Manopla').forEach(i => {
      const g = eq.acquire(i.id, { source: 'teste' });
      eq.equip(g.instId);
      if (snap() !== base) changed += 1;
      eq.unequip(i.slot);
      tested += 1;
      const now = snap();
      if (now !== base) drift.push(i.id + ' ' + now);
    });
    return { drift, changed, tested, equipped: eq.getState().equipped };
  })()`);
  assert.deepEqual(r.drift, []);
  assert.ok(r.tested >= 230, 'peças testadas: ' + r.tested);
  assert.equal(r.changed, r.tested, 'toda peça equipada muda arma, armadura ou eixo');
  assert.deepEqual(r.equipped, { arma: null, defesa: null, acessorio: null });
});

t('IT-04: rendimento — afinidade soma, gasto rende metade, quebrado nada, acima do estágio metade e cansa', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const eq = window.UVP_EQUIPMENT_ENGINE;
    const v = (${SETUP})('haki', 999999);
    const eff = (id) => { const g = eq.acquire(id, { source: 'teste' }); return { g, e: eq.instanceEffect(v.gear.items[g.instId]) }; };
    const own = eff('IT-HAK-1-OFI');        // arma haki, rank C + afinidade
    const other = eff('IT-CHK-2-OFI');      // arma chakra, rank C, sem afinidade
    const ring = eff('IT-HAK-4-APR');       // acessório haki, rank D + afinidade (passo)
    const worn = eff('IT-HAK-1-OFI');
    v.gear.items[worn.g.instId].durability = 1;
    const wornE = eq.instanceEffect(v.gear.items[worn.g.instId]);
    v.gear.items[worn.g.instId].durability = 0;
    const brokenE = eq.instanceEffect(v.gear.items[worn.g.instId]);
    state.captainCanon.powerSheet.mastery.haki = 0;          // estágio 1
    const heavy = eff('IT-HAK-1-LEN');                         // rank A pede estágio 3
    eq.equip(heavy.g.instId);
    (${RESET_COMBAT})(v);
    const turn = window.UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004' }).result;
    return { own: own.e, other: other.e, ring: ring.e, wornE, brokenE, heavy: eq.instanceEffect(v.gear.items[heavy.g.instId]), tune: ITEM_TUNING, fatigue: v.combat.playerFatigue, gearFatigue: turn.gear.overStageFatigue };
  })()`);
  const tn = r.tune;
  const aff = 1 + tn.affinityBonusPct;
  assert.equal(r.own.power, Math.round(tn.weaponPowerByRank.C * aff));
  assert.equal(r.own.affinity, true);
  assert.equal(r.other.power, tn.weaponPowerByRank.C);
  assert.equal(r.other.affinity, false);
  assert.equal(r.ring.steps, tn.stepsByRank.D + tn.affinityBonusSteps);
  assert.equal(r.ring.power, 0);
  assert.equal(r.wornE.condition, 'gasto');
  assert.equal(r.wornE.power, Math.round(tn.weaponPowerByRank.C * aff * 0.5));
  assert.equal(r.brokenE.condition, 'quebrado');
  assert.equal(r.brokenE.power, 0);
  assert.equal(r.heavy.overStage, true);
  assert.equal(r.heavy.power, Math.round(tn.weaponPowerByRank.A * aff * tn.overStage.stepMult));
  assert.equal(r.gearFatigue, tn.overStage.fatiguePerTurn);
  assert.equal(r.fatigue, 12 + tn.overStage.fatiguePerTurn, 'golpe básico (12) + peça pesada');
});

t('IT-05: tabela de dano por rank da arma (mesmo golpe, mesmo alvo) sobe com o rank e dá saque com teto', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const eq = window.UVP_EQUIPMENT_ENGINE, cr = window.UVP_COMBAT_RESOLVER;
    const v = (${SETUP})('ki', 999999);
    const rows = [];
    ['sem arma'].concat(RANK_TIERS).forEach(rank => {
      if (v.gear.equipped.arma) eq.unequip('arma');
      if (rank !== 'sem arma') {
        const L = ensureItemsCatalog().filter(i => i.tier === rank && i.slot === 'arma' && i.axis === 'PD' && i.system !== 'ki' && i.kind !== 'Manopla');
        eq.equip(eq.acquire(L[0].id, { source: 'teste' }).instId);
      }
      (${RESET_COMBAT})(v);
      const rec = cr.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004' }).result;
      rows.push({ rank, PD: rec.attackerAxes.PD, poder: rec.gear.weaponPower, dano: rec.physicalDamageApplied, durabilidade: rec.gear.wear.attackerWeapon ? rec.gear.wear.attackerWeapon.durability : null });
    });
    return rows;
  })()`);
  console.log('  Tabela (capitão Energia Vital estágio 5 × NPC-004, golpe básico, fadiga zerada):');
  r.forEach(x => console.log('   ', x.rank.padEnd(9), 'PD', x.PD.padEnd(3), 'arma +' + String(x.poder).padEnd(3), 'dano', String(x.dano).padStart(3), x.durabilidade === null ? '' : 'durab. ' + x.durabilidade));
  for (let i = 1; i < r.length; i++) assert.ok(r[i].dano >= r[i - 1].dano, 'dano caiu de ' + r[i - 1].rank + ' para ' + r[i].rank);
  for (let i = 2; i < r.length; i++) assert.ok(r[i].dano > r[i - 1].dano || r[i].poder === r[i - 1].poder, 'rank maior com mais poder tem de bater mais: ' + r[i].rank);
  assert.ok(r[r.length - 1].dano >= r[0].dano * 2, 'arma SSS pesa no golpe mesmo com o eixo no topo');
  r.slice(1).forEach(x => assert.ok(x.durabilidade !== null, 'arma desgasta ao golpear'));
});

t('IT-05b: tabela de defesa por rank (NPC-012 bate no capitão): armadura corta pela razão e ninguém fica imune', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const eq = window.UVP_EQUIPMENT_ENGINE, cr = window.UVP_COMBAT_RESOLVER;
    const v = (${SETUP})('haki', 999999);
    const rows = [];
    ['sem defesa'].concat(RANK_TIERS).forEach(rank => {
      if (v.gear.equipped.defesa) eq.unequip('defesa');
      if (rank !== 'sem defesa') {
        const all = ensureItemsCatalog().filter(i => i.tier === rank && i.slot === 'defesa');
        const pick = all.find(i => i.system !== 'haki') || all[0];
        if (!pick) return;
        eq.equip(eq.acquire(pick.id, { source: 'teste' }).instId);
      }
      (${RESET_COMBAT})(v);
      const rec = cr.resolveTurn({ attackerId: 'NPC-012', defenderId: 'PLAYER' }).result;
      rows.push({ rank, armadura: eq.getGearBoost().armor, passa: rec.gear.armorMult, dano: rec.physicalDamageApplied });
    });
    return rows;
  })()`);
  console.log('  Tabela (NPC-012 × capitão Haki estágio 5, golpe básico):');
  r.forEach(x => console.log('   ', x.rank.padEnd(10), 'armadura', String(x.armadura).padStart(3), 'passa', (Math.round(x.passa * 100) + '%').padStart(4), 'dano', String(x.dano).padStart(3)));
  for (let i = 1; i < r.length; i++) assert.ok(r[i].dano <= r[i - 1].dano, 'dano subiu de ' + r[i - 1].rank + ' para ' + r[i].rank);
  assert.ok(r[r.length - 1].dano >= 4 && r[r.length - 1].passa >= 0.5, 'SSS corta no máximo metade');
  assert.ok(r[r.length - 1].dano < r[0].dano, 'defesa SSS protege');
});

t('IT-06: combate desgasta arma e defesa do capitão; saque respeita rank do derrotado e da região', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const eq = window.UVP_EQUIPMENT_ENGINE, cr = window.UVP_COMBAT_RESOLVER;
    const v = (${SETUP})('haki', 999999);
    const armor = eq.acquire('IT-HAK-3-OFI', { source: 'teste' });
    eq.equip(armor.instId);
    const before = v.gear.items[armor.instId].durability;
    (${RESET_COMBAT})(v);
    const hit = cr.resolveTurn({ attackerId: 'NPC-012', defenderId: 'PLAYER' }).result;
    const after = v.gear.items[armor.instId].durability;
    // Saque determinístico: mesmo derrotado, mesmo turno → mesma peça; rank ≤ derrotado − 1 e ≤ teto da região.
    const ri = (x) => RANK_TIERS.indexOf(x);
    const picks = [];
    for (let d = 1; d <= 60; d++) { const p = eq.lootPick('NPC-012', 'S', d + '|1'); if (p) picks.push(p.tier); }
    const same = JSON.stringify(eq.lootPick('NPC-012', 'S', '7|1')) === JSON.stringify(eq.lootPick('NPC-012', 'S', '7|1'));
    const east = eq.locationRankRange('LOC-001');
    // Derrota real em combate gera saque registrado no turno quando a chance cai.
    let lootTurn = null;
    for (let k = 0; k < 40 && !lootTurn; k++) {
      (${RESET_COMBAT})(v);
      v.combat.actorVitals['NPC-001'] = { hp: 1, maxHp: 80, status: 'ativo' };
      v.combat.turnCount = k * 3;
      const rec = cr.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-001' }).result;
      if (rec.gear.loot) lootTurn = { loot: rec.gear.loot, inBag: Boolean(v.gear.items[rec.gear.loot.instId]), defenderRank: actorRankFromScores(cr.getActorAxes('NPC-001').scores) };
    }
    return { before, after, physical: hit.physicalDamageApplied, picks, same, eastMax: east.max, lootTurn, chance: ITEM_TUNING.loot.dropChancePct };
  })()`);
  assert.ok(r.after < r.before, 'defesa gastou ao apanhar');
  const ri = (x) => ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'].indexOf(x);
  assert.ok(r.picks.length > 0 && r.picks.length < 60, 'chance de saque (' + r.picks.length + '/60)');
  r.picks.forEach(x => assert.ok(ri(x) <= ri(r.eastMax), 'saque acima do Mar do Leste: ' + x));
  assert.equal(r.same, true);
  assert.ok(r.lootTurn, 'em 40 derrotas ao menos uma deixa saque');
  assert.equal(r.lootTurn.inBag, true);
  assert.ok(ri(r.lootTurn.loot.rank) <= Math.max(0, ri(r.lootTurn.defenderRank) - 1), 'saque abaixo do derrotado');
});

t('IT-07: consumíveis — vida até o máximo, energia volta à ficha, sem ficha vira fôlego', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const eq = window.UVP_EQUIPMENT_ENGINE, cr = window.UVP_COMBAT_RESOLVER;
    const v = window.UVP_ENGINES_V6.ensureState();
    // Sem ficha: pílula de energia vira fôlego.
    v.combat.playerStamina = 40;
    const pill = eq.acquire('IT-CHK-5-APR', { source: 'teste' });
    const noSheet = eq.useConsumable(pill.instId);
    const staminaAfter = v.combat.playerStamina;
    const pillGone = !v.gear.items[pill.instId];
    // Vida: cura e não passa do máximo.
    cr.getActorVitals('PLAYER');
    const vit = v.combat.actorVitals.PLAYER;
    vit.hp = vit.maxHp - 5;
    const meat = eq.acquire('IT-HAK-5-LEN', { source: 'teste' });
    const heal = eq.useConsumable(meat.instId);
    const hpAfter = vit.hp;
    // Com ficha: energia volta ao sistema.
    window.UVP_POWER_ENGINE.setupPowerSheet({ affinityId: 'chakra' });
    state.captainCanon.powerSheet.energy.chakra = 0;
    const pill2 = eq.acquire('IT-CHK-5-APR', { source: 'teste' });
    const withSheet = eq.useConsumable(pill2.instId);
    const notConsumable = eq.useConsumable(eq.acquire('IT-HAK-1-APR', { source: 'teste' }).instId);
    return { noSheet, staminaAfter, pillGone, heal, hpAfter, maxHp: vit.maxHp, withSheet, energy: state.captainCanon.powerSheet.energy.chakra, pillAmount: findCatalogItem('IT-CHK-5-APR').amount, notConsumable };
  })()`);
  assert.equal(r.noSheet.restores, 'stamina');
  assert.equal(r.staminaAfter, 40 + r.pillAmount);
  assert.equal(r.pillGone, true);
  assert.equal(r.heal.restored, 5, 'cura para no máximo');
  assert.equal(r.hpAfter, r.maxHp);
  assert.equal(r.withSheet.restores, 'energy');
  assert.equal(r.energy, r.pillAmount);
  assert.equal(r.notConsumable.ok, false);
});

t('IT-08: economia — compra na loja do porto, venda pela durabilidade, reparo e forja com aço e teto da região', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const eq = window.UVP_EQUIPMENT_ENGINE;
    const v = window.UVP_ENGINES_V6.ensureState();
    v.voyage.currentLocId = 'LOC-001'; // compra e forja acontecem no porto onde o navio está (Sal-Frio)
    state.meta.berries = 5000000;
    const offer = eq.shopStock('LOC-001').items[0];
    const b0 = state.meta.berries;
    const bought = eq.buy(offer.itemId);
    const paid = b0 - state.meta.berries;
    const notHere = eq.buy('IT-FER-1-LEN');
    // Venda: metade da durabilidade vale metade.
    const inst = v.gear.items[bought.instId];
    const full = eq.sellValue(bought.instId);
    inst.durability = Math.round(inst.maxDurability / 2);
    const half = eq.sellValue(bought.instId);
    // Reparo
    const cost = eq.repairCost(bought.instId);
    const b1 = state.meta.berries;
    const rep = eq.repair(bought.instId);
    const repaired = inst.durability === inst.maxDurability && b1 - state.meta.berries === cost;
    // Forja no Mar do Leste: aprendiz → oficial (C) ok; oficial → mestre (B) passa do teto C do Mar do Leste.
    const k = eq.acquire('IT-HAK-1-APR', { source: 'teste' });
    const steel0 = v.econ.islands['LOC-001'].stocks.steel;
    const f1 = eq.forgeUpgrade(k.instId);
    const steel1 = v.econ.islands['LOC-001'].stocks.steel;
    const f2 = eq.forgeUpgrade(k.instId);
    const curated = eq.forgePlan(eq.acquire('IT-0012', { source: 'teste' }).instId);
    // Sem aço no porto a forja recusa.
    v.econ.islands['LOC-001'].stocks.steel = 5;
    const k2 = eq.acquire('IT-CHK-1-APR', { source: 'teste' });
    const noSteel = eq.forgeUpgrade(k2.instId);
    // Venda some com a peça e paga.
    const b2 = state.meta.berries;
    const sold = eq.sell(k.instId);
    // Compra sem dinheiro: transação recusa e nada muda.
    state.meta.berries = 0;
    const count0 = Object.keys(v.gear.items).length;
    const broke = eq.buy(offer.itemId);
    const listOk = eq.listInventory().every(e => ['power', 'armor', 'steps'].every(k => typeof e.effect[k] === 'number'));
    const boughtSource = eq.listInventory().find(e => e.instId === bought.instId);
    return { listOk, boughtSource: boughtSource ? boughtSource.source : null, offer, bought, paid, notHere, full, half, cost, rep, repaired, f1, steelUse: steel0 - steel1, f2, curated, noSteel, sold, gotPaid: state.meta.berries === 0 && b2 >= 0, soldGone: !v.gear.items[k.instId], broke, countSame: Object.keys(v.gear.items).length === count0, berriesZero: state.meta.berries, sellRatio: ITEM_TUNING.sellRatio, steelTune: ITEM_TUNING.forge.steelUse };
  })()`);
  assert.equal(r.bought.ok, true);
  assert.equal(r.listOk, true, 'baú mostra dano, armadura e passos de cada peça');
  assert.equal(r.boughtSource, 'compra em Ilha de Sal-Frio', 'origem da compra com o nome do porto');
  assert.equal(r.paid, r.offer.price);
  assert.equal(r.notHere.ok, false);
  assert.ok(Math.abs(r.half - r.full / 2) <= 1, 'venda pela durabilidade');
  assert.ok(r.cost > 0);
  assert.equal(r.rep.ok, true);
  assert.equal(r.repaired, true);
  assert.equal(r.f1.ok, true);
  assert.equal(r.f1.itemId, 'IT-HAK-1-OFI');
  assert.equal(r.steelUse, r.steelTune);
  assert.equal(r.f2.ok, false, 'Mar do Leste não forja rank B');
  assert.match(r.f2.msg, /Mar do Leste/);
  assert.equal(r.curated.ok, false);
  assert.equal(r.noSteel.ok, false);
  assert.match(r.noSteel.msg, /aço/);
  assert.equal(r.sold.ok, true);
  assert.equal(r.soldGone, true);
  assert.equal(r.broke.ok, false);
  assert.equal(r.countSame, true);
  assert.equal(r.berriesZero, 0);
});

t('IT-09: tesouro de classe (Arco 1), narração sem números e equipamento salvo no estado', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const eq = window.UVP_EQUIPMENT_ENGINE;
    const cases = [['combatente', 'reiatsu'], ['medico', 'alquimia'], ['navegador', 'haki'], ['carpinteiro', 'nen']].map(([c, a]) => {
      const it = eq.itemForClass(c, a);
      return { c, a, slot: it.slot, system: it.system, grade: it.grade };
    });
    const empty = eq.describeForNarration();
    const g = eq.acquire('IT-REI-1-MES', { source: 'teste' });
    eq.equip(g.instId);
    const text = eq.describeForNarration();
    const saved = JSON.parse(JSON.stringify(state)).enginesV6.gear;
    const manopla = eq.acquire(ensureItemsCatalog().find(i => i.kind === 'Manopla').id);
    return { cases, empty, text, savedEquipped: saved.equipped.arma === g.instId, savedItem: saved.items[g.instId].itemId, manopla, classSlot: ITEM_TUNING.classSlot };
  })()`);
  r.cases.forEach(x => {
    assert.equal(x.system, x.a);
    assert.equal(x.slot, r.classSlot[x.c]);
    assert.equal(x.grade, 'oficial');
  });
  assert.doesNotMatch(r.empty + r.text, /\d/, 'texto do narrador sem números');
  assert.match(r.text, /Lâmina/);
  assert.equal(r.savedEquipped, true);
  assert.equal(r.savedItem, 'IT-REI-1-MES');
  assert.equal(r.manopla.ok, false, 'Manopla 1/1 não entra pelo baú');
});

console.log(`\n${passed}/${total} testes de itens e equipamento passaram.`);
if (passed !== total) process.exit(1);
