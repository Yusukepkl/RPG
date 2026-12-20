#!/usr/bin/env node
// Pacote V da auditoria: mundo vivo (UVP_LIVING_WORLD no módulo 11, regras e funções puras no 02).
// Etapa 1, clima e mar: frentes de tempo por região, determinísticas pela semente; a parte de tempo
// ruim de cada região bate com o risco de clima da viagem; os campos antigos de clima são leituras;
// a viagem anda e desgasta conforme o tempo do dia; Navegador e Vigia aliviam; o ciclone fecha porto
// e vira desastre natural; a previsão depende do Navegador.
// Roda em VM Node, sem servidor. Uso: node scripts/test-pacote-v.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
const SEED = 'teste-pacote-v';

function boot() {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros: ' + JSON.stringify(r.runtimeErrors));
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(code, sb)) ?? 'null');

/** Cria uma campanha com semente fixa (classe e afinidade simples, sem fruta). */
function campaign(sb, extra) {
  const input = Object.assign({ name: 'Capitã Vento', age: 24, description: 'Arpoadora.', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki', seed: SEED }, extra || {});
  const st = run(sb, `(() => { const cc = window.UVP_CHARACTER_CREATION; const draw = cc.drawFruitOptions(() => 0.3); const r = cc.startCampaign(${JSON.stringify(input)}, draw); return { ok: r && r.ok, msg: r && r.msg }; })()`);
  assert.equal(st.ok, true, 'campanha criada: ' + st.msg);
}

/** Primeiro dia (a partir de `from`) em que a frente de `kind` começa na região, pela semente. */
function findFrontStart(sb, region, kind, from = 2, seed = SEED) {
  return run(sb, `(() => { for (let d = ${from}; d < 6000; d++) { const f = weatherFrontAt(${JSON.stringify(region)}, d, ${JSON.stringify(seed)}); if (f.kind === ${JSON.stringify(kind)} && f.sinceDay === d) return f; } return null; })()`);
}

/** Põe o relógio num dia (só teste: o relógio único é state.enginesV6.worldSim.day). */
function setDay(sb, day) { run(sb, `state.enginesV6.worldSim.day = ${day}; state.enginesV6.worldSim.minute = 600; true`); }

const results = [];
function t(id, name, fn) {
  try {
    fn();
    results.push({ id, ok: true });
    console.log(`PASS [${id}] ${name}`);
  } catch (err) {
    results.push({ id, ok: false });
    console.error(`FAIL [${id}] ${name}\n  ${err && err.stack ? err.stack : err}`);
  }
}

const SB = boot();

// ---------------------------------------------------------------------------
// V1. Clima e mar
// ---------------------------------------------------------------------------
t('V1-01', 'Frentes são função pura da semente: mesma semente, mesmo tempo; frentes contíguas e duração da região', () => {
  const r = run(SB, `(() => {
    const regions = REGION_DIFFICULTY.order;
    const out = { sameSeed: true, contiguous: true, durationOk: true, extremeRepeat: false, cycloneLong: false, differs: false };
    regions.forEach(region => {
      const reg = WEATHER_TUNING.regions[region];
      let prev = null;
      for (let d = 1; d <= 400; d++) {
        const a = weatherFrontAt(region, d, 'semente-a');
        const b = weatherFrontAt(region, d, 'semente-a');
        if (JSON.stringify(a) !== JSON.stringify(b)) out.sameSeed = false;
        if (weatherFrontAt(region, d, 'semente-b').kind !== a.kind) out.differs = true;
        if (a.sinceDay > d || a.untilDay < d) out.contiguous = false;
        if (a.sinceDay === d) {
          const len = a.untilDay - a.sinceDay + 1;
          if (len < 1 || len > reg.days[1]) out.durationOk = false;
          if (WEATHER_KINDS[a.kind].closesPort && len > WEATHER_TUNING.extremeMaxDays) out.cycloneLong = true;
          if (prev && prev.kind === a.kind && WEATHER_TUNING.noRepeat.includes(a.kind)) out.extremeRepeat = true;
          if (prev && prev.untilDay + 1 !== a.sinceDay) out.contiguous = false;
          prev = a;
        }
      }
    });
    return out;
  })()`);
  assert.deepEqual(r, { sameSeed: true, contiguous: true, durationOk: true, extremeRepeat: false, cycloneLong: false, differs: true });
});

t('V1-02', 'A parte de tempo ruim de cada região é o risco de clima da viagem (VOYAGE_TUNING), e os dias confirmam', () => {
  const rows = run(SB, `REGION_DIFFICULTY.order.map(region => {
    let bad = 0; const N = 4000;
    for (let d = 1; d <= N; d++) if (WEATHER_KINDS[weatherFrontAt(region, d, 'freq').kind].bad) bad++;
    return { region, weights: regionBadWeatherPct(region), voyage: VOYAGE_TUNING.regions[region].weatherRiskPct, days: Math.round(bad / N * 100) };
  })`);
  rows.forEach(r => {
    assert.equal(r.weights, r.voyage, r.region + ': pesos x viagem');
    assert.ok(Math.abs(r.days - r.voyage) <= 7, r.region + ': dias ruins ' + r.days + '% x ' + r.voyage + '%');
  });
});

t('V1-03', 'Perigo por região: East Blue calmo, Grand Line perigosa, Novo Mundo extremo; ciclone só na Grand Line e no Novo Mundo', () => {
  const r = run(SB, `(() => {
    const score = { Baixo: 0, Moderado: 1, Elevado: 2, Extremo: 3 };
    const avg = (region) => { let s = 0; for (let d = 1; d <= 3000; d++) s += score[WEATHER_KINDS[weatherFrontAt(region, d, 'perigo').kind].hazard]; return s / 3000; };
    const cyclone = REGION_DIFFICULTY.order.filter(region => (WEATHER_TUNING.regions[region].weights.ciclone || 0) > 0);
    return { eb: avg('East Blue'), gl: avg('Grand Line'), nm: avg('Novo Mundo'), cyclone };
  })()`);
  assert.ok(r.eb < r.gl && r.gl < r.nm, JSON.stringify(r));
  assert.deepEqual(r.cyclone, ['Grand Line', 'Novo Mundo']);
});

t('V1-04', 'Os campos antigos de clima são leituras da frente do dia: iguais entre si, mudam com a hora e ignoram escrita', () => {
  const sb = boot();
  campaign(sb);
  const r = run(sb, `(() => {
    const view = weatherViewFor(state);
    const same = state.weather === view.text && state.meta.weather === view.text && state.survivalState.weather === view.text;
    state.weather = 'Tempestade inventada'; state.meta.weather = 'x'; state.survivalState.weather = 'y'; state.survivalState.stormRisk = 99;
    const ignored = state.weather === view.text && state.survivalState.stormRisk === view.stormRisk;
    const morning = state.weather;
    state.enginesV6.worldSim.minute = 1300;
    const night = state.weather;
    const k = WEATHER_KINDS[view.kind];
    const route = state.routeWeather;
    const ocean = state.sys5Engines.oceanWeather;
    const report = UVP_SLICES.report(state).filter(x => x.slice === 'clima');
    return {
      same, ignored, morning, night, nightText: k.scene.noite,
      routeSeas: route.map(x => x.sea), routeOk: route.every(x => x.weather === WEATHER_KINDS[weatherFrontAt(x.sea, state.worldDay, state.meta.campaignSeed).kind].label),
      oceanOk: ocean.barometricHpa === k.hpa && ocean.hazardLevel === k.hazard,
      metaSea: state.meta.sea, islandSea: state.currentIsland.sea, seaCondition: state.meta.seaCondition,
      mirrorsActive: report.length === 6 && report.every(x => x.active)
    };
  })()`);
  assert.equal(r.same, true);
  assert.equal(r.ignored, true);
  assert.equal(r.night, r.nightText, 'à noite o céu é o texto da noite');
  assert.deepEqual(r.routeSeas, ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo']);
  assert.equal(r.routeOk, true);
  assert.equal(r.oceanOk, true);
  assert.equal(r.metaSea, r.islandSea, 'meta.sea é o nome do mar');
  assert.match(r.seaCondition, /^Maré (cheia|baixa|vazando|enchendo), /);
  assert.equal(r.mirrorsActive, true);
});

t('V1-05', 'A cena e o pulso não trocam o tempo (nada de sorteio pelo número da cena)', () => {
  const sb = boot();
  campaign(sb);
  const r = run(sb, `(() => {
    const before = weatherViewFor(state).kind;
    const opt = state.currentScene.options[0];
    advanceScene(opt.label, opt.outcome || 'ok', opt.meta || {});
    const sameDay = state.worldDay;
    const after = weatherViewFor(state);
    return { sameKind: after.kind === weatherFrontAt(after.region, sameDay, state.meta.campaignSeed).kind, text: state.weather === after.text, before };
  })()`);
  assert.equal(r.sameKind, true);
  assert.equal(r.text, true);
});

/** Monta uma viagem no East Blue num dia com a frente pedida e roda um dia de mar. */
function seaDayWith(kind, crew) {
  const sb = boot();
  campaign(sb);
  const f = findFrontStart(sb, 'East Blue', kind);
  assert.ok(f, 'achou ' + kind + ' no East Blue');
  setDay(sb, f.sinceDay);
  if (crew) run(sb, `state.crew.push(${JSON.stringify(crew)}); true`);
  return { sb, out: run(sb, `(() => {
    const dest = UVP_VOYAGE_ENGINE.suggestDestinations(4).find(d => d.sea === 'East Blue');
    const st = UVP_VOYAGE_ENGINE.startVoyage(null, dest.code, false);
    if (!st.ok) return { st };
    const vg = state.enginesV6.voyage.active;
    const total = vg.totalDays;
    const hull0 = state.enginesV6.craft.wear.hull;
    const rig0 = state.enginesV6.craft.wear.rigging;
    const fat0 = state.enginesV6.voyage.crewFatigue;
    const cm = UVP_CREW_ENGINE.getCrewModifiers();
    const fx = weatherSeaEffect(${JSON.stringify(kind)}, cm);
    const r = UVP_VOYAGE_ENGINE.advanceVoyageDay();
    const now = state.enginesV6.voyage.active;
    return { st: { ok: true }, total, left: now ? now.daysRemaining : 0, hullLost: hull0 - state.enginesV6.craft.wear.hull, rigLost: rig0 - state.enginesV6.craft.wear.rigging,
      fatigueGain: state.enginesV6.voyage.crewFatigue - fat0, fx, msg: r.msg, incidents: now ? now.incidents : [], wearMult: cm.incidentWearMult };
  })()`) };
}

t('V1-06', 'Tempestade no trecho: o dia de mar rende meio dia, desgasta casco e velame e cansa a tripulação', () => {
  const { out } = seaDayWith('tempestade');
  assert.equal(out.st.ok, true);
  assert.equal(out.fx.speed, 0.5);
  assert.equal(out.left, Number((out.total - 0.5).toFixed(2)));
  assert.ok(out.hullLost >= 4, 'casco perdeu ' + out.hullLost);
  assert.ok(out.rigLost >= 3, 'velame perdeu ' + out.rigLost);
  assert.ok(out.fatigueGain >= 6 + 8, 'fadiga +' + out.fatigueGain);
  assert.match(out.msg, /Tempestade/);
});


t('V1-07', 'Brisa firme rende mais que um dia; calmaria rende meio', () => {
  const b = seaDayWith('brisa').out;
  const expectBrisa = Number((b.total - 1.2).toFixed(2));
  assert.equal(b.left, expectBrisa < 0.05 ? 0 : expectBrisa);
  assert.equal(b.hullLost, 0);
  const c = seaDayWith('calmaria').out;
  assert.equal(c.left, Number((c.total - 0.5).toFixed(2)));
});

t('V1-08', 'Navegador a bordo corta a parte ruim do tempo (rende mais e desgasta menos na tempestade)', () => {
  const nav = { id: 'CREW-NAV', name: 'Ilo Rumo', role: 'Navegador', crewClass: 'Navegador/Meteorologista', classId: 'navegador', subclass: 'Meteorologista', alive: true, loyalty: 70, age: 30 };
  const plain = seaDayWith('tempestade').out;
  const withNav = seaDayWith('tempestade', nav).out;
  assert.ok(withNav.fx.speed > plain.fx.speed, `rende ${withNav.fx.speed} > ${plain.fx.speed}`);
  assert.ok(withNav.fx.hullWear < plain.fx.hullWear, `casco ${withNav.fx.hullWear} < ${plain.fx.hullWear}`);
  assert.ok(withNav.hullLost < plain.hullLost);
});

t('V1-09', 'Ciclone: vira desastre natural no dia em que chega (registro, manchete) e fecha o porto da região', () => {
  const sb = boot();
  campaign(sb);
  const f = findFrontStart(sb, 'Grand Line', 'ciclone');
  assert.ok(f, 'há ciclone na Grand Line');
  setDay(sb, f.sinceDay - 1);
  const r = run(sb, `(() => {
    const res = UVP_WORLD_SIM.advanceDays(1, 'teste ciclone');
    const dis = (state.naturalDisasters || [])[0];
    const head = state.enginesV6.worldSim.headlines.find(h => /Ciclone/.test(h.text));
    const gl = ALL_ISLANDS.filter(i => regionOfPlace(i) === 'Grand Line' && !i.rumorOnly);
    state.enginesV6.arc1.status = 'concluido';
    state.islandCode = gl[0].code;
    const closed = UVP_VOYAGE_ENGINE.startVoyage(null, gl[1].code, false);
    return { ok: res.ok, day: state.worldDay, dis, head: head && head.text, closed: { ok: closed.ok, code: closed.code, msg: closed.msg }, portClosed: UVP_LIVING_WORLD.portClosedIn('Grand Line') };
  })()`);
  assert.equal(r.ok, true);
  assert.equal(r.day, f.sinceDay);
  assert.equal(r.dis.region, 'Grand Line');
  assert.equal(r.dis.kind, 'ciclone');
  assert.ok(r.head, 'manchete do ciclone');
  assert.equal(r.portClosed, true);
  assert.equal(r.closed.ok, false);
  assert.equal(r.closed.code, 'PORT_CLOSED');
});

t('V1-10', 'Previsão: sem Navegador só o dia de hoje ("incerto" adiante); com Navegador, as frentes de verdade', () => {
  const sb = boot();
  campaign(sb);
  const a = run(sb, `({ here: UVP_LIVING_WORLD.forecastHere(), f3: forecastWeather3Days() })`);
  assert.equal(a.here.navigator, false);
  assert.equal(a.here.days.length, 1);
  assert.ok(a.f3.every(x => x.forecast === 'Incerto'));
  run(sb, `state.crew.push({ id: 'CREW-NAV', name: 'Ilo Rumo', role: 'Navegador', crewClass: 'Navegador/Cartógrafo', classId: 'navegador', subclass: 'Cartógrafo', alive: true, loyalty: 70, age: 30 }); true`);
  const b = run(sb, `(() => { const w = weatherViewFor(state); return { here: UVP_LIVING_WORLD.forecastHere(), f3: forecastWeather3Days(), real: [1, 2, 3].map(i => WEATHER_KINDS[weatherFrontAt(w.region, state.worldDay + i, state.meta.campaignSeed).kind].label) }; })()`);
  assert.equal(b.here.navigator, true);
  assert.equal(b.here.days.length, 3);
  assert.deepEqual(b.f3.map(x => x.forecast), b.real);
});

t('V1-11', 'O pulso do mundo (04) e os motores sistêmicos (05) não escrevem clima; só o registro de desastre muda no dia do ciclone', () => {
  const sb = boot();
  campaign(sb);
  const r = run(sb, `(() => {
    const src = String(stepLivingWorldDay);
    const sys = String(UVP_SYSTEMIC_ENGINES.stepOnScene);
    const before = JSON.stringify(state.naturalDisasters || []);
    // dias sem frente extrema no mundo inteiro
    let quiet = null;
    for (let d = state.worldDay + 1; d < state.worldDay + 400 && !quiet; d++) {
      if (REGION_DIFFICULTY.order.every(rg => { const f = weatherFrontAt(rg, d, state.meta.campaignSeed); return !(WEATHER_KINDS[f.kind].closesPort && f.sinceDay === d); })) quiet = d;
    }
    state.enginesV6.worldSim.day = quiet - 1;
    UVP_WORLD_SIM.advanceDays(1, 'dia calmo');
    return { routeWeatherWrite: /routeWeather\\[|rw\\.weather\\s*=/.test(src), disasterModulo: /% 9 === 0/.test(src), oceanWrite: /oceanWeather\\.(barometricHpa|windKnots|hazardLevel)\\s*=/.test(sys), same: JSON.stringify(state.naturalDisasters || []) === before };
  })()`);
  assert.deepEqual(r, { routeWeatherWrite: false, disasterModulo: false, oceanWrite: false, same: true });
});

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} testes do Pacote V passaram.`);
if (failed.length) process.exit(1);
