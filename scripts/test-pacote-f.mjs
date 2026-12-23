#!/usr/bin/env node
// Pacote F da auditoria: a interface só desenha. Abrir ou redesenhar uma tela nunca muda a
// partida, cada aba tem um só caminho de desenho, nada anuncia melhoria que não existe e o
// jogo não depende da internet para ter estilo, ícone e letra.
// Roda em VM Node, sem servidor. F_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { installTxWriteGuard, summarizeWrites } from './lib/tx-write-guard.mjs';

const ROOT = process.cwd();
const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const JS_DIR = path.join(ROOT, 'public', 'js');
const sources = Object.fromEntries(fs.readdirSync(JS_DIR).filter(f => f.endsWith('.js')).map(f => [f, fs.readFileSync(path.join(JS_DIR, f), 'utf8')]));
const allSource = Object.values(sources).join('\n');
const ONLY = (process.env.F_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

const TABS = ['jogar', 'missoes', 'mundo', 'tripulacao', 'poderes', 'codex', 'banco', 'local', 'mecanicas', 'dossie', 'mesa'];
const DRAWS = [['cabeçalho', 'updateHeader()'], ['conferência', 'runAudit()'], ...TABS.map(t => [t, `_uvpRenderTabById('${t}')`])];

const START = `(() => {
  const cc = UVP_CHARACTER_CREATION;
  const st = cc.startCampaign({ age: 22, description: 'Arpoador.', name: 'Rui Maré', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: 'pacote-f' }, cc.drawFruitOptions(() => 0.3));
  if (!st.ok) throw new Error(JSON.stringify(st));
  state.meta.berries = 5000000;
})()`;
/** Save de uma versão velha, cortado: só o que o jogo sempre guardou. */
const CUT_SAVE = `(() => {
  const j = JSON.parse(JSON.stringify(state));
  Object.keys(j).forEach(k => { if (!['meta', 'crew', 'islandCode', 'currentScene', 'worldDay', 'started', 'npcs'].includes(k)) delete j[k]; });
  return JSON.stringify(j);
})()`;
const IMPORT_OPTS = `{ causeType: 'SAVE_IMPORTED', eventType: 'SAVE_IMPORTED', label: 't', entity: 'SAVE_IMPORT', source: 't', resource: 'save:import' }`;

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

/** Roda cada desenho com o guarda estrito e devolve as escritas e os erros. */
function drawAll(sb, draws) {
  const out = [];
  for (const [name, code] of draws) {
    const guard = installTxWriteGuard(vm, sb, { strict: true });
    let err = null;
    try { vm.runInContext(code, sb); } catch (e) { err = String(e && e.stack).split('\n').slice(0, 3).join(' | '); }
    const writes = summarizeWrites(guard.writes());
    guard.uninstall();
    if (err) out.push(`${name}: ERRO ${err}`);
    writes.slice(0, 12).forEach(w => out.push(`${name}: ${w}`));
  }
  return out;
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
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 40).join('\n') : e);
  }
}
const none = (list, label) => assert.equal(list.length, 0, `${label}:\n${list.join('\n')}`);

// ---------------------------------------------------------------------------
// 1. Desenhar não muda a partida
// ---------------------------------------------------------------------------

await t('DES-01 as 11 abas, o cabeçalho e a conferência não escrevem no estado', () => {
  const sb = boot();
  none(drawAll(sb, DRAWS), 'jogo novo');
  run(sb, START);
  none(drawAll(sb, DRAWS), 'campanha recém-criada');
  run(sb, `for (let i = 0; i < 6; i++) advanceScene('Explorar o cais ' + i, 'ok', { silentRender: true })`);
  run(sb, `(() => { for (const d of UVP_VOYAGE_ENGINE.suggestDestinations()) { if (UVP_VOYAGE_ENGINE.startVoyage(null, d.code, false).ok) return true; } return false; })()`);
  none(drawAll(sb, DRAWS), 'no mar');
  run(sb, `UVP_WORLD_SIM.advanceDays(9, 'teste'); for (let i = 0; i < 3; i++) advanceScene('Seguir ' + i, 'ok', { silentRender: true })`);
  none(drawAll(sb, DRAWS), 'dias depois');
});

await t('DES-02 os segmentos do Códex, do Mundo, do Dossiê, da Mesa, das Mecânicas e da Tripulação também não', () => {
  const sb = boot();
  run(sb, START);
  run(sb, `for (let i = 0; i < 3; i++) advanceScene('Explorar ' + i, 'ok', { silentRender: true })`);
  const cats = run(sb, 'UVP_CODEX_HUB.getCategories().map(c => c.id || c[0])');
  const values = (rx) => [...new Set([...allSource.matchAll(rx)].map(m => m[1]))];
  const mundo = values(/mundoTab === '(\w+)'/g);
  const dossie = values(/dossieTab === '(\w+)'/g);
  const mesa = values(/mesaTab === '(\w+)'/g).concat(['agentes', 'verdade', 'causal', 'saude', 'simular']);
  const trip = values(/tripSubTab === '(\w+)'/g);
  assert.ok(cats.length > 3 && mundo.length && dossie.length && mesa.length > 5 && trip.length > 3, 'segmentos encontrados');
  none(drawAll(sb, [
    ...cats.map(c => ['códex/' + c, `UVP_CODEX_HUB.ui.cat = '${c}'; renderCodex()`]),
    ...mundo.map(c => ['mundo/' + c, `UVP_CODEX_HUB.ui.mundoTab = '${c}'; renderMundo()`]),
    ...dossie.map(c => ['dossiê/' + c, `UVP_CODEX_HUB.ui.dossieTab = '${c}'; renderDossie()`]),
    ...mesa.map(c => ['mesa/' + c, `UVP_CODEX_HUB.ui.mesaTab = '${c}'; renderMesa()`]),
    ...trip.map(c => ['tripulação/' + c, `tripSubTab = '${c}'; renderTripulacaoV2()`])
  ]), 'segmentos');
});

await t('DES-03 a saúde do sistema de atualização não grava registro ao abrir o painel', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const before = JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]));
    UVP_CODEX_HUB.ui.mesaTab = 'atualizacoes'; renderMesa(); renderMesa();
    return before === JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]));
  })()`);
  assert.equal(r, true);
});

// ---------------------------------------------------------------------------
// 2. Uma só preparação do estado
// ---------------------------------------------------------------------------

await t('HID-01 abrir, importar e zerar usam a mesma preparação, e repetir não muda nada', () => {
  assert.equal((allSource.match(/function hydrateGameState\(/g) || []).length, 1);
  assert.match(sources['10-app-bootstrap.js'], /hydrateGameState\(\)/);
  const renderers = sources['08-ui-renderers.js'];
  const bad = renderers.match(/\b(hydrateCanonRulesAndSupernovas|hydrateAllProfiles|ensureVideoIntegrationState|ensureLongCampaignSystems|ensureTripV2State|ensureExpansaoState|ensureMegaState|ensureV3State|migrateStateSchema)\b/g) || [];
  assert.deepEqual(bad, [], 'as telas não preparam estado');
  const sb = boot();
  run(sb, START);
  run(sb, `for (let i = 0; i < 3; i++) advanceScene('Explorar ' + i, 'ok', { silentRender: true })`);
  const same = run(sb, `(() => { hydrateGameState(); const a = JSON.stringify(state); hydrateGameState(); return a === JSON.stringify(state); })()`);
  assert.equal(same, true);
});

await t('HID-02 save antigo e cortado abre com todos os campos e nenhuma tela quebra ou escreve', () => {
  const sb = boot();
  run(sb, START);
  run(sb, `for (let i = 0; i < 3; i++) advanceScene('Explorar ' + i, 'ok', { silentRender: true })`);
  const cut = vm.runInContext(CUT_SAVE, sb);
  const day = run(sb, 'state.worldDay');
  const b = boot();
  b.__cut = cut;
  const r = run(b, `UVP_PERSISTENCE.applyStateTransactional(__cut, ${IMPORT_OPTS})`);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(run(b, 'Object.keys(createEmptyState()).filter(k => !(k in state))'), []);
  assert.equal(run(b, 'state.meta.captainName'), 'Rui Maré');
  assert.equal(run(b, 'state.worldDay'), day, 'o dia do save é mantido');
  none(drawAll(b, DRAWS), 'save cortado');
});

await t('HID-03 a simulação de 100 cenas devolve a partida com o relógio e os espelhos ligados', () => {
  const sb = boot();
  run(sb, START);
  const r = run(sb, `(() => {
    const before = JSON.stringify(state); const s = UVP_WORLD_STEP_V3.simulate100ScenesV3();
    const same = before === JSON.stringify(state); UVP_WORLD_SIM.advanceDays(2, 'teste');
    return { ok: s.ok, same, aligned: state.worldDay === state.enginesV6.worldSim.day };
  })()`);
  assert.deepEqual(r, { ok: true, same: true, aligned: true });
});

await t('ILH-01 olhar no mapa uma ilha só revelada não marca o porto dela como visitado', () => {
  const sb = boot();
  run(sb, START);
  const r = run(sb, `(() => {
    const other = ALL_ISLANDS.find(i => i.code !== state.islandCode && i.sea === state.currentIsland.sea);
    state.revealedIslands.push(other.code);
    atlasSvgState.selectedCode = other.code; atlasSvgState.sea = 'Todos'; renderMundo();
    const view = islandPlacesView(enrichIslandMetadata(other));
    const here = islandPlacesView(enrichIslandMetadata(state.currentIsland));
    return { other: other.code in state.discoveredPlacesByIsland, seen: view.visitedPlaces.length, all: view.all.length > 1, here: here.visitedPlaces.length, stored: state.islandCode in state.discoveredPlacesByIsland };
  })()`);
  assert.deepEqual(r, { other: false, seen: 0, all: true, here: 1, stored: true });
});

await t('ILH-02 chegar numa ilha registra o porto, e ler o estado vivo de outra ilha não cria registro', () => {
  const sb = boot();
  run(sb, START);
  const r = run(sb, `(() => {
    let v = null;
    for (const d of UVP_VOYAGE_ENGINE.suggestDestinations()) { v = UVP_VOYAGE_ENGINE.startVoyage(null, d.code, false); if (v.ok) break; }
    for (let i = 0; i < 60 && state.enginesV6.voyage.active; i++) UVP_WORLD_SIM.advanceDays(1, 'teste');
    const far = ALL_ISLANDS.find(i => i.sea === 'Novo Mundo');
    const live = UVP_MEGA_UPGRADE.getIslandLiveState(far.name);
    return { arrived: !state.enginesV6.voyage.active, port: (state.discoveredPlacesByIsland[state.islandCode] || []).length, liveOk: live.warStatus, made: far.name in state.islandStates };
  })()`);
  assert.deepEqual(r, { arrived: true, port: 1, liveOk: 'estável', made: false });
});

// ---------------------------------------------------------------------------
// 3. A cena nasce pronta
// ---------------------------------------------------------------------------

await t('CEN-01 a cena de abertura já sai completa da criação, com ou sem a tela aberta', () => {
  const sb = boot();
  run(sb, START);
  const r = run(sb, `(() => {
    const before = JSON.stringify(state.currentScene); renderJogar(); renderJogar();
    return { same: before === JSON.stringify(state.currentScene), options: state.currentScene.options.length, knows: state.captainKnowledge.length > 0, speakers: state.currentScene.paragraphs.length };
  })()`);
  assert.equal(r.same, true);
  assert.ok(r.options >= 4, 'quatro saídas');
  assert.equal(r.knows, true);
  assert.ok(r.speakers > 0);
});

// ---------------------------------------------------------------------------
// 4. Um caminho de desenho por aba
// ---------------------------------------------------------------------------

const HIDDEN_IDS = ['uvp-exp-codex-panel', 'uvp-lore-atlas-panel', 'uvp-mundo-eras-strip', 'uvp-exp-mundo-host', 'uvp-exp-local-host', 'uvp-local-lore-card', 'uvp-dossie-lore-explorer', 'uvp-exp-dossie-host', 'uvp-lore-audit-host', 'uvp-exp-mesa-host', 'uvp-time-control-mesa', 'uvp-v6-mecanicas-host', 'uvp-v6-mesa-host', 'uvp-systemic-5-host', 'uvp-causal-audit-host', 'uvp-mega-mesa-host'];

await t('UM-01 os painéis antigos que o CSS escondia não existem mais no código nem na página', () => {
  const left = HIDDEN_IDS.filter(id => allSource.includes(id) || html.includes(id));
  assert.deepEqual(left, []);
  assert.doesNotMatch(allSource, /removeLegacyDuplicateHost|function renderTripulacao\(/);
});

// ---------------------------------------------------------------------------
// 5. Cartões que anunciavam o que não existe
// ---------------------------------------------------------------------------

await t('CAR-01 os catálogos de melhorias prontas saíram do código e das telas', () => {
  const gone = ['PRO_PACK_50', 'APP_DB_50', 'MOBILE_PRO_100', 'ROADMAP_500_BLOCKS', 'CHRONICLE_500_BLOCKS', 'IMPROVEMENTS_50_CATALOG', 'RPG_100_CATALOG', 'PROJECTS_INTEGRATED_16'];
  assert.deepEqual(gone.filter(n => allSource.includes(n)), []);
  assert.doesNotMatch(allSource, /melhorias ativas|50 Melhorias|100 Melhorias|FAISS|Projetos Integrados|\(500 itens\)|\(500 melhorias\)/);
});

await t('CAR-02 a bateria de continuidade passa inteira e o botão dela funciona no Banco', () => {
  const sb = boot();
  run(sb, START);
  const r = run(sb, `run10SceneAuditBattery('teste')`);
  assert.deepEqual(r.checks.filter(c => !c.ok).map(c => c.name), []);
  assert.match(sources['08-ui-renderers.js'].split('function renderBanco()')[1].split('\nfunction ')[0], /#btn-run-battery10/);
});

await t('CAR-03 salvar ao sair, barra do polegar e botão de topo são ligados na abertura do jogo', () => {
  const bootSrc = sources['10-app-bootstrap.js'];
  assert.match(bootSrc, /mobProBindLifecycle\(\)/);
  assert.match(bootSrc, /mobProEnsureThumbBar\(\)/);
  assert.match(bootSrc, /adb50EnsureTopButton\(\)/);
  assert.doesNotMatch(sources['08-ui-renderers.js'], /mobProBindLifecycle|adb50EnsureTopButton/);
});

await t('SAV-01 fechar a página não grava por cima de um save que outra aba fez, nem ressuscita um save apagado', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    saveState();
    const own = saveStateOnLeave() !== false;
    localStorage.setItem(STORAGE_KEY, '{"outra":"aba"}');
    const other = saveStateOnLeave();
    const kept = localStorage.getItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY);
    const gone = saveStateOnLeave();
    return { own, other, kept, gone, after: localStorage.getItem(STORAGE_KEY) };
  })()`);
  assert.deepEqual(r, { own: true, other: false, kept: '{"outra":"aba"}', gone: false, after: null });
});

await t('TAR-01 a ficha oferece só tarefas com efeito e o pedido muda o jogo em transação', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    state.crew = [{ id: 'T-1', name: 'Bento', role: 'Cozinheiro', age: 25, lockedAge: 25, stamina: 100 }];
    state.meta.supplies = 50;
    const member = getAllSheetMembers().find(m => m.name === 'Bento');
    const htmlTask = renderCrewFullSheetHtml(member);
    const out = applyCrewActivity('T-1', 'pescar_conves');
    return { ids: [...htmlTask.matchAll(/data-crewtask="([a-z_]+)"/g)].map(m => m[1]), ok: out.ok, rations: state.meta.supplies, stamina: state.crew[0].stamina };
  })()`);
  assert.deepEqual(r, { ids: ['pescar_conves', 'manutencao_casco', 'cozinhar_banquete', 'descansar'], ok: true, rations: 54, stamina: 88 });
});

// ---------------------------------------------------------------------------
// 6. Jogo sem internet
// ---------------------------------------------------------------------------

await t('OFF-01 a página e os módulos não carregam estilo, ícone, letra ou código de fora', () => {
  const css = fs.readdirSync(path.join(ROOT, 'public', 'css')).map(f => fs.readFileSync(path.join(ROOT, 'public', 'css', f), 'utf8')).join('\n');
  const ext = [...html.matchAll(/<(?:script|link|img|source|iframe)[^>]+(?:src|href)="(https?:)?\/\/[^"]+"/g)].map(m => m[0]);
  assert.deepEqual(ext, []);
  assert.doesNotMatch(html + css, /@import\s|url\(\s*['"]?(https?:)?\/\//);
  for (const m of html.matchAll(/<(?:script|link)[^>]+(?:src|href)="(?!data:)\.?\/?([^"#]+)"/g)) assert.ok(fs.existsSync(path.join(ROOT, 'public', m[1])), 'existe public/' + m[1]);
  for (const m of css.matchAll(/url\(\s*['"]?\.\.\/([^'")]+)/g)) assert.ok(fs.existsSync(path.join(ROOT, 'public', m[1])), 'existe public/' + m[1]);
});

await t('OFF-02 toda classe do Tailwind usada na página e nos módulos tem regra no CSS gerado', () => {
  const out = execFileSync(process.execPath, ['scripts/build-game-assets.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.match(out, /OK/);
});

console.log(`\nPacote F: ${passed}/${total} testes passaram.`);
if (passed !== total) process.exit(1);
