#!/usr/bin/env node
// Pacote G da auditoria: cada motor UVP_* faz o que promete e o jogo o usa.
// Roda em VM Node, sem servidor. G_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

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
  H.snap = () => { const c = JSON.parse(JSON.stringify(state)); ['rulesAuditLog', 'txInfra', 'ledger', '_uvpTxVersion'].forEach(k => delete c[k]); delete c.meta.ledgerHeadHash; return JSON.stringify(c); };
  H.reload = () => { const j = JSON.stringify(state); const r = UVP_PERSISTENCE.applyStateTransactional(j, { snapshotName: 't', causeType: 'SAVE_IMPORTED', eventType: 'SAVE_IMPORTED', label: 't', entity: 'SAVE_IMPORT', source: 't', resource: 'save:import' }); if (!r.ok) throw new Error(JSON.stringify(r)); };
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
    const went = []; const old = jumpToTab; jumpToTab = (id) => { went.push(id); };
    const ok = ['jogar', 'poderes', 'banco'].map(id => UVP.actions.dispatch('tab:switch', id).ok);
    const bad = UVP.actions.dispatch('tab:switch', 'nada').ok;
    jumpToTab = old;
    return { went, ok, bad, tabs: [...UVP.tabs].sort() };
  })()`);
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

await t('UI-04 Jogador Limpo é um modo só, na Banco e no painel de conforto', () => {
  const sb = boot();
  const r = run(sb, `(() => { UVP_A11Y.setCleanMode(true); const a = playerCleanMode; UVP.actions.dispatch('ui:toggleCleanPlayer'); return { a, b: playerCleanMode, saved: UVP_STORE.loadPrefs().cleanMode }; })()`);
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
    H.start('progresso'); const isl = state.currentIsland; visitNextPlaceOnIsland(isl);
    const d = ensureDiscoveredPlacesForIsland(isl);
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
    H.start('lugar'); const d = ensureDiscoveredPlacesForIsland(state.currentIsland); const seen = d.visitedPlaces[0].id; const hid = d.all.find(p => p.id !== seen).id;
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
  assert.deepEqual(r.first, { on: true, master: 0.6, voice: 1, ambience: 1, effects: 1 });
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
    H.start('som'); ${FAKE_AUDIO}; UVP_AUDIO.listen(); UVP_AUDIO.unlock(); return UVP_AUDIO.getContext().resume(), (() => {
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

console.log(`[test-pacote-g] ${passed}/${total}`);
if (passed !== total) process.exit(1);
