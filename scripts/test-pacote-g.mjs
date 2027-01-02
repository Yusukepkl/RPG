#!/usr/bin/env node
// Pacote G da auditoria: cada motor UVP_* faz o que promete e o jogo o usa.
// Roda em VM Node, sem servidor. G_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

const ROOT = process.cwd();
const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const JS_DIR = path.join(ROOT, 'public', 'js');
const sources = Object.fromEntries(fs.readdirSync(JS_DIR).filter(f => f.endsWith('.js')).map(f => [f, fs.readFileSync(path.join(JS_DIR, f), 'utf8')]));
const ONLY = (process.env.G_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);

/** Atalhos dentro da página: campanha pronta e foto do estado sem o que é só registro. */
const HELPERS = String.raw`(() => {
  const H = {};
  H.start = (seed) => {
    const cc = UVP_CHARACTER_CREATION;
    const st = cc.startCampaign({ age: 22, description: 'Arpoador.', name: 'Rui Maré', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: seed || 'pacote-g' }, cc.drawFruitOptions(() => 0.3));
    if (!st.ok) throw new Error(JSON.stringify(st));
    state.meta.berries = 5000000;
    return st;
  };
  H.sail = () => {
    let last = null;
    for (const d of UVP_VOYAGE_ENGINE.suggestDestinations()) { last = UVP_VOYAGE_ENGINE.startVoyage(null, d.code, false); if (last.ok) return last; }
    throw new Error('não zarpou: ' + JSON.stringify(last));
  };
  H.snap = () => { const c = JSON.parse(JSON.stringify(state)); ['rulesAuditLog', 'txInfra', 'ledger', '_uvpTxVersion'].forEach(k => delete c[k]); delete c.meta.ledgerHeadHash; delete c.meta.lastSavedAt; return JSON.stringify(c); };
  H.reload = () => { const j = JSON.stringify(state); const r = UVP_PERSISTENCE.applyStateTransactional(j, { causeType: 'SAVE_IMPORTED', eventType: 'SAVE_IMPORTED', label: 't', entity: 'SAVE_IMPORT', source: 't', resource: 'save:import' }); if (!r.ok) throw new Error(JSON.stringify(r)); };
  H.place = (code) => { state.islandCode = code; };
  /** Uma pessoa conhecida nesta ilha que já gosta do capitão. */
  H.friend = () => {
    const e = NPC_BANK.find(x => x.kind === 'civil' && x.ageGroup !== 'crianca' && x.regionBase === 'Mar do Leste');
    UVP_NPC_ENGINE.meet(e.id, { islandCode: state.islandCode });
    const rec = UVP_NPC_ENGINE.findKnown(e.id);
    UVP_NPC_ENGINE.adjustRelation(rec.id, 2, 'amizade');
    return rec.id;
  };
  H.seed = () => String(state.meta.campaignSeed || 'uvp');
  window.H = H; return true;
})()`;

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  vm.runInContext(HELPERS, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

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
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 14).join('\n') : e);
  }
}

// ---------------------------------------------------------------------------
// Etapa 1: faxina e conforto de leitura
// ---------------------------------------------------------------------------

await t('UI-01 trocar de aba pela ação e por Alt+0 usa a mesma função dos botões', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    const refused = UVP.actions.dispatch('tab:switch', 'banco').ok; setGmMode(true);
    const went = []; const old = jumpToTab; jumpToTab = (id) => { went.push(id); };
    const ok = ['jogar', 'poderes', 'banco'].map(id => UVP.actions.dispatch('tab:switch', id).ok);
    const bad = UVP.actions.dispatch('tab:switch', 'nada').ok;
    jumpToTab = old; setGmMode(false);
    return { refused, went, ok, bad, tabs: [...UVP.tabs].sort() };
  })()`);
  assert.equal(r.refused, false, 'sem o modo mestre o Banco não abre');
  assert.deepEqual(r.went, ['jogar', 'poderes', 'banco']);
  assert.deepEqual(r.ok, [true, true, true]);
  assert.equal(r.bad, false);
  const inHtml = [...new Set([...html.matchAll(/data-tab="([a-z]+)"/g)].map(m => m[1]))].sort();
  assert.deepEqual(r.tabs, inHtml, 'a lista de abas é a mesma da página');
});

await t('UI-02 preferência guardada volta a valer ao abrir', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    UVP_A11Y.setTheme('sepia'); UVP_DESIGN.setDensity('compact'); UVP_A11Y.setReadingWidth('85ch');
    UVP_A11Y.setColorblind(true); UVP_A11Y.setEconMode(true); UVP_MOBILE.setHandedness('left'); UVP_A11Y.setDyslexiaFont(true);
    const names = ['uvp-theme-sepia', 'uvp-density-compact', 'uvp-colorblind', 'uvp-econ-mode', 'uvp-left-handed', 'uvp-dyslexia-font'];
    const seen = {}; const cl = document.body.classList; const old = cl.toggle; cl.toggle = (n, on) => { seen[n] = on; };
    const p = UVP_STORE.applyPrefs(); cl.toggle = old;
    return { p, on: names.filter(n => seen[n] === true), total: names.length };
  })()`);
  assert.equal(r.on.length, r.total, 'todas as classes foram reaplicadas: ' + r.on);
  assert.equal(r.p.readingWidth, '85ch');
  assert.match(sources['10-app-bootstrap.js'], /UVP_STORE\.applyPrefs\(\)/, 'o boot aplica as preferências');
});

await t('UI-03 a fonte muda de verdade e fica guardada', () => {
  const sb = boot();
  const r = run(sb, `(() => { const a = UVP_A11Y.stepFontScale(1); const live = mobProState.fontSize; const b = UVP_A11Y.stepFontScale(1); const c = UVP_A11Y.stepFontScale(-1); return { a, live, b, c, saved: UVP_STORE.loadPrefs().fontScale }; })()`);
  assert.deepEqual(r, { a: 'G', live: 'G', b: 'G', c: 'M', saved: 'M' });
});

await t('UI-04 modo mestre é um modo só: a preferência e a tela mudam juntas', () => {
  const sb = boot();
  const r = run(sb, `(() => { UVP_A11Y.setMasterMode(true); const a = gmMode; UVP.actions.dispatch('ui:toggleGmMode'); return { a, b: gmMode, saved: UVP_STORE.loadPrefs().gmMode }; })()`);
  assert.deepEqual(r, { a: true, b: false, saved: false });
});

await t('UI-05 toda opção do painel de conforto tem ação registrada e CSS que a usa', () => {
  const hub = sources['03-rules-authority.js'];
  const used = [...new Set([...hub.matchAll(/btn\([^\n]*?'((?:ui|diag|save):[a-zA-Z]+)'/g)].map(m => m[1]))];
  const sb = boot();
  const known = run(sb, 'UVP.actions.list()');
  assert.deepEqual(used.filter(a => !known.includes(a)), []);
  for (const cls of ['uvp-theme-sepia', 'uvp-theme-high-contrast', 'uvp-density-compact', 'uvp-density-comfortable', 'uvp-colorblind', 'uvp-left-handed', 'uvp-dyslexia-font', 'uvp-econ-mode', 'mob-font-g']) {
    assert.ok(html.includes('.' + cls), 'CSS de ' + cls);
  }
});

await t('UI-06 campanha apagada por engano volta em até sete dias', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('desfazer'); state.meta.crewName = 'Bando que Volta'; UVP_PERSISTENCE.resetCampaignTransactional();
    const zeroed = state.meta.crewName; const has = !!UVP_STORE.readPreReset();
    const late = UVP_STORE.createPreResetSnapshot({ meta: {} }, 1000);
    const ok = UVP_STORE.restorePreReset().ok;
    return { zeroed, has, ok, name: state.meta.crewName, gone: UVP_STORE.readPreReset(), days: (late.expiresAt - late.createdAt) / 86400000, again: UVP_STORE.restorePreReset().ok };
  })()`);
  assert.notEqual(r.zeroed, 'Bando que Volta');
  assert.equal(r.has, true);
  assert.equal(r.ok, true);
  assert.equal(r.name, 'Bando que Volta');
  assert.equal(r.gone, null);
  assert.equal(r.days, 7);
  assert.equal(r.again, false);
});

await t('UI-07 progresso do mar e da ilha contam o que foi revelado e visitado', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('progresso'); const isl = state.currentIsland; recordPlaceVisit(isl, islandPlacesView(isl).all[1].id);
    const d = islandPlacesView(isl);
    const b = UVP_NARRATOR_V3.buildNarratorBriefV3();
    return { sea: UVP_ATLAS.calcSeaProgress(ALL_ISLANDS, new Set([isl.code]))[isl.sea], loc: UVP_LOCAL.calcIslandDiscovery(d.all, d.visitedPlaces), brief: b && JSON.stringify(b).includes('"revealed":1') };
  })()`);
  assert.equal(r.sea.revealed, 1);
  assert.ok(r.sea.pct > 0);
  assert.equal(r.loc.visited, 2);
  assert.ok(r.loc.pct > 0);
});

await t('UI-08 "Rumores" no atlas é ilha de que o bando ouviu falar', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('rumor-atlas'); state.rumors = [];
    const hid = ALL_ISLANDS.filter(i => !isIslandRevealed(i.code)); const a = hid[3]; const b = hid[4];
    state.rumors.push({ day: 1, islandCode: a.code, deliveryDay: 1 }, { day: 1, islandCode: b.code, deliveryDay: 99 });
    return { a: enrichIslandMetadata(a).statusTag, b: enrichIslandMetadata(b).statusTag, n: ALL_ISLANDS.filter(i => enrichIslandMetadata(i).statusTag === 'Rumores').length };
  })()`);
  assert.equal(r.a, 'Rumores');
  assert.notEqual(r.b, 'Rumores', 'boato que ainda não chegou não conta');
  assert.equal(r.n, 1);
});

await t('CLEAN-01 os motores fantasmas saíram e nenhum arquivo os chama', () => {
  const gone = ['UVP_EXT', 'UVP_PERF', 'UVP_GM', 'UVP_ARCH', 'UVP_SEC_EXT', 'UVP_AUDIO_EXT', 'UVP_TTS_EXT', 'UVP_STORE_EXT', 'UVP_A11Y_EXT', 'UVP_CODEX_EXT', 'UVP_ATLAS_EXT', 'runProSelfDiagnostics', 'addFogRumor'];
  for (const [file, src] of Object.entries(sources)) {
    const left = gone.filter(g => new RegExp('\\b' + g + '\\b').test(src));
    assert.deepEqual(left, [], file);
  }
  assert.ok(sources['03-rules-authority.js'].split('\n').length < 2000, 'o módulo de regras não carrega mais os blocos antigos');
});

// ---------------------------------------------------------------------------
// Etapa 2: marcas do jogador
// ---------------------------------------------------------------------------

await t('MARK-01 cena marcada fica no save, filtra a busca e desmarca', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('marcas'); advanceScene('Olhar o cais', 'O capitão olha o cais.');
    const id = state.sceneArchive[0].id; const on = UVP_JOGAR.toggleSceneMark(id); H.reload();
    const kept = UVP_JOGAR.isSceneMarked(id); const only = UVP_JOGAR.searchSceneArchive('', true).map(s => s.id);
    const found = UVP_JOGAR.searchSceneArchive('OLHAR O CAIS').length; const off = UVP_JOGAR.toggleSceneMark(id);
    return { id, on, kept, only, found, off, bad: UVP_JOGAR.toggleSceneMark('CENA-999').reason, none: UVP_JOGAR.searchSceneArchive('', true).length };
  })()`);
  assert.equal(r.on.on, true);
  assert.equal(r.kept, true);
  assert.deepEqual(r.only, [r.id]);
  assert.equal(r.found, 1);
  assert.equal(r.off.on, false);
  assert.equal(r.bad, 'cena-inexistente');
  assert.equal(r.none, 0);
});

await t('MARK-02 ficha favorita do Códex liga, viaja no save e aparece na categoria', () => {
  const sb = boot();
  const r = run(sb, `(() => { H.start('fav'); const a = UVP_CODEX.toggleFavorite('LOC-001'); H.reload(); return { a, list: UVP_CODEX.listFavorites(), empty: UVP_CODEX.toggleFavorite('').ok }; })()`);
  assert.equal(r.a.on, true);
  assert.deepEqual(r.list, ['LOC-001']);
  assert.equal(r.empty, false);
});

await t('MARK-03 marcador de ilha só em ilha revelada', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('ilha'); const here = state.currentIsland.code; const hid = ALL_ISLANDS.find(i => !isIslandRevealed(i.code)).code;
    const before = H.snap(); const no = UVP_ATLAS.setMarker(hid, 'tesouro'); const same = before === H.snap();
    const ok = UVP_ATLAS.setMarker(here, 'tesouro'); H.reload(); const mk = UVP_ATLAS.getMarker(here);
    const wrong = UVP_ATLAS.setMarker(here, 'xyz').reason; UVP_ATLAS.setMarker(here, null);
    return { no, same, ok, mk, wrong, off: UVP_ATLAS.getMarker(here) };
  })()`);
  assert.equal(r.no.reason, 'ilha-na-neblina');
  assert.equal(r.same, true);
  assert.equal(r.ok.ok, true);
  assert.equal(r.mk.id, 'tesouro');
  assert.equal(r.wrong, 'marcador-desconhecido');
  assert.equal(r.off, null);
});

await t('MARK-04 etiqueta de lugar só em lugar visitado', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('lugar'); const d = islandPlacesView(state.currentIsland); const seen = d.visitedPlaces[0].id; const hid = d.all.find(p => p.id !== seen).id;
    return { ok: UVP_LOCAL.setPlaceTag(d.code, seen, 'pista').ok, tag: UVP_LOCAL.getPlaceTag(seen), no: UVP_LOCAL.setPlaceTag(d.code, hid, 'pista').reason, off: UVP_LOCAL.setPlaceTag(d.code, seen, null).on, after: UVP_LOCAL.getPlaceTag(seen) };
  })()`);
  assert.deepEqual(r, { ok: true, tag: 'pista', no: 'lugar-nao-visitado', off: false, after: null });
});

await t('MARK-05 campanha nova começa sem marcas e save antigo abre', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('um'); UVP_CODEX.toggleFavorite('LOC-001'); UVP_ATLAS.setMarker(state.currentIsland.code, 'perigo');
    UVP_PERSISTENCE.resetCampaignTransactional(); const n = UVP_CODEX.listFavorites().length; const mk = UVP_ATLAS.getMarker(ALL_ISLANDS[0].code);
    state.playerMarks = 'lixo'; const junk = UVP_CODEX.listFavorites(); delete state.playerMarks; H.reload();
    return { n, mk, junk, on: UVP_CODEX.toggleFavorite('LOC-002').on };
  })()`);
  assert.deepEqual(r, { n: 0, mk: null, junk: [], on: true });
});

await t('MARK-06 as telas usam as marcas (Códex, atlas e Local)', () => {
  assert.match(sources['09-hubs-and-architecture.js'], /UVP_JOGAR\.toggleSceneMark/);
  assert.match(sources['09-hubs-and-architecture.js'], /UVP_CODEX\.toggleFavorite/);
  assert.match(sources['08-ui-renderers.js'], /UVP_ATLAS\.setMarker/);
  assert.match(sources['08-ui-renderers.js'], /UVP_LOCAL\.setPlaceTag/);
});

// ---------------------------------------------------------------------------
// Etapa 3: som
// ---------------------------------------------------------------------------

/** Web Audio de mentira: guarda valores e ligações, sem tocar nada. */
const FAKE_AUDIO = String.raw`(() => {
  const made = { contexts: 0, started: 0 }; window.__made = made;
  const param = (v) => ({ value: v, cancelScheduledValues() {}, setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime(x) { this.value = x; }, exponentialRampToValueAtTime(x) { this.value = x; } });
  const node = (kind, extra) => Object.assign({ kind, to: [], connect(n) { this.to.push(n); return n; } }, extra);
  window.AudioContext = function () {
    made.contexts += 1;
    return { state: 'suspended', currentTime: 0, sampleRate: 100, destination: node('dest'),
      resume() { this.state = 'running'; return Promise.resolve(); }, suspend() { this.state = 'suspended'; return Promise.resolve(); },
      createGain: () => node('gain', { gain: param(1) }),
      createDynamicsCompressor: () => node('limiter', { threshold: param(0), knee: param(0), ratio: param(0), attack: param(0), release: param(0) }),
      createBiquadFilter: () => node('filter', { frequency: param(0), Q: param(0), gain: param(0) }),
      createOscillator: () => node('osc', { frequency: param(0), start() { made.started += 1; }, stop() {} }),
      createBuffer: (c, n) => ({ getChannelData: () => new Array(n).fill(0) }),
      createBufferSource: () => node('src', { playbackRate: param(1), start() { made.started += 1; }, stop() { this.stopped = true; } }),
      decodeAudioData: () => Promise.resolve({}) };
  };
  return true;
})()`;

await t('SND-01 tempo, mar, lugar e hora escolhem o ambiente', () => {
  const sb = boot();
  const id = (o) => run(sb, `UVP_AUDIO.presetFor(${JSON.stringify(o)})`);
  assert.equal(id({ weather: 'tempestade', atSea: true }).id, 'tempestade');
  assert.equal(id({ weather: 'chuva', atSea: true }).id, 'chuva_conves');
  assert.equal(id({ weather: 'chuva' }).id, 'chuva_porto');
  assert.equal(id({ weather: 'nevoeiro' }).id, 'abismo');
  assert.equal(id({ weather: 'nevasca' }).id, 'gelo');
  assert.equal(id({ weather: 'calmaria', atSea: true }).id, 'mar_parado');
  assert.equal(id({ weather: 'brisa', atSea: true }).id, 'mar_aberto');
  assert.equal(id({ weather: 'brisa', islandType: 'Ilha vulcânica' }).id, 'forja');
  assert.equal(id({ region: 'Ilha dos Homens-Peixe', weather: 'ceu_aberto' }).id, 'subterraneo');
  assert.equal(id({ region: 'Inferno', weather: 'cinzas' }).id, 'inferno');
  assert.equal(id({ minute: 720 }).filterHz, 8500);
  assert.equal(id({ minute: 1300 }).filterHz, 1400);
  assert.equal(id({ minute: 1300 }).id, 'noite_porto');
  const kinds = run(sb, 'Object.keys(WEATHER_KINDS).filter(k => !UVP_AUDIO.PRESETS[UVP_AUDIO.presetFor({ weather: k }).id])');
  assert.deepEqual(kinds, [], 'todo tipo de tempo tem preset');
});

await t('SND-02 mudo zera tudo, cala a voz e a escolha volta na próxima abertura', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    ${FAKE_AUDIO}; UVP_AUDIO.unlock();
    const cx = UVP_AUDIO.getContext(); const voice = UVP_AUDIO.voiceDestination(); const master = voice.to[0];
    const on = master.gain.value; activeAudioState.source = cx.createBufferSource(); const src = activeAudioState.source; sceneAudioQueueState.playing = true;
    UVP_AUDIO.toggleMute(); const off = master.gain.value; const queue = sceneAudioQueueState.playing;
    speakPtBr('Terra à vista', null, '', {}); const spoke = UVP_AUDIO.isDucking();
    return { on, off, queue, stopped: src.stopped, spoke, saved: UVP_STORE.loadPrefs().sound.on, limiter: master.to[0].kind, back: (UVP_AUDIO.toggleMute(), master.gain.value) };
  })()`);
  assert.deepEqual(r, { on: 0.6, off: 0, queue: false, stopped: true, spoke: false, saved: false, limiter: 'limiter', back: 0.6 });
});

await t('SND-03 a fala abaixa ambiente em 6 dB e efeitos em 3 dB, e eles voltam no fim', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    ${FAKE_AUDIO}; UVP_AUDIO.unlock(); const db = (a, b) => Math.round(20 * Math.log10(a / b));
    const s = UVP_AUDIO.getSettings(); const free = UVP_AUDIO.gainsFor(s, false); const duck = UVP_AUDIO.gainsFor(s, true);
    state.appConfig.useLocalNeuralServer = false; let utter = null; let ended = 0;
    window.SpeechSynthesisUtterance = function (t) { this.text = t; }; globalThis.SpeechSynthesisUtterance = window.SpeechSynthesisUtterance;
    window.speechSynthesis = { getVoices: () => [], speak(u) { utter = u; }, cancel() {}, pause() {}, resume() {} };
    speakPtBr('Terra à vista', null, '', { onEnd: () => { ended += 1; } }); const during = UVP_AUDIO.isDucking(); const vol = utter.volume;
    utter.onend(); const after = UVP_AUDIO.isDucking();
    speakPtBr('Um', null, '', { onEnd: () => { ended += 10; } }); const old = utter; stopActiveTtsAudio(); old.onend();
    return { amb: db(duck.ambience, free.ambience), fx: db(duck.effects, free.effects), voice: db(duck.voice, free.voice), during, after, ended, vol, ambTarget: db(free.ambience, 1) };
  })()`);
  assert.deepEqual(r, { amb: -6, fx: -3, voice: 0, during: true, after: false, ended: 1, vol: 0.6, ambTarget: -18 });
});

await t('SND-04 o jogo inteiro usa um contexto de áudio só', () => {
  const sb = boot();
  assert.equal(run(sb, `(() => { ${FAKE_AUDIO}; UVP_AUDIO.unlock(); UVP_AUDIO.unlock(); UVP_AUDIO.voiceDestination(); return __made.contexts; })()`), 1);
  const makers = Object.entries(sources).flatMap(([f, src]) => (src.match(/new (?:AC|AudioCtx|(?:window\.)?(?:webkit)?AudioContext)\(/g) || []).map(() => f));
  assert.deepEqual(makers, ['06-voice-audio-engine.js']);
  assert.ok(!Object.values(sources).join('\n').includes('toggleAmbientSeaSound'), 'o ruído branco antigo saiu');
});

await t('SND-05 som ligado por padrão a 60%, volumes guardados e dentro do limite', () => {
  const sb = boot();
  const r = run(sb, `(() => { const first = UVP_AUDIO.getSettings(); UVP.actions.dispatch('ui:volume', 'ambience:-1'); const amb = UVP_AUDIO.getSettings().ambience; const top = UVP_AUDIO.setMasterVolume(9); const bad = UVP_AUDIO.setBusVolume('nada', 1); UVP_STORE.savePrefs({ sound: { on: 'x', master: 'lixo' } }); return { first, amb, top, bad, junk: UVP_AUDIO.getSettings() }; })()`);
  assert.deepEqual(r.first, { on: true, master: 0.6, voice: 1, music: 1, musicOn: true, ambience: 1, effects: 1 });
  assert.ok(Math.abs(r.amb - 0.9) < 1e-9);
  assert.equal(r.top, 1);
  assert.equal(r.bad, null);
  assert.deepEqual(r.junk, r.first);
});

await t('SND-06 sem Web Audio nada quebra', () => {
  const sb = boot();
  const r = run(sb, `(() => { window.AudioContext = undefined; window.webkitAudioContext = undefined; return { u: UVP_AUDIO.unlock(), v: UVP_AUDIO.voiceDestination(), d: UVP_AUDIO.setDucking(true), e: UVP_AUDIO.playEffect('moeda'), s: !!UVP_AUDIO.syncFromWorld().id }; })()`);
  assert.deepEqual(r, { u: false, v: null, d: true, e: false, s: true });
});

await t('SND-07 o mundo troca o ambiente e toca efeitos, e o som nunca muda o estado', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('som2'); ${FAKE_AUDIO}; UVP_AUDIO.listen(); UVP_AUDIO.unlock(); return UVP_AUDIO.getContext().resume(), (() => {
      const port = UVP_AUDIO.mixFor(state); const n0 = __made.started; H.sail(); const sea = UVP_AUDIO.mixFor(state); const played = __made.started - n0;
      state.islandStates = state.islandStates || {}; state.islandStates[state.currentIsland.name] = { warStatus: 'conflito ativo' };
      const war = UVP_AUDIO.mixFor(state).accents.includes('canhao');
      const before = H.snap(); UVP_AUDIO.syncFromWorld(); UVP_AUDIO.playEffect('trovao_distante'); UVP_AUDIO.setDucking(true); UVP_AUDIO.toggleMute(); UVP_AUDIO.toggleMute();
      return { port: port.id, sea: sea.id, played, war, same: before === H.snap() };
    })();
  })()`);
  assert.notEqual(r.port, r.sea);
  assert.ok(r.played > 0, 'zarpar tocou a âncora');
  assert.equal(r.war, true);
  assert.equal(r.same, true);
});

await t('SND-08 todo evento ligado a um efeito existe no catálogo e tem receita', () => {
  const sb = boot();
  const r = run(sb, `(() => ({ ev: Object.keys(UVP_AUDIO.EVENT_EFFECT).filter(k => !UVP_EVENT_TYPES[k]), fx: Object.values(UVP_AUDIO.EVENT_EFFECT).filter(k => !UVP_AUDIO.EFFECTS[k]), acc: Object.values(UVP_AUDIO.PRESETS).flatMap(p => p.accents).filter(k => !UVP_AUDIO.EFFECTS[k]) }))()`);
  assert.deepEqual(r, { ev: [], fx: [], acc: [] });
});

// ---------------------------------------------------------------------------
// Etapa 4: pessoas
// ---------------------------------------------------------------------------

/** Leva o capitão ao dia e à ilha de um marco do bando do chapéu de palha. */
const AT_HAT = `const m = strawHatSchedule(H.seed()).find(x => x.code);
  state.enginesV6.worldSim.day = m.day; state.worldDay = m.day; H.place(m.code);`;

await t('NPC-01 favor e luta mudam a relação, uma vez por dia cada', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('npc1'); const E = UVP_NPC_ENGINE;
    const e = NPC_BANK.find(x => x.regionBase === 'Mar do Leste' && !x.strawHat); E.meet(e.id, {});
    const score = () => E.findKnown(e.id).relationScore || 0;
    const s0 = score();
    UVP_SOCIAL_MEMORY.logSocialEvent({ actorId: e.id, actorName: e.name, kind: 'favor', text: 'x' }); const s1 = score();
    UVP_SOCIAL_MEMORY.logSocialEvent({ actorId: e.id, actorName: e.name, kind: 'favor', text: 'x' }); const s2 = score();
    E.applyDeedToRelation(e.id, 'golpe'); const s3 = score();
    return { d: [s1 - s0, s2 - s1, s3 - s2], unknown: E.applyDeedToRelation('ninguem', 'favor') };
  })()`);
  assert.deepEqual(r, { d: [1, 0, -2], unknown: null });
});

await t('NPC-02 quem recebe favor conta de alguém da região', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('npc2'); const E = UVP_NPC_ENGINE;
    const e = NPC_BANK.find(x => x.regionBase === 'Mar do Leste' && !x.strawHat); E.meet(e.id, {});
    const n = state.npcs.length; const g = E.rumorFrom(e.id);
    return { ok: g.ok, status: g.npc && g.npc.status, region: g.npc && NPC_BANK.find(x => x.id === (g.npc.bankId || g.npc.id)).regionBase, added: state.npcs.length - n, none: E.rumorFrom('ninguem').ok };
  })()`);
  assert.deepEqual(r, { ok: true, status: 'rumor', region: 'Mar do Leste', added: 1, none: false });
});

await t('NPC-03 aparição rara: no máximo uma por arco, na região certa, dura até três cenas', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('npc3'); const E = UVP_NPC_ENGINE; const out = { begun: 0, wrong: 0, long: 0 };
    const code = islandsOfRegion(RARE_APPEARANCE_EVENTS[0].region)[0].code; H.place(code);
    let first = 0; let last = 0;
    for (let s = 1; s <= 400; s++) {
      state.meta.sceneNumber = s; const id = E.sceneTick(s);
      if (id) { out.begun += 1; first = s; if (RARE_APPEARANCE_EVENTS.find(x => x.id === id).region !== RARE_APPEARANCE_EVENTS[0].region) out.wrong += 1; }
      if (E.rareEventHere()) last = s;
    }
    out.long = last - first + 1;
    // Conhecer: refaz a cena da aparição e chega perto.
    const w = state.enginesV6.npcWorld; w.rareActive = { eventId: 'RARE-01', code, untilScene: 999 };
    const act = E.actOnRare();
    w.rareActive = { eventId: 'RARE-06', code, untilScene: 999 }; const relic = E.actOnRare();
    out.act = act.ok; out.met = E.findKnown(RARE_APPEARANCE_EVENTS.find(x => x.id === 'RARE-01').figures[0]).status;
    out.relic = relic.ok; out.owner = E.findKnown(RARE_APPEARANCE_EVENTS.find(x => x.id === 'RARE-06').figures[0]).status;
    out.gone = E.actOnRare().ok; out.text = RARE_APPEARANCE_EVENTS.filter(e => !RARE_APPEARANCE_SCENES[e.id]).length;
    return out;
  })()`);
  assert.equal(r.begun, 1);
  assert.equal(r.wrong, 0);
  assert.ok(r.long >= 1 && r.long <= 3, 'durou ' + r.long);
  assert.deepEqual([r.act, r.met, r.relic, r.owner, r.gone, r.text], [true, 'conhecido', true, 'rumor', false, 0]);
});

await t('NPC-04 chapéu de palha: ajudar aproxima, entregar faz inimigo, aliado recebe convite', () => {
  const act = (choice, rel) => {
    const sb = boot();
    return run(sb, `(() => {
      H.start('npc4'); ${AT_HAT}
      const w = state.enginesV6.npcWorld; w.strawHat.relation = '${rel}';
      advanceScene('Olhar o porto', '');
      const opts = state.currentScene.options.filter(o => o.engineAction && o.engineAction.type === 'straw_hat'); const offered = opts.map(o => o.engineAction.choice);
      const o = opts.find(x => x.engineAction.choice === '${choice}');
      if (!o) return { ok: false, msg: 'sem opção', offered };
      const b = state.meta.berries; const sup = state.meta.supplies; const n = state.meta.sceneNumber;
      const a = advanceScene(o.label, o.outcome, { engineAction: o.engineAction, expectedSceneNumber: n }); const again = UVP_NPC_ENGINE.actWithStrawHat('${choice}').ok;
      return { ok: state.meta.sceneNumber === n + 1, msg: a && a.msg, note: state.currentScene.mechanicalNotes, rel: w.strawHat.relation, again, offered, gain: state.meta.berries - b, sup: state.meta.supplies - sup, outcome: m.outcome === strawHatSchedule(H.seed()).find(x => x.n === m.n).outcome };
    })()`);
  };
  const help = act('ajudar', 'neutro');
  assert.deepEqual([help.ok, help.rel, help.again, help.outcome], [true, 'amizade', false, true], JSON.stringify(help));
  assert.ok(help.sup < 0 && help.offered.includes('ajudar') && help.offered.includes('assistir'));
  assert.equal(act('atrapalhar', 'neutro').rel, 'rival');
  assert.equal(act('atrapalhar', 'rival').rel, 'rival');
  assert.equal(act('atrapalhar', 'aliado').rel, 'inimigo');
  assert.equal(act('assistir', 'amizade').rel, 'amizade');
  const sell = act('lucrar', 'aliado');
  assert.ok(sell.rel === 'amizade' && sell.gain > 0, JSON.stringify(sell));
  const give = act('entregar', 'amizade');
  assert.ok(give.ok && give.rel === 'inimigo' && give.gain > 0, JSON.stringify(give));

  const sb = boot();
  const inv = run(sb, `(() => {
    H.start('npc4'); const sched = strawHatSchedule(H.seed()); const w = state.enginesV6.npcWorld;
    const i = sched.findIndex(x => x.code && x.region === 'Mar do Leste'); const m = sched[i];
    H.place(islandsOfRegion('Mar do Leste').find(x => x.code !== m.code).code);
    const at = m.day - STRAW_HAT_SCENE.noticeDays; state.enginesV6.worldSim.day = at; state.worldDay = at; const L = state.enginesV6.living.strawHat; L.done = i; L.noticed = m.n;
    w.strawHat.relation = 'neutro'; const gossip = UVP_NPC_ENGINE.strawHatAhead();
    w.strawHat.relation = 'aliado'; const ally = UVP_NPC_ENGINE.strawHatAhead();
    const no = UVP_NPC_ENGINE.actWithStrawHat('recusar');
    return { gossip, ally, no: no.ok, rel: w.strawHat.relation, after: UVP_NPC_ENGINE.strawHatAhead() };
  })()`);
  assert.equal(inv.ally && inv.ally.invited, true, JSON.stringify(inv));
  assert.equal(inv.gossip.invited, false);
  assert.deepEqual([inv.no, inv.rel, inv.after], [true, 'aliado', null]);
});

await t('NPC-05 amigo civil vira combatente depois de treinar', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('npc5'); const E = UVP_NPC_ENGINE;
    const e = NPC_BANK.find(x => x.kind === 'civil' && x.ageGroup !== 'crianca' && x.regionBase === 'Mar do Leste');
    E.meet(e.id, { islandCode: state.islandCode }); const rec = E.findKnown(e.id);
    const cold = !!E.mentorCandidateHere(); E.adjustRelation(rec.id, 3, 'amizade');
    const steps = [];
    for (let i = 0; i < 3; i++) { const s = E.mentorCivil(rec.id); steps.push(s.ok ? s.done : s.msg); if (i === 0) steps.push(E.mentorCivil(rec.id).ok); state.enginesV6.worldSim.day += 1; state.worldDay += 1; rec.islandCode = state.islandCode; }
    return { cold, steps, kind: E.findKnown(e.id).kind, cls: !!E.findKnown(e.id).crewClass };
  })()`);
  assert.deepEqual(r, { cold: false, steps: [false, false, false, true], kind: 'combatente', cls: true });
});

await t('NPC-06 ato escondido só é descoberto quando sobrou prova', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('npc6'); const ids = [];
    for (let i = 0; i < 12; i++) ids.push(UVP_LIVING_WORLD.recordDeed({ kind: 'salvamento', code: state.islandCode, region: 'Mar do Leste', key: 'k' + i, witnessed: false, proof: i < 9 ? 'Sobrou um bilhete.' : null, oficial: 'x' }));
    const L = state.enginesV6.living; L.deeds.forEach(d => { d.knownDay = null; d.discovered = false; });
    const n0 = L.deeds.filter(d => d.knownDay === null).length; const start = state.worldDay; UVP_WORLD_SIM.advanceDays(30);
    const left = state.enginesV6.living.deeds.filter(d => d.day <= start && d.knownDay === null).length;
    const D = state.enginesV6.living.deeds; return { n0, left, found: D.filter(d => d.discovered).length, blind: D.filter(d => d.discovered && !d.proof).length };
  })()`);
  assert.ok(r.n0 > 0 && r.found > 0 && r.left > 0 && r.blind === 0, JSON.stringify(r));
});

await t('NPC-07 trocar função na tela da Tripulação', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('npc7'); state.crew = [{ id: 'c1', name: 'Bia', classId: 'medico', subclass: 'Cirurgião' }, { id: 'c2', name: 'Teo', classId: 'navegador', subclass: 'Cartógrafo' }];
    crewClassDraft = { id: 'c1', classId: 'navegador', subclass: '', reason: '' }; const nav = renderCrewClassFormHtml();
    crewClassDraft = { id: 'c1', classId: 'cozinheiro', subclass: '', reason: '' };
    const htmlForm = renderCrewClassFormHtml(); const d = crewClassDraft;
    const noWhy = UVP_CREW_ENGINE.setMemberClass(d.id, d.classId, d.subclass, '').ok;
    const ok = UVP_CREW_ENGINE.setMemberClass(d.id, d.classId, d.subclass, 'aprendeu com o velho do porto');
    return { form: htmlForm.includes('trip-class-save') && nav.includes('value="Astrônomo"') && !nav.includes('value="Cartógrafo"'), noWhy, ok: ok.ok, msg: ok.msg, cls: state.crew[0].classId };
  })()`);
  assert.deepEqual([r.form, r.noWhy, r.ok, r.cls], [true, false, true, 'cozinheiro'], JSON.stringify(r));
});

// ---------------------------------------------------------------------------
// Etapa 5: treino, oficina, achados e a ilha que cai
// ---------------------------------------------------------------------------

/** Joga cenas até a opção pedida aparecer e a escolhe. */
const PICK = `const pick = (type, max) => {
  for (let i = 0; i < (max || 8); i++) {
    const o = ((state.currentScene || {}).options || []).find(x => x.engineAction && x.engineAction.type === type);
    if (o) { const h0 = UVP_CLOCK.getMinute() + state.worldDay * 1440; advanceScene(o.label, o.outcome, { engineAction: o.engineAction }); return { o, minutes: UVP_CLOCK.getMinute() + state.worldDay * 1440 - h0, prose: state.currentScene.premise, notes: state.currentScene.mechanicalNotes || [] }; }
    advanceScene('Esperar no cais', '');
  }
  return null;
};`;

await t('PWR-01 treinar pela cena dá domínio e gasta horas', () => {
  const sb = boot();
  const r = run(sb, `(() => { H.start('treino'); ${PICK} state.injuries = []; const x0 = UVP_POWER_ENGINE.getPowerSheet().systems[0].xp; const p = pick('train_power'); return { p, gain: UVP_POWER_ENGINE.getPowerSheet().systems[0].xp - x0 }; })()`);
  assert.ok(r.p, 'a cena ofereceu treino');
  assert.ok(r.gain > 0);
  assert.equal(r.p.minutes, 240);
  assert.ok(!/\d/.test(r.p.prose), 'prosa sem número: ' + r.p.prose);
});

await t('CRF-01 cada material só na sua ilha, e a receita fecha', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('forja'); ${PICK} const C = UVP_CRAFT_ENGINE; const out = { got: [], wrong: null, soon: null };
    out.wrong = C.collectMaterial('ITEM-007').code;
    for (const [id, m] of Object.entries(CRAFT_MATERIALS.items)) {
      H.place(UVP_SLICES.findIsland(m.locId).code); advanceScene('Olhar o porto', '');
      const p = pick('collect_material', 2); out.got.push(p ? C.getState().inventory[id] : JSON.stringify(state.currentScene.options.map(o => o.label)));
      out.soon = C.collectMaterial(id).code;
    }
    out.recipe = C.craftMulticulturalGauntletRecipe().ok; out.left = Object.keys(CRAFT_MATERIALS.items).map(k => C.getState().inventory[k] || 0);
    return out;
  })()`);
  assert.deepEqual(r, { got: [1, 1, 1], wrong: 'NOT_HERE', soon: 'TOO_SOON', recipe: true, left: [0, 0, 0] });
});

await t('PROC-01 achado sai do catálogo e vai para o baú; o balcão clandestino vende peça de verdade', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('achado'); const P = UVP_PROCEDURAL_ENGINE; const chest = () => Object.values(UVP_EQUIPMENT_ENGINE.getState ? UVP_EQUIPMENT_ENGINE.getState().items : state.enginesV6.gear.items);
    const n0 = chest().length; const g = P.generateProceduralItem({ salt: 'a', toChest: true });
    const n1 = chest().length;
    state.blackMarketLots = []; for (let d = 3; d <= 30; d += 3) P.restockBlackMarket(d);
    const lots = state.blackMarketLots.map(l => ({ real: Boolean(findCatalogItem(l.itemId)), rank: rankIndex(l.tier), price: l.price }));
    const lawless = ALL_ISLANDS.find(i => i.islandType === 'sem_lei' && i.sea === 'Mar do Leste'); const shut = isAtBlackMarket(); H.place(lawless.code); const open = isAtBlackMarket();
    return { ok: g.ok, real: Boolean(findCatalogItem(g.item.itemId)), added: n1 - n0, lots, shut, open, lo: rankIndex('C'), hi: rankIndex('A') };
  })()`);
  assert.deepEqual([r.ok, r.real, r.added, r.shut, r.open, r.lots.length], [true, true, 1, false, true, 5]);
  assert.ok(r.lots.every(l => l.real && l.rank >= r.lo && l.rank <= r.hi && l.price > 0));
});

await t('PROC-02 explorar gera gancho da ilha, às vezes uma peça, e nunca duas em uma semana', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('explorar'); ${PICK} const p = pick('scout_place'); const hooks = state.proceduralWorld.islandHooks.length; state.proceduralWorld.lastFind = {};
    let finds = 0; for (let i = 0; i < 30; i++) if (UVP_PROCEDURAL_ENGINE.scoutIsland({ salt: 'z' + i }).item) finds += 1;
    renderLocalV2(); return { p: Boolean(p), prose: p && p.prose, hooks, finds, here: state.proceduralWorld.islandHooks[0].islandCode === state.islandCode };
  })()`);
  assert.ok(r.p && r.hooks >= 1 && r.here);
  assert.equal(r.finds, 1);
  assert.ok(!/\d|PROC|\(/.test(r.prose), r.prose);
});

await t('SEC-01 pista de cena entra na corrente de causas', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('pista'); const id = UVP_MYSTERY_ENGINE.islandMysteries()[0].id;
    advanceScene('Investigar', '', { engineAction: { type: 'clue', mysteryId: id, title: 'x' } });
    const ev = UVP_EVENT_BUS.getHistory().some(e => e.type === 'SECRET_CLUE_FOUND');
    return { ev, clues: state.enginesV6.mysteries[id].discoveredClues.length, note: (state.currentScene.mechanicalNotes || []).some(n => /pista/.test(n)) };
  })()`);
  assert.equal(r.ev, true);
  assert.ok(r.clues >= 1);
  assert.equal(r.note, true);
});

await t('ISL-01 a ilha que cai no arco 5 fica destruída depois da fuga, e o bando segue viagem', () => {
  const sb = bootGameInIsolatedVm(html).sandbox;
  vm.runInContext(ARCS_DRIVER, sb);
  const r = run(sb, `(() => {
    H.start('queda'); const orig = H.toCrisis; const W = UVP_WORLD_SYNC;
    for (let i = 0; i < 1; i++) H.toCrisis({ stage: 'GL-385' });
    const a = H.A(); a.typeId = 'ilha-que-cai'; const code = a.stage.code; const before = W.isLocationDestroyed(code);
    UVP_ARCS.climax('tirar-civis'); if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id);
    const news0 = UVP_LIVING_WORLD.pressView ? state.morgansNews.length : 0;
    const e = UVP_ARCS.escape(H.beats().escape[0].code); const to = state.enginesV6.voyage.active && state.enginesV6.voyage.active.toCode;
    const gone = W.isLocationDestroyed(code); const back = UVP_VOYAGE_ENGINE.startVoyage(null, code, false).ok; const still = knownStill(code);
    H.days(12);
    return { before, ok: e.ok, msg: e.msg, gone, back, arrived: state.islandCode === to && !state.enginesV6.voyage.active, still, phase: H.A().arcs.arc5.status };
    function knownStill(c) { return (state.npcs || []).filter(n => n.islandCode === c && !state.txInfra.deadActors[n.id]).length; }
  })()`);
  assert.deepEqual(r, { before: false, ok: true, gone: true, back: false, arrived: true, still: 0, phase: 'concluido' });
});

await t('ISL-02 catástrofe que não derruba a ilha deixa a ilha de pé', () => {
  const sb = bootGameInIsolatedVm(html).sandbox;
  vm.runInContext(ARCS_DRIVER, sb);
  const r = run(sb, `(() => { H.start('queda'); H.toCrisis({ stage: 'GL-385' }); H.A().typeId = 'selo-rompido'; UVP_ARCS.climax('tirar-civis'); if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id); const ok = UVP_ARCS.escape(H.beats().escape[0].code).ok; return [ok, UVP_WORLD_SYNC.isLocationDestroyed('GL-385')]; })()`);
  assert.deepEqual(r, [true, false]);
});

await t('WTH-01 a tela mostra os dias que o navegador enxerga', () => {
  const sb = boot();
  const r = run(sb, `(() => {
    H.start('tempo'); const count = () => { const m = /id="sv-forecast"[^]*?<\\/div>/.exec(document.getElementById('tab-local').innerHTML); return m ? { n: (m[0].match(/Dia /g) || []).length, guess: /palpite/.test(m[0]) } : null; };
    renderLocalV2(); const a = count();
    state.crew = [{ id: 'n', name: 'Ilo', role: 'Navegador', classId: 'navegador', subclass: 'Cartógrafo', alive: true, loyalty: 70, age: 30 }];
    renderLocalV2(); return { a, b: count() };
  })()`);
  assert.deepEqual(r, { a: { n: 1, guess: true }, b: { n: 3, guess: false } });
});

// ---------------------------------------------------------------------------
// Etapa 6: assentos, palavra dada, briga de bandos e quem afeta quem
// ---------------------------------------------------------------------------

/** Campanha com o arco 5 vivido, fama, feitos e poder: o que o Governo procura num Corsário. */
const AFTER_ARC5 = `
  H.start('corsario'); H.toCrisis({}); UVP_ARCS.climax('tirar-civis'); if (H.beats().third) UVP_ARCS.chooseThird(H.beats().third[0].id);
  UVP_ARCS.escape(H.beats().escape[0].code); H.days(12);
  const L = state.enginesV6.living; const LW = UVP_LIVING_WORLD;
  const strong = () => { L.publicFeats = 5; state.captainCanon.powerSheet.mastery.haki = 200; };
  const toPort = () => H.go('GL-010');
  const seatOf = (n) => state.shichibukai.find(s => s.seat === n);
`;
function bootArc5() {
  const sb = bootGameInIsolatedVm(html).sandbox;
  vm.runInContext(ARCS_DRIVER, sb);
  return sb;
}

await t('SEAT-01 o Governo só convida depois do arco 5, com feitos, fama e poder; recusar fecha a porta por um tempo', () => {
  const r = run(bootArc5(), `(() => { ${AFTER_ARC5}
    L.publicFeats = 5; H.days(1); const early = L.warlord.status;
    strong(); H.days(1); toPort(); const here = LW.warlordHere(); const st = L.warlord.status;
    advanceScene('Esperar no cais', ''); const opts = state.currentScene.options.filter(o => o.engineAction && o.engineAction.type === 'warlord_pact').map(o => o.label);
    const wrong = LW.answerWarlord('cumprir').ok; const no = LW.answerWarlord('recusar');
    const after = L.warlord.status; const again = LW.warlordHere(); H.days(5); const later = L.warlord.status;
    return { early, st, here, opts, wrong, no: no.ok, prose: no.prose, after, again, later };
  })()`);
  assert.equal(r.early, 'nenhum');
  assert.equal(r.st, 'convite');
  assert.deepEqual(r.here.choices, ['aceitar', 'recusar']);
  assert.equal(r.opts.length, 2, JSON.stringify(r.opts));
  assert.equal(r.wrong, false);
  assert.equal(r.no, true);
  assert.ok(!/\d/.test(r.prose + r.here.sign));
  assert.equal(r.after, 'nenhum');
  assert.equal(r.again, null);
  assert.equal(r.later, 'nenhum');
});

await t('SEAT-02 aceitar o pacto dá o assento, suspende os cartazes, custa lealdade e deixa pista do segredo', () => {
  const r = run(bootArc5(), `(() => { ${AFTER_ARC5}
    strong(); H.days(1); toPort(); const seat = L.warlord.seat; const loyal = state.crewMorale.loyalty; const clues = state.enginesV6.mysteries['MYS-006'].discoveredClues.length;
    const active0 = Object.values(L.posters).filter(p => p.estado === 'ativo' && String(p.alvo).startsWith('crew:')).length;
    const y = LW.answerWarlord('aceitar'); const s = seatOf(seat);
    renderMundo(); const card = document.getElementById('tab-mundo').innerHTML.includes('mundo-assento-do-capitao');
    return { ok: y.ok, msg: y.msg, origin: s.origin, status: s.status, active0, active: Object.values(L.posters).filter(p => p.estado === 'ativo' && String(p.alvo).startsWith('crew:')).length,
      suspended: Object.values(L.posters).filter(p => p.pact).length, loyal: loyal - state.crewMorale.loyalty, clue: state.enginesV6.mysteries['MYS-006'].discoveredClues.length - clues, news: state.morgansNews.some(n => /Governo|Corsári/i.test(n.headline || n.title || '')), card,
      cause: Object.values(state.txInfra.causalityGraph.nodes).some(n => n.type === 'TITLE_SEAT_CHANGED'), feats: L.publicFeats };
  })()`);
  assert.equal(r.ok, true, r.msg);
  assert.equal(r.origin, 'Jogador');
  assert.equal(r.status, 'ativo');
  assert.ok(r.active0 >= 1);
  assert.equal(r.active, 0);
  assert.equal(r.suspended, r.active0);
  assert.equal(r.loyal, 15);
  assert.equal(r.clue, 1);
  assert.ok(r.news && r.card && r.cause);
});

await t('SEAT-03 a ordem do Governo vira prazo: cumprir paga, ignorar acaba com o pacto de vez', () => {
  const r = run(bootArc5(), `(() => { ${AFTER_ARC5}
    strong(); H.days(1); toPort(); const seat = L.warlord.seat; LW.answerWarlord('aceitar');
    H.days(16); toPort(); const o1 = L.warlord.order; const dl = state.deadlines.find(d => d.id === 'ORDEM-1');
    const b0 = state.meta.berries; const y = LW.warlordHere() ? LW.answerWarlord('cumprir') : { ok: false, msg: JSON.stringify([o1, state.islandCode, state.worldDay]) };
    const done = !L.warlord.order; const paid = state.meta.berries - b0; const dl1 = dl && dl.resolved;
    H.days(16); const o2 = Boolean(L.warlord.order); H.days(22);
    return { o1: Boolean(o1), dl: Boolean(dl), ok: y.ok, msg: y.msg, won: y.won, done, paid, dl1, o2, status: L.warlord.status, by: L.warlord.endedBy, burned: L.warlord.burned, seat: seatOf(seat).status, active: Object.values(L.posters).some(p => p.estado === 'ativo' && String(p.alvo).startsWith('crew:')), pact: Object.values(L.posters).filter(p => p.pact).length };
  })()`);
  assert.ok(r.o1 && r.dl);
  assert.equal(r.ok, true, r.msg);
  assert.equal(r.won, r.done);
  if (r.won) { assert.ok(r.paid > 0); assert.equal(r.dl1, true); }
  assert.deepEqual([r.status, r.by, r.burned, r.seat, r.active, r.pact], ['nenhum', 'ordem', true, 'vago', true, 0]);
});

await t('SEAT-04 avisar o procurado engana o Governo até alguém descobrir; romper devolve os cartazes mais altos', () => {
  const r = run(bootArc5(), `(() => { ${AFTER_ARC5}
    strong(); H.days(1); toPort(); const top = () => Number(Object.values(L.posters).find(p => p.alvo === 'crew:capitao').valor); const v0 = top();
    LW.answerWarlord('aceitar'); H.days(16); toPort(); const warn = LW.answerWarlord('avisar'); const d = L.deeds.find(x => x.kind === 'avisar-procurado');
    const hidden = d && d.witnessed === false; const still = L.warlord.status; LW.discoverDeed(d.id); const after = [L.warlord.status, L.warlord.endedBy];
    return { warn: warn.ok, msg: warn.msg, hidden, still, after, raised: top() > v0, v: [v0, top()] };
  })()`);
  assert.equal(r.warn, true, r.msg);
  assert.equal(r.hidden, true);
  assert.equal(r.still, 'pacto');
  assert.deepEqual(r.after, ['nenhum', 'mentira']);
  assert.equal(r.raised, true, JSON.stringify(r.v));
});

await t('SEAT-05 vencer um Imperador na mesma ilha dá o trono; de longe não dá nada', () => {
  const FIGHT = `const fight = (id, same) => {
      UVP_NPC_ENGINE.meet(id, {});
      const rec = UVP_NPC_ENGINE.findKnown(id); rec.islandCode = same ? state.islandCode : 'GL-395';
      const cr = UVP_COMBAT_RESOLVER; let last = null;
      for (let i = 0; i < 400; i++) { state.enginesV6.combat.playerFatigue = 0; state.enginesV6.combat.playerStamina = 100; last = cr.resolveTurn({ attackerId: 'PLAYER', defenderId: rec.id, techniqueId: 'TEC-001', surpriseBonus: 40 }); if (!last.ok || last.result.defenderDefeated) break; }
      return last.ok ? last.result.defenderDefeated : last.msg;
    };`;
  const go = (same) => run(boot(), `(() => { ${FIGHT} H.start('trono'); H.place('GL-390'); const won = fight('CAN-SHANKS', ${same}); const y = state.yonkou.find(x => x.origin === 'Jogador');
    return { won, seat: y ? y.seat : null, prev: y ? y.prevHolder : null, cause: Object.values(state.txInfra.causalityGraph.nodes).some(n => n.type === 'TITLE_SEAT_CHANGED') }; })()`);
  const near = go(true);
  assert.equal(near.won, true);
  assert.ok(near.seat && near.cause, JSON.stringify(near));
  const far = go(false);
  assert.equal(far.seat, null, JSON.stringify(far));
});

await t('CLASH-01 a cada semana dois bandos do mesmo mar brigam sozinhos, e a notícia não tem número', () => {
  const r = run(boot(), `(() => { H.start('briga'); UVP_WORLD_SIM.advanceDays(22, 'teste');
    const nodes = Object.values(state.txInfra.causalityGraph.nodes).filter(n => n.type === 'CREW_CLASH');
    return { n: nodes.length, texts: nodes.map(n => n.label), ev: UVP_EVENT_BUS.getHistory().some(e => e.type === 'CREW_CLASH_RESOLVED') }; })()`);
  assert.ok(r.n >= 2 && r.n <= 4, JSON.stringify(r));
  assert.ok(r.texts.every(x => !/\d/.test(x)), JSON.stringify(r.texts));
});

await t('WORD-01 a palavra dada a um amigo pede sair da ilha e voltar; cumprida melhora a relação', () => {
  const r = run(boot(), `(() => { H.start('palavra'); const N = UVP_NPC_ENGINE; const home = state.islandCode;
    const none = N.giveWord('dar').ok;
    const id = H.friend(); const ask = N.wordHere().ask; 
    const g = N.giveWord('dar'); renderLocalV2(); const card = document.getElementById('tab-local').innerHTML.includes('local-palavra'); const early = N.giveWord('cumprir').ok;
    const rel0 = state.npcs.find(n => n.id === id).relationScore;
    H.place('EB-002'); UVP_WORLD_SIM.advanceDays(2, 'teste'); state.npcs.find(n => n.id === id).islandCode = home; H.place(home);
    const keep = N.wordHere().keep; const k = N.giveWord('cumprir'); const pr = state.promises.find(x => x.npcId === id);
    return { none, ask: Boolean(ask), g: g.ok, msg: g.msg, card, early, keep: Boolean(keep), k: k.ok, km: k.msg, status: pr.status, prose: g.prose + k.prose, better: state.npcs.find(n => n.id === id).relationScore >= rel0 };
  })()`);
  assert.equal(r.none, false);
  assert.ok(r.ask && r.card, JSON.stringify(r));
  assert.equal(r.g, true, r.msg);
  assert.equal(r.early, false);
  assert.ok(r.keep);
  assert.equal(r.k, true, r.km);
  assert.equal(r.status, 'cumprida');
  assert.ok(r.better);
  assert.ok(!/\d/.test(r.prose));
});

await t('WORD-02 palavra que passa do prazo quebra e esfria a amizade', () => {
  const r = run(boot(), `(() => { H.start('palavra'); const id = H.friend(); const rel0 = state.npcs.find(n => n.id === id).relationScore; UVP_NPC_ENGINE.giveWord('dar'); H.place('EB-002'); UVP_WORLD_SIM.advanceDays(19, 'teste');
    return { status: state.promises.find(x => x.npcId === id).status, d: state.npcs.find(n => n.id === id).relationScore - rel0 }; })()`);
  assert.equal(r.status, 'quebrada');
  assert.ok(r.d < 0, String(r.d));
});

await t('NAT-01 quem afeta quem: a tela mostra a regra do combate, e só o corte certo apaga cada poder', () => {
  const r = run(boot(), `(() => { H.start('natureza'); const cr = UVP_COMBAT_RESOLVER;
    const hit = (n) => { state.enginesV6.combat.playerFatigue = 0; state.enginesV6.combat.playerStamina = 100; const x = cr.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', techniqueId: 'TEC-001', attackerSystem: 'SYS-005', defenderSystem: 'SYS-001', defenderNullifier: n }).result; return [x.sourceCancelled, x.residualEnergyDamage > 0, x.physicalDamageApplied > 0]; };
    renderMundo(); const box = document.createElement('div'); UVP_POWER_REGISTRY.renderHub(box);
    const html = interactionRulesHtml(); const rows = UVP_POWER_ENGINE.describeInteractionRules().rows;
    return { none: hit(null), anti: hit('anti_magia'), sea: hit('kairouseki'), all: rows.every(x => html.includes(esc(x.system))), n: rows.length,
      mundo: document.getElementById('tab-mundo').innerHTML.includes('regras-de-interacao'), hub: box.innerHTML.includes('regras-de-interacao'),
      chakra: rows.find(x => x.systemId === 'chakra').doesNotAffect, haki: rows.find(x => x.systemId === 'haki').doesNotAffect }; })()`);
  assert.deepEqual(r.none, [false, true, true]);
  assert.deepEqual(r.anti, [true, false, true]);
  assert.deepEqual(r.sea, [false, true, true], 'Kairouseki só desliga fruta');
  assert.ok(r.all && r.mundo && r.hub, JSON.stringify(r));
  assert.equal(r.n, 15);
  assert.equal(r.chakra, 'Maldição');
  assert.match(r.haki, /nada/);
});

// ---------------------------------------------------------------------------
// Uma prova por motor: a função principal roda e muda (ou lê) o que promete
// ---------------------------------------------------------------------------

const ENGINE_PROOF = {
  UVP: `UVP.actions.dispatch('tab:switch', 'mundo').ok && UVP.verifyRegistry() !== null`,
  UVP_A11Y: `UVP_A11Y.setEconMode(true), Object.values(UVP_STORE.loadPrefs()).includes(true)`,
  UVP_ALIASES: `Object.keys(UVP_ALIASES.pillars).length === 7`,
  UVP_ARC1: `!!UVP_ARC1.status() && UVP_ARC1.beats() !== undefined`,
  UVP_ARCH_CORE: `UVP_ARCH_CORE.resolveRoute('jogar') !== null && UVP_ARCH_CORE.pillars.length === 7`,
  // Os arcos 2 a 5 só abrem depois do arco 1; o caminho aberto está em ISL-01, SEAT-01 e test-arcs-2-5.
  UVP_ARCS: `UVP_ARCS.status() === null && UVP_ARCS.climax('tirar-civis').ok === false`,
  UVP_ATLAS: `UVP_ATLAS.setMarker(state.islandCode, 'voltar'), UVP_ATLAS.getMarker(state.islandCode) !== null && UVP_ATLAS.setMarker('ilha-inventada', 'voltar').ok === false`,
  UVP_AUDIO: `UVP_AUDIO.setMasterVolume(0.4), UVP_AUDIO.getSettings().master === 0.4 || JSON.stringify(UVP_AUDIO.getSettings()).includes('0.4')`,
  UVP_BACKGROUND_ENGINE: `UVP_BACKGROUND_ENGINE.auditBackgroundIntegrity().ok`,
  UVP_CAUSALITY_ENGINE: `UVP_CAUSALITY_ENGINE.executeSecretDiscovery({ mysId: 'MYS-001', clueText: 'marca de sal', source: 'prova' }).ok && UVP_CAUSALITY_ENGINE.verifyIntegrity().ok`,
  UVP_CHARACTER_CREATION: `UVP_CHARACTER_CREATION.listAffinities().length === 12 && state.captainCanon.powerSheet !== undefined`,
  UVP_CLOCK: `UVP_CLOCK.getDay() === state.worldDay && /^\\d\\d:\\d\\d$/.test(UVP_CLOCK.formatMinute(75))`,
  UVP_CODEX: `UVP_CODEX.toggleFavorite('LOC-002'), UVP_CODEX.isFavorite('LOC-002') && UVP_CODEX.listFavorites().includes('LOC-002')`,
  UVP_CODEX_HUB: `UVP_CODEX_HUB.getCategories().length >= 8`,
  // Sem servidor o códex único não busca arquivo: a prova injeta uma entrada e acha por texto (test-codex-unico usa o arquivo de verdade).
  UVP_CODEX_DADOS: `Object.isFrozen(UVP_CODEX_DADOS) && UVP_CODEX_DADOS.versao === 4 && UVP_CODEX_DADOS.colecoes.ALL_ISLANDS[0] === ALL_ISLANDS[0] && UVP_CODEX_DADOS.colecoes.ATLAS_NOVAS === ATLAS_NOVAS && UVP_CODEX_DADOS.colecoes.FRUITS_CATALOG === FRUITS_CATALOG`,
  UVP_CODEX_MUNDO: `UVP_CODEX_MUNDO.hash === UVP_CODEX_DADOS.hash && ALL_ISLANDS.every(i => i.economy && i.currentConflict)`,
  UVP_CODEX_JUTSUS: `UVP_CODEX_JUTSUS.hash === UVP_CODEX_DADOS.hash && JUTSUS_CATALOG_3000.length === UVP_CODEX_JUTSUS.listas.JUTSUS_CATALOG_3000.length`,
  UVP_CODEX_LORE: `UVP_CODEX_LORE.hash === UVP_CODEX_DADOS.hash && Object.keys(UVP_CODEX_LORE.lore).every(id => UVP_CODEX_DADOS.lore[id])`,
  // As técnicas de cada cultura: 24, do mesmo códex, já juntas na coleção do sistema.
  ...Object.fromEntries(['haki', 'chakra', 'energia_amaldicoada', 'mana', 'reiatsu', 'nen', 'respiracao', 'ki', 'ferro_negro', 'alquimia', 'fator_mutante', 'arsenal_vigilante']
    .map(s => [`UVP_CODEX_TECNICAS_${s}`, `UVP_CODEX_TECNICAS_${s}.hash === UVP_CODEX_DADOS.hash && systemCultureTechniques('${s}').length === 24`])),
  UVP_PACOTES: `UVP_PACOTES.pronto('mundo', 'jutsus', 'lore') && UVP_PACOTES.pronto() && !UVP_PACOTES.pronto('outro')`,
  UVP_CODEX_UNICO: `UVP_CODEX_UNICO.carregarDados(null, [[{ id: 'prova-ilha', nome: 'Ilha da Prova', cat: 'ilhas', arq: 'ilhas/east-blue.md', cultura: '', mar: 'Mar do Leste', texto: 'sal e vento frio de xarelzinho' }]]) >= 1 && UVP_CODEX_UNICO.buscar('xarelzinho')[0].id === 'prova-ilha'`,
  UVP_COMBAT: `UVP_COMBAT.calcEscalationRisk(3).damageRiskPct === 45`,
  UVP_COMBAT_RESOLVER: `UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', techniqueId: 'TEC-001' }).result.physicalDamageApplied > 0`,
  UVP_CRAFT_ENGINE: `(() => { state.meta.shipName = 'Maré Alta'; state.meta.hull = 60; const r = UVP_CRAFT_ENGINE.repairPart('hull'); return r.ok ? state.meta.hull > 60 : r.msg; })()`,
  UVP_CREW: `UVP_CREW.classifyShipCondition(20) === 'Crítico'`,
  UVP_CREW_ENGINE: `UVP_CREW_ENGINE.openClassSlots().length > 0 && UVP_CREW_ENGINE.listClasses().length >= 8`,
  UVP_CULTURE_ENGINE: `UVP_CULTURE_ENGINE.view().length === 12 && UVP_CULTURE_ENGINE.schedule().length === 66 && UVP_CULTURE_ENGINE.act('ajudar').ok === false`,
  UVP_DESIGN: `UVP_DESIGN.setDensity('compact'), true`,
  UVP_DIAG: `UVP_DIAG.exportDiagnosticText().length > 200 && UVP_DIAG.getReadinessChecklist().ledgerSynced === true`,
  UVP_DIRECTOR_ENGINE: `UVP_DIRECTOR_ENGINE.recordBeat('combate', 18), !!UVP_DIRECTOR_ENGINE.recommendNextBeat().beat`,
  UVP_ECON_ENGINE: `(() => { state.meta.supplies = 40; const b = state.meta.berries; const r = UVP_ECON_ENGINE.buyProvisions('supplies'); return r.ok ? state.meta.supplies > 40 && state.meta.berries < b : r.msg; })()`,
  UVP_ENGINES_V6: `UVP_ENGINES_V6.selfAudit().ok !== false && UVP_ENGINES_V6.ensureState() === state.enginesV6`,
  UVP_EQUIPMENT_ENGINE: `UVP_EQUIPMENT_ENGINE.shopStock().items.length > 0 && !!UVP_EQUIPMENT_ENGINE.getState()`,
  UVP_EVENT_BUS: `UVP_EVENT_BUS.getStats() && UVP_EVENT_BUS.getHistory().length > 0`,
  UVP_EVENT_TYPES: `UVP_EVENT_BUS.getHistory().every(e => UVP_EVENT_TYPES[e.type])`,
  UVP_EXPANSAO_COLOSSAL: `UVP_EXPANSAO_COLOSSAL.auditExpansao().ok && UVP_EXPANSAO_COLOSSAL.discoverEntity('LOC-002') !== null`,
  UVP_HUB: `typeof UVP_HUB.renderUvpHub === 'function' && (UVP_HUB.renderUvpHub(), true)`,
  UVP_INJURIES: `(() => { const n = state.injuries.length; UVP_INJURIES.add('Capitão', 'Corte no braço', { part: 'braço', severity: 'leve', cause: 'prova' }); return state.injuries.length === n + 1; })()`,
  UVP_JOGAR: `UVP_JOGAR.searchSceneArchive('') !== undefined`,
  UVP_LIVING_WORLD: `UVP_LIVING_WORLD.factionsView().seats.status === 'nenhum' && UVP_LIVING_WORLD.narratorSummary().lines.length > 0`,
  UVP_LOCAL: `(() => { const seen = (state.discoveredPlacesByIsland || {})[state.islandCode] || []; const ok = UVP_LOCAL.setPlaceTag(state.islandCode, 'lugar-que-nao-existe', 'pista').ok === false; if (seen[0]) UVP_LOCAL.setPlaceTag(state.islandCode, seen[0].placeId, 'pista'); return ok && (!seen[0] || UVP_LOCAL.getPlaceTag(seen[0].placeId) !== null); })()`,
  UVP_LOCATION_PRESENCE_ENGINE: `UVP_LOCATION_PRESENCE_ENGINE.auditPresenceConsistency().ok !== false && !!UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot()`,
  UVP_LORE_ATLAS: `UVP_LORE_ATLAS.auditAntiSpoiler().ok && !!UVP_LORE_ATLAS.getIslandLore(state.islandCode)`,
  UVP_MEGA_UPGRADE: `UVP_MEGA_UPGRADE.areBaselineLocksIntact() && !!UVP_MEGA_UPGRADE.getIslandLiveState(state.islandCode)`,
  UVP_MEGA_UPGRADE_V2: `UVP_MEGA_UPGRADE_V2.runVerificationSuiteV2().ok !== false`,
  UVP_MOBILE: `UVP_MOBILE.setHandedness('left'), true`,
  UVP_MYSTERY_ENGINE: `(() => { const v = state.enginesV6.mysteries['MYS-002']; const n = v.discoveredClues.length; return UVP_MYSTERY_ENGINE.collectClue('MYS-002', 'pista de prova', 'prova').ok && v.discoveredClues.length === n + 1 && !('authorTruth' in UVP_MYSTERY_ENGINE.getPublicMysteryView('MYS-002')); })()`,
  UVP_NARRATIVE_ENGINE: `(() => { const s = UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext(state); return !!s.captain; })()`,
  UVP_NARRATOR_V3: `!!UVP_NARRATOR_V3.buildNarratorBriefV3(state.currentScene)`,
  UVP_NPC_BRAIN: `Object.keys(UVP_NPC_BRAIN.getAllAgents()).length > 0`,
  UVP_ILLUSTRATIONS: `typeof UVP_ILLUSTRATIONS.carregar === 'function' && UVP_ILLUSTRATIONS.readySrc(illustrationSubject('ilha', { name: 'Ilha que não existe' })) === ''`,
  UVP_NPC_ENGINE: `UVP_NPC_ENGINE.meet(NPC_BANK.find(x => x.regionBase === 'Mar do Leste').id, {}).ok`,
  UVP_PERSISTENCE: `UVP_PERSISTENCE.listSlots().length >= 3 && UVP_PERSISTENCE.saveSlot(1).ok !== false && UVP_PERSISTENCE.readSlot(1) !== null`,
  UVP_POWER_ENGINE: `UVP_POWER_ENGINE.trainSystem('haki', 'prova').ok`,
  UVP_POWER_REGISTRY: `UVP_POWER_REGISTRY.listProviders().every(p => p.count > 0)`,
  UVP_PROCEDURAL_ENGINE: `UVP_PROCEDURAL_ENGINE.auditProceduralIntegrity().ok !== false && !!UVP_PROCEDURAL_ENGINE.getContextSnapshot()`,
  UVP_QUALITY_META: `!!UVP_QUALITY_META.engineVersion`,
  UVP_RULES_AUTHORITY: `UVP_RULES_AUTHORITY.validateAction('Usar técnica', { actionType: 'POWER_USE', techniqueId: 'KIX-01' }).allowed === false`,
  UVP_SAVE_KEYS: `UVP_SAVE_KEYS.slot(2) !== UVP_SAVE_KEYS.slot(1)`,
  UVP_SEC: `!UVP_SEC.sanitizeImportJson('{"x":1}', {}).ok || !UVP_SEC.sanitizeImportJson('{"x":1}', {}).data.meta`,
  UVP_SLICES: `UVP_SLICES.report() !== undefined`,
  UVP_SOCIAL_MEMORY: `UVP_SOCIAL_MEMORY.logSocialEvent({ kind: 'favor', actorId: 'NPC-004', locationId: 'LOC-001', note: 'prova' }).ok && !!UVP_SOCIAL_MEMORY.getReputationView('LOC-001')`,
  UVP_STORE: `UVP_STORE.savePrefs(Object.assign({}, UVP_STORE.loadPrefs())), !!UVP_STORE.loadPrefs()`,
  UVP_SYSTEMIC_ENGINES: `UVP_SYSTEMIC_ENGINES.engines && !!UVP_SYSTEMIC_ENGINES.getCompactBrief()`,
  UVP_TRANSACTION_ENGINE: `(() => { const b = state.meta.berries; const r = UVP_TRANSACTION_ENGINE.run({ name: 'prova', engines: ['TEST'], execute: () => { state.meta.berries = 1; throw new Error('x'); } }); return !r.ok && state.meta.berries === b; })()`,
  UVP_TTS: `UVP_TTS.cleanForSpeech('**oi** mar') === 'oi mar'`,
  UVP_UNIFIED_PANELS: `UVP_UNIFIED_PANELS.mesaSegments.length > 0 && !!UVP_UNIFIED_PANELS.getActiveSegments()`,
  UVP_UPDATE_SYSTEM: `UVP_UPDATE_SYSTEM.sha256Hex('mar') !== UVP_UPDATE_SYSTEM.sha256Hex('sal')`,
  UVP_UTIL: `UVP_UTIL.escHtml('<a>') === '&lt;a&gt;' && UVP_UTIL.clamp(9, 0, 5) === 5`,
  UVP_VECTOR_MEMORY: `UVP_VECTOR_MEMORY.rebuildIndex(), UVP_VECTOR_MEMORY.search('ilha', { k: 3 }).length > 0`,
  UVP_VISUAL_DIRECTOR_V3: `UVP_VISUAL_DIRECTOR_V3.regionKeyV3(state.currentScene) !== undefined`,
  UVP_VOYAGE_ENGINE: `H.sail().ok && !!state.enginesV6.voyage.active`,
  UVP_WORLD: `UVP_WORLD.estimateNewsDelayDays('Mar do Leste', 'Novo Mundo') > UVP_WORLD.estimateNewsDelayDays('Mar do Leste', 'Mar do Leste')`,
  UVP_WORLD_CODEX: `UVP_WORLD_CODEX.auditReferences().ok && UVP_WORLD_CODEX.getSystemHealthReport().ok`,
  UVP_WORLD_SIM: `(() => { const d = state.worldDay; return UVP_WORLD_SIM.advanceDays(1, 'prova').ok && state.worldDay === d + 1; })()`,
  UVP_WORLD_STEP_V3: `!!UVP_WORLD_STEP_V3.ensureV3State()`,
  UVP_LORE_MOTOR: `UVP_LORE_MOTOR.stats().npcs > 2000 && UVP_LORE_MOTOR.stats().mysteries === 195`,
  UVP_TECNICAS_MESTRE: `UVP_TECNICAS_MESTRE.all().length === 3205 && UVP_TECNICAS_MESTRE.list('energia_amaldicoada').every(t => t.systemId === 'energia_amaldicoada')`,
  UVP_HIGH_RISK_ZONES: `UVP_HIGH_RISK_ZONES.stats().total === 47 && UVP_HIGH_RISK_ZONES.isHighRiskZone('GL-013')`,
  UVP_WORLD_SYNC: `(() => { UVP_CAUSALITY_ENGINE.executeNpcDeath({ npcId: 'NPC-006', cause: 'prova' }); return UVP_WORLD_SYNC.isActorDead('NPC-006'); })()`
};
/** Só fila de registro antes do barramento existir; some quando ele assume (12). */
const ENGINE_NO_PROOF = ['UVP_BUS_PENDING_SUBSCRIPTIONS'];

await t('ENG-01 cada motor UVP_* tem uma prova, e a prova passa', () => {
  const sb = boot();
  const names = run(sb, `Object.keys(window).filter(k => /^UVP/.test(k)).sort()`);
  assert.deepEqual(names.filter(n => !ENGINE_PROOF[n] && !ENGINE_NO_PROOF.includes(n)), [], 'motor sem prova');
  assert.deepEqual(Object.keys(ENGINE_PROOF).filter(n => !names.includes(n)), [], 'prova de motor que saiu');
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'public/js/codex/textos.js'), 'utf8'), sb); // a leitura do códex vem sob demanda
  run(sb, `(() => { H.start('provas'); advanceScene('Olhar o porto', ''); })()`);
  const bad = [];
  Object.entries(ENGINE_PROOF).forEach(([n, code]) => {
    let r; try { r = run(sb, `(${code})`); } catch (e) { r = e.message; }
    if (r !== true) bad.push(n + ': ' + JSON.stringify(r));
  });
  assert.deepEqual(bad, []);
});

/** Funções públicas que nenhuma tela ou motor chama: ficam para conferência, com o motivo. */
const READ_ONLY_API = {
  UVP_WORLD_STEP_V3: { dispatchEvent: 'entrada única dos eventos do mundo, conferida contra evento repetido', simulate100ScenesV3: 'simulação longa das suítes' },
  UVP_EVENT_BUS: { getHistory: 'histórico de eventos lido pelas suítes' },
  UVP_TRANSACTION_ENGINE: { getHistory: 'histórico de transações lido pelas suítes' },
  UVP_CAUSALITY_ENGINE: { getChain: 'confere a corrente de causas' },
  UVP_WORLD_CODEX: { getRelated: 'confere o grafo reverso', listDynamic: 'confere os registros gerados', getCacheStats: 'confere o cache', invalidateCache: 'confere o cache' },
  UVP_COMBAT_RESOLVER: { getHistory: 'histórico de turnos lido pelas suítes' },
  UVP_NPC_BRAIN: { getAllAgents: 'leitura dos agentes', getAgent: 'leitura dos agentes' },
  UVP_ECON_ENGINE: { market: 'leitura do preço', priceOfGood: 'leitura do preço', codexItemPrice: 'preço portuário de item do códex (lore no motor parte 2)' },
  UVP_CRAFT_ENGINE: { codexBeasts: 'consulta criaturas do bestiário do códex por mar/bioma (lore no motor parte 2)' },
  UVP_HIGH_RISK_ZONES: { stepZones: 'o passo do dia chama por dentro (15); exposto para prova isolada' },
  UVP_POWER_ENGINE: { getCultureState: 'mecânica das culturas (Bloco 6, ADR 0042) à espera de ligação com a cena e a luta', setCultureState: 'mecânica das culturas (Bloco 6, ADR 0042) à espera de ligação com a cena e a luta', breakNenVow: 'mecânica das culturas (Bloco 6, ADR 0042) à espera de ligação com a cena e a luta', breakBankai: 'mecânica das culturas (Bloco 6, ADR 0042) à espera de ligação com a cena e a luta', advanceDarkinCorruption: 'mecânica das culturas (Bloco 6, ADR 0042) à espera de ligação com a cena e a luta', useGreenSeed: 'mecânica das culturas (Bloco 6, ADR 0042) à espera de ligação com a cena e a luta', useDial: 'mecânica das culturas (Bloco 6, ADR 0042) à espera de ligação com a cena e a luta', codexTechniquesForPath: 'lista técnicas 025..174 ensinadas por um caminho (lore no motor parte 2)', cultureRuleFor: 'regras próprias de cada uma das 12 culturas para combate e cena (lore no motor parte 2)', evaluateSpecialRules: 'avalia Petricita, Gelo Verdadeiro, Vazio e armas Darkin para a luta 0.21.0 (lore no motor parte 2)' },
  UVP_EQUIPMENT_ENGINE: { codexItems: 'consulta itens do códex por mar/cultura/raridade/regra (lore no motor parte 2)', holderOf: 'quem está com a peça (capitão ou tripulante), para prova isolada do equipamento do bando' },
  UVP_NPC_ENGINE: { agendaOf: 'leitura da rotina', strawHatRelation: 'leitura da relação', codexPool: 'pessoas do códex disponíveis no mar/ilha (lore no motor)' },
  UVP_CULTURE_ENGINE: { schedule: 'agenda dos marcos, segredo do mundo que nenhuma tela mostra', codexMilestones: 'marcos de expansão das culturas/Runeterra elegíveis', codexEvents: 'eventos de expansão das culturas/Runeterra elegíveis', codexEventHere: 'evento do códex ativo no porto', actOnCodexEvent: 'executa escolha de evento do códex com custo e consequência' },
  UVP_MYSTERY_ENGINE: { drawIslandClue: 'sorteia e coleta a próxima pista pública da ilha (lore no motor)' },
  UVP_LORE_MOTOR: { stats: 'contagem das coleções de lore no motor', narratorCardsFor: 'cartas do códex para o pedido do narrador por IA (0.23.0), que segue desligado', crewDreamLines: 'falas de um sonho do bando, para o motor do bando (Vida a bordo) ler depois', crewBackstories: 'passados do códex por cultura, para o motor do bando ler depois', crewClassLines: 'falas de cena por classe, para o motor do bando ler depois', sagaTemplateById: 'molde de saga por id, para o diretor da campanha sem fim (0.22.0) ler depois', crewById: 'consulta tripulação do códex por ID', pickCodexLoot: 'sorteia saque/recompensa do códex por mar e rank (lore no motor parte 2)', listSpecialRules: 'lista regras especiais do códex (lore no motor parte 2)' },
  UVP_TECNICAS_MESTRE: { classify: 'monta a ficha de uma técnica de mestre; usada por all() e exposta para prova', describe: 'classificação no cartão do livro de poderes (chamada pelo 04)', list: 'lista por sistema para prova e livro' },
  UVP_ARC1: { meetRival: 'marco chamado por dentro do arco; exposto para prova isolada', introduceAntagonist: 'marco chamado por dentro do arco; exposto para prova isolada' },
  UVP_LIVING_WORLD: { highRiskZone: 'leitura de uma zona de alto risco', milestoneGuardedIslands: 'leitura das ilhas de marco', adjustPlayerRep: 'muda a reputação numa prova isolada', crewClash: 'briga de bandos numa prova isolada' },
  UVP_ENGINES_V6: { selfAudit: 'conferência dos motores V6' },
  UVP_ALIASES: { resolveEngine: 'confere os nomes', resolvePillar: 'confere os nomes' },
  UVP_UNIFIED_PANELS: { getActiveSegments: 'leitura da aba aberta', setSegment: 'troca de aba nas suítes' },
  UVP_CODEX_UNICO: { carregarDados: 'acrescenta entradas de prova ao códex nas suítes' }
};

await t('ORF-01 função pública que ninguém chama só fica com motivo escrito', () => {
  const src = Object.values(sources).concat(html).join('\n').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
  const members = run(boot(), `Object.keys(window).filter(k => /^UVP/.test(k) && window[k] && typeof window[k] === 'object').map(k => [k, Object.keys(window[k]).filter(m => typeof window[k][m] === 'function').map(m => [m, window[k][m].name])])`);
  // Usada quando alguém lê .nome, ou quando o próprio motor chama a função por dentro.
  const used = (m, fn) => new RegExp('\\.' + m + '\\b').test(src) || Boolean(fn && (new RegExp('(?<!function )\\b' + fn + '\\(').test(src) || new RegExp('[(,] ?' + fn + '[,)]').test(src)));
  const orphans = members.flatMap(([g, ms]) => ms.filter(([m, fn]) => !used(m, fn) && !(READ_ONLY_API[g] || {})[m]).map(([m]) => g + '.' + m));
  assert.deepEqual(orphans, []);
  const stale = Object.entries(READ_ONLY_API).flatMap(([g, ms]) => Object.keys(ms).filter(m => !(members.find(x => x[0] === g) || [g, []])[1].some(x => x[0] === m)).map(m => g + '.' + m));
  assert.deepEqual(stale, [], 'motivo de função que já saiu');
});

console.log(`[test-pacote-g] ${passed}/${total}`);
if (passed !== total) process.exit(1);
