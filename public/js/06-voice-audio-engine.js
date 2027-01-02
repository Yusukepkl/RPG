/** Travas do contrato narrativo (mundo vivo, voz, jornal), somadas em canonLocksExpected() (01). */
const NARRATIVE_CONTRACT_LOCKS = Object.freeze({
  worldAliveNoPlotArmor: true,
  singleTimelineNeverErase: true,
  ordinaryPirateNoProphecy: true,
  captainPlaysNoDice: true,
  explicitRiskBeforeChoice: true,
  crewActsBeforeDecision: true,
  anotherCrewUnderPressure: true,
  lifeBetweenCrewEveryScene: true,
  morningNewspaperBatched: true,
  rumorOrganizedAdvancing: true,
  livingBountyPoster: true,
  freshCoherentChoiceLock: true,
  revealedNameUpdatesSameSheet: true,
  noUnsolicitedTimeSkip: true,
  protectedRareEncounter: true,
  layeredMemoryWitnessFilter: true,
  bankSeparatedFromCodex: true,
  uniquePtBrVoicePerChar: true,
  antiRepeatMixVoiceLock: true,
  hashChainedLedgerEvents: true
});

// === UVP_AUDIO (som do jogo: um contexto só, voz, música procedural, ambiente e efeitos · docs/audio/trilha-e-efeitos-sonoros.md) ===
// O áudio só escuta o barramento e lê o estado; nunca escreve nele. As escolhas do jogador ficam no
// aparelho (UVP_STORE), não no save. Ambiente, efeitos e música ambiental náutica são sintetizados
// localmente via Web Audio API (zero MP3s pesados, limpeza determinística de nós).
(function initUvpAudio() {
  'use strict';
  if (typeof window === 'undefined' || !window.UVP || window.UVP_AUDIO) return;
  const UVP = window.UVP;

  const BUSES = Object.freeze(['voice', 'music', 'ambience', 'effects']);
  const CHANNELS = Object.freeze(['ondas', 'vento', 'chuva', 'madeira', 'porto']);
  /** Som ligado para quem nunca escolheu (decisão do Jhon, 2026-12-20). */
  const DEFAULTS = Object.freeze({ on: true, master: 0.6, voice: 1, music: 1, musicOn: true, ambience: 1, effects: 1 });
  const TUNING = Object.freeze({
    /** Nível alvo de cada barramento, em dB (guia de áudio, seção 3). */
    busDb: Object.freeze({ voice: 0, music: -14, ambience: -18, effects: -10 }),
    /** Quanto cada barramento abaixa enquanto alguém fala. */
    duckDb: Object.freeze({ voice: 0, music: -9, ambience: -6, effects: -3 }),
    duckReturnMs: 600, crossfadeMs: 2000, accentSec: Object.freeze([20, 60]), effectGapMs: 1500, volumeStep: 0.1,
    dayFilterHz: 8500, nightFilterHz: 1400
  });

  // Mistura dos cinco canais de ambiente (0 a 1). accents são sons soltos que tocam de vez em quando.
  const preset = (ondas, vento, chuva, madeira, porto, accents, filterHz) => Object.freeze({
    channels: Object.freeze({ ondas, vento, chuva, madeira, porto }), accents: Object.freeze(accents || []), filterHz: filterHz || null
  });
  const PRESETS = Object.freeze({
    calmaria: preset(0.45, 0.15, 0, 0.2, 0.1, ['madeira_range']),
    mar_aberto: preset(0.8, 0.45, 0, 0.5, 0, ['madeira_range']),
    mar_parado: preset(0.15, 0.03, 0, 0.5, 0, ['madeira_range']),
    ventania: preset(0.7, 0.9, 0, 0.6, 0, ['madeira_range']),
    chuva_conves: preset(0.5, 0.35, 0.8, 0.35, 0, ['madeira_range']),
    chuva_porto: preset(0.3, 0.25, 0.75, 0.1, 0.25, ['sinos_porto']),
    tempestade: preset(1, 1, 1, 0.8, 0, ['trovao_distante', 'madeira_range']),
    abismo: preset(0.35, 0.1, 0, 0.35, 0, ['sino_boia'], 900),
    gelo: preset(0.3, 0.8, 0, 0.3, 0.05, ['madeira_range'], 5200),
    forja: preset(0.2, 0.3, 0, 0.15, 0.35, ['bigorna'], 3200),
    floresta: preset(0.15, 0.45, 0, 0.05, 0.05, []),
    porto: preset(0.4, 0.2, 0, 0.25, 0.7, ['sinos_porto']),
    noite_porto: preset(0.4, 0.15, 0, 0.3, 0.25, ['sinos_porto']),
    subterraneo: preset(0.3, 0, 0, 0.2, 0.1, [], 900),
    ceu: preset(0, 0.7, 0, 0.05, 0.1, []),
    inferno: preset(0, 0.6, 0, 0.1, 0, ['corrente'], 700)
  });

  const WEATHER_PRESET = Object.freeze({
    tempestade: 'tempestade', ciclone: 'tempestade', anomalia: 'tempestade', nevoeiro: 'abismo', nevasca: 'gelo',
    cinzas: 'forja', vento_proa: 'ventania', correnteza: 'subterraneo'
  });
  const BIOME_PRESET = Object.freeze([
    [/vulc|fogo|magma|lava|cinza|brasa|forja/, 'forja'],
    [/gelo|neve|inverno|glacial|ártico/, 'gelo'],
    [/florest|selva|bambu|mata/, 'floresta']
  ]);

  /** Preset de ambiente de um lugar e de uma hora. Pura. minute é o minuto do dia (0 a 1439). */
  function presetFor({ weather = 'ceu_aberto', atSea = false, islandType = '', region = '', minute = 720 } = {}) {
    const night = minute >= 1140 || minute < 300;
    let id = null;
    if (region === 'Inferno' || region === 'Portal do Inferno') id = 'inferno';
    else if (region === 'Ilha dos Homens-Peixe') id = 'subterraneo';
    else if (WEATHER_PRESET[weather]) id = WEATHER_PRESET[weather];
    else if (weather === 'chuva') id = atSea ? 'chuva_conves' : 'chuva_porto';
    else if (region === 'Ilhas do Céu') id = 'ceu';
    else if (atSea) id = weather === 'calmaria' ? 'mar_parado' : 'mar_aberto';
    else {
      const biome = BIOME_PRESET.find(([rx]) => rx.test(String(islandType).toLowerCase()));
      id = biome ? biome[1] : (night ? 'noite_porto' : (weather === 'calmaria' ? 'calmaria' : 'porto'));
    }
    const base = PRESETS[id];
    const hourHz = night ? TUNING.nightFilterHz : TUNING.dayFilterHz;
    return { id, night, channels: base.channels, accents: base.accents, filterHz: Math.min(hourHz, base.filterHz || hourHz) };
  }

  /** O que tocar agora, lido do estado. Guerra declarada na ilha acrescenta canhões ao longe. */
  function mixFor(s) {
    const w = weatherViewFor(s);
    const isl = s.currentIsland || {};
    const live = s.islandStates && isl.name ? s.islandStates[isl.name] : null;
    const mix = presetFor({
      weather: w.kind, region: w.region, atSea: w.atSea,
      islandType: [isl.islandType, isl.name, isl.background].filter(Boolean).join(' '),
      minute: s.enginesV6 && s.enginesV6.worldSim && Number.isFinite(s.enginesV6.worldSim.minute) ? s.enginesV6.worldSim.minute : 720
    });
    const war = Boolean(live && live.warStatus === 'conflito ativo');
    return { ...mix, war, accents: war ? [...mix.accents, 'canhao'] : [...mix.accents] };
  }

  // Receita de cada efeito: camadas curtas de ruído filtrado (n) ou de corpo ressonante (t).
  // [tipo, início s, duração s, frequência Hz, Q ou queda de tom, volume]
  const EFFECTS = Object.freeze({
    virar_pagina: [['n', 0, 0.16, 3200, 0.7, 0.5], ['n', 0.1, 0.15, 5200, 0.9, 0.35]],
    pena_risca: [['n', 0, 0.09, 4200, 3, 0.4], ['n', 0.12, 0.08, 4800, 3, 0.35], ['n', 0.23, 0.12, 3900, 3, 0.4]],
    madeira_range: [['t', 0, 0.5, 180, 0.8, 0.22], ['n', 0, 0.5, 420, 14, 0.5]],
    trovao_distante: [['n', 0, 2.6, 90, 0.7, 1], ['n', 0.25, 1.8, 160, 0.8, 0.6]],
    sinos_porto: [['t', 0, 1.8, 880, 1, 0.22], ['t', 0, 1.4, 2210, 1, 0.09], ['t', 0.7, 1.8, 880, 1, 0.16]],
    sino_boia: [['t', 0, 2.2, 520, 1, 0.2], ['t', 0, 1.6, 1390, 1, 0.07]],
    canhao: [['n', 0, 1.2, 110, 0.7, 1], ['t', 0, 0.7, 62, 0.6, 0.5]],
    bigorna: [['t', 0, 0.7, 1480, 1, 0.16], ['t', 0, 0.5, 3920, 1, 0.08], ['n', 0, 0.03, 5000, 0.7, 0.4]],
    corrente: [['n', 0, 0.09, 2600, 6, 0.5], ['n', 0.13, 0.09, 2200, 6, 0.45], ['n', 0.28, 0.14, 1900, 6, 0.5]],
    ancora: [['n', 0, 0.1, 1800, 5, 0.5], ['n', 0.15, 0.1, 1700, 5, 0.5], ['n', 0.3, 0.1, 1600, 5, 0.5], ['n', 0.5, 0.9, 500, 0.7, 0.7]],
    jornal_chega: [['n', 0, 0.12, 900, 0.8, 0.45], ['n', 0.16, 0.12, 1000, 0.8, 0.4], ['n', 0.36, 0.25, 3600, 0.8, 0.45]],
    cartaz_pregado: [['n', 0, 0.12, 3400, 0.8, 0.4], ['t', 0.2, 0.09, 230, 0.6, 0.6], ['t', 0.42, 0.09, 230, 0.6, 0.6]],
    murmurio_boato: [['n', 0, 0.3, 620, 5, 0.35], ['n', 0.25, 0.35, 780, 5, 0.3], ['n', 0.55, 0.3, 560, 5, 0.25]],
    moeda: [['t', 0, 0.25, 3150, 1, 0.1], ['t', 0.07, 0.3, 4210, 1, 0.08]],
    golpe_seco: [['n', 0, 0.1, 700, 0.8, 0.8], ['t', 0, 0.14, 120, 0.5, 0.6]],
    selo_cera: [['t', 0, 0.18, 150, 0.6, 0.5], ['n', 0.02, 0.2, 900, 0.7, 0.3]],
    madeira_oca: [['t', 0, 0.12, 310, 0.8, 0.45]]
  });
  /** Evento do mundo → efeito. */
  const EVENT_EFFECT = Object.freeze({
    SCENE_ADVANCED: 'pena_risca', VOYAGE_DEPARTED: 'ancora', VOYAGE_ARRIVED: 'sinos_porto', NATURAL_DISASTER: 'trovao_distante',
    NEWS_EDITION_DELIVERED: 'jornal_chega', BOUNTY_ISSUED: 'cartaz_pregado', RUMOR_PROPAGATED: 'murmurio_boato',
    GEAR_BOUGHT: 'moeda', GEAR_SOLD: 'moeda', PORT_RESUPPLY_DONE: 'moeda', PORT_TRADE_EXECUTED: 'moeda',
    GEAR_FORGED: 'bigorna', CRAFT_RECIPE_DONE: 'bigorna', GEAR_REPAIRED: 'bigorna', COMBAT_TURN_RESOLVED: 'golpe_seco',
    POWER_STAGE_UP: 'selo_cera', CREW_RECRUITED: 'selo_cera', CREW_MEMBER_CAPTURED: 'corrente', CATASTROPHE_TRIGGERED: 'sino_boia'
  });
  /** Eventos que podem mudar lugar, tempo, hora ou combate: ambiente e música são atualizados. */
  const SYNC_EVENTS = Object.freeze([
    'CAMPAIGN_STARTED', 'SAVE_RESTORED', 'SAVE_IMPORTED', 'SCENE_ADVANCED', 'WORLD_DAYS_ADVANCED', 'WEATHER_FRONT_CHANGED',
    'ISLAND_CHANGED', 'VOYAGE_DEPARTED', 'VOYAGE_ARRIVED', 'WORLD_EVENT_PROPAGATED',
    'COMBAT_ROUND_RESOLVED', 'COMBAT_TURN_RESOLVED', 'CAPTAIN_FLED', 'CAPTAIN_DEFEATED', 'FOE_FATE_DECIDED'
  ]);

  // Perfis de música ambiental náutica procedural (acordes/pads sutis em Hz, sem MP3).
  const musicProfile = (chords, stepMs, filterHz, wave = 'triangle', pulse = false) => Object.freeze({
    chords: Object.freeze(chords.map(c => Object.freeze(c))), stepMs, filterHz, wave, pulse
  });
  const MUSIC_PROFILES = Object.freeze({
    porto: musicProfile([[130.81, 164.81, 196.0, 246.94], [110.0, 164.81, 196.0, 261.63], [174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 329.63]], 4400, 1100, 'triangle', false),
    mar_aberto: musicProfile([[146.83, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 349.23], [130.81, 196.0, 246.94, 293.66], [146.83, 174.61, 220.0, 293.66]], 4000, 1300, 'triangle', false),
    noite: musicProfile([[146.83, 174.61, 220.0, 261.63], [110.0, 164.81, 196.0, 246.94], [174.61, 220.0, 261.63, 329.63]], 5400, 760, 'sine', false),
    tempestade: musicProfile([[130.81, 155.56, 196.0], [103.83, 155.56, 196.0, 246.94], [174.61, 207.65, 261.63], [196.0, 261.63, 293.66]], 3200, 920, 'triangle', true),
    gelo: musicProfile([[164.81, 196.0, 246.94, 329.63], [130.81, 196.0, 246.94, 329.63], [123.47, 185.0, 220.0, 293.66]], 5000, 1450, 'sine', false),
    forja: musicProfile([[146.83, 220.0, 293.66], [130.81, 196.0, 261.63], [116.54, 174.61, 220.0, 293.66], [110.0, 164.81, 220.0]], 3600, 1020, 'triangle', true),
    floresta: musicProfile([[174.61, 220.0, 261.63, 369.99], [196.0, 246.94, 293.66, 329.63], [164.81, 196.0, 246.94, 293.66]], 4800, 1380, 'sine', false),
    abismo: musicProfile([[110.0, 164.81, 196.0, 246.94], [87.31, 130.81, 164.81, 220.0], [146.83, 174.61, 220.0]], 5400, 660, 'sine', false),
    inferno: musicProfile([[73.42, 110.0, 116.54], [65.41, 98.0, 103.83], [82.41, 110.0, 123.47]], 5800, 520, 'triangle', false),
    combate: musicProfile([[146.83, 174.61, 220.0], [116.54, 174.61, 233.08], [130.81, 196.0, 261.63], [110.0, 164.81, 220.0]], 2200, 1400, 'triangle', true)
  });

  /** Estado musical para um bioma, clima, hora e situação de combate. Pura. */
  function musicStateFor({ presetId = 'porto', combat = false, war = false, night = false, region = '' } = {}) {
    if (combat) return 'combate';
    if (region === 'Inferno' || region === 'Portal do Inferno' || presetId === 'inferno') return 'inferno';
    if (presetId === 'tempestade') return 'tempestade';
    if (war) return 'combate';
    if (presetId === 'abismo' || presetId === 'subterraneo') return 'abismo';
    if (presetId === 'gelo') return 'gelo';
    if (presetId === 'forja') return 'forja';
    if (presetId === 'floresta' || presetId === 'ceu') return 'floresta';
    if (night || presetId === 'noite_porto') return 'noite';
    if (presetId === 'mar_aberto' || presetId === 'mar_parado' || presetId === 'ventania' || presetId === 'chuva_conves') return 'mar_aberto';
    return 'porto';
  }

  /** Perfil musical derivado do estado atual do jogo. Só lê, nunca escreve. */
  function musicFor(s) {
    const mix = mixFor(s || {});
    const combatState = s && s.currentScene && s.currentScene.combatState;
    const fight = s && s.enginesV6 && s.enginesV6.combat && s.enginesV6.combat.fight;
    const combat = Boolean((combatState && combatState.active === true) || (fight && fight.active !== false && !fight.ended && fight.foeId));
    const w = weatherViewFor(s || {});
    const id = musicStateFor({ presetId: mix.id, combat, war: mix.war, night: mix.night, region: w.region });
    return { id, combat, war: mix.war, night: mix.night, profile: MUSIC_PROFILES[id] };
  }

  const dbToGain = (db) => Math.pow(10, db / 20);
  const unit = (v, fallback) => UVP.utils.clamp(Number.isFinite(Number(v)) ? Number(v) : fallback, 0, 1);
  const say = (e, where) => UVP.diag.log('audio:' + where, e);

  let ctx = null;
  let graph = null;
  let ducking = false;
  let current = null;
  let accentTimer = null;
  let accentIndex = 0;
  let listening = false;
  const lastPlayed = {};
  const activeMusicVoices = new Set();
  let musicTimer = null;
  const musicState = { playing: false, paused: false, profileId: null, chordIndex: 0 };

  function getSettings() {
    const saved = window.UVP_STORE.loadPrefs().sound;
    const s = saved && typeof saved === 'object' ? saved : {};
    return {
      on: typeof s.on === 'boolean' ? s.on : DEFAULTS.on,
      master: unit(s.master ?? DEFAULTS.master, DEFAULTS.master),
      voice: unit(s.voice ?? DEFAULTS.voice, DEFAULTS.voice),
      music: unit(s.music ?? DEFAULTS.music, DEFAULTS.music),
      musicOn: typeof s.musicOn === 'boolean' ? s.musicOn : DEFAULTS.musicOn,
      ambience: unit(s.ambience ?? DEFAULTS.ambience, DEFAULTS.ambience),
      effects: unit(s.effects ?? DEFAULTS.effects, DEFAULTS.effects)
    };
  }
  /** Ganho final de cada barramento com as escolhas do jogador e a fala em curso. Pura sobre settings. */
  function gainsFor(settings, isDucking) {
    const out = { master: settings.on ? settings.master : 0 };
    BUSES.forEach(b => {
      const enabled = b === 'music' ? (settings.musicOn !== false) : true;
      out[b] = enabled ? settings[b] * dbToGain(TUNING.busDb[b] + (isDucking ? TUNING.duckDb[b] : 0)) : 0;
    });
    return out;
  }
  function ramp(param, value, ms) {
    const now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(value, now + ms / 1000);
  }
  function applyGains(ms) {
    if (!graph) return;
    const g = gainsFor(getSettings(), ducking);
    ramp(graph.master.gain, g.master, ms);
    BUSES.forEach(b => ramp(graph.buses[b].gain, g[b], ms));
  }

  /** Ruído branco de sequência fixa (mesmo som em toda abertura, sem sortear nada do jogo). */
  function noiseBuffer(seconds) {
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buf.getChannelData(0);
    let x = 0x2545F491;
    for (let i = 0; i < data.length; i++) {
      x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
      data[i] = (x | 0) / 2147483648;
    }
    return buf;
  }
  // Timbre de cada canal: [filtro, Hz, Q, ganho próprio, balanço Hz, profundidade do balanço]
  const CHANNEL_VOICE = Object.freeze({
    ondas: ['lowpass', 480, 0.5, 1.6, 0.11, 0.55],
    vento: ['bandpass', 620, 0.8, 1.2, 0.07, 0.6],
    chuva: ['highpass', 2400, 0.4, 0.5, 0.23, 0.12],
    madeira: ['bandpass', 170, 9, 2.2, 0.31, 0.8],
    porto: ['bandpass', 540, 1.4, 0.7, 0.9, 0.4]
  });

  function buildGraph() {
    const master = ctx.createGain();
    master.gain.value = 0;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -6; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.003; limiter.release.value = 0.25;
    master.connect(limiter); limiter.connect(ctx.destination);
    const buses = {};
    BUSES.forEach(b => { buses[b] = ctx.createGain(); buses[b].gain.value = 0; buses[b].connect(master); });
    const musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass'; musicFilter.frequency.value = MUSIC_PROFILES.porto.filterHz; musicFilter.Q.value = 0.7;
    musicFilter.connect(buses.music);
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass'; tone.frequency.value = TUNING.dayFilterHz;
    tone.connect(buses.ambience);
    const noise = noiseBuffer(5);
    const channels = {};
    CHANNELS.forEach((ch, i) => {
      const [type, hz, q, own, lfoHz, depth] = CHANNEL_VOICE[ch];
      const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = hz; filter.Q.value = q;
      const swell = ctx.createGain(); swell.gain.value = own;
      const lfo = ctx.createOscillator(); lfo.frequency.value = lfoHz;
      const lfoDepth = ctx.createGain(); lfoDepth.gain.value = own * depth;
      const level = ctx.createGain(); level.gain.value = 0;
      lfo.connect(lfoDepth); lfoDepth.connect(swell.gain);
      src.connect(filter); filter.connect(swell); swell.connect(level); level.connect(tone);
      src.start(0, i * 0.9); lfo.start();
      channels[ch] = level;
    });
    return { master, buses, musicFilter, tone, noise, channels };
  }

  /** Desliga e desconecta uma voz musical com segurança (zero osciladores órfãos). */
  function disposeMusicVoice(voice) {
    if (!voice || voice.stopped) return;
    voice.stopped = true;
    voice.oscs.forEach(osc => {
      osc.onended = null;
      try { osc.stop(); } catch { /* já tinha parado */ }
      try { if (typeof osc.disconnect === 'function') osc.disconnect(); } catch { /* já estava solta */ }
    });
    try { if (voice.gain && typeof voice.gain.disconnect === 'function') voice.gain.disconnect(); } catch { /* já estava solto */ }
    activeMusicVoices.delete(voice);
  }

  function clearMusicNodes() {
    if (musicTimer !== null) {
      clearTimeout(musicTimer);
      musicTimer = null;
    }
    Array.from(activeMusicVoices).forEach(disposeMusicVoice);
  }

  function scheduleMusicChord() {
    if (!graph || !ctx || ctx.state !== 'running' || !musicState.playing || musicState.paused) {
      clearMusicNodes();
      return;
    }
    const settings = getSettings();
    if (!settings.on || !settings.musicOn) {
      musicState.playing = false;
      clearMusicNodes();
      return;
    }
    const profile = MUSIC_PROFILES[musicState.profileId] || MUSIC_PROFILES.porto;
    // Limpa vozes anteriores antes de abrir o próximo acorde (garante teto fixo de nós).
    clearMusicNodes();
    const chord = profile.chords[musicState.chordIndex % profile.chords.length];
    const now = ctx.currentTime;
    const durSec = profile.stepMs / 1000;
    const env = ctx.createGain();
    const peak = (profile.pulse ? 0.28 : 0.22) / Math.max(1, chord.length);
    const attack = Math.min(0.6, durSec * 0.25);
    const release = Math.min(0.7, durSec * 0.28);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + attack);
    env.gain.setValueAtTime(peak * (profile.pulse ? 0.78 : 0.9), now + Math.max(attack, durSec - release));
    env.gain.exponentialRampToValueAtTime(0.0001, now + durSec);
    env.connect(graph.musicFilter);

    const oscs = chord.map((hz, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : profile.wave;
      // Leve abertura de cor (chorus sutil) sem depender de detune.
      osc.frequency.setValueAtTime(hz * (idx % 2 === 0 ? 1 : 1.0015), now);
      osc.connect(env);
      osc.start(now);
      osc.stop(now + durSec + 0.05);
      return osc;
    });
    const voice = { oscs, gain: env, stopped: false };
    activeMusicVoices.add(voice);
    if (oscs[0]) oscs[0].onended = () => disposeMusicVoice(voice);

    musicState.chordIndex = (musicState.chordIndex + 1) % profile.chords.length;
    musicTimer = setTimeout(() => {
      musicTimer = null;
      scheduleMusicChord();
    }, profile.stepMs);
    if (musicTimer && typeof musicTimer.unref === 'function') musicTimer.unref();
  }

  /** Inicia ou troca o perfil da música ambiental procedural. */
  function playMusic(profileId) {
    const nextId = MUSIC_PROFILES[profileId] ? profileId : (musicState.profileId && MUSIC_PROFILES[musicState.profileId] ? musicState.profileId : musicFor(state).id);
    const settings = getSettings();
    musicState.paused = false;
    if (!settings.on || !settings.musicOn) {
      musicState.profileId = nextId;
      musicState.playing = false;
      clearMusicNodes();
      return false;
    }
    if (!getContext()) {
      musicState.profileId = nextId;
      musicState.playing = false;
      return false;
    }
    if (musicState.playing && musicState.profileId === nextId && activeMusicVoices.size > 0) return true;
    clearMusicNodes();
    musicState.profileId = nextId;
    musicState.chordIndex = 0;
    musicState.playing = true;
    if (graph && graph.musicFilter) {
      ramp(graph.musicFilter.frequency, MUSIC_PROFILES[nextId].filterHz, Math.min(TUNING.crossfadeMs, 1200));
    }
    if (ctx.state === 'running') scheduleMusicChord();
    return true;
  }

  /** Pausa a música e libera imediatamente todos os osciladores e timers ativos. */
  function pauseMusic() {
    musicState.paused = true;
    musicState.playing = false;
    clearMusicNodes();
    return true;
  }

  /** Para a música, limpa nós Web Audio e zera a posição do ciclo de acordes. */
  function stopMusic() {
    musicState.paused = false;
    musicState.playing = false;
    musicState.chordIndex = 0;
    clearMusicNodes();
    return true;
  }

  function getMusicState() {
    return {
      playing: musicState.playing,
      paused: musicState.paused,
      profileId: musicState.profileId,
      chordIndex: musicState.chordIndex,
      activeNodes: activeMusicVoices.size
    };
  }

  /** O contexto único do jogo. Nulo quando o navegador não tem Web Audio. */
  function getContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      graph = buildGraph();
    } catch (e) { say(e, 'contexto'); ctx = null; graph = null; }
    return ctx;
  }
  /** Primeiro toque do jogador (inclui Safari iOS): libera o som, ambiente e música procedural. */
  function unlock() {
    if (!getContext()) return false;
    if (ctx.state === 'suspended') {
      const p = ctx.resume();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          applyGains(TUNING.crossfadeMs);
          syncFromWorld();
        }).catch(e => say(e, 'resume'));
      }
    }
    applyGains(TUNING.crossfadeMs);
    syncFromWorld();
    scheduleAccent();
    return true;
  }
  /** Onde a voz entra: no barramento de voz, que obedece ao mudo e ao volume. */
  function voiceDestination() { return getContext() ? graph.buses.voice : null; }

  function setDucking(on) {
    ducking = Boolean(on);
    applyGains(ducking ? 120 : TUNING.duckReturnMs);
    return ducking;
  }

  function syncFromWorld() {
    current = mixFor(state);
    const nextMusic = musicFor(state);
    if (graph) {
      CHANNELS.forEach(ch => ramp(graph.channels[ch].gain, current.channels[ch], TUNING.crossfadeMs));
      ramp(graph.tone.frequency, current.filterHz, TUNING.crossfadeMs);
      const settings = getSettings();
      if (settings.on && settings.musicOn && !musicState.paused && ctx && ctx.state === 'running') {
        if (!musicState.playing || musicState.profileId !== nextMusic.id || activeMusicVoices.size === 0) {
          playMusic(nextMusic.id);
        }
      } else {
        musicState.profileId = nextMusic.id;
      }
    } else {
      musicState.profileId = nextMusic.id;
    }
    return current;
  }

  /** Toca um efeito do catálogo. O mesmo efeito não se repete em menos de effectGapMs. */
  function playEffect(id) {
    const recipe = EFFECTS[id];
    if (!recipe || !graph || ctx.state !== 'running' || !getSettings().on) return false;
    const now = ctx.currentTime;
    if (lastPlayed[id] !== undefined && now - lastPlayed[id] < TUNING.effectGapMs / 1000) return false;
    lastPlayed[id] = now;
    recipe.forEach(([kind, at, dur, hz, shape, vol]) => {
      const t0 = now + at;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      // Faixa estreita e grave deixa passar pouca energia do ruído branco: o ganho compensa.
      const level = kind === 'n' ? vol * UVP.utils.clamp(Math.sqrt(4000 * shape / hz), 1, 5) : vol;
      env.gain.linearRampToValueAtTime(level, t0 + Math.min(0.012, dur / 4));
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      env.connect(graph.buses.effects);
      if (kind === 'n') {
        const src = ctx.createBufferSource(); src.buffer = graph.noise;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = shape;
        src.connect(f); f.connect(env); src.start(t0, (hz % 40) / 10, dur + 0.05);
      } else {
        const osc = ctx.createOscillator(); osc.type = 'sine';
        osc.frequency.setValueAtTime(hz, t0);
        osc.frequency.exponentialRampToValueAtTime(hz * shape, t0 + dur);
        osc.connect(env); osc.start(t0); osc.stop(t0 + dur + 0.05);
      }
    });
    return true;
  }

  // Sons soltos do lugar (trovão, sino, madeira), em intervalos que variam em sequência fixa.
  function scheduleAccent() {
    if (accentTimer !== null) return;
    const [min, max] = TUNING.accentSec;
    accentIndex += 1;
    const wait = min + ((accentIndex * 17) % (max - min + 1));
    accentTimer = setTimeout(() => {
      accentTimer = null;
      if (current && current.accents.length && !ducking) playEffect(current.accents[accentIndex % current.accents.length]);
      scheduleAccent();
    }, wait * 1000);
    if (accentTimer && typeof accentTimer.unref === 'function') accentTimer.unref();
  }

  function saveSettings(partial) {
    const next = { ...getSettings(), ...partial };
    window.UVP_STORE.savePrefs({ sound: next });
    applyGains(80);
    return next;
  }
  /** Liga ou desliga tudo, inclusive a voz e a música. A escolha fica guardada. */
  function setEnabled(on) {
    const next = saveSettings({ on: Boolean(on) });
    if (!next.on) { stopVoice(); stopSceneAudioQueue(); stopMusic(); }
    else unlock();
    window.UVP_A11Y.announce(next.on ? 'Som ligado' : 'Som desligado');
    paintSoundButton();
    return next.on;
  }
  /** Liga ou desliga apenas a música de fundo de forma independente. */
  function setMusicEnabled(on) {
    const next = saveSettings({ musicOn: Boolean(on) });
    if (!next.musicOn) stopMusic();
    else if (next.on && ctx && ctx.state === 'running' && !musicState.paused) playMusic(musicFor(state).id);
    window.UVP_A11Y.announce(next.musicOn ? 'Música ligada' : 'Música desligada');
    return next.musicOn;
  }
  const toggleMute = () => setEnabled(!getSettings().on);
  const toggleMusicMute = () => setMusicEnabled(!getSettings().musicOn);
  const setMasterVolume = (v) => saveSettings({ master: unit(v, DEFAULTS.master) }).master;
  const setBusVolume = (bus, v) => (BUSES.includes(bus) ? saveSettings({ [bus]: unit(v, 1) })[bus] : null);
  const setMusicVolume = (v) => setBusVolume('music', v);

  function paintSoundButton() {
    const b = typeof document !== 'undefined' ? document.getElementById('btn-sound-top') : null;
    if (!b) return;
    const on = getSettings().on;
    b.textContent = on ? 'Som ligado' : 'Som desligado';
    b.setAttribute('aria-pressed', String(on));
  }

  /** Liga o áudio ao mundo e à página. Roda uma vez, no boot (módulo 10). */
  function listen() {
    if (listening) return false;
    listening = true;
    SYNC_EVENTS.forEach(type => window.UVP_EVENT_BUS.on(type, () => syncFromWorld()));
    Object.keys(EVENT_EFFECT).forEach(type => window.UVP_EVENT_BUS.on(type, () => playEffect(EVENT_EFFECT[type])));
    UVP.bus.on('ui:tabChanged', () => playEffect('virar_pagina'));
    document.addEventListener('keydown', (ev) => {
      if (ev.altKey && String(ev.key).toLowerCase() === 'm') { ev.preventDefault(); toggleMute(); window.UVP_HUB.renderUvpHub(); }
    });
    // Fora da aba o som para (limpando nós de música) e volta de onde estava.
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) {
        clearMusicNodes();
        ctx.suspend().catch(e => say(e, 'visibilidade'));
      } else {
        ctx.resume().then(() => {
          const settings = getSettings();
          if (settings.on && settings.musicOn && !musicState.paused) playMusic(musicFor(state).id);
        }).catch(e => say(e, 'visibilidade'));
      }
    });
    const top = document.getElementById('btn-sound-top');
    if (top) top.addEventListener('click', () => { toggleMute(); window.UVP_HUB.renderUvpHub(); });
    paintSoundButton();
    return true;
  }

  window.UVP_AUDIO = Object.freeze({
    DEFAULTS, TUNING, PRESETS, EFFECTS, EVENT_EFFECT, MUSIC_PROFILES,
    presetFor, mixFor, musicStateFor, musicFor, gainsFor, getSettings, getContext, unlock, voiceDestination, setDucking,
    syncFromWorld, playEffect, playMusic, pauseMusic, stopMusic, getMusicState,
    toggleMute, setEnabled, toggleMusicMute, setMusicEnabled, setMasterVolume, setBusVolume, setMusicVolume, listen,
    isDucking: () => ducking
  });
})();
// === /UVP_AUDIO ===

// === UVP MODULE 06: MOTOR DE VOZES PT-BR (1.054 VOZES), TTS NEURAL, WEB AUDIO & FILA DE CENAS ===
/** Nomes de recrutas de ordem fixa (retirados): vozes reservadas a eles em saves antigos são liberadas. */
const RETIRED_RESERVED_VOICE_OWNERS = Object.freeze(['Kaelen Vento-Cortado', 'Tavio Mira-Certa', 'Sora Maré-Alta', 'Mina Forja-Fina']);

/** Quem lê a cena de verdade: o servidor de voz do jogo, a voz do aparelho, ou ninguém. */
function voiceReadyLabel() {
  if (ttsServerStatus.online) return 'Pronto para ler com as vozes do jogo.';
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) return 'Pronto para ler com a voz deste aparelho.';
  return 'Este aparelho não tem voz para ler a cena.';
}

function stopVoice() {
  if (typeof stopActiveTtsAudio === 'function') stopActiveTtsAudio();
  else {
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
  }
  speechSynthState.playing = false; speechSynthState.paused = false; speechSynthState.index = 0;
  const st = document.getElementById('voice-status');
  if (st) st.textContent = voiceReadyLabel();
}
function speakNextChunk() {
  if (!speechSynthState.playing || speechSynthState.paused) return;
  if (speechSynthState.index >= speechSynthState.chunks.length) {
    stopVoice(); showToast('Narração concluída.', 'ok'); return;
  }
  const chunk = speechSynthState.chunks[speechSynthState.index];
  const isNarr = !chunk.speaker || /narrador/i.test(chunk.speaker);
  const voiceObj = isNarr
    ? (typeof getNarratorVoice === 'function' ? getNarratorVoice() : null)
    : (typeof getVoiceForCharacter === 'function' ? getVoiceForCharacter(chunk.speaker) : null);
  const st = document.getElementById('voice-status');
  if (st) st.textContent = `${isNarr ? 'Narrador' : chunk.speaker} (${voiceObj ? voiceObj.name : 'pt-BR'}) · ${speechSynthState.index + 1}/${speechSynthState.chunks.length}`;
  const onDone = () => {
    if (!speechSynthState.playing || speechSynthState.paused) return;
    speechSynthState.index++;
    speakNextChunk();
  };
  if (typeof speakPtBr === 'function') {
    speakPtBr(chunk.text, voiceObj, chunk.emotion || '', {
      rateMultiplier: Number(speechSynthState.rate || 1),
      onEnd: onDone,
      silentToast: true
    });
    return;
  }
  onDone();
}

const PTBR_NARRATOR_PRESETS = Object.freeze([
  { id: 'nar-epico-masc', label: 'Locutor Épico · Barítono (Recomendado)' },
  { id: 'kok-santa', label: 'Kokoro Santa · Maduro Caloroso' },
  { id: 'pip-edresson', label: 'Piper Edresson · Grave Sóbrio' },
  { id: 'kok-alex', label: 'Kokoro Alex · Neutro Firme' }
]);

const VOICE_LIBRARY_PTBR = [
  {
    id: 'nar-epico-masc', name: 'Locutor Épico · Barítono', engine: 'Narrador Épico · pt-BR',
    gender: 'M', ageRange: 'maduro', ageLabel: 'Maduro (40–65a)', ageMin: 40, ageMax: 65,
    pitch: 0.72, rate: 0.89, style: 'masculina grave, épica e solene de locutor',
    personalityTags: ['serio', 'epico', 'calmo', 'lider', 'veterano', 'misterioso'],
    roleAffinities: ['narrador', 'cronista', 'locutor', 'anciao'],
    variant: 'pt-br+m3', dspPitch: 22, dspSpeed: 138, wordGap: 2, eqLow: 6.0, eqMid: 1.5, eqHigh: 2.0,
    sample: true, flagship: true, priority: 100
  },
  {
    id: 'jhon-capitao', name: 'Jhon · Capitão (Flagship)', engine: 'Jhon · pt-BR Flagship',
    gender: 'M', ageRange: 'jovem', ageLabel: 'Jovem (16–25a)', ageMin: 16, ageMax: 25,
    pitch: 0.96, rate: 1.04, style: 'confiante, carismática, brincalhona no dia a dia e firme em combate',
    personalityTags: ['confiante', 'brincalhao', 'determinado', 'lider', 'leal', 'serio', 'bobo'],
    roleAffinities: ['capitao', 'lutador', 'protagonista', 'pirata'],
    variant: 'pt-br+m1', dspPitch: 46, dspSpeed: 168, wordGap: 1, eqLow: 2.8, eqMid: 2.2, eqHigh: 1.8,
    sample: true, flagship: true, priority: 99
  },
  {
    id: 'kit-hiro', name: 'Kitsune 5 · Hiro (Tripulação)', engine: 'Kitsune · anime pt-BR',
    gender: 'M', ageRange: 'jovem', ageLabel: 'Jovem (17–26a)', ageMin: 17, ageMax: 26,
    pitch: 0.92, rate: 1.02, style: 'masculina anime pt-BR, determinada, precisa e ágil',
    personalityTags: ['determinado', 'serio', 'calmo', 'frio', 'disciplinado', 'leal'],
    roleAffinities: ['espadachim', 'guerreiro', 'shinobi', 'tripulante', 'cacador'],
    variant: 'pt-br+m2', dspPitch: 40, dspSpeed: 164, wordGap: 1, eqLow: 2.2, eqMid: 1.8, eqHigh: 2.1,
    sample: true, flagship: true, priority: 98
  },
  {
    id: 'kit-emilia', name: 'Kitsune 1 · Emilia', engine: 'Kitsune · anime pt-BR',
    gender: 'F', ageRange: 'jovem', ageLabel: 'Jovem (17–25a)', ageMin: 17, ageMax: 25,
    pitch: 1.16, rate: 1.0, style: 'suave, nítida e gentil',
    personalityTags: ['gentil', 'esperta', 'observadora', 'calma', 'leal'],
    roleAffinities: ['navegadora', 'medica', 'boticaria', 'diplomata'],
    variant: 'pt-br+f2', dspPitch: 68, dspSpeed: 162, wordGap: 1, eqLow: -1.5, eqMid: 1.2, eqHigh: 3.0,
    sample: true, flagship: true, priority: 95
  },
  {
    id: 'kit-frieren', name: 'Kitsune 2 · Frieren', engine: 'Kitsune · anime pt-BR',
    gender: 'F', ageRange: 'jovem', ageLabel: 'Jovem (18–28a)', ageMin: 18, ageMax: 28,
    pitch: 0.98, rate: 0.93, style: 'calma, serena, analítica e firme',
    personalityTags: ['calma', 'analitica', 'inteligente', 'curiosa', 'serena', 'fria'],
    roleAffinities: ['inventora', 'maga', 'alquimista', 'feiticeira', 'arqueologa'],
    variant: 'pt-br+f3', dspPitch: 56, dspSpeed: 150, wordGap: 2, eqLow: 0.5, eqMid: 1.0, eqHigh: 2.4,
    sample: true, flagship: true, priority: 94
  },
  {
    id: 'kit-zerotwo', name: 'Kitsune 3 · Zero Two', engine: 'Kitsune · anime pt-BR',
    gender: 'F', ageRange: 'jovem', ageLabel: 'Jovem (17–26a)', ageMin: 17, ageMax: 26,
    pitch: 1.1, rate: 1.07, style: 'energética, provocadora e ousada',
    personalityTags: ['provocadora', 'energetica', 'brincalhona', 'ousada', 'impulsiva'],
    roleAffinities: ['pirata', 'corsaria', 'lutadora', 'atiradora', 'batedora'],
    variant: 'pt-br+f1', dspPitch: 64, dspSpeed: 176, wordGap: 0, eqLow: 0.0, eqMid: 2.4, eqHigh: 2.6,
    sample: true, flagship: true, priority: 93
  },
  {
    id: 'kit-violet', name: 'Kitsune 4 · Violet', engine: 'Kitsune · anime pt-BR',
    gender: 'F', ageRange: 'jovem', ageLabel: 'Jovem (17–25a)', ageMin: 17, ageMax: 25,
    pitch: 1.04, rate: 0.95, style: 'formal, disciplinada e expressiva',
    personalityTags: ['formal', 'disciplinada', 'leal', 'seria', 'calma'],
    roleAffinities: ['espadachim', 'marinha', 'cronista', 'guarda'],
    variant: 'pt-br+f4', dspPitch: 60, dspSpeed: 154, wordGap: 1, eqLow: 0.0, eqMid: 1.8, eqHigh: 2.2,
    sample: true, flagship: true, priority: 92
  },
  {
    id: 'kok-alex', name: 'Kokoro Alex (pm_alex)', engine: 'Kokoro · pt-BR natural',
    gender: 'M', ageRange: 'adulto', ageLabel: 'Adulto (26–42a)', ageMin: 26, ageMax: 42,
    pitch: 0.91, rate: 1.0, style: 'amigável, equilibrada e firme',
    personalityTags: ['equilibrado', 'amigavel', 'confiante', 'pratico', 'estrategico'],
    roleAffinities: ['narrador', 'capitao', 'timoneiro', 'carpinteiro', 'mercador'],
    variant: 'pt-br+m4', dspPitch: 36, dspSpeed: 158, wordGap: 1, eqLow: 3.0, eqMid: 1.4, eqHigh: 1.4,
    sample: true, flagship: true, priority: 91
  },
  {
    id: 'kok-santa', name: 'Kokoro Santa (pm_santa)', engine: 'Kokoro · pt-BR natural',
    gender: 'M', ageRange: 'anciao', ageLabel: 'Maduro/Ancião (50–85a)', ageMin: 50, ageMax: 85,
    pitch: 0.77, rate: 0.91, style: 'grave, calorosa e experiente',
    personalityTags: ['calmo', 'sabio', 'veterano', 'caloroso', 'sereno', 'protetor'],
    roleAffinities: ['narrador', 'anciao', 'medico', 'mestre', 'capitao'],
    variant: 'pt-br+m3', dspPitch: 24, dspSpeed: 140, wordGap: 2, eqLow: 5.2, eqMid: 1.2, eqHigh: 0.8,
    sample: true, flagship: true, priority: 90
  },
  {
    id: 'kok-dora', name: 'Kokoro Dora (pf_dora)', engine: 'Kokoro · pt-BR natural',
    gender: 'F', ageRange: 'adulto', ageLabel: 'Adulta (25–42a)', ageMin: 25, ageMax: 42,
    pitch: 1.07, rate: 1.0, style: 'natural, nítida e firme',
    personalityTags: ['firme', 'confiante', 'inteligente', 'direta', 'pratica'],
    roleAffinities: ['navegadora', 'cozinheira', 'capita', 'marinha', 'diplomata'],
    variant: 'pt-br+f2', dspPitch: 62, dspSpeed: 162, wordGap: 1, eqLow: 0.8, eqMid: 1.6, eqHigh: 2.0,
    sample: true, flagship: true, priority: 89
  },
  {
    id: 'pip-faber', name: 'Piper · Faber', engine: 'Piper · pt-BR',
    gender: 'M', ageRange: 'adulto', ageLabel: 'Adulto (24–38a)', ageMin: 24, ageMax: 38,
    pitch: 0.88, rate: 0.99, style: 'média, equilibrada e tática',
    personalityTags: ['serio', 'calmo', 'tatico', 'firme', 'frio'],
    roleAffinities: ['espadachim', 'capitao', 'marinha', 'mercador', 'guarda'],
    variant: 'pt-br+m5', dspPitch: 34, dspSpeed: 156, wordGap: 1, eqLow: 3.2, eqMid: 1.2, eqHigh: 1.0,
    sample: true, flagship: true, priority: 88
  },
  {
    id: 'pip-cadu', name: 'Piper · Cadu', engine: 'Piper · pt-BR',
    gender: 'M', ageRange: 'adolescente', ageLabel: 'Jovem (16–22a)', ageMin: 16, ageMax: 22,
    pitch: 0.99, rate: 1.07, style: 'jovem, ágil, precisa e bem-humorada',
    personalityTags: ['jovem', 'agil', 'brincalhao', 'atento', 'esperto', 'leal'],
    roleAffinities: ['atirador', 'batedor', 'vigia', 'pirata', 'aprendiz'],
    variant: 'pt-br+m7', dspPitch: 50, dspSpeed: 174, wordGap: 0, eqLow: 1.2, eqMid: 2.0, eqHigh: 2.6,
    sample: true, flagship: true, priority: 87
  },
  {
    id: 'pip-jeff', name: 'Piper · Jeff', engine: 'Piper · pt-BR',
    gender: 'M', ageRange: 'adulto', ageLabel: 'Adulto (26–44a)', ageMin: 26, ageMax: 44,
    pitch: 0.84, rate: 0.98, style: 'clara, direta e confiante',
    personalityTags: ['direto', 'confiante', 'firme', 'estrategico', 'corajoso'],
    roleAffinities: ['carpinteiro', 'timoneiro', 'cacador', 'marinha', 'pirata'],
    variant: 'pt-br+m6', dspPitch: 30, dspSpeed: 154, wordGap: 1, eqLow: 3.6, eqMid: 1.8, eqHigh: 1.2,
    sample: true, flagship: true, priority: 86
  },
  {
    id: 'pip-edresson', name: 'Piper · Edresson', engine: 'Piper · pt-BR',
    gender: 'M', ageRange: 'maduro', ageLabel: 'Maduro (42–65a)', ageMin: 42, ageMax: 65,
    pitch: 0.76, rate: 0.93, style: 'grave, serena e sóbria',
    personalityTags: ['grave', 'sereno', 'sobrio', 'veterano', 'calmo', 'misterioso'],
    roleAffinities: ['narrador', 'anciao', 'mestre', 'almirante', 'medico'],
    variant: 'pt-br+m3', dspPitch: 26, dspSpeed: 144, wordGap: 2, eqLow: 4.8, eqMid: 0.8, eqHigh: 0.6,
    sample: true, flagship: true, priority: 85
  }
];

(function populate1040PtBrVoices() {
  const maleFirst = [
    'Mateus','Lucas','Gabriel','Rafael','Bruno','Thiago','Diego','Pedro','Felipe','André',
    'Gustavo','Henrique','Leonardo','Eduardo','Marcelo','Ricardo','Fernando','Rodrigo','Caio','Vítor',
    'Daniel','Renato','Arthur','Enzo','Murilo','Otávio','Breno','Heitor','César','Davi',
    'Igor','Fábio','Maurício','Samuel','Sérgio','Jonas','Elias','Raul','Marco','Natan'
  ];
  const femaleFirst = [
    'Ana','Beatriz','Camila','Clara','Daniela','Eduarda','Fernanda','Gabriela','Helena','Isabela',
    'Juliana','Larissa','Letícia','Luíza','Mariana','Natália','Olívia','Patrícia','Raquel','Sofia',
    'Tatiana','Valentina','Yasmin','Alana','Bianca','Catarina','Diana','Elisa','Flávia','Giovanna',
    'Heloísa','Íris','Joana','Lorena','Mirela','Nicole','Priscila','Rebeca','Sabrina','Vitória'
  ];
  const surnames = [
    'Almeida','Barbosa','Cardoso','Duarte','Ferreira','Gomes','Lacerda','Mendes','Nogueira','Oliveira',
    'Pereira','Queiroz','Ribeiro'
  ];
  const engines = [
    'Neural PT-BR · Kokoro-Mix',
    'Neural PT-BR · Piper-DSP',
    'Neural PT-BR · Kitsune-Estúdio',
    'Sistema Neural · pt-BR'
  ];
  const ageBrackets = [
    { key: 'adolescente', label: 'Adolescente (14–18a)', min: 14, max: 18, pitchShift: 0.08, speedShift: 10 },
    { key: 'jovem', label: 'Jovem (19–27a)', min: 19, max: 27, pitchShift: 0.02, speedShift: 4 },
    { key: 'adulto', label: 'Adulto (28–42a)', min: 28, max: 42, pitchShift: -0.04, speedShift: -2 },
    { key: 'maduro', label: 'Maduro (43–59a)', min: 43, max: 59, pitchShift: -0.10, speedShift: -8 },
    { key: 'anciao', label: 'Ancião (60–90a)', min: 60, max: 90, pitchShift: -0.16, speedShift: -15 }
  ];
  const personalitySets = [
    { label: 'calma e estratégica', tags: ['calmo','estrategico','sereno'], roles: ['navegadora','medico','cronista','mestre'] },
    { label: 'confiante e firme', tags: ['confiante','firme','lider'], roles: ['capitao','marinha','espadachim','guarda'] },
    { label: 'brincalhona e ágil', tags: ['brincalhao','agil','energetico'], roles: ['pirata','atirador','batedor','vigia'] },
    { label: 'fria e disciplinada', tags: ['frio','disciplinado','formal'], roles: ['shinobi','espadachim','marinha','cacador'] },
    { label: 'rouca e veterana', tags: ['rouco','veterano','sobrio'], roles: ['carpinteiro','timoneiro','anciao','pirata'] },
    { label: 'misteriosa e precisa', tags: ['misterioso','analitico','inteligente'], roles: ['feiticeiro','inventora','alquimista','mercador'] },
    { label: 'provocadora e ousada', tags: ['provocador','ousado','impulsivo'], roles: ['corsaria','pirata','lutador','batedor'] },
    { label: 'gentil e acolhedora', tags: ['gentil','caloroso','leal'], roles: ['cozinheiro','medico','diplomata','viajante'] }
  ];
  const mVariants = ['pt-br+m1','pt-br+m2','pt-br+m3','pt-br+m4','pt-br+m5','pt-br+m6','pt-br+m7','pt-br'];
  const fVariants = ['pt-br+f1','pt-br+f2','pt-br+f3','pt-br+f4','pt-br+f5'];

  // 520 Masculinas PT-BR
  for (let i = 0; i < 520; i++) {
    const fn = maleFirst[i % maleFirst.length];
    const sn = surnames[Math.floor(i / maleFirst.length) % surnames.length];
    const age = ageBrackets[i % ageBrackets.length];
    const pSet = personalitySets[(i * 3) % personalitySets.length];
    const eng = engines[i % engines.length];
    const varBase = age.key === 'anciao' && i % 5 === 0 ? 'pt-br+croak' : mVariants[i % mVariants.length];
    const pitch = Number(Math.max(0.68, Math.min(1.12, 0.90 + age.pitchShift + ((i % 9) - 4) * 0.02)).toFixed(2));
    const rate = Number(Math.max(0.84, Math.min(1.22, 1.0 + age.speedShift / 180 + ((i % 7) - 3) * 0.025)).toFixed(2));
    const dspPitch = Math.max(14, Math.min(62, Math.round(36 + age.pitchShift * 90 + ((i % 11) - 5) * 2)));
    const dspSpeed = Math.max(122, Math.min(205, Math.round(158 + age.speedShift + ((i % 9) - 4) * 3)));
    const eqLow = Number((((i % 7) - 2) * 0.8 + (age.key === 'maduro' || age.key === 'anciao' ? 2.2 : 0)).toFixed(1));
    const eqMid = Number((((i % 5) - 2) * 0.7).toFixed(1));
    const eqHigh = Number((((i % 6) - 2) * 0.6).toFixed(1));
    VOICE_LIBRARY_PTBR.push({
      id: `ptbr-m-${String(i + 1).padStart(3, '0')}`,
      name: `${fn} ${sn}`,
      engine: eng,
      gender: 'M',
      ageRange: age.key,
      ageLabel: age.label,
      ageMin: age.min,
      ageMax: age.max,
      pitch,
      rate,
      style: `${pSet.label} · brasileira`,
      personalityTags: pSet.tags,
      roleAffinities: pSet.roles,
      variant: varBase,
      dspPitch,
      dspSpeed,
      wordGap: age.key === 'anciao' ? 2 : (i % 4 === 0 ? 0 : 1),
      eqLow,
      eqMid,
      eqHigh,
      sample: i < 24,
      flagship: false,
      priority: 10
    });
  }

  // 520 Femininas PT-BR
  for (let i = 0; i < 520; i++) {
    const fn = femaleFirst[i % femaleFirst.length];
    const sn = surnames[Math.floor(i / femaleFirst.length) % surnames.length];
    const age = ageBrackets[(i + 1) % ageBrackets.length];
    const pSet = personalitySets[(i * 5 + 1) % personalitySets.length];
    const eng = engines[(i + 1) % engines.length];
    const varBase = pSet.tags.includes('misterioso') && i % 9 === 0 ? 'pt-br+whisper' : fVariants[i % fVariants.length];
    const pitch = Number(Math.max(0.88, Math.min(1.36, 1.09 + age.pitchShift * 0.8 + ((i % 9) - 4) * 0.025)).toFixed(2));
    const rate = Number(Math.max(0.85, Math.min(1.22, 1.0 + age.speedShift / 180 + ((i % 7) - 3) * 0.025)).toFixed(2));
    const dspPitch = Math.max(42, Math.min(88, Math.round(64 + age.pitchShift * 75 + ((i % 11) - 5) * 2)));
    const dspSpeed = Math.max(126, Math.min(206, Math.round(162 + age.speedShift + ((i % 9) - 4) * 3)));
    const eqLow = Number((((i % 5) - 2) * 0.6 - 0.6).toFixed(1));
    const eqMid = Number((((i % 5) - 2) * 0.6).toFixed(1));
    const eqHigh = Number((((i % 7) - 2) * 0.7 + 1.0).toFixed(1));
    VOICE_LIBRARY_PTBR.push({
      id: `ptbr-f-${String(i + 1).padStart(3, '0')}`,
      name: `${fn} ${sn}`,
      engine: eng,
      gender: 'F',
      ageRange: age.key,
      ageLabel: age.label,
      ageMin: age.min,
      ageMax: age.max,
      pitch,
      rate,
      style: `${pSet.label} · brasileira`,
      personalityTags: pSet.tags,
      roleAffinities: pSet.roles,
      variant: varBase,
      dspPitch,
      dspSpeed,
      wordGap: age.key === 'anciao' ? 2 : (i % 4 === 0 ? 0 : 1),
      eqLow,
      eqMid,
      eqHigh,
      sample: i < 24,
      flagship: false,
      priority: 10
    });
  }
})();

let voiceLibFilter = 'todas';
let voiceLibAgeFilter = 'todas';
let voiceLibQuery = '';
let voiceLibPage = 1;
let ttsServerStatus = { checked: false, online: false, engine: 'offline-fallback' };
/** Fala em curso. O contexto de áudio é o único do jogo (UVP_AUDIO.getContext). */
let activeAudioState = { source: null, rate: 1, token: 0 };

function normalizeVoiceText(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function inferCharacterGender(charObj) {
  if (!charObj) return 'M';
  const g = String(charObj.gender || '').trim().toUpperCase();
  if (g === 'F' || g === 'FEMININO' || g === 'FEMALE') return 'F';
  if (g === 'M' || g === 'MASCULINO' || g === 'MALE') return 'M';
  const roleStr = normalizeVoiceText(`${charObj.role || ''} ${charObj.name || ''}`);
  if (/\b(navegadora|inventora|medica|atiradora|corsaria|capita|espadachim feminina|maga|feiticeira|cozinheira|timoneira|vigia feminina|batedora|boticaria|rainha|princesa|sora|mina|lira|nyx|hana|kira|tessa|naiara|freya|nora|luma|juno|amara|elen|irina|mara|dora|violet|emilia|frieren|zerotwo|ana|beatriz|camila|clara|daniela|eduarda|fernanda|gabriela|helena|isabela|juliana|larissa|leticia|luiza|mariana|natalia|olivia|patricia|raquel|sofia|tatiana|valentina|yasmin)\b/.test(roleStr)) {
    return 'F';
  }
  return 'M';
}

function inferCharacterAgeBracket(ageVal) {
  const n = Number(ageVal);
  if (!Number.isFinite(n) || n <= 0) return 'jovem';
  if (n <= 18) return 'adolescente';
  if (n <= 27) return 'jovem';
  if (n <= 42) return 'adulto';
  if (n <= 59) return 'maduro';
  return 'anciao';
}

function scoreVoiceForCharacter(voice, charObj) {
  if (!voice || !charObj) return { score: 0, reason: 'Compatibilidade padrão pt-BR' };
  const targetGender = inferCharacterGender(charObj);
  const targetAge = Number(charObj.age) || 22;
  const targetBracket = inferCharacterAgeBracket(targetAge);
  const hay = normalizeVoiceText(`${charObj.personality || ''} ${charObj.traits || ''} ${charObj.role || ''} ${charObj.culture || ''} ${charObj.style || ''} ${charObj.powers || ''} ${charObj.background || ''}`);

  let score = 0;
  const reasons = [];

  if (voice.gender === targetGender) { score += 50; reasons.push(targetGender === 'F' ? 'feminina' : 'masculina'); }
  else score -= 45;

  if (voice.ageRange === targetBracket) { score += 32; reasons.push(`idade ${voice.ageRange}`); }
  else if (targetAge >= (voice.ageMin || 14) - 4 && targetAge <= (voice.ageMax || 90) + 4) { score += 16; reasons.push('faixa etária próxima'); }

  const pTags = Array.isArray(voice.personalityTags) ? voice.personalityTags : [];
  let traitHits = 0;
  pTags.forEach(t => { if (hay.includes(normalizeVoiceText(t))) { traitHits++; score += 14; } });
  if (traitHits > 0) reasons.push(`${traitHits} traço(s) de personalidade`);

  const rTags = Array.isArray(voice.roleAffinities) ? voice.roleAffinities : [];
  let roleHit = false;
  rTags.forEach(r => { if (hay.includes(normalizeVoiceText(r))) { roleHit = true; score += 12; } });
  if (roleHit) reasons.push('cargo/arquétipo compatível');

  if (voice.flagship) score += 8;

  // Deterministic tiebreaker from character name
  const nm = String(charObj.name || '');
  let h = 0;
  for (let i = 0; i < nm.length; i++) h = ((h << 5) - h + nm.charCodeAt(i)) | 0;
  score += (Math.abs(h + (voice.id.charCodeAt(voice.id.length - 1) || 0)) % 7);

  return { score, reason: reasons.length ? reasons.join(' · ') : 'equilíbrio acústico pt-BR' };
}

function getNarratorVoice() {
  const prefId = (state.appConfig && state.appConfig.narratorVoiceId) || 'nar-epico-masc';
  let v = VOICE_LIBRARY_PTBR.find(x => x.id === prefId && x.gender === 'M');
  if (!v) v = VOICE_LIBRARY_PTBR.find(x => x.id === 'nar-epico-masc') || VOICE_LIBRARY_PTBR.find(x => x.gender === 'M');
  return v || VOICE_LIBRARY_PTBR[0];
}

function setNarratorVoice(voiceId) {
  ensureVideoIntegrationState();
  const v = VOICE_LIBRARY_PTBR.find(x => x.id === voiceId);
  if (!v || v.gender !== 'M') return { ok: false, msg: 'A voz do Narrador principal precisa ser masculina.' };
  const owner = state.voiceAssignments[voiceId];
  if (owner && owner !== 'Narrador (Reservado)') {
    return { ok: false, msg: `"${v.name}" já está atribuída a ${owner}. Escolha uma voz masculina livre ou reservada.` };
  }
  Object.entries(state.voiceAssignments).forEach(([vid, own]) => {
    if (own === 'Narrador (Reservado)') delete state.voiceAssignments[vid];
  });
  state.voiceAssignments[voiceId] = 'Narrador (Reservado)';
  state.appConfig.narratorVoiceId = voiceId;
  addLedger('VOZ-NARRADOR', `Narrador principal masculino definido como ${v.name}.`);
  saveState();
  return { ok: true, msg: `Narrador principal atualizado para ${v.name}.` };
}

function pickBestFreeVoiceForCharacter(charObj, opts = {}) {
  const assignments = state.voiceAssignments || {};
  const archived = new Set(state.archivedVoiceIds || []);
  const allowId = opts.allowCurrentId || null;

  let best = null;
  for (let i = 0; i < VOICE_LIBRARY_PTBR.length; i++) {
    const v = VOICE_LIBRARY_PTBR[i];
    if (archived.has(v.id)) continue;
    const owner = assignments[v.id];
    if (owner === 'Narrador (Reservado)') continue;
    if (owner && v.id !== allowId) continue;
    const res = scoreVoiceForCharacter(v, charObj);
    if (!best || res.score > best.score) best = { voice: v, score: res.score, reason: res.reason };
  }
  return best;
}


function bindVoiceMetaToSheet(charObj, voiceObj, reason, manual = false) {
  if (!charObj || !voiceObj) return;
  charObj.voiceId = voiceObj.id;
  charObj.voiceActor = voiceObj.name;
  charObj.timbre = voiceObj.style;
  charObj.voiceFitReason = reason || 'Compatibilidade automática pela ficha';
  charObj.voiceLockedManual = Boolean(manual);
}

function ensureVoicePriorityCasting(forceRecastAuto = false) {
  if (!state || typeof state !== 'object') return;
  if (!state.voiceAssignments || typeof state.voiceAssignments !== 'object') state.voiceAssignments = {};
  if (!state.appConfig || typeof state.appConfig !== 'object') return;

  // 1. Narrador principal masculino reservado
  const narrId = state.appConfig.narratorVoiceId || 'nar-epico-masc';
  const narrVoice = VOICE_LIBRARY_PTBR.find(x => x.id === narrId && x.gender === 'M') || VOICE_LIBRARY_PTBR.find(x => x.id === 'nar-epico-masc');
  if (narrVoice) {
    Object.entries(state.voiceAssignments).forEach(([vid, own]) => {
      if (own === 'Narrador (Reservado)' && vid !== narrVoice.id) delete state.voiceAssignments[vid];
    });
    if (!state.voiceAssignments[narrVoice.id] || state.voiceAssignments[narrVoice.id] === 'Narrador (Reservado)') {
      state.voiceAssignments[narrVoice.id] = 'Narrador (Reservado)';
      state.appConfig.narratorVoiceId = narrVoice.id;
    }
  }

  // 2. Prioridade absoluta: Jhon para o Capitão (salvo override manual explícito)
  const capEntry = Object.entries(state.voiceAssignments).find(([, o]) => o === 'Capitão');
  if (!capEntry || (capEntry[0] === 'kit-hiro' && !state.appConfig.captainManualVoice)) {
    if (capEntry && capEntry[0] === 'kit-hiro') delete state.voiceAssignments['kit-hiro'];
    if (!state.voiceAssignments['jhon-capitao']) {
      state.voiceAssignments['jhon-capitao'] = 'Capitão';
    }
  }
  const jhonObj = VOICE_LIBRARY_PTBR.find(x => x.id === (Object.entries(state.voiceAssignments).find(([, o]) => o === 'Capitão') || ['jhon-capitao'])[0]);
  if (state.captainCanon && jhonObj) bindVoiceMetaToSheet(state.captainCanon, jhonObj, 'Prioridade principal da tripulação (Capitão · Jhon)', Boolean(state.appConfig.captainManualVoice));

  // 3. Voz-chave da tripulação: o 1º tripulante que a narração trouxer recebe Hiro (kit-hiro).
  //    Sem tripulantes, nenhuma voz fica reservada para nomes fixos.
  const keyCrewName = (state.crew && state.crew[0] && state.crew[0].name) || null;
  if (keyCrewName && !state.voiceAssignments['kit-hiro']) {
    const keyOwner = Object.entries(state.voiceAssignments).find(([, o]) => o === keyCrewName);
    if (keyOwner && keyOwner[0] === 'pip-faber') delete state.voiceAssignments['pip-faber'];
    if (!Object.entries(state.voiceAssignments).some(([, o]) => o === keyCrewName)) {
      state.voiceAssignments['kit-hiro'] = keyCrewName;
    }
  }

  // 4. Libera vozes que saves antigos reservavam para recrutas de ordem fixa que nunca entraram no bando.
  const crewNamesNow = new Set((state.crew || []).map(m => m && m.name).filter(Boolean));
  Object.entries(state.voiceAssignments).forEach(([vid, owner]) => {
    if (RETIRED_RESERVED_VOICE_OWNERS.includes(owner) && !crewNamesNow.has(owner)) delete state.voiceAssignments[vid];
  });

  // 5. Vincular/recalcular automaticamente fichas da tripulação ativa e NPCs sem voz única válida
  const syncEntity = (entity, fallbackLabel) => {
    if (!entity || !entity.name) return;
    const ownerEntry = Object.entries(state.voiceAssignments).find(([, o]) => o === entity.name);
    if (ownerEntry && (!forceRecastAuto || entity.voiceLockedManual || entity.name === keyCrewName)) {
      const vo = VOICE_LIBRARY_PTBR.find(x => x.id === ownerEntry[0]);
      if (vo) {
        bindVoiceMetaToSheet(entity, vo, entity.voiceFitReason || fallbackLabel, Boolean(entity.voiceLockedManual));
        return;
      }
    }
    if (!ownerEntry || (forceRecastAuto && !entity.voiceLockedManual)) {
      const picked = pickBestFreeVoiceForCharacter(entity, { allowCurrentId: ownerEntry ? ownerEntry[0] : null });
      if (picked && picked.voice) {
        if (ownerEntry && ownerEntry[0] !== picked.voice.id) delete state.voiceAssignments[ownerEntry[0]];
        state.voiceAssignments[picked.voice.id] = entity.name;
        bindVoiceMetaToSheet(entity, picked.voice, picked.reason, false);
      }
    }
  };
  (state.crew || []).forEach(c => syncEntity(c, c.name === keyCrewName ? 'Prioridade tripulante chave (Hiro)' : 'Casting automático pela ficha'));
  (state.npcs || []).forEach(n => syncEntity(n, 'Casting automático pela ficha'));

  // Remove duplicate owners defensively
  const seenOwners = new Set();
  Object.entries(state.voiceAssignments).forEach(([vid, owner]) => {
    if (!owner || seenOwners.has(owner)) {
      delete state.voiceAssignments[vid];
    } else {
      seenOwners.add(owner);
    }
  });
}

function autoCastCharacterSheet(targetCharName, forceUnlock = true) {
  ensureVideoIntegrationState();
  if (!targetCharName || targetCharName === 'Narrador (Reservado)') return { ok: false, msg: 'Use o seletor de Narrador para trocar a voz reservada.' };
  const isCap = targetCharName === 'Capitão' || (state.meta && state.meta.captainName && targetCharName === state.meta.captainName);
  if (isCap) {
    state.appConfig.captainManualVoice = false;
    return assignVoiceToCharacter('jhon-capitao', 'Capitão', 'Prioridade Capitão (Jhon)', false);
  }
  const sheet = (state.crew || []).find(c => c.name === targetCharName) || (state.npcs || []).find(n => n.name === targetCharName) || { name: targetCharName, role: 'Tripulante', age: 20 };
  if (forceUnlock) sheet.voiceLockedManual = false;
  const curEntry = Object.entries(state.voiceAssignments).find(([, o]) => o === targetCharName);
  const picked = pickBestFreeVoiceForCharacter(sheet, { allowCurrentId: curEntry ? curEntry[0] : null });
  if (!picked || !picked.voice) return { ok: false, msg: 'Nenhuma voz livre compatível encontrada.' };
  const res = assignVoiceToCharacter(picked.voice.id, targetCharName, picked.reason, false);
  if (res.ok) bindVoiceMetaToSheet(sheet, picked.voice, picked.reason, false);
  return res;
}

function checkLocalTtsStatus() {
  if (typeof fetch !== 'function') return Promise.resolve(ttsServerStatus);
  return fetch('/api/tts/status')
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (data && data.ok) {
        ttsServerStatus = { checked: true, online: true, engine: data.offlineWavEngine || 'text2wav-pt-br', cachedCount: data.cachedCount || 0 };
      } else {
        ttsServerStatus = { checked: true, online: false, engine: 'web-speech-pt-br' };
      }
      const badge = document.getElementById('tts-engine-label');
      if (badge) badge.textContent = voiceReadyLabel();
      const ready = document.getElementById('voice-status');
      if (ready && !speechSynthState.playing) ready.textContent = voiceReadyLabel();
      return ttsServerStatus;
    })
    .catch(() => {
      ttsServerStatus = { checked: true, online: false, engine: 'web-speech-pt-br' };
      return ttsServerStatus;
    });
}

function stopActiveTtsAudio() {
  activeAudioState.token++;
  try { if (activeAudioState.source) { activeAudioState.source.stop(); activeAudioState.source = null; } } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('audio:stop-source', e); }
  try { if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('audio:cancel-synth', e); }
  markSpeaking(false);
}

/** Enquanto alguém fala, o ambiente e os efeitos abaixam e a tela fica acesa. */
function markSpeaking(on) {
  window.UVP_AUDIO.setDucking(on);
  if (on) window.UVP_MOBILE.requestWakeLock();
  else window.UVP_MOBILE.releaseWakeLock();
}

/** Pausa só a voz (o mar continua): velocidade zero guarda o ponto da fala. */
function pauseVoicePlayback() {
  if (activeAudioState.source) activeAudioState.source.playbackRate.value = 0;
  try { if ('speechSynthesis' in window) window.speechSynthesis.pause(); } catch (e) { window.UVP.diag.log('audio:pause-synth', e); }
  markSpeaking(false);
}
/** Continua a fala pausada. Devolve false quando não havia fala no meio. */
function resumeVoicePlayback() {
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
  const midSpeech = Boolean(activeAudioState.source) || Boolean(synth && synth.paused && synth.speaking);
  if (activeAudioState.source) activeAudioState.source.playbackRate.value = activeAudioState.rate;
  try { if (synth) synth.resume(); } catch (e) { window.UVP.diag.log('audio:resume-synth', e); }
  if (midSpeech) markSpeaking(true);
  return midSpeech;
}

function ensureVideoIntegrationState() {
  if (!state.appConfig || typeof state.appConfig !== 'object') {
    state.appConfig = {
      testPhrase: 'Eu sou uma voz da biblioteca de bordo. Se o nome quer subir, que suba com a gente navegando!',
      downloadExternalSample: false,
      antiRepeatVoiceLock: true,
      newCharCastingMode: 'somente-pt-BR',
      expressivePtBrSpeech: true,
      narratorVoiceId: 'nar-epico-masc',
      useLocalNeuralServer: true,
      captainManualVoice: false
    };
  }
  if (!state.appConfig.narratorVoiceId) state.appConfig.narratorVoiceId = 'nar-epico-masc';
  if (typeof state.appConfig.useLocalNeuralServer !== 'boolean') state.appConfig.useLocalNeuralServer = true;
  if (!state.voiceAssignments || typeof state.voiceAssignments !== 'object') {
    state.voiceAssignments = {
      'nar-epico-masc': 'Narrador (Reservado)',
      'jhon-capitao': 'Capitão'
    };
  }
  if (!Array.isArray(state.archivedVoiceIds)) state.archivedVoiceIds = [];
  if (!Array.isArray(state.voiceRecastLog)) state.voiceRecastLog = [];
  ensureVoicePriorityCasting(false);
  if (!Array.isArray(state.vectorIndex)) state.vectorIndex = [];
  if (!Array.isArray(state.sceneArchive)) state.sceneArchive = [];
  if (!state.crewDiaries || typeof state.crewDiaries !== 'object') state.crewDiaries = {};
  if (!Array.isArray(state.debts)) state.debts = [];
  if (!Array.isArray(state.shipInventory)) state.shipInventory = [];
  if (!Array.isArray(state.journal)) state.journal = [];
  ensureLongCampaignSystems();
  if (typeof ensureMythicFruits200 === 'function') ensureMythicFruits200();
  if (typeof ensureCanonFruits140 === 'function') ensureCanonFruits140();
  if (typeof migrateStateSchema === 'function') migrateStateSchema(state);
  if (!state.newspaperMeta || typeof state.newspaperMeta !== 'object') {
    state.newspaperMeta = { edition: 1, accumulated: 0, delivered: 0, rumorsHeard: 0 };
  }
  state.locks = state.locks || {};
  Object.entries(NARRATIVE_CONTRACT_LOCKS).forEach(([k, v]) => { if (!(k in state.locks)) state.locks[k] = v; });
  if (Array.isArray(state.ledger)) {
    for (let i = state.ledger.length - 1; i >= 0; i--) {
      if (!state.ledger[i].hash) {
        const prev = (i < state.ledger.length - 1 && state.ledger[i + 1].hash) ? state.ledger[i + 1].hash : '0000000000000000';
        state.ledger[i].prevHash = prev;
        state.ledger[i].hash = computeChainHash(`${prev}|${state.ledger[i].ts}|${state.ledger[i].type}|${state.ledger[i].msg}`);
      }
    }
    state.meta.ledgerHeadHash = (state.ledger[0] && state.ledger[0].hash) ? state.ledger[0].hash : '0000000000000000';
  }
}

const FEMALE_PT_VOICE = /(maria|luciana|fernanda|helena|francisca|female|mulher|vitoria|vitória|joana|catarina|camila)/i;
const MALE_PT_VOICE = /(daniel|antonio|antônio|ricardo|felipe|male|homem|faber|thiago|duarte)/i;

/**
 * Melhor voz em português do Brasil do aparelho (0.23.0, voz de qualidade no iPhone).
 * No iPhone e no Mac, as vozes "Aprimorada", "Premium" ou "Enhanced" soam bem melhor que as
 * comuns e não custam nada: o jogo escolhe uma delas quando o aparelho tem. Ordem: pt-BR antes
 * de outro português, qualidade, o gênero pedido e voz do próprio aparelho.
 */
function bestPtBrDeviceVoice(voices, wantFemale) {
  const list = Array.isArray(voices) ? voices.filter(v => v && /^pt/i.test(String(v.lang || ''))) : [];
  if (!list.length) return null;
  const score = (v) => {
    const name = String(v.name || '');
    let n = 0;
    if (/pt[-_]BR/i.test(v.lang)) n += 100;
    if (/(premium)/i.test(name)) n += 40;
    else if (/(aprimorad|enhanced|melhorad|neural|natural)/i.test(name)) n += 30;
    if (wantFemale ? FEMALE_PT_VOICE.test(name) : MALE_PT_VOICE.test(name)) n += 20;
    else if (wantFemale ? MALE_PT_VOICE.test(name) : FEMALE_PT_VOICE.test(name)) n -= 10;
    if (v.localService) n += 5;
    if (/(compact|eloquence|grandma|grandpa|novelty)/i.test(name)) n -= 25;
    return n;
  };
  return list.slice().sort((a, b) => score(b) - score(a))[0];
}

function speakPtBrFallback(cleanText, voiceObj, emotionTag, opts) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (!(opts && opts.silentToast)) showToast('Síntese de voz indisponível neste navegador.', 'err');
    if (opts && typeof opts.onEnd === 'function') setTimeout(opts.onEnd, 900);
    return;
  }
  try {
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = 'pt-BR';
    const level = window.UVP_AUDIO.getSettings();
    utter.volume = level.on ? level.master * level.voice : 0;
    const voices = window.speechSynthesis.getVoices() || [];
    const wantFemale = voiceObj && voiceObj.gender === 'F';
    const best = bestPtBrDeviceVoice(voices, wantFemale);
    if (best) utter.voice = best;

    let pitch = voiceObj ? Number(voiceObj.pitch || 1) : 1;
    let rate = (voiceObj ? Number(voiceObj.rate || 1) : 1) * ((opts && Number(opts.rateMultiplier)) || 1);
    if (state.appConfig && state.appConfig.expressivePtBrSpeech) {
      if (/provoc|alegre|brinc/i.test(emotionTag)) { pitch *= 1.05; rate *= 1.05; }
      else if (/seri|perig|tensao/i.test(normalizeVoiceText(emotionTag))) { pitch *= 0.92; rate *= 0.95; }
      else if (/calma|sussurr/i.test(emotionTag)) { pitch *= 0.96; rate *= 0.9; }
    }
    utter.pitch = Math.min(1.6, Math.max(0.6, pitch));
    utter.rate = Math.min(1.5, Math.max(0.7, rate));
    let finished = false;
    const estMs = Math.max(2500, Math.min(24000, cleanText.length * 72 + 1600));
    const watchdog = setTimeout(() => {
      if (!finished) {
        finished = true;
        if (opts && typeof opts.onEnd === 'function') opts.onEnd();
      }
    }, estMs);
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      clearTimeout(watchdog);
      if (opts && typeof opts.onEnd === 'function') opts.onEnd();
    };
    utter.onend = finishOnce;
    utter.onerror = finishOnce;
    window.speechSynthesis.speak(utter);
  } catch (e) {
    if (opts && typeof opts.onEnd === 'function') opts.onEnd();
    else if (!(opts && opts.silentToast)) showToast('Não foi possível reproduzir o áudio.', 'err');
  }
}

function playWavWithDsp(arrayBuffer, voiceObj, rateMultiplier, myToken, onEnd) {
  const ctx = window.UVP_AUDIO.getContext();
  if (!ctx) return Promise.reject(new Error('Web Audio indisponível'));
  const resumeP = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
  return resumeP.then(() => ctx.decodeAudioData(arrayBuffer.slice(0))).then(buf => {
    if (activeAudioState.token !== myToken) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    activeAudioState.rate = Math.max(0.75, Math.min(1.45, Number(rateMultiplier || 1)));
    src.playbackRate.value = activeAudioState.rate;

    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 180;
    low.gain.value = voiceObj && Number.isFinite(voiceObj.eqLow) ? voiceObj.eqLow : 0;

    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 1100;
    mid.Q.value = 1.2;
    mid.gain.value = voiceObj && Number.isFinite(voiceObj.eqMid) ? voiceObj.eqMid : 0;

    const high = ctx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 3400;
    high.gain.value = voiceObj && Number.isFinite(voiceObj.eqHigh) ? voiceObj.eqHigh : 0;

    src.connect(low); low.connect(mid); mid.connect(high); high.connect(window.UVP_AUDIO.voiceDestination());
    activeAudioState.source = src;
    src.onended = () => {
      if (activeAudioState.source === src) activeAudioState.source = null;
      if (activeAudioState.token === myToken && typeof onEnd === 'function') onEnd();
    };
    src.start(0);
  });
}

function speakPtBr(text, voiceObj, emotionTag = '', callerOpts = {}) {
  stopActiveTtsAudio();
  const myToken = activeAudioState.token;
  if (!window.UVP_AUDIO.getSettings().on) {
    // Som desligado cala a voz também: a fila para aqui em vez de correr muda.
    speechSynthState.playing = false;
    sceneAudioQueueState.playing = false;
    showToast('O som está desligado. Alt+M liga.', 'info');
    return;
  }
  // O fim da fala só conta se ela não foi trocada nem parada no meio.
  const opts = {
    ...callerOpts,
    onEnd: () => {
      if (activeAudioState.token !== myToken) return;
      markSpeaking(false);
      if (callerOpts && typeof callerOpts.onEnd === 'function') callerOpts.onEnd();
    }
  };
  let cleanText = String(text || '').trim();
  if (window.UVP_TTS && typeof window.UVP_TTS.cleanForSpeech === 'function') {
    cleanText = window.UVP_TTS.cleanForSpeech(cleanText, true);
  }
  if (!cleanText) {
    if (opts && typeof opts.onEnd === 'function') opts.onEnd();
    return;
  }
  const v = voiceObj || getNarratorVoice();
  const useLocal = Boolean(state.appConfig && state.appConfig.useLocalNeuralServer !== false && typeof fetch === 'function');
  markSpeaking(true);

  let speedDsp = Number(v.dspSpeed || Math.round((v.rate || 1) * 160));
  let pitchDsp = Number(v.dspPitch || Math.round((v.pitch || 1) * 45));
  if (state.appConfig && state.appConfig.expressivePtBrSpeech) {
    if (/provoc|alegre|brinc/i.test(emotionTag)) { pitchDsp += 6; speedDsp += 10; }
    else if (/seri|perig|tensao/i.test(normalizeVoiceText(emotionTag))) { pitchDsp -= 6; speedDsp -= 10; }
    else if (/calma|sussurr/i.test(emotionTag)) { pitchDsp -= 3; speedDsp -= 14; }
  }
  pitchDsp = Math.max(8, Math.min(92, pitchDsp));
  speedDsp = Math.max(110, Math.min(220, speedDsp));

  if (useLocal && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
    window.UVP_AUDIO.unlock();
    const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    const fetchTimer = ctrl ? setTimeout(() => { try { ctrl.abort(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('audio:abort', e); } }, 4500) : null;
    fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl ? ctrl.signal : undefined,
      body: JSON.stringify({
        text: cleanText.slice(0, 760),
        variant: v.variant || (v.gender === 'F' ? 'pt-br+f2' : 'pt-br+m3'),
        pitch: pitchDsp,
        speed: speedDsp,
        wordGap: Number.isFinite(v.wordGap) ? v.wordGap : 1
      })
    })
      .finally(() => { if (fetchTimer) clearTimeout(fetchTimer); })
      .then(r => {
        if (!r.ok) throw new Error('TTS local HTTP ' + r.status);
        ttsServerStatus.online = true;
        return r.arrayBuffer();
      })
      .then(buf => {
        if (activeAudioState.token !== myToken) return;
        return playWavWithDsp(buf, v, opts.rateMultiplier || 1, myToken, opts.onEnd);
      })
      .catch(() => {
        if (activeAudioState.token !== myToken) return;
        speakPtBrFallback(cleanText, v, emotionTag, opts);
      });
    return;
  }
  speakPtBrFallback(cleanText, v, emotionTag, opts);
}

function getVoiceForCharacter(charName) {
  const nm = String(charName || '').trim();
  if (!nm || /narrador/i.test(nm)) return getNarratorVoice();
  const isCap = nm === 'Capitão' || (state.meta && state.meta.captainName && nm.toLowerCase() === state.meta.captainName.toLowerCase());
  if (isCap) {
    const capEntry = Object.entries(state.voiceAssignments || {}).find(([, o]) => o === 'Capitão');
    if (capEntry) return VOICE_LIBRARY_PTBR.find(v => v.id === capEntry[0]) || VOICE_LIBRARY_PTBR.find(v => v.id === 'jhon-capitao');
    return VOICE_LIBRARY_PTBR.find(v => v.id === 'jhon-capitao') || getNarratorVoice();
  }
  const entry = Object.entries(state.voiceAssignments || {}).find(([, owner]) => owner === nm);
  if (entry) return VOICE_LIBRARY_PTBR.find(v => v.id === entry[0]);
  return getNarratorVoice();
}

function assignVoiceToCharacter(voiceId, targetChar, reason = '', isManual = true) {
  ensureVideoIntegrationState();
  const voice = VOICE_LIBRARY_PTBR.find(v => v.id === voiceId);
  if (!voice || !targetChar) return { ok: false, msg: 'Voz ou personagem inválido.' };
  const currentOwner = state.voiceAssignments[voiceId];
  if (currentOwner === 'Narrador (Reservado)') {
    addLedger('VOZ-TRAVA', `Recusa: voz "${voice.name}" é reservada ao Narrador.`);
    return { ok: false, msg: 'Voz reservada ao Narrador principal.' };
  }
  if (state.appConfig.antiRepeatVoiceLock && currentOwner && currentOwner !== targetChar) {
    addLedger('VOZ-TRAVA', `Recusa: "${voice.name}" já pertence a ${currentOwner}.`);
    return { ok: false, msg: `Trava ativa: "${voice.name}" já pertence a ${currentOwner}.` };
  }
  const prevEntry = Object.entries(state.voiceAssignments).find(([vid, owner]) => owner === targetChar && vid !== voiceId);
  if (prevEntry) delete state.voiceAssignments[prevEntry[0]];
  state.voiceAssignments[voiceId] = targetChar;

  const isCap = targetChar === 'Capitão' || (state.meta && state.meta.captainName && targetChar === state.meta.captainName);
  if (isCap) {
    state.appConfig.captainManualVoice = Boolean(isManual);
    if (state.captainCanon) bindVoiceMetaToSheet(state.captainCanon, voice, reason || 'Escolha manual do Capitão', isManual);
  }
  const crewMatch = (state.crew || []).find(c => c.name === targetChar);
  if (crewMatch) bindVoiceMetaToSheet(crewMatch, voice, reason || (isManual ? 'Ajuste manual na ficha' : 'Compatibilidade pela ficha'), isManual);
  const npcMatch = (state.npcs || []).find(n => n.name === targetChar);
  if (npcMatch) bindVoiceMetaToSheet(npcMatch, voice, reason || (isManual ? 'Ajuste manual na ficha' : 'Compatibilidade pela ficha'), isManual);

  const logEntry = {
    ts: new Date().toLocaleString('pt-BR'),
    msg: `${targetChar} vinculado a ${voice.name} (${voice.engine}); voz anterior liberada.`
  };
  state.voiceRecastLog.unshift(logEntry);
  if (state.voiceRecastLog.length > 50) state.voiceRecastLog.length = 50;
  addLedger('VOZ-CAST', logEntry.msg);
  saveState();
  return { ok: true, msg: logEntry.msg };
}

const sceneAudioQueueState = { items: [], idx: 0, playing: false, paused: false };
function buildSceneAudioQueue() {
  const sc = state.currentScene;
  if (!sc) return [];
  const q = [];
  const narrVoice = (typeof getVoiceForCharacter === 'function') ? getVoiceForCharacter('Narrador (Reservado)') : null;
  q.push({ speaker: 'Narrador (Reservado)', text: `${sc.title || ''}. ${sc.premise || ''}`, voice: narrVoice, emotion: 'calma' });
  const lines = (Array.isArray(sc.paragraphs) && sc.paragraphs.length)
    ? sc.paragraphs
    : (Array.isArray(sc.dialogueLines) ? sc.dialogueLines : []);
  lines.forEach(dl => {
    const sp = dl.speaker || 'Narrador';
    const isNarr = /^narrador/i.test(sp);
    const v = isNarr ? narrVoice : ((typeof getVoiceForCharacter === 'function') ? getVoiceForCharacter(sp.replace(/\s*\([^)]*\)\s*$/, '')) : narrVoice);
    const txt = String(dl.line || dl.text || '').trim();
    if (txt) q.push({ speaker: sp, text: txt, voice: v, emotion: dl.emotion || '' });
  });
  if (sc.crewAction) {
    q.push({ speaker: 'Narrador (Reservado)', text: `A tripulação agiu por conta própria: ${sc.crewAction}`, voice: narrVoice, emotion: 'séria' });
  }
  return q;
}
function playNextSceneQueueItem() {
  if (!sceneAudioQueueState.playing || sceneAudioQueueState.paused) return;
  if (sceneAudioQueueState.idx >= sceneAudioQueueState.items.length) {
    sceneAudioQueueState.playing = false;
    return;
  }
  const item = sceneAudioQueueState.items[sceneAudioQueueState.idx++];
  const voiceObj = item.voice || (typeof getVoiceForCharacter === 'function' ? getVoiceForCharacter(item.speaker) : null);
  const st = document.getElementById('voice-status');
  if (st) st.textContent = `Fila · ${item.speaker} (${voiceObj ? voiceObj.name : 'pt-BR'})`;
  if (typeof speakPtBr === 'function') {
    speakPtBr(item.text, voiceObj, item.emotion || '', {
      silentToast: true,
      onEnd: () => { if (sceneAudioQueueState.playing && !sceneAudioQueueState.paused) playNextSceneQueueItem(); }
    });
    return;
  }
  sceneAudioQueueState.playing = false;
}
function playSceneAudioQueue() {
  stopSceneAudioQueue();
  sceneAudioQueueState.items = buildSceneAudioQueue();
  sceneAudioQueueState.idx = 0;
  sceneAudioQueueState.playing = true;
  sceneAudioQueueState.paused = false;
  playNextSceneQueueItem();
  return sceneAudioQueueState.items.length;
}
function skipSceneAudioItem() {
  stopActiveTtsAudio();
  if (sceneAudioQueueState.playing) playNextSceneQueueItem();
}
function stopSceneAudioQueue() {
  sceneAudioQueueState.playing = false;
  sceneAudioQueueState.paused = false;
  stopActiveTtsAudio();
}

function speakActiveSceneOrOpening() {
  const sc = state.currentScene;
  if (sc && Array.isArray(sc.paragraphs) && sc.paragraphs.length && typeof playSceneAudioQueue === 'function') {
    const count = playSceneAudioQueue();
    return count > 0;
  }
  const isl = state.currentIsland || (typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS[0] : { name: 'Mar do Leste', sea: 'Mar do Leste' });
  const m = typeof enrichIslandMetadata === 'function' ? enrichIslandMetadata(isl) : isl;
  const raw = sc
    ? `${sc.title || 'Cena atual'}. ${sc.premise || ''}`
    : (typeof composeSensoryOpening === 'function' ? composeSensoryOpening(m, state.weather || 'Céu aberto', parseInt(state.sceneTimeHour, 10)) : '');
  const clean = typeof sanitizeTtsText === 'function' ? sanitizeTtsText(raw) : raw;
  if (clean && typeof speakPtBr === 'function') {
    const nv = typeof getNarratorVoice === 'function' ? getNarratorVoice() : null;
    speakPtBr(clean, nv, 'calma', { silentToast: true });
    return true;
  }
  return false;
}

/** Voz do narrador, para a janela Opções. */
function narratorVoicePanelHtml() {
  const narrVoice = getNarratorVoice();
  return `
    <div class="space-y-1.5 text-xs">
      <h3 class="text-sm font-semibold text-amber-200">Voz de quem conta a história</h3>
      <div class="flex flex-wrap items-center gap-2">
        <select id="cfg-narrator-select" aria-label="Voz do narrador" class="flex-1 min-w-[180px] px-2.5 py-2 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
          ${PTBR_NARRATOR_PRESETS.map(p => `<option value="${p.id}" ${narrVoice.id === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}
        </select>
        <button type="button" id="btn-test-narrator" class="px-3 py-2 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 font-semibold whitespace-nowrap">Ouvir</button>
      </div>
    </div>`;
}

/**
 * @param {HTMLElement} root onde narratorVoicePanelHtml foi desenhado
 * @param {() => void} redraw
 */
function wireNarratorVoicePanel(root, redraw) {
  root.querySelector('#cfg-narrator-select').addEventListener('change', e => {
    const res = setNarratorVoice(e.target.value);
    showToast(res.msg, res.ok ? 'ok' : 'err');
    redraw();
  });
  root.querySelector('#btn-test-narrator').addEventListener('click', () => speakPtBr('O primeiro dia no cais.', getNarratorVoice(), 'seria'));
}

function renderVoiceAndRulesSection() {
  const usedCount = Object.keys(state.voiceAssignments || {}).length;
  const freeCount = VOICE_LIBRARY_PTBR.length - usedCount;
  const maleCount = VOICE_LIBRARY_PTBR.filter(v => v.gender === 'M').length;
  const femaleCount = VOICE_LIBRARY_PTBR.filter(v => v.gender === 'F').length;
  const flagshipCount = VOICE_LIBRARY_PTBR.filter(v => v.flagship).length;

  const charCandidates = [
    'Capitão',
    ...(state.crew || []).map(c => c.name),
    ...(state.npcs || []).map(n => n.name)
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);

  const filteredVoices = VOICE_LIBRARY_PTBR.filter(v => {
    const isArchived = (state.archivedVoiceIds || []).includes(v.id);
    const owner = state.voiceAssignments[v.id];
    if (voiceLibFilter === 'livres' && (owner || isArchived)) return false;
    if (voiceLibFilter === 'usadas' && !owner) return false;
    if (voiceLibFilter === 'flagship' && !v.flagship) return false;
    if (voiceLibFilter === 'arquivadas' && !isArchived) return false;
    if (voiceLibFilter === 'M' && v.gender !== 'M') return false;
    if (voiceLibFilter === 'F' && v.gender !== 'F') return false;
    if (voiceLibAgeFilter !== 'todas' && v.ageRange !== voiceLibAgeFilter) return false;
    if (voiceLibQuery) {
      const q = normalizeVoiceText(voiceLibQuery);
      const hay = normalizeVoiceText(`${v.name} ${v.engine} ${v.style} ${v.ageLabel || ''} ${(v.personalityTags || []).join(' ')} ${owner || ''}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(filteredVoices.length / perPage));
  if (voiceLibPage > totalPages) voiceLibPage = totalPages;
  const pageItems = filteredVoices.slice((voiceLibPage - 1) * perPage, voiceLibPage * perPage);

  return `
    <div class="card p-4 space-y-4 border-amber-500/35">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="space-y-1">
          <h2 class="font-display text-base font-bold text-amber-200">Vozes</h2>
          <p class="text-[11px] text-slate-400">Quem fala com qual voz. ${usedCount} já têm dono.</p>
        </div>
        <div class="text-[11px] text-slate-300">
          <span id="tts-engine-label">${esc(voiceReadyLabel())}</span>
        </div>
      </div>

      <div class="text-xs">
        <div class="gm-only p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2">
          <div class="font-bold text-amber-200">Prioridade da Tripulação</div>
          <div class="text-[11px] text-slate-400">Capitão prioriza <strong>Jhon</strong> · Tripulante chave prioriza <strong>Hiro</strong> · Demais personagens são pareados pela ficha.</div>
          <div class="flex flex-wrap gap-2">
            <button id="btn-test-jhon" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100 font-semibold whitespace-nowrap">Ouvir Jhon (Capitão)</button>
            <button id="btn-test-hiro" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100 font-semibold whitespace-nowrap">Ouvir Hiro</button>
            <button id="btn-recast-all" class="px-3 py-1.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200 font-semibold whitespace-nowrap">Recalcular fichas</button>
          </div>
        </div>
      </div>

      <div class="gm-only"><div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-y border-slate-800 py-3">
        <div><div class="font-bold text-slate-100 tabular-nums">${VOICE_LIBRARY_PTBR.length.toLocaleString('pt-BR')}</div><div class="text-[11px] text-slate-400">vozes pt-BR únicas</div></div>
        <div><div class="font-bold text-slate-100 tabular-nums">${maleCount} M · ${femaleCount} F</div><div class="text-[11px] text-slate-400">gêneros balanceados</div></div>
        <div><div class="font-bold text-slate-100 tabular-nums">${flagshipCount} destaque</div><div class="text-[11px] text-slate-400">Jhon, Hiro, Kokoro, Piper</div></div>
        <div><div class="font-bold text-amber-200 tabular-nums">${ADVENTURE_RULES_33.length} regras</div><div class="text-[11px] text-slate-400">trava anti-duplicação ativa</div></div>
      </div></div>

      <div class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-xs font-bold text-amber-200">Todas as vozes (${filteredVoices.length.toLocaleString('pt-BR')} exibidas)</h3>
          <div class="flex flex-wrap items-center gap-2">
            <select id="voice-age-filter" aria-label="Faixa de idade da voz" class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
              <option value="todas" ${voiceLibAgeFilter === 'todas' ? 'selected' : ''}>Todas as idades</option>
              <option value="adolescente" ${voiceLibAgeFilter === 'adolescente' ? 'selected' : ''}>Adolescente (14–18)</option>
              <option value="jovem" ${voiceLibAgeFilter === 'jovem' ? 'selected' : ''}>Jovem (19–27)</option>
              <option value="adulto" ${voiceLibAgeFilter === 'adulto' ? 'selected' : ''}>Adulto (28–42)</option>
              <option value="maduro" ${voiceLibAgeFilter === 'maduro' ? 'selected' : ''}>Maduro (43–59)</option>
              <option value="anciao" ${voiceLibAgeFilter === 'anciao' ? 'selected' : ''}>Ancião (60+)</option>
            </select>
            <select id="voice-target-char" aria-label="Personagem que recebe a voz" class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
              ${charCandidates.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${[
            ['todas','Todas'],['flagship','Destaques'],['livres','Livres'],['usadas','Vinculadas'],
            ['M','Masculinas'],['F','Femininas'],['arquivadas','Arquivadas']
          ].map(([k,lbl]) => `<button data-vfilter="${k}" class="vfilter-btn px-3 py-1.5 rounded-md text-[11px] font-medium border ${voiceLibFilter === k ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${lbl}</button>`).join('')}
        </div>
        <input id="voice-lib-search" type="text" value="${esc(voiceLibQuery)}" aria-label="Buscar por nome, personalidade, motor ou dono (ex.: Jhon, Hiro, calma, grave)" placeholder="Buscar por nome, personalidade, motor ou dono (ex.: Jhon, Hiro, calma, grave)..." class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">
        <div class="grid sm:grid-cols-2 gap-2.5 text-xs">
          ${pageItems.map(v => {
            const owner = state.voiceAssignments[v.id];
            const isArchived = (state.archivedVoiceIds || []).includes(v.id);
            return `
            <div class="p-3 rounded-lg bg-slate-900 border ${owner ? 'border-amber-500/40' : 'border-slate-800'} space-y-1.5">
              <div class="flex flex-wrap items-baseline justify-between gap-2">
                <strong class="text-slate-100">${esc(v.name)}</strong>
                <span class="text-[11px] text-slate-400">${esc(v.engine)}</span>
              </div>
              <div class="text-[11px] text-slate-300">
                ${v.gender === 'F' ? 'Feminina' : 'Masculina'} · ${esc(v.ageLabel || v.ageRange)} · ${owner ? 'Vinculada a ' + esc(owner) : 'Livre'}${isArchived ? ' · Arquivada' : ''}
              </div>
              <div class="text-[11px] text-slate-400">${esc(v.style)} · tom ${v.pitch} · ritmo ${v.rate}</div>
              <div class="flex flex-wrap gap-2 pt-1">
                <button data-vplay="${v.id}" class="vplay-btn px-3 py-1 rounded bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-semibold">Ouvir</button>
                <button data-vassign="${v.id}" class="vassign-btn px-3 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold">Vincular</button>
                <button data-varch="${v.id}" class="varch-btn px-3 py-1 rounded bg-slate-950 border border-slate-700 text-slate-400 text-[11px]">${isArchived ? 'Desarquivar' : 'Arquivar'}</button>
              </div>
            </div>`;
          }).join('')}
        </div>
        <div class="flex items-center justify-between text-[11px] text-slate-400 pt-1">
          <button id="vpage-prev" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40" ${voiceLibPage <= 1 ? 'disabled' : ''}>Anterior</button>
          <span class="tabular-nums">Página ${voiceLibPage} de ${totalPages} · ${filteredVoices.length.toLocaleString('pt-BR')} vozes</span>
          <button id="vpage-next" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40" ${voiceLibPage >= totalPages ? 'disabled' : ''}>Próxima</button>
        </div>
      </div>

      <details class="rounded-xl bg-slate-950/90 border border-slate-800 p-3" open>
        <summary class="cursor-pointer text-xs font-bold text-rose-300">Trocas de voz (${(state.voiceRecastLog || []).length})</summary>
        <div class="mt-2 space-y-1 max-h-32 overflow-y-auto scroll-thin text-[11px]" tabindex="0" role="region" aria-label="Histórico de vozes">
          ${(state.voiceRecastLog || []).length ? state.voiceRecastLog.map(l => `<div class="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300">${esc(l.msg)} · <span class="text-slate-500">${esc(l.ts)}</span></div>`).join('') : '<div class="text-slate-400">Nenhuma alteração manual registrada ainda.</div>'}
        </div>
      </details>

      <details class="gm-only rounded-xl bg-slate-950/90 border border-slate-800 p-3">
        <summary class="cursor-pointer text-xs font-bold text-amber-200">Regras e Travas da Aventura (${ADVENTURE_RULES_33.length})</summary>
        <div class="mt-2 grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-96 overflow-y-auto scroll-thin text-xs" tabindex="0" role="region" aria-label="Regras da aventura">
          ${ADVENTURE_RULES_33.map(r => `
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <div class="flex items-start justify-between gap-2">
                <strong class="text-slate-100 leading-snug">${r.id}. ${esc(r.title)}</strong>
                <span class="text-[10px] text-amber-300 shrink-0">${esc(r.tag)}</span>
              </div>
              <div class="text-[10px] text-slate-400">${esc(r.where)}</div>
              <div class="text-[11px] text-slate-300 leading-relaxed">${esc(r.desc)}</div>
            </div>
          `).join('')}
        </div>
      </details>

      <details class="gm-only rounded-xl bg-slate-950/90 border border-slate-800 p-3">
        <summary class="cursor-pointer text-xs font-bold text-sky-200">Funções do Aplicativo (${APP_FUNCTIONS_9.length})</summary>
        <div class="mt-2 grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          ${APP_FUNCTIONS_9.map(fn => `
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <div class="flex justify-between gap-1"><strong class="text-slate-100">${esc(fn.name)}</strong><span class="text-[10px] text-emerald-300">${esc(fn.status)}</span></div>
              <div class="text-[10px] text-sky-300">${esc(fn.where)}</div>
              <div class="text-[11px] text-slate-400">${esc(fn.desc)}</div>
            </div>
          `).join('')}
        </div>
      </details>

      <details class="rounded-xl bg-slate-950/90 border border-slate-800 p-3" open>
        <summary class="cursor-pointer text-xs font-bold text-emerald-200">Configurações de Áudio PT-BR</summary>
        <div class="mt-2 grid sm:grid-cols-2 gap-2.5 text-xs">
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1 sm:col-span-2">
            <label class="font-bold text-slate-100">Frase de teste da biblioteca</label>
            <input id="cfg-test-phrase" aria-label="Frase de teste da voz" type="text" value="${esc(state.appConfig.testPhrase)}" class="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100">
          </div>
          <div class="gm-only"><div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div><strong class="text-slate-100">Motor WAV local (/api/tts)</strong><div class="text-[10px] text-slate-400">Síntese offline com filtros de timbre por personagem</div></div>
            <button id="cfg-toggle-local-tts" class="px-3 py-1 rounded text-[11px] font-bold border ${state.appConfig.useLocalNeuralServer !== false ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-950 border-slate-700 text-slate-300'}">${state.appConfig.useLocalNeuralServer !== false ? 'Ativo' : 'Navegador'}</button>
          </div></div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div><strong class="text-slate-100">Falas expressivas pt-BR</strong><div class="text-[10px] text-slate-400">Modulação automática por emoção da cena</div></div>
            <button id="cfg-toggle-exp" class="px-3 py-1 rounded text-[11px] font-bold border ${state.appConfig.expressivePtBrSpeech ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-950 border-slate-700 text-slate-300'}">${state.appConfig.expressivePtBrSpeech ? 'Sim' : 'Não'}</button>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div><strong class="text-slate-100">Trava anti-duplicação</strong><div class="text-[10px] text-slate-400">Uma voz exclusiva por personagem</div></div>
            <span class="text-[11px] font-bold text-emerald-300">Ligada</span>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div><strong class="text-slate-100">Baixar amostra externa ao ouvir</strong><div class="text-[10px] text-slate-400">Banco de vozes externas</div></div>
            <button id="cfg-toggle-dl" class="px-3 py-1 rounded text-[11px] font-bold border ${state.appConfig.downloadExternalSample ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-950 border-slate-700 text-slate-300'}">${state.appConfig.downloadExternalSample ? 'Sim' : 'Não'}</button>
          </div>
        </div>
      </details>
    </div>
  `;
}

function wireVoiceAndRulesEvents(el) {
  if (!ttsServerStatus.checked) checkLocalTtsStatus();
  el.querySelectorAll('.vfilter-btn').forEach(b => b.addEventListener('click', () => {
    voiceLibFilter = b.dataset.vfilter; voiceLibPage = 1; renderBanco();
  }));
  const ageSel = el.querySelector('#voice-age-filter');
  if (ageSel) ageSel.addEventListener('change', e => { voiceLibAgeFilter = e.target.value; voiceLibPage = 1; renderBanco(); });
  const searchEl = el.querySelector('#voice-lib-search');
  if (searchEl) searchEl.addEventListener('input', e => {
    voiceLibQuery = e.target.value;
    voiceLibPage = 1;
    renderBanco();
  });
  const prevBtn = el.querySelector('#vpage-prev');
  if (prevBtn) prevBtn.addEventListener('click', () => { if (voiceLibPage > 1) { voiceLibPage--; renderBanco(); } });
  const nextBtn = el.querySelector('#vpage-next');
  if (nextBtn) nextBtn.addEventListener('click', () => { voiceLibPage++; renderBanco(); });
  el.querySelectorAll('.vplay-btn').forEach(b => b.addEventListener('click', () => {
    const v = VOICE_LIBRARY_PTBR.find(x => x.id === b.dataset.vplay);
    if (v) speakPtBr(state.appConfig.testPhrase, v, 'alegre');
  }));
  el.querySelectorAll('.vassign-btn').forEach(b => b.addEventListener('click', () => {
    const sel = el.querySelector('#voice-target-char');
    const res = assignVoiceToCharacter(b.dataset.vassign, sel ? sel.value : 'Capitão', 'Vínculo manual no Estúdio de Vozes', true);
    showToast(res.msg, res.ok ? 'ok' : 'err');
    renderBanco();
  }));
  el.querySelectorAll('.varch-btn').forEach(b => b.addEventListener('click', () => {
    const vid = b.dataset.varch;
    const idx = state.archivedVoiceIds.indexOf(vid);
    if (idx === -1) state.archivedVoiceIds.push(vid); else state.archivedVoiceIds.splice(idx, 1);
    saveState(); renderBanco();
  }));
  const btnJhon = el.querySelector('#btn-test-jhon');
  if (btnJhon) btnJhon.addEventListener('click', () => {
    const v = VOICE_LIBRARY_PTBR.find(x => x.id === 'jhon-capitao');
    if (v) speakPtBr('Eu sou o capitão ' + ((state.meta && state.meta.captainName) || '') + '. Bora zarpar para o horizonte!', v, 'confiante');
  });
  const btnHiro = el.querySelector('#btn-test-hiro');
  if (btnHiro) btnHiro.addEventListener('click', () => {
    const v = VOICE_LIBRARY_PTBR.find(x => x.id === 'kit-hiro');
    if (v) speakPtBr('Mantenha a guarda firme. Minha lâmina cuida da dianteira.', v, 'seria');
  });
  const btnRecast = el.querySelector('#btn-recast-all');
  if (btnRecast) btnRecast.addEventListener('click', () => {
    ensureVoicePriorityCasting(true);
    saveState();
    showToast('Vozes recalculadas pelas fichas (Narrador masculino · Jhon Capitão · Hiro tripulação).', 'ok');
    renderBanco();
  });
  const phraseEl = el.querySelector('#cfg-test-phrase');
  if (phraseEl) phraseEl.addEventListener('change', e => { state.appConfig.testPhrase = e.target.value; saveState(); showToast('Frase de teste salva!', 'ok'); });
  const localTtsBtn = el.querySelector('#cfg-toggle-local-tts');
  if (localTtsBtn) localTtsBtn.addEventListener('click', () => { state.appConfig.useLocalNeuralServer = state.appConfig.useLocalNeuralServer === false; saveState(); renderBanco(); });
  const dlBtn = el.querySelector('#cfg-toggle-dl');
  if (dlBtn) dlBtn.addEventListener('click', () => { state.appConfig.downloadExternalSample = !state.appConfig.downloadExternalSample; saveState(); renderBanco(); });
  const expBtn = el.querySelector('#cfg-toggle-exp');
  if (expBtn) expBtn.addEventListener('click', () => { state.appConfig.expressivePtBrSpeech = !state.appConfig.expressivePtBrSpeech; saveState(); renderBanco(); });
}
