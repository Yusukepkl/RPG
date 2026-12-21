#!/usr/bin/env node
// Pacote V da auditoria: mundo vivo (UVP_LIVING_WORLD no módulo 11, regras e funções puras no 02).
// Etapa 1, clima e mar: frentes de tempo por região, determinísticas pela semente; a parte de tempo
// ruim de cada região bate com o risco de clima da viagem; os campos antigos de clima são leituras;
// a viagem anda e desgasta conforme o tempo do dia; Navegador e Vigia aliviam; o ciclone fecha porto
// e vira desastre natural; a previsão depende do Navegador.
// Etapa 2, facções com agenda: fichas e relações, motor diário pela semente, manchete ou boato,
// teto regional, assentos só por marco, guarda de marco, bloqueio na viagem, força local, bandos 11.5,
// sabotagem e rosto caído, save e rollback, e o fim dos sorteios antigos de 04 e 09.
// Etapa 3, economia viva: preço puro por ilha (mar, tempo, bloqueio, choques e falta), compra que
// mexe no estoque, reposição pelos dias, ilha destruída, leituras antigas e save antigo.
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


// ---------------------------------------------------------------------------
// V2. Facções com agenda (faccoes-e-bandos.md, seções 11.5 a 15.4)
// ---------------------------------------------------------------------------

/** Avança o mundo `days` dias em blocos, juntando todos os movimentos (o registro guarda os últimos 120). */
function simulate(sb, days) {
  return run(sb, `(() => {
    const seen = new Map();
    const collect = () => (state.enginesV6.living.moves || []).forEach(m => seen.set(m.day + '|' + m.actor + '|' + m.tipo + '|' + (m.code || '') + '|' + m.texto, m));
    let left = ${days};
    while (left > 0) { const n = Math.min(10, left); const r = UVP_WORLD_SIM.advanceDays(n, 'simulação'); if (!r.ok) throw new Error('advanceDays: ' + (r.error || r.msg)); left -= n; collect(); }
    return Array.from(seen.values()).sort((a, b) => a.day - b.day || String(a.actor).localeCompare(String(b.actor)));
  })()`);
}

t('V2-01', 'Toda facção tem a ficha 1.1 (id, tipo, sede, presença, faixa, agenda) e relação com todas as outras', () => {
  const sb = boot();
  campaign(sb);
  const r = run(sb, `(() => {
    const bad = [];
    FACTION_SHEETS.forEach(f => {
      ['id', 'nome', 'tipo', 'sede', 'tradicao', 'faixaLocal', 'topo', 'metodos', 'agrada', 'ofende', 'racha', 'segredo'].forEach(k => { if (!f[k]) bad.push(f.id + ': sem ' + k); });
      if (!f.presenca.length) bad.push(f.id + ': sem presença');
      f.presenca.forEach(rg => { if (!REGION_DIFFICULTY.regions[rg]) bad.push(f.id + ': região ' + rg); });
      if (!CULTURES.includes(f.tradicao)) bad.push(f.id + ': tradição fora das 12 ' + f.tradicao);
      if (!FACTION_TUNING.ritmo[f.ritmo]) bad.push(f.id + ': ritmo ' + f.ritmo);
      if (!f.metas.length) bad.push(f.id + ': sem agenda');
      f.metas.forEach(m => m.passos.forEach(p => { if (!['PATRULHA','CARTAZ','BLOQUEIO','TOMADA','PACTO','RUPTURA','CACADA','LEILAO','RECRUTAMENTO','SABOTAGEM','PROPAGANDA','LEVANTE'].includes(p.tipo)) bad.push(f.id + ': passo ' + p.tipo); }));
    });
    const rels = [];
    FACTION_SHEETS.forEach((a, i) => FACTION_SHEETS.slice(i + 1).forEach(b => rels.push(UVP_LIVING_WORLD.relationBetween(a.id, b.id))));
    const types = new Set(); FACTION_SHEETS.forEach(f => f.metas.forEach(m => m.passos.forEach(p => types.add(p.tipo)))); CREW_AGENDA.forEach(p => types.add(p.tipo));
    return { bad, n: state.factions.length, ids: state.factions.map(f => f.id).join(','), sheetIds: FACTION_SHEETS.map(f => f.id).join(','), relOk: rels.every(x => FACTION_RELATION_LADDER.includes(x)), pairs: rels.length,
      types: Array.from(types).sort(), marMn: UVP_LIVING_WORLD.relationBetween('fac-mar', 'fac-mn'), revGov: UVP_LIVING_WORLD.relationBetween('fac-gov', 'fac-rev'), sym: UVP_LIVING_WORLD.relationBetween('fac-rev', 'fac-gov') };
  })()`);
  assert.deepEqual(r.bad, []);
  assert.equal(r.n, 13);
  assert.equal(r.ids, r.sheetIds);
  assert.equal(r.relOk, true);
  assert.equal(r.pairs, 78);
  assert.deepEqual(r.types, ['BLOQUEIO', 'CACADA', 'CARTAZ', 'LEILAO', 'LEVANTE', 'PACTO', 'PATRULHA', 'PROPAGANDA', 'RECRUTAMENTO', 'RUPTURA', 'SABOTAGEM', 'TOMADA']);
  assert.equal(r.marMn, 'guerra_fria');
  assert.equal(r.revGov, 'guerra_aberta');
  assert.equal(r.sym, 'guerra_aberta');
});

let V2_RUN_A = null;
t('V2-02', 'Mesma semente, 100 dias: a mesma lista de movimentos e de manchetes; outra semente, outra história', () => {
  const a = boot(); campaign(a); const ma = simulate(a, 100);
  const b = boot(); campaign(b); const mb = simulate(b, 100);
  const c = boot(); campaign(c, { seed: 'outra-semente' }); const mc = simulate(c, 100);
  V2_RUN_A = { sb: a, moves: ma };
  assert.ok(ma.length >= 60, 'movimentos em 100 dias: ' + ma.length);
  assert.deepEqual(ma, mb);
  const ha = run(a, 'state.morgansNews.map(n => n.day + "|" + n.headline)');
  const hb = run(b, 'state.morgansNews.map(n => n.day + "|" + n.headline)');
  assert.deepEqual(ha, hb);
  assert.notDeepEqual(ma.map(m => m.texto), mc.map(m => m.texto));
  const facActors = new Set(ma.filter(m => m.kind === 'faction').map(m => m.actor));
  assert.ok(facActors.size >= 10, 'facções que agiram: ' + facActors.size);
});

t('V2-03', 'Ninguém põe em cena rank acima da faixa da região (facções e bandos)', () => {
  const r = run(V2_RUN_A.sb, `(() => {
    const bad = [];
    FACTION_SHEETS.forEach(f => REGION_DIFFICULTY.order.forEach(rg => { const rk = factionRankIn(f, rg); if (RANK_TIERS.indexOf(rk) > RANK_TIERS.indexOf(REGION_DIFFICULTY.regions[rg].max)) bad.push(f.id + '@' + rg + '=' + rk); }));
    (state.otherCrews || []).concat(state.supernovaCrews || []).forEach(c => {
      const rg = Array.isArray(c.supernovas) ? (REGION_DIFFICULTY.regions[c.region] ? c.region : seaRouteRegions(c.sea)[0]) : c.sea;
      if (!REGION_DIFFICULTY.regions[rg]) { bad.push(c.id + ' sem região válida: ' + rg); return; }
      const rk = clampRankToRegion(Array.isArray(c.supernovas) ? (c.captainRank || 'C') : c.tier, rg);
      if (RANK_TIERS.indexOf(rk) > RANK_TIERS.indexOf(REGION_DIFFICULTY.regions[rg].max)) bad.push(c.id + '@' + rg);
      if (!Array.isArray(c.supernovas) && RANK_TIERS.indexOf(c.tier) > RANK_TIERS.indexOf(REGION_DIFFICULTY.regions[rg].max)) bad.push(c.id + ' tier ' + c.tier + '@' + rg);
    });
    return { bad, mn: factionRankIn(FACTION_SHEETS.find(f => f.id === 'fac-mn'), 'East Blue'), marEB: factionRankIn(FACTION_SHEETS.find(f => f.id === 'fac-mar'), 'East Blue'), marNM: factionRankIn(FACTION_SHEETS.find(f => f.id === 'fac-mar'), 'Novo Mundo') };
  })()`);
  assert.deepEqual(r.bad, []);
  assert.equal(r.mn, 'C');
  assert.equal(r.marEB, 'C');
  assert.equal(r.marNM, 'SSS');
});

t('V2-04', 'Todo movimento concluído vira manchete (público) ou boato (secreto), com atraso até o mar do capitão', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const out = { checked: 0, missing: [], secretPublic: [] };
    for (let i = 0; i < 40; i++) {
      const before = state.enginesV6.living.moves.length ? state.enginesV6.living.moves[0] : null;
      UVP_WORLD_SIM.advanceDays(1, 'um dia');
      const day = state.enginesV6.worldSim.day;
      const today = state.enginesV6.living.moves.filter(m => m.day === day);
      today.forEach(m => {
        out.checked++;
        const secret = FACTION_TUNING.secretMoves.includes(m.tipo);
        if (secret !== !m.publico) out.secretPublic.push(m.tipo);
        const inNews = (state.morgansNews || []).some(n => n.headline === m.texto) || (state.worldTimeline || []).some(t => t.title === m.texto);
        const inRumor = (state.rumors || []).some(x => x.trueVersion === m.texto && typeof x.deliveryDay === 'number' && x.deliveryDay >= day);
        if (m.publico ? !inNews : !inRumor) out.missing.push(m.tipo + ': ' + m.texto);
      });
    }
    return out;
  })()`);
  assert.ok(r.checked >= 20, 'movimentos conferidos: ' + r.checked);
  assert.deepEqual(r.secretPublic, []);
  assert.deepEqual(r.missing, []);
});

t('V2-05', 'Teto de 3 manchetes de facção por região numa janela de 7 dias', () => {
  const pub = V2_RUN_A.moves.filter(m => m.publico);
  const over = [];
  pub.forEach(m => {
    const n = pub.filter(x => x.regiao === m.regiao && x.day > m.day - 7 && x.day <= m.day).length;
    if (n > 3) over.push(m.regiao + ' dia ' + m.day + ': ' + n);
  });
  assert.deepEqual(over, []);
});

t('V2-06', 'Assentos só mudam por marco: o assento 2 dos Corsários fica vago no dia do marco 10, não antes', () => {
  const sb = boot(); campaign(sb);
  const sched = run(sb, 'UVP_LIVING_WORLD.strawHatSchedule()');
  const m10 = sched.find(m => m.n === 10);
  assert.ok(m10 && m10.day > 30, 'marco 10 no dia ' + (m10 && m10.day));
  const before = run(sb, `(() => { const snap = []; let d = state.enginesV6.worldSim.day; while (d < ${m10.day} - 1) { UVP_WORLD_SIM.advanceDays(Math.min(10, ${m10.day} - 1 - d), 'até o marco'); d = state.enginesV6.worldSim.day; snap.push(state.shichibukai.map(s => s.status).join(',') + '|' + state.yonkou.map(y => y.status).join(',')); } return { snap, seat2: state.shichibukai[1].status, done: state.enginesV6.living.strawHat.done }; })()`);
  assert.ok(before.snap.every(s => s === before.snap[0]), 'assentos parados até o marco 10');
  assert.equal(before.seat2, 'ativo');
  assert.equal(before.done, 9);
  const after = run(sb, `(() => { UVP_WORLD_SIM.advanceDays(1, 'dia do marco'); return { day: state.enginesV6.worldSim.day, seat2: state.shichibukai[1].status, prev: state.shichibukai[1].prevHolder, done: state.enginesV6.living.strawHat.done, news: state.morgansNews.some(n => /assento 2 dos Corsários/.test(n.headline)) }; })()`);
  assert.equal(after.day, m10.day);
  assert.equal(after.seat2, 'vago');
  assert.equal(after.prev, 'Crocodile');
  assert.equal(after.done, 10);
  assert.equal(after.news, true);
  const src = run(sb, 'String(stepLivingWorldDay)');
  assert.doesNotMatch(src, /shichibukai|state\.yonkou|state\.admirals/);
});

t('V2-07', 'Passo de agenda que bate com marco fixo (mesma ilha, ±3 dias) vai para outra ilha', () => {
  const sb = V2_RUN_A.sb;
  const sched = run(sb, 'UVP_LIVING_WORLD.strawHatSchedule()');
  const hits = V2_RUN_A.moves.filter(m => m.code && sched.some(s => s.code === m.code && Math.abs(s.day - m.day) <= 3));
  assert.deepEqual(hits, []);
  const g = run(sb, `(() => { const m = UVP_LIVING_WORLD.strawHatSchedule().find(x => x.n > state.enginesV6.living.strawHat.done); return { code: m.code, guarded: UVP_LIVING_WORLD.milestoneGuardedIslands(m.day), far: UVP_LIVING_WORLD.milestoneGuardedIslands(m.day + 10) }; })()`);
  assert.ok(g.guarded.includes(g.code));
  assert.ok(!g.far.includes(g.code));
});

t('V2-08', 'Bloqueio alonga a viagem e aparece como leitura em advancedSystems (escrever não muda nada)', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const plan0 = UVP_VOYAGE_ENGINE.planVoyage(null, 'LOC-012');
    const day = state.enginesV6.worldSim.day;
    state.enginesV6.living.blockades.unshift({ id: 'blq-teste', fac: 'fac-mar', region: 'East Blue', fromDay: day, untilDay: day + 3 });
    const plan1 = UVP_VOYAGE_ENGINE.planVoyage(null, 'LOC-012');
    state.advancedSystems.tradeBlockades.blocked = 9;
    state.advancedSystems.cipherPol.heat = 5;
    return { d0: plan0.days, d1: plan1.days, extra: plan1.blockadeDays, list: plan1.blockades.map(b => b.region), blocked: state.advancedSystems.tradeBlockades.blocked, status: state.advancedSystems.tradeBlockades.status,
      cp: state.advancedSystems.cipherPol.heat === state.factions.find(f => f.id === 'fac-gov-cp').heat, report: UVP_SLICES.report().filter(x => x.slice === 'faccoes').every(x => x.active) };
  })()`);
  assert.equal(r.d1, r.d0 + 1);
  assert.equal(r.extra, 1);
  assert.deepEqual(r.list, ['East Blue']);
  assert.equal(r.blocked, 1);
  assert.match(r.status, /East Blue/);
  assert.equal(r.cp, true);
  assert.equal(r.report, true);
});

t('V2-09', 'Força local (10 × rank + raiz da gente) e dono inicial da ilha pela autoridade do atlas', () => {
  const r = run(SB, `(() => ({
    f1: factionLocalForce('C', 40), f2: factionLocalForce('SSS', 0), f3: factionLocalForce('E', 1),
    eb001: UVP_LIVING_WORLD.controllerOf('EB-001'), hp: UVP_LIVING_WORLD.controllerOf('HP-001').fac,
    nm: ALL_ISLANDS.filter(i => regionOfPlace(i) === 'Novo Mundo' && !/Marinha|alquimistas|Polícia|Guilda|clã|feiticeiros|Nobreza|refúgio/i.test(i.authority)).slice(0, 5).map(i => UVP_LIVING_WORLD.controllerOf(i.code)),
    weak: UVP_LIVING_WORLD.controllerOf(ALL_ISLANDS.find(i => /^Autoridade fraca/.test(i.authority) && regionOfPlace(i) === 'East Blue').code).fac
  }))()`);
  assert.equal(r.f1, 36);
  assert.equal(r.f2, 80);
  assert.equal(r.f3, 11);
  assert.equal(r.eb001.fac, 'fac-mar');
  assert.equal(r.eb001.name, 'Marinha');
  assert.equal(r.hp, 'fac-peixe');
  assert.ok(r.nm.length === 5 && r.nm.every(x => x.fac === 'fac-yonkou' && x.seat >= 1 && x.seat <= 4 && /\//.test(x.name)), JSON.stringify(r.nm));
  assert.equal(r.weak, 'local');
});

t('V2-10', 'PACTO sobe e RUPTURA desce um degrau; relação muda só por passo ou marco', () => {
  const r = run(SB, `(() => ({
    up: factionRelationStep('guerra_fria', 1), down: factionRelationStep('tregua', -1), top: factionRelationStep('alianca', 1), bottom: factionRelationStep('guerra_aberta', -1),
    start: factionRelationStart('fac-hun', 'fac-gov-cp'), def: factionRelationStart('fac-shino', 'fac-x')
  }))()`);
  assert.deepEqual(r, { up: 'rivalidade', down: 'rivalidade', top: 'alianca', bottom: 'guerra_aberta', start: 'rivalidade', def: 'tregua' });
  const changed = run(V2_RUN_A.sb, 'Object.keys(state.enginesV6.living.relations)');
  const causes = V2_RUN_A.moves.filter(m => m.tipo === 'PACTO' || m.tipo === 'RUPTURA').map(m => [m.actor, m.alvo].sort().join('|'));
  const ms = run(V2_RUN_A.sb, `(() => { const done = state.enginesV6.living.strawHat.done; return Object.entries(STRAW_HAT_TUNING.effects).filter(([n]) => Number(n) <= done).flatMap(([, es]) => es.filter(e => e.op === 'pact').map(e => [e.a, e.b].sort().join('|'))); })()`);
  changed.forEach(k => assert.ok(causes.includes(k) || ms.includes(k), 'relação ' + k + ' mudou sem passo nem marco'));
});

t('V2-11', 'Outras tripulações com os ajustes da seção 11.5, também em save antigo', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const fresh = state.otherCrews.map(c => c.id + '|' + c.captain + '|' + c.sea + '|' + c.tier);
    // Save antigo: lista velha, sem a marca de revisão dos bandos.
    state.otherCrews = [
      { id: 'oc-1', name: 'Piratas do Ruivo (real)', captain: 'Shanks (rumor)', sea: 'Novo Mundo', tier: 'SSS', members: 11, bounty: 4000000000 },
      { id: 'oc-3', name: 'Touro Negro do Mar (mista)', captain: 'Yami Sukehiro (rumor)', sea: 'Grand Line', tier: 'S', members: 10 },
      { id: 'oc-4', name: 'Lâminas do Selo Verde (original)', captain: 'Renzo Kage (original)', sea: 'North Blue', culture: 'Shinobi (Naruto) + Pirataria', tier: 'B', members: 6 },
      { id: 'oc-5', name: 'Corsários da Névoa Maldita (mista)', captain: 'Capitã Vespera (original)', sea: 'East Blue', tier: 'A', power: 63, members: 7, bounty: 210000000 },
      { id: 'oc-6', name: 'Matilha de Ferro (mista)', captain: 'Logan / Wolverine (rumor)', sea: 'West Blue', tier: 'S', members: 5 }
    ];
    delete state.enginesV6.living.crewRev;
    UVP_ENGINES_V6.ensureState ? UVP_ENGINES_V6.ensureState() : UVP_LIVING_WORLD.ensure();
    return { fresh, ids: state.otherCrews.map(c => c.id), oc4: state.otherCrews.find(c => c.id === 'oc-4'), oc5: state.otherCrews.find(c => c.id === 'oc-5'), oc6: state.otherCrews.find(c => c.id === 'oc-6'), yonkou1: state.yonkou[0].name, yami: FACTION_SHEETS.find(f => f.id === 'fac-bc').rostos.includes('Yami Sukehiro') };
  })()`);
  assert.ok(!r.fresh.some(x => /^oc-1|^oc-3|Renzo|Logan/.test(x)), JSON.stringify(r.fresh));
  assert.deepEqual(r.ids, ['oc-4', 'oc-5', 'oc-6']);
  assert.ok(!/Renzo/.test(r.oc4.captain) && r.oc4.culture !== 'Shinobi (Naruto) + Pirataria');
  assert.equal(r.oc5.tier, 'C');
  assert.ok(r.oc5.bounty >= 10000000 && r.oc5.bounty <= 50000000);
  assert.ok(!/Logan|Wolverine/.test(r.oc6.captain) && !/Matilha/.test(r.oc6.name));
  assert.match(r.yonkou1, /Shanks/);
  assert.equal(r.yami, true);
});

t('V2-12', 'Sabotagem do jogador devolve 1 ou 2 casas; rosto que cai pausa a facção na região', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const f = state.factions.find(x => x.id === 'fac-mar');
    f.clock = 4; f.maxClock = 5;
    const small = UVP_LIVING_WORLD.sabotageFaction('fac-mar', 'pequena');
    const c1 = f.clock;
    const big = UVP_LIVING_WORLD.sabotageFaction('fac-mar', 'grande');
    const c2 = f.clock;
    const p = UVP_LIVING_WORLD.pauseForLeader('fac-mar', 'East Blue', 'O capitão da base caiu');
    const day = state.enginesV6.worldSim.day;
    return { small: small.ok, c1, big: big.ok, c2, until: p.untilDay - day, stored: state.enginesV6.living.pauses['fac-mar|East Blue'] === p.untilDay, last: f.lastAction };
  })()`);
  assert.equal(r.small, true);
  assert.equal(r.c1, 3);
  assert.equal(r.big, true);
  assert.equal(r.c2, 1);
  assert.ok(r.until >= 3 && r.until <= 7);
  assert.equal(r.stored, true);
  assert.match(r.last, /sucessor/);
});

t('V2-13', 'O estado das facções sobrevive a salvar e carregar e volta inteiro num rollback', () => {
  const sb = V2_RUN_A.sb;
  const r = run(sb, `(() => {
    saveState();
    const loaded = loadState();
    const same = JSON.stringify(loaded.enginesV6.living) === JSON.stringify(state.enginesV6.living)
      && JSON.stringify(loaded.factions) === JSON.stringify(state.factions)
      && JSON.stringify(loaded.shichibukai) === JSON.stringify(state.shichibukai);
    const before = JSON.stringify({ l: state.enginesV6.living, f: state.factions });
    const tx = UVP_TRANSACTION_ENGINE.run({ name: 'teste de rollback', engines: ['UVP_LIVING_WORLD'], execute: () => { UVP_LIVING_WORLD.sabotageFaction('fac-gov', 'grande'); state.enginesV6.living.relations['fac-gov|fac-rev'] = 'alianca'; throw new Error('falha proposital'); } });
    const after = JSON.stringify({ l: state.enginesV6.living, f: state.factions });
    return { same, rolled: tx.ok === false, restored: before === after };
  })()`);
  assert.deepEqual(r, { same: true, rolled: true, restored: true });
});

t('V2-14', 'Os sorteios antigos de facção saíram: 04 não gira relógio, assento nem duelo; 09 não sorteia evento nem dono de ilha', () => {
  const r = run(SB, `(() => {
    const s04 = String(stepLivingWorldDay);
    const clash = String(triggerCrewClash);
    const s09a = String(UVP_MEGA_UPGRADE.stepAutonomousWorld);
    const s09b = String(UVP_MEGA_UPGRADE.propagateWorldEvent);
    return {
      clockMod: /% 2 === 0\\) \\{\\s*f\\.clock/.test(s04), crewBounty: /c\\.bounty = \\(c\\.bounty \\|\\| 0\\) \\+ 10000000/.test(s04), seats: /slot\\.status = 'vago'/.test(s04),
      asMod: /as\\.cipherPol\\.heat =|as\\.tradeBlockades\\.blocked =/.test(s04), clashRand: /uvpRand|Math\\.random/.test(clash),
      autoEvent: /propagateWorldEvent\\(/.test(s09a), facHeat: /fac\\.heat =/.test(s09b), ctl: /controllingFaction =/.test(s09b)
    };
  })()`);
  assert.deepEqual(r, { clockMod: false, crewBounty: false, seats: false, asMod: false, clashRand: false, autoEvent: false, facHeat: false, ctl: false });
});

// ---------------------------------------------------------------------------
// V3. Economia viva (preço por ilha: mar, tempo, bloqueio, choques e falta)
// ---------------------------------------------------------------------------

/** Põe o navio numa ilha do atlas (só teste; o dono do local é state.islandCode). */
function moveTo(sb, code) { run(sb, `state.islandCode = ${JSON.stringify(code)}; true`); }

t('V3-01', 'O preço é função pura do estado: a conta aberta fecha no índice e cada mercadoria sai de base × condições × falta', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const a = islandMarketView(state), b = islandMarketView(state);
    const prod = a.parts.reduce((m, p) => m * p.mult, 1);
    const goodsOk = a.goods.every(g => g.price === Math.max(1, Math.round(ECONOMY_GOODS.find(x => x.key === g.key).base * a.conditionsMult * g.scarcity * g.shock)));
    return { same: JSON.stringify(a) === JSON.stringify(b), idx: a.effectiveMult, prod: Number(prod.toFixed(2)), goodsOk, n: a.goods.length, stored: a.stored };
  })()`);
  assert.equal(r.same, true);
  assert.equal(r.idx, r.prod);
  assert.equal(r.goodsOk, true);
  assert.equal(r.n, 6);
});

t('V3-02', 'Faixa do mar: o mesmo porto em equilíbrio custa mais na Grand Line e muito mais no Novo Mundo', () => {
  const r = run(SB, `(() => {
    const pick = (sea) => ALL_ISLANDS.find(i => i.sea === sea && !i.locId);
    const sea = (isl) => islandMarketView(state, isl.code).parts.find(p => p.label.startsWith('Mar')).mult;
    return { eb: sea(pick('East Blue')), gl: sea(pick('Grand Line')), nm: sea(pick('Novo Mundo')) };
  })()`);
  assert.ok(r.eb < r.gl && r.gl < r.nm, JSON.stringify(r));
  assert.equal(r.eb, 1);
});

t('V3-03', 'Comprar tira do estoque e sobe o preço no mesmo dia; o porto repõe pelos dias e o preço volta a cair', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    state.meta.berries = 500000; state.meta.supplies = 10;
    const p0 = UVP_ECON_ENGINE.priceOfGood('rations');
    const buy = UVP_ECON_ENGINE.buyProvisions(['supplies'], true);
    const m1 = UVP_ECON_ENGINE.market();
    const g1 = m1.goods.find(g => g.key === 'rations');
    const stock1 = g1.stock, p1 = g1.price, trend1 = g1.trend;
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    const g2 = UVP_ECON_ENGINE.market().goods.find(g => g.key === 'rations');
    UVP_WORLD_SIM.advanceDays(30, 'teste');
    const g3 = UVP_ECON_ENGINE.market().goods.find(g => g.key === 'rations');
    return { ok: buy.ok, cost: buy.cost, units: buy.quotes[0].units, p0, p1, trend1, stock1, eq: g1.eq, stock2: g2.stock, trend2: g2.trend, p2: g2.price, stock3: g3.stock, p3: g3.price };
  })()`);
  assert.equal(r.ok, true);
  assert.equal(r.cost, r.units * r.p0);
  assert.equal(r.stock1, r.eq - r.units);
  assert.ok(r.p1 > r.p0);
  assert.equal(r.trend1, 'subindo');
  assert.ok(r.stock2 > r.stock1);
  assert.equal(r.trend2, 'caindo');
  assert.equal(r.stock3, r.eq);
});

t('V3-04', 'Bloqueio na região: o preço leva +35% e o porto não repõe enquanto o bloqueio durar', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    state.meta.berries = 500000; state.meta.supplies = 10;
    UVP_ECON_ENGINE.buyProvisions(['supplies'], true);
    const day = state.enginesV6.worldSim.day;
    const region = islandMarketView(state).region;
    state.enginesV6.living.blockades.unshift({ id: 'blq-teste', fac: 'fac-mar', region, fromDay: day, untilDay: day + 3 });
    const m = islandMarketView(state);
    const s0 = m.goods.find(g => g.key === 'rations').stock;
    UVP_WORLD_SIM.advanceDays(3, 'teste');
    const s1 = islandMarketView(state).goods.find(g => g.key === 'rations').stock;
    UVP_WORLD_SIM.advanceDays(2, 'teste');
    const m2 = islandMarketView(state);
    return { part: (m.parts.find(p => p.label.startsWith('Bloqueio')) || {}).mult, blockade: m.blockade, s0, s1, s2: m2.goods.find(g => g.key === 'rations').stock, after: m2.blockade };
  })()`);
  assert.equal(r.part, 1.35);
  assert.equal(r.blockade, true);
  assert.equal(r.s1, r.s0, 'sem reposição no bloqueio');
  assert.equal(r.after, false);
  assert.ok(r.s2 > r.s1, 'reposição volta quando o bloqueio acaba');
});

t('V3-05', 'Tempestade na região encarece o frete e para a chegada de carga naquele dia', () => {
  const sb = boot(); campaign(sb);
  const f = findFrontStart(sb, 'Grand Line', 'tempestade', 3);
  assert.ok(f, 'há tempestade na Grand Line pela semente');
  const r = run(sb, `(() => {
    const isl = ALL_ISLANDS.find(i => i.sea === 'Grand Line' && !i.locId);
    state.islandCode = isl.code;
    state.meta.berries = 500000; state.meta.supplies = 10;
    state.enginesV6.worldSim.day = ${f.sinceDay - 1};
    UVP_ECON_ENGINE.buyProvisions(['supplies'], true);
    const s0 = islandMarketView(state).goods.find(g => g.key === 'rations').stock;
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    const m = islandMarketView(state);
    return { weather: m.weather, part: (m.parts.find(p => p.label.startsWith('Tempo')) || {}).mult, s0, s1: m.goods.find(g => g.key === 'rations').stock };
  })()`);
  assert.equal(r.weather, 'tempestade');
  assert.equal(r.part, 1.12);
  assert.equal(r.s1, r.s0);
});

t('V3-06', 'Evento numa ilha vira choque com prazo; luta gasta aço, pólvora e remédio; evento de região inteira não pesa numa ilha só', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const isl = islandMarketView(state);
    const steel0 = isl.goods.find(g => g.key === 'steel').stock;
    UVP_MEGA_UPGRADE.propagateWorldEvent({ island: isl.name, code: isl.code, kind: 'guerra', severity: 5, title: 'Batalha no cais de teste', skipDelayed: true });
    const m = UVP_ECON_ENGINE.market();
    const part = m.parts.find(p => p.label.startsWith('Luta'));
    const other = ALL_ISLANDS.find(i => i.sea === 'West Blue' && !i.locId);
    UVP_MEGA_UPGRADE.propagateWorldEvent({ island: other.name, regionWide: true, sea: 'West Blue', kind: 'faccao', severity: 6, title: 'Propaganda no West Blue', skipDelayed: true });
    const otherStored = Boolean(state.enginesV6.econ.islands[other.code]);
    UVP_WORLD_SIM.advanceDays(11, 'teste');
    const later = islandMarketView(state);
    return { mult: part && part.mult, war: m.war, steel0, steel1: m.goods.find(g => g.key === 'steel').stock, otherStored, gone: !later.parts.some(p => p.label.startsWith('Luta')) };
  })()`);
  assert.equal(r.mult, 1.1);
  assert.equal(r.war, true);
  assert.equal(r.steel1, Math.max(0, r.steel0 - 6));
  assert.equal(r.otherStored, false);
  assert.equal(r.gone, true);
});

t('V3-07', 'Ilha destruída: porto fechado, compra recusada, e o mar em volta encarece com os refugiados', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const here = islandMarketView(state);
    const victim = ALL_ISLANDS.find(i => i.sea === here.sea && i.code !== here.code && !i.locId);
    UVP_ECON_ENGINE.destroyPort(victim.code);
    state.islandCode = victim.code;
    state.meta.berries = 500000; state.meta.supplies = 10;
    const buy = UVP_ECON_ENGINE.buyProvisions(['supplies'], false);
    state.islandCode = here.code;
    const near = islandMarketView(state);
    return { buyOk: buy.ok, msg: buy.msg, refugee: (near.parts.find(p => p.label.startsWith('Refugiados')) || {}).mult };
  })()`);
  assert.equal(r.buyOk, false);
  assert.match(r.msg, /destruída/);
  assert.equal(r.refugee, 1.1);
});

t('V3-08', 'state.economy, portEcology e islandEconomyModifiers são leituras: escrever não muda nada; a cena e o pulso não mexem no preço', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const m = UVP_ECON_ENGINE.market();
    const eco = state.economy;
    state.economy = [{ item: 'x', price: 1, trend: 'raro' }];
    state.sys5Engines.portEcology.priceIndex = 9;
    state.islandEconomyModifiers = { X: 1 };
    const idx0 = state.sys5Engines.portEcology.priceIndex;
    UVP_SYSTEMIC_ENGINES.stepOnScene(12, 'Negociar no cais', {});
    const idx1 = state.sys5Engines.portEcology.priceIndex;
    return {
      same: JSON.stringify(eco) === JSON.stringify(m.goods.map(g => ({ item: g.item, price: g.price, trend: g.trend, stock: g.stock }))),
      ignored: state.economy[0].item !== 'x' && !('X' in state.islandEconomyModifiers),
      idx0, idx1, eff: m.effectiveMult, tariff: state.sys5Engines.portEcology.tariffPct === m.tariffPct,
      report: UVP_SLICES.report().filter(x => x.slice === 'economia').every(x => x.active),
      s04: /eco\\.price|ecoDelta/.test(String(stepLivingWorldDay)), s05: /priceIndex =/.test(String(UVP_SYSTEMIC_ENGINES.stepOnScene)),
      s09: /item\\.price =/.test(String(UVP_MEGA_UPGRADE.propagateWorldEvent)), drift: /detRand\\('econ/.test(String(UVP_ECON_ENGINE.stepDay))
    };
  })()`);
  assert.equal(r.same, true);
  assert.equal(r.ignored, true);
  assert.equal(r.idx0, r.eff);
  assert.equal(r.idx1, r.eff);
  assert.equal(r.tariff, true);
  assert.equal(r.report, true);
  assert.deepEqual([r.s04, r.s05, r.s09, r.drift], [false, false, false, false]);
});

t('V3-09', 'Save antigo: priceMod solto vira equilíbrio e choque; greve da forja ganha prazo', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const v = state.enginesV6;
    const rec = v.econ.islands['LOC-004'];
    delete rec.eq; delete rec.shocks; rec.priceMod = 1.25; rec.baseMult = 1.4;
    v.econ.strikeActiveEvt004 = true;
    delete v.econ.regionShocks; v.econ.rev = 1;
    UVP_ENGINES_V6.ensureState();
    const after = v.econ.islands['LOC-004'];
    return { eq: Boolean(after.eq), priceMod: 'priceMod' in after, baseMult: 'baseMult' in after, strike: (after.shocks || []).some(x => x.id === 'greve-evt004' && x.untilDay > v.worldSim.day), rev: v.econ.rev, rs: Array.isArray(v.econ.regionShocks) };
  })()`);
  assert.deepEqual(r, { eq: true, priceMod: false, baseMult: false, strike: true, rev: 2, rs: true });
});

t('V3-10', 'Mesma semente e mesmas compras: 60 dias dão a mesma economia; salvar e carregar guarda estoque e choques', () => {
  const play = () => {
    const sb = boot(); campaign(sb);
    return run(sb, `(() => {
      state.meta.berries = 900000;
      for (let i = 0; i < 6; i++) { state.meta.supplies = 20; UVP_ECON_ENGINE.buyProvisions(['supplies', 'water'], true); UVP_WORLD_SIM.advanceDays(10, 'teste'); }
      saveState();
      const loaded = loadState();
      return { econ: JSON.stringify(state.enginesV6.econ), saved: JSON.stringify(loaded.enginesV6.econ) === JSON.stringify(state.enginesV6.econ), market: JSON.stringify(UVP_ECON_ENGINE.market()) };
    })()`);
  };
  const a = play(), b = play();
  assert.equal(a.econ, b.econ);
  assert.equal(a.market, b.market);
  assert.equal(a.saved, true);
});

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} testes do Pacote V passaram.`);
if (failed.length) process.exit(1);
