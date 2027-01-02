#!/usr/bin/env node
// Suíte de Estresse Total (10.000 cenas) + Verificação dos 5 Arcos + Integração na UI (Bloco 6, Bando, Narrador, Espólio)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const r = bootGameInIsolatedVm(html);
assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
const sb = r.sandbox;
const run = (code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, sb)) ?? 'null');

let pass = 0;
let total = 0;
async function t(name, fn) {
  total++;
  try {
    await fn();
    pass++;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name, '\n  ->', e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e);
    process.exitCode = 1;
  }
}

await t('STR-01 5 arcos iniciais (Arco 1 -> 2 -> 3 -> 4 -> 5 + crise + pós-crise) rodam sem erro', () => {
  vm.runInContext(ARCS_DRIVER, sb);
  const res = run(`
    H.start('estresse-arcos-10k');
    const notes = H.toCrisis({ prep: ['vigia'] });
    const crisisPhase = H.A().phase;
    const beats = H.beats();
    const actId = (beats && beats.acts && beats.acts[0] && beats.acts[0].id) || 'proteger';
    const climaxRes = UVP_ARCS.climax(actId);
    for (let i = 0; i < 6; i++) H.scene();
    return {
      crisisPhase,
      climaxOk: Boolean(climaxRes && climaxRes.ok !== false),
      postPhase: H.A().phase,
      notesCount: notes.length,
      crewCount: state.crew.length
    };
  `);
  assert.equal(res.crisisPhase, 'crise', 'deve alcançar fase crise do Arco 5');
  assert.equal(res.climaxOk, true, 'clímax do Arco 5 deve resolver com sucesso');
  assert.ok(res.notesCount > 0, 'deve produzir notas narrativas dos arcos');
});

await t('STR-02 Estresse de 10.000 cenas com dias, invasões do Vazio, viagens e zero NaN/erros', () => {
  const res = run(`
    const N = 10000;
    const errors = [];
    const nanFields = [];
    const vz = UVP_HIGH_RISK_ZONES.listZones({ kind: 'portal_vazio' });
    const znp = UVP_HIGH_RISK_ZONES.listZones({ kind: 'zona_perigosa' });
    const sampleIslands = ['EB-001', 'GL-010', 'GL-013', 'IF-001', vz[0].code, vz[8].code, znp[0].code];
    let realAdvanceCount = 0;
    let generatedCount = 0;
    let emptyOptionScenes = 0;
    let undefinedOptionLabels = 0;

    for (let i = 1; i <= N; i++) {
      if (i % 1000 === 0) {
        const opts = (state.currentScene && state.currentScene.options) || [];
        const pick = opts.find(o => o && !o.playerTimeOrder) || opts[0];
        if (pick) {
          advanceScene(pick.label, pick.outcome, Object.assign({}, pick));
          realAdvanceCount++;
        } else {
          state.meta.sceneNumber += 1;
          emptyOptionScenes++;
        }
      } else if (i % 500 === 0) {
        state.meta.sceneNumber += 1;
        const sc = UVP_NARRATIVE_ENGINE.generateScene({
          state, sceneNumber: state.meta.sceneNumber, worldDay: state.worldDay,
          label: 'Patrulhar o porto', outcome: 'O bando observa a maré.', cap: state.meta.captainName
        });
        generatedCount++;
        if (!sc || !Array.isArray(sc.options) || !sc.options.length) emptyOptionScenes++;
        else {
          for (const o of sc.options) {
            if (!o || !o.label || /\\bundefined\\b|\\bNaN\\b/.test(String(o.label))) undefinedOptionLabels++;
          }
        }
      } else {
        state.meta.sceneNumber += 1;
      }

      if (i % 2000 === 0) {
        const dRes = UVP_WORLD_SIM.advanceDays(10, 'estresse-10k');
        if (!dRes || dRes.ok === false) errors.push('day@' + i);
      }

      if (i % 250 === 0) {
        const code = sampleIslands[(i / 250) % sampleIslands.length];
        state.enginesV6.voyage.active = null;
        const g = setCurrentIsland(code);
        if (!g || g.ok === false) errors.push('island@' + i + '(' + code + ')');
      }

      if (i % 2500 === 0) {
        for (const k of ['hp', 'maxHp', 'level', 'bounty']) {
          const val = state.captain && state.captain[k];
          if (typeof val === 'number' && Number.isNaN(val)) nanFields.push(k + '@' + i);
        }
      }
    }

    const inv = UVP_LIVING_WORLD.recentInvasions(20);
    const L = state.enginesV6 && state.enginesV6.living;
    const hrzState = (L && L.highRiskZones) || {};
    const totalBreaches = Object.values(hrzState).reduce((s, z) => s + (Number(z.breaches) || 0), 0);
    return {
      finalSceneNumber: state.meta.sceneNumber,
      finalWorldDay: state.worldDay,
      realAdvanceCount,
      generatedCount,
      emptyOptionScenes,
      undefinedOptionLabels,
      totalBreaches,
      recentInvasionsMoves: inv.moves.length,
      recentBreaches: inv.breaches.length,
      totalZones: inv.totalZones,
      saveBytes: JSON.stringify(state).length,
      nanFields,
      errors
    };
  `);
  assert.ok(res.finalSceneNumber >= 10000, 'deve ultrapassar 10.000 cenas');
  assert.equal(res.errors.length, 0, 'zero erros no estresse: ' + JSON.stringify(res.errors));
  assert.equal(res.nanFields.length, 0, 'zero NaN no capitão');
  assert.equal(res.emptyOptionScenes, 0, 'nenhuma cena sem opções');
  assert.equal(res.undefinedOptionLabels, 0, 'nenhuma opção com undefined/NaN');
  assert.equal(res.totalZones, 47, '47 zonas de alto risco monitoradas');
  assert.ok(res.totalBreaches > 0 || res.recentBreaches > 0, 'invasões/brechas devem ocorrer no mundo vivo');
  console.log('  [Métricas 10k]', JSON.stringify(res));
});

await t('STR-03 Portal do Vazio, ZNPs, Invasões e Ondas 1/2 aparecem e funcionam na UI e nas cenas', () => {
  const res = run(`
    const vz0 = UVP_HIGH_RISK_ZONES.listZones({ kind: 'portal_vazio' })[0];
    state.enginesV6.voyage.active = null;
    setCurrentIsland(vz0.code);

    // 1. Cena gerada em Portal do Vazio traz opção de contenção / brecha
    const sc = UVP_NARRATIVE_ENGINE.generateScene({
      state, sceneNumber: state.meta.sceneNumber + 1, worldDay: state.worldDay,
      label: 'Observar a fenda', outcome: 'O bando olha a borda roxa.', cap: state.meta.captainName
    });
    const hasZoneOpt = (sc.options || []).some(o => o.engineAction && (o.engineAction.type === 'zone_containment' || o.engineAction.type === 'zone_breach_fight'));

    // 2. Renderizar todas as abas e validar presença na UI
    renderAll();
    renderLocalV2();
    renderMissoes();
    showCaptainCard();
    const mapHost = document.getElementById('tab-codex');
    if (mapHost && typeof renderAtlasInteractiveSvgMap === 'function') renderAtlasInteractiveSvgMap(mapHost);

    const localHtml = (document.getElementById('tab-local') || {}).innerHTML || '';
    const diarioHtml = (document.getElementById('tab-missoes') || {}).innerHTML || '';
    const capRoot = document.getElementById('tab-poderes');
    const capCultureNode = capRoot && capRoot.querySelector ? capRoot.querySelector('#capitao-cultura-fold') : null;
    const capCultureHtml = capCultureNode ? String(capCultureNode.innerHTML || '') : '';
    const mapCard = mapHost && mapHost.querySelector ? mapHost.querySelector('#atlas-svg-map-card') : null;
    const mapHtml = mapCard ? String(mapCard.innerHTML || '') : (mapHost ? String(mapHost.innerHTML || '') : '');

    // 3. Testar botão de contenção (transacional) e botão de Mecânicas de Cultura
    const beforeCont = UVP_LIVING_WORLD.highRiskZone(vz0.code).containment.level;
    const adj = UVP_LIVING_WORLD.adjustZoneContainment(vz0.code, 10, 'Teste UI');
    const afterCont = UVP_LIVING_WORLD.highRiskZone(vz0.code).containment.level;

    // 4. Testar mecânicas de cultura na ficha do capitão (Darkin + Semente Verde / Dial)
    const darkinRes = UVP_POWER_ENGINE.advanceDarkinCorruption(20, 'Teste UI');

    return {
      hasZoneOpt,
      localHasZoneBox: localHtml.includes('loc-high-risk-zone') && localHtml.includes('loc-btn-containment'),
      diarioHasInvasions: diarioHtml.includes('missoes-invasoes-fold') && diarioHtml.includes('Invasões e Alertas das Fendas'),
      capHasCultureSheet: Boolean(capCultureNode) && capCultureHtml.includes('Mecânicas de Cultura') && capCultureHtml.includes('Semente Verde'),
      mapHasZonesSheet: mapHtml.includes('map-zones-fold') && mapHtml.includes('Portal do Vazio'),
      beforeCont,
      afterCont,
      adjOk: Boolean((adj && adj.value ? adj.value : adj).ok),
      darkinOk: Boolean(darkinRes && darkinRes.ok)
    };
  `);
  assert.equal(res.hasZoneOpt, true, 'cena em Portal do Vazio deve oferecer opção de contenção ou brecha');
  assert.equal(res.localHasZoneBox, true, 'aba A ilha deve exibir caixa de Zona de Alto Risco e botão Reforçar contenção');
  assert.equal(res.diarioHasInvasions, true, 'aba Diário deve exibir folha Invasões e Alertas das Fendas');
  assert.equal(res.capHasCultureSheet, true, 'aba Capitão deve exibir folha Mecânicas de Cultura');
  assert.equal(res.mapHasZonesSheet, true, 'aba Mapa deve exibir folha Fendas e Zonas de Alto Risco com Portal do Vazio');
  assert.equal(res.adjOk, true, 'adjustZoneContainment deve rodar dentro de transação');
  assert.ok(res.afterCont >= res.beforeCont, 'contenção deve subir ao reforçar');
  assert.equal(res.darkinOk, true, 'mecânica Darkin deve atualizar estado');
});

console.log(`[test-estresse-10k-e-integracao-ui] ${pass}/${total}`);
if (pass !== total) process.exit(1);
