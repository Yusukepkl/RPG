#!/usr/bin/env node
// Lore no motor (0.15.0 parte 2) — Item 1: Itens do códex (12 culturas + Runeterra) no UVP_EQUIPMENT_ENGINE e UVP_ECON_ENGINE.
// Confere conversão completa, cultura/mar/raridade/tipo/preço, entrada em loja/saque/achado no ritmo lento
// (sem item feito para o capitão), e compatibilidade com save antigo.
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

await t('LMI-01 todos os itens do códex (12 culturas + Runeterra) viraram dados no motor', () => {
  const st = run('return UVP_LORE_MOTOR.stats();');
  assert.ok(st.items >= 1500, 'esperava >= 1500 itens, veio ' + st.items);
  const runeterra = run(`return UVP_EQUIPMENT_ENGINE.codexItems({ culture: 'Runeterra' }).length;`);
  assert.ok(runeterra >= 280, 'Runeterra deve ter >= 280 itens, veio ' + runeterra);
  const corsarios = run(`return UVP_EQUIPMENT_ENGINE.codexItems({ culture: 'Corsários' }).length;`);
  assert.ok(corsarios >= 100, 'Corsários deve ter >= 100 itens, veio ' + corsarios);
});

await t('LMI-02 cada item tem cultura, mar, raridade, tipo e preço dentro da faixa do rank', () => {
  const bad = run(`
    const items = UVP_EQUIPMENT_ENGINE.codexItems({});
    return items.filter(it => !it.id || !it.name || !it.culture || !it.sea || !it.rarity || !it.type || !priceFitsRank('item', it.tier, it.price)).slice(0, 10).map(x => x.id);
  `);
  assert.deepEqual(bad, [], 'itens com campo faltando ou preço fora da faixa');
});

await t('LMI-03 loja, compra, saque e preço portuário funcionam com itens do códex no ritmo lento', () => {
  const res = run(`
    UVP_CHARACTER_CREATION.startCampaign({ name: 'Caio Mar', age: 21, description: 'Cicatriz no queixo.', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'haki', seed: 'lmi-03' });
    state.meta.berries = 500000;
    const stock = UVP_EQUIPMENT_ENGINE.shopStock();
    const codexInShop = stock.items.filter(i => UVP_LORE_MOTOR.findCodexItem(i.itemId));
    const highInEarlyShop = stock.items.filter(i => ['A', 'S', 'SS', 'SSS'].includes(i.rank));
    const bought = codexInShop.length ? UVP_EQUIPMENT_ENGINE.buy(codexInShop[0].itemId) : { ok: false };
    const priceInfo = codexInShop.length ? UVP_ECON_ENGINE.codexItemPrice(codexInShop[0].itemId, stock.locId) : null;
    const seaFind = UVP_EQUIPMENT_ENGINE.grantSeaFind('lmi-find-1');
    return {
      shopLen: stock.items.length,
      codexInShop: codexInShop.length,
      highInEarlyShop: highInEarlyShop.length,
      boughtOk: bought.ok,
      priceOk: Boolean(priceInfo && priceInfo.price > 0),
      seaFindOk: seaFind.ok
    };
  `);
  assert.ok(res.shopLen > 0, 'loja deve ter itens');
  assert.ok(res.codexInShop >= 1, 'loja deve incluir itens do códex');
  assert.equal(res.highInEarlyShop, 0, 'Mar do Leste não pode vender item A/S/SS/SSS');
  assert.equal(res.boughtOk, true, 'compra de item do códex deve funcionar');
  assert.equal(res.priceOk, true, 'UVP_ECON_ENGINE.codexItemPrice deve devolver preço');
  assert.equal(res.seaFindOk, true, 'achado no mar deve funcionar');
});

await t('LMI-04 save antigo sem itens do códex abre sem perder equipamento existente', () => {
  const res = run(`
    const it = ITEMS_CATALOG.find(i => i.slot === 'arma' && i.tier === 'E');
    const oldGot = UVP_EQUIPMENT_ENGINE.acquire(it.id, { source: 'save antigo' });
    const codexIt = UVP_EQUIPMENT_ENGINE.codexItems({ rank: 'E', slot: 'arma', limit: 1 })[0];
    const newGot = UVP_EQUIPMENT_ENGINE.acquire(codexIt.id, { source: 'saque' });
    const inv = UVP_EQUIPMENT_ENGINE.listInventory();
    return {
      oldOk: oldGot.ok,
      newOk: newGot.ok,
      hasOld: inv.some(x => x.instId === oldGot.instId),
      hasNew: inv.some(x => x.instId === newGot.instId)
    };
  `);
  assert.deepEqual(res, { oldOk: true, newOk: true, hasOld: true, hasNew: true });
});

console.log(`[test-lore-motor-itens] ${pass}/${total}`);
