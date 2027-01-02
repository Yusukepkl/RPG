#!/usr/bin/env node
// Bloco 7 — Áudio procedural de música ambiental náutica (play/pause/mute/volume, troca de estado musical e limpeza de nós Web Audio).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  return r.sandbox;
}

const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { ${code} })()`, sb)) ?? 'null');
const runAsync = async (sb, code) => JSON.parse(JSON.stringify(await vm.runInContext(`(async () => { ${code} })()`, sb)) ?? 'null');

/** Mock instrumentado da Web Audio API que rastreia criação, stop e disconnect de cada oscilador/ganho. */
const INSTRUMENTED_AUDIO = String.raw`(() => {
  const stats = { contexts: 0, oscCreated: 0, oscStopped: 0, oscDisconnected: 0, gainDisconnected: 0, liveOscs: 0, resumes: 0, suspends: 0 };
  window.__audioStats = stats;
  const param = (v) => ({
    value: v,
    cancelScheduledValues() {},
    setValueAtTime(x) { this.value = x; },
    linearRampToValueAtTime(x) { this.value = x; },
    exponentialRampToValueAtTime(x) { this.value = x; }
  });
  const node = (kind, extra) => Object.assign({
    kind, to: [], disconnected: false,
    connect(n) { this.to.push(n); return n; },
    disconnect() {
      if (!this.disconnected) {
        this.disconnected = true;
        if (kind === 'osc') stats.oscDisconnected += 1;
        if (kind === 'gain') stats.gainDisconnected += 1;
      }
    }
  }, extra);

  window.AudioContext = function () {
    stats.contexts += 1;
    const isAsyncResume = Boolean(window.__safariAsyncResume);
    return {
      state: 'suspended',
      currentTime: 0,
      sampleRate: 100,
      destination: node('dest'),
      resume() {
        stats.resumes += 1;
        if (isAsyncResume) {
          return new Promise(resolve => {
            window.__resolveSafariResume = () => { this.state = 'running'; resolve(); };
          });
        }
        this.state = 'running';
        return Promise.resolve();
      },
      suspend() {
        stats.suspends += 1;
        this.state = 'suspended';
        return Promise.resolve();
      },
      createGain: () => node('gain', { gain: param(1) }),
      createDynamicsCompressor: () => node('limiter', { threshold: param(0), knee: param(0), ratio: param(0), attack: param(0), release: param(0) }),
      createBiquadFilter: () => node('filter', { frequency: param(0), Q: param(0), gain: param(0) }),
      createOscillator: () => {
        stats.oscCreated += 1;
        let started = false;
        let stoppedNow = false;
        return node('osc', {
          type: 'sine',
          frequency: param(0),
          onended: null,
          start() {
            if (!started) { started = true; stats.liveOscs += 1; }
          },
          stop(when) {
            // Chamadas de agendamento futuro (when > 0) só registram; stop() imediato libera na hora.
            if (when === undefined && started && !stoppedNow) {
              stoppedNow = true;
              stats.oscStopped += 1;
              stats.liveOscs = Math.max(0, stats.liveOscs - 1);
            }
          }
        });
      },
      createBuffer: (c, n) => ({ getChannelData: () => new Array(n).fill(0) }),
      createBufferSource: () => node('src', { playbackRate: param(1), start() {}, stop() {} }),
      decodeAudioData: () => Promise.resolve({})
    };
  };
  return true;
})()`;

let pass = 0;
let total = 0;
async function t(name, fn) {
  total += 1;
  try {
    await fn();
    pass += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name, '\n  ->', e && e.stack ? e.stack.split('\n').slice(0, 8).join('\n') : e);
    process.exitCode = 1;
  }
}

await t('MUS-01 playMusic, pauseMusic e stopMusic limpam 100% dos nós Web Audio sem vazamento', () => {
  const sb = boot();
  const res = run(sb, `
    ${INSTRUMENTED_AUDIO};
    UVP_AUDIO.unlock();
    const afterUnlock = UVP_AUDIO.getMusicState();
    // 5 LFOs fixos do ambiente + osciladores do acorde atual da música
    const liveWhilePlaying = window.__audioStats.liveOscs;
    UVP_AUDIO.pauseMusic();
    const afterPause = UVP_AUDIO.getMusicState();
    const liveAfterPause = window.__audioStats.liveOscs;
    UVP_AUDIO.playMusic('mar_aberto');
    const afterResume = UVP_AUDIO.getMusicState();
    UVP_AUDIO.stopMusic();
    const afterStop = UVP_AUDIO.getMusicState();
    const liveAfterStop = window.__audioStats.liveOscs;
    return {
      afterUnlock, liveWhilePlaying, afterPause, liveAfterPause,
      afterResume, afterStop, liveAfterStop,
      oscStopped: window.__audioStats.oscStopped,
      oscDisconnected: window.__audioStats.oscDisconnected
    };
  `);
  assert.equal(res.afterUnlock.playing, true);
  assert.equal(res.afterUnlock.activeNodes, 1);
  assert.ok(res.liveWhilePlaying > 5, 'osciladores de música devem estar ativos durante a reprodução');
  assert.equal(res.afterPause.playing, false);
  assert.equal(res.afterPause.paused, true);
  assert.equal(res.afterPause.activeNodes, 0);
  assert.equal(res.liveAfterPause, 5, 'após pause, apenas os 5 LFOs do ambiente permanecem (zero osciladores órfãos de música)');
  assert.equal(res.afterResume.playing, true);
  assert.equal(res.afterResume.profileId, 'mar_aberto');
  assert.equal(res.afterStop.playing, false);
  assert.equal(res.afterStop.activeNodes, 0);
  assert.equal(res.liveAfterStop, 5, 'após stop, zero osciladores órfãos de música');
  assert.ok(res.oscStopped > 0 && res.oscDisconnected > 0, 'osciladores parados e desconectados');
});

await t('MUS-02 mute independente de música e volume persistem em UVP_STORE e funcionam via UI actions', () => {
  const sb = boot();
  const res = run(sb, `
    ${INSTRUMENTED_AUDIO};
    UVP_AUDIO.unlock();
    UVP.actions.dispatch('ui:volume', 'music:-1');
    UVP.actions.dispatch('ui:volume', 'music:-1');
    const volDown = UVP_AUDIO.getSettings().music;
    const savedVol = UVP_STORE.loadPrefs().sound.music;
    UVP.actions.dispatch('ui:toggleMusic', '');
    const mutedState = {
      settings: UVP_AUDIO.getSettings(),
      music: UVP_AUDIO.getMusicState(),
      savedMusicOn: UVP_STORE.loadPrefs().sound.musicOn,
      gains: UVP_AUDIO.gainsFor(UVP_AUDIO.getSettings(), false)
    };
    UVP.actions.dispatch('ui:toggleMusic', '');
    const unmutedState = {
      musicOn: UVP_AUDIO.getSettings().musicOn,
      playing: UVP_AUDIO.getMusicState().playing,
      activeNodes: UVP_AUDIO.getMusicState().activeNodes
    };
    const setDirect = UVP_AUDIO.setMusicVolume(0.45);
    return { volDown, savedVol, mutedState, unmutedState, setDirect };
  `);
  assert.ok(Math.abs(res.volDown - 0.8) < 1e-9);
  assert.ok(Math.abs(res.savedVol - 0.8) < 1e-9);
  assert.equal(res.mutedState.settings.on, true, 'mute da música não desliga som geral');
  assert.equal(res.mutedState.settings.musicOn, false);
  assert.equal(res.mutedState.savedMusicOn, false);
  assert.equal(res.mutedState.music.playing, false);
  assert.equal(res.mutedState.music.activeNodes, 0);
  assert.equal(res.mutedState.gains.music, 0);
  assert.ok(res.mutedState.gains.ambience > 0, 'ambiente continua ativo quando só música é silenciada');
  assert.equal(res.unmutedState.musicOn, true);
  assert.equal(res.unmutedState.playing, true);
  assert.equal(res.unmutedState.activeNodes, 1);
  assert.equal(res.setDirect, 0.45);
});

await t('MUS-03 troca de estado musical por bioma, clima, noite, guerra e combate limpa nós anteriores', () => {
  const sb = boot();
  const res = run(sb, `
    ${INSTRUMENTED_AUDIO};
    UVP_AUDIO.unlock();
    const map = {
      porto: UVP_AUDIO.musicStateFor({ presetId: 'porto' }),
      mar: UVP_AUDIO.musicStateFor({ presetId: 'mar_aberto' }),
      noite: UVP_AUDIO.musicStateFor({ presetId: 'noite_porto', night: true }),
      tempestade: UVP_AUDIO.musicStateFor({ presetId: 'tempestade' }),
      gelo: UVP_AUDIO.musicStateFor({ presetId: 'gelo' }),
      forja: UVP_AUDIO.musicStateFor({ presetId: 'forja' }),
      floresta: UVP_AUDIO.musicStateFor({ presetId: 'floresta' }),
      abismo: UVP_AUDIO.musicStateFor({ presetId: 'abismo' }),
      inferno: UVP_AUDIO.musicStateFor({ region: 'Inferno', presetId: 'inferno' }),
      combate: UVP_AUDIO.musicStateFor({ presetId: 'porto', combat: true }),
      guerra: UVP_AUDIO.musicStateFor({ presetId: 'porto', war: true })
    };
    const transitions = ['porto', 'mar_aberto', 'tempestade', 'gelo', 'forja', 'combate', 'noite'];
    const activeAfterEach = [];
    for (const p of transitions) {
      UVP_AUDIO.playMusic(p);
      activeAfterEach.push({ p, profile: UVP_AUDIO.getMusicState().profileId, active: UVP_AUDIO.getMusicState().activeNodes });
    }
    // Verifica detecção automática de combate via state.currentScene.combatState
    state.currentScene = { combatState: { active: true, defenderId: 'NPC-TEST' } };
    UVP_AUDIO.syncFromWorld();
    const inCombat = UVP_AUDIO.getMusicState().profileId;
    state.currentScene.combatState.active = false;
    UVP_AUDIO.syncFromWorld();
    const outCombat = UVP_AUDIO.getMusicState().profileId;
    return { map, activeAfterEach, inCombat, outCombat, liveOscs: window.__audioStats.liveOscs };
  `);
  assert.deepEqual(res.map, {
    porto: 'porto', mar: 'mar_aberto', noite: 'noite', tempestade: 'tempestade',
    gelo: 'gelo', forja: 'forja', floresta: 'floresta', abismo: 'abismo',
    inferno: 'inferno', combate: 'combate', guerra: 'combate'
  });
  for (const step of res.activeAfterEach) {
    assert.equal(step.profile, step.p);
    assert.equal(step.active, 1, `troca para ${step.p} não pode acumular vozes antigas`);
  }
  assert.equal(res.inCombat, 'combate');
  assert.notEqual(res.outCombat, 'combate');
  // 5 LFOs do ambiente + no máximo 4 osciladores do acorde atual
  assert.ok(res.liveOscs <= 9, `esperava <= 9 osciladores vivos, obteve ${res.liveOscs}`);
});

await t('MUS-04 desbloqueio assíncrono estilo Safari iOS inicia música somente após resume()', async () => {
  const sb = boot();
  const res = await runAsync(sb, `
    window.__safariAsyncResume = true;
    ${INSTRUMENTED_AUDIO};
    UVP_AUDIO.unlock();
    const beforeResume = { ctxState: UVP_AUDIO.getContext().state, music: UVP_AUDIO.getMusicState() };
    window.__resolveSafariResume();
    await Promise.resolve();
    await Promise.resolve();
    const afterResume = { ctxState: UVP_AUDIO.getContext().state, music: UVP_AUDIO.getMusicState() };
    UVP_AUDIO.stopMusic();
    return { beforeResume, afterResume };
  `);
  assert.equal(res.beforeResume.ctxState, 'suspended');
  assert.equal(res.beforeResume.music.activeNodes, 0, 'antes do resume do iOS nenhum oscilador de música dispara');
  assert.equal(res.afterResume.ctxState, 'running');
  assert.equal(res.afterResume.music.playing, true);
  assert.equal(res.afterResume.music.activeNodes, 1);
});

await t('MUS-05 ducking abaixa música em 9 dB durante fala e mute geral cala e limpa música', () => {
  const sb = boot();
  const res = run(sb, `
    ${INSTRUMENTED_AUDIO};
    UVP_AUDIO.unlock();
    const s = UVP_AUDIO.getSettings();
    const free = UVP_AUDIO.gainsFor(s, false);
    const duck = UVP_AUDIO.gainsFor(s, true);
    const db = (a, b) => Math.round(20 * Math.log10(a / b));
    UVP_AUDIO.toggleMute();
    const afterMute = UVP_AUDIO.getMusicState();
    const liveAfterMute = window.__audioStats.liveOscs;
    return { musicDuckDb: db(duck.music, free.music), musicTargetDb: db(free.music, 1), afterMute, liveAfterMute };
  `);
  assert.equal(res.musicDuckDb, -9);
  assert.equal(res.musicTargetDb, -14);
  assert.equal(res.afterMute.playing, false);
  assert.equal(res.afterMute.activeNodes, 0);
  assert.equal(res.liveAfterMute, 5);
});

console.log(`\n[test-bloco7-audio-musica] ${pass}/${total}`);
if (pass !== total) process.exit(1);
