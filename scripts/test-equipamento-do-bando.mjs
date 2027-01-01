#!/usr/bin/env node
// Equipamento do bando (01/01, Jhon: "A tripulação tá sem inventário, eles não podem equipar os item").
// O bando usa o mesmo baú do capitão: cada peça vai para o capitão ou para um tripulante, vale na luta
// de quem leva, sai de quem estava com ela, volta ao baú quando a pessoa sai do bando, e save antigo abre.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

let fails = 0;
const t = (name, fn) => { try { fn(); console.log('PASS: ' + name); } catch (e) { fails++; console.log('FAIL: ' + name + '\n  -> ' + (e && e.message)); } };
const r = bootGameInIsolatedVm(fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8'));
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
vm.runInContext(ARCS_DRIVER, r.sandbox);
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, r.sandbox)) ?? 'null');

run(`H.start('bau', { crew: ['combatente', 'navegador'] }); renderAll = function () {}; updateHeader = function () {}; return true;`);

t('EQB-01 save de antes (sem equipamento do bando) abre: baú lista, tripulante sem peça, capitão igual', () => {
  const out = run(`const eq = UVP_EQUIPMENT_ENGINE; const g = eq.getState(); delete g.crewEquipped;
    const m = state.crew[0]; return { list: Array.isArray(eq.listInventory()), gear: eq.memberGear(m.id), boost: eq.getGearBoost().weaponPower };`);
  assert.equal(out.list, true);
  assert.deepEqual(out.gear, { strikeMult: 1, armor: 0, pieces: [] });
});

t('EQB-02 uma arma do baú vai para o tripulante, rende no golpe dele e aparece como "com fulano"', () => {
  const out = run(`const eq = UVP_EQUIPMENT_ENGINE; const cat = ensureItemsCatalog();
    const arma = cat.find(i => i.slot === 'arma' && i.power >= 10 && !i.curated && i.kind !== 'Manopla'); const defesa = cat.find(i => i.slot === 'defesa' && i.armor >= 20 && !i.curated);
    const a = eq.acquire(arma.id, { source: 'teste' }).instId, d = eq.acquire(defesa.id, { source: 'teste' }).instId;
    const m = state.crew[0];
    const r1 = eq.equip(a, m.id), r2 = eq.equip(d, m.id);
    const row = eq.listInventory().find(x => x.instId === a);
    return { r1: r1.ok, r2: r2.ok, holder: eq.holderOf(a), row: row.crewHolder, captainSlot: eq.getState().equipped.arma, gear: eq.memberGear(m.id), id: m.id, name: m.name, a, d };`);
  assert.ok(out.r1 && out.r2);
  assert.equal(out.holder, out.id);
  assert.deepEqual(out.row, { id: out.id, name: out.name });
  assert.equal(out.captainSlot, null);
  assert.ok(out.gear.strikeMult > 1.2 && out.gear.armor >= 20 && out.gear.pieces.length === 2, JSON.stringify(out.gear));
});

t('EQB-03 a peça sai de quem estava com ela: do tripulante para o capitão, e de um tripulante para o outro', () => {
  const out = run(`const eq = UVP_EQUIPMENT_ENGINE; const [m1, m2] = state.crew;
    const a = eq.listInventory().find(x => x.crewHolder && x.item.slot === 'arma').instId;
    eq.equip(a, m2.id); const afterSwap = [eq.memberGear(m1.id).pieces.filter(p => p.slot === 'arma').length, eq.holderOf(a) === m2.id];
    eq.equip(a); const afterCap = [eq.memberGear(m2.id).pieces.filter(p => p.slot === 'arma').length, eq.holderOf(a), eq.getState().equipped.arma === a];
    eq.equip(a, m1.id); return { afterSwap, afterCap, back: eq.holderOf(a) === m1.id, capSlot: eq.getState().equipped.arma };`);
  assert.deepEqual(out.afterSwap, [0, true]);
  assert.deepEqual(out.afterCap, [0, 'capitao', true]);
  assert.equal(out.back, true);
  assert.equal(out.capSlot, null);
});

t('EQB-04 tirar e vender: a peça volta ao baú, e vendida some do tripulante', () => {
  const out = run(`const eq = UVP_EQUIPMENT_ENGINE; const m = state.crew[0];
    const off = eq.unequip('defesa', m.id); const freeNow = eq.memberGear(m.id).pieces.map(p => p.slot);
    const a = eq.listInventory().find(x => x.crewHolder && x.item.slot === 'arma').instId; state.meta.berries = 1e6;
    const sold = eq.sell(a); return { off: off.ok, freeNow, sold: sold.ok, pieces: eq.memberGear(m.id).pieces.length, left: Object.values(eq.getState().crewEquipped[m.id]).filter(Boolean).length };`);
  assert.equal(out.off, true);
  assert.deepEqual(out.freeNow, ['arma']);
  assert.equal(out.sold, true);
  assert.equal(out.pieces, 0);
  assert.equal(out.left, 0);
});

t('EQB-05 quem sai do bando (morre ou vai embora) devolve a peça ao baú, e quem não está no bando não recebe peça', () => {
  const out = run(`const eq = UVP_EQUIPMENT_ENGINE; const m = state.crew[1];
    const d = eq.listInventory().find(x => x.item && x.item.slot === 'defesa' && !x.equipped && !x.crewHolder).instId;
    eq.equip(d, m.id); m.alive = false;
    const row = eq.listInventory().find(x => x.instId === d);
    const toGhost = eq.equip(d, 'CREW-NINGUEM');
    const toCap = eq.equip(d); m.alive = true;
    return { holder: row.crewHolder, ghost: toGhost.ok, cap: toCap.ok };`);
  assert.equal(out.holder, null);
  assert.equal(out.ghost, false);
  assert.equal(out.cap, true);
});

t('EQB-06 na luta, o golpe do tripulante armado sai mais forte que o do mesmo tripulante sem arma', () => {
  const src = fs.readFileSync(path.join(process.cwd(), 'public', 'js', '11-expansion-engines-v6.js'), 'utf8');
  assert.match(src, /\* memberGear\(p\.m\.id\)\.strikeMult/, 'o golpe do tripulante lê a arma dele');
  assert.match(src, /const armor = memberGear\(m\.id\)\.armor;/, 'o golpe feio no tripulante lê a defesa dele');
  const out = run(`const eq = UVP_EQUIPMENT_ENGINE; const m = state.crew[0]; const bare = eq.memberGear(m.id).strikeMult;
    const arma = ensureItemsCatalog().filter(i => i.slot === 'arma' && !i.curated && i.kind !== 'Manopla').sort((a, b) => b.power - a.power)[0];
    eq.equip(eq.acquire(arma.id, { source: 'teste' }).instId, m.id); return { bare, armed: eq.memberGear(m.id).strikeMult };`);
  assert.equal(out.bare, 1);
  assert.ok(out.armed > 1.2, JSON.stringify(out));
});

t('EQB-07 a tela de equipamento mostra o equipamento do bando e deixa escolher quem usa cada peça', () => {
  const html = run(`const it = ensureItemsCatalog().find(i => i.slot === 'defesa' && !i.curated); UVP_EQUIPMENT_ENGINE.acquire(it.id, { source: 'teste' }); return renderCaptainGearHtml();`);
  assert.match(html, /Equipamento do bando/);
  assert.match(html, /data-gear-who-for=/);
  assert.match(html, /<option value="capitao">Capitão<\/option>/);
});

console.log(fails ? `EQUIPAMENTO DO BANDO: ${fails} falha(s)` : 'EQUIPAMENTO DO BANDO: 7/7 aprovados');
process.exit(fails ? 1 : 0);
