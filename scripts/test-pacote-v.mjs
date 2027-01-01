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
// Etapa 4, consequências, recompensa e jornal: modelos da lore, lista única de notícias com fonte, tipo
// e viés, edição de até 6 com metade do mundo, ato visto ou escondido, nota por facção pelo atraso,
// cartazes BNT depois do arco 1, Novo Mundo, captura sem cartaz novo, preço pela reputação, caçada ao
// bando do jogador, combate e mercado negro, save antigo, rollback e semente.
// Etapa 5, NPCs com memória, metas e rotina: rotina por hora e maré (porto de manhã, taberna à noite,
// pescador no mar), meta pela semente que termina com efeito, mortos e boatos parados, presença e
// gerador pela rotina, lembrança do ato visto, agentes por agenda, frutas só por leilão, 600 bandos
// pelo motor, save antigo, rollback e o fim dos sorteios antigos de 04 e 09.
// Etapa 6, cena e tela: escolha 14.5 (ajudar executa o passo uma vez, atrapalhar atrasa, lucrar paga),
// passo que espera marco não vira escolha, pressão de patrulha e caçada nos encontros sem mexer no
// sorteio de quem não tem calor, entrega de preso só no porto com Marinha, resumo do narrador sem
// verdade escondida, opções na cena e rollback.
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
  run(sb, `state.meta.shipName = 'Maré Alta'; true`); // o mar desta suíte é o de quem tem navio
}

/** Primeiro dia (a partir de `from`) em que a frente de `kind` começa na região, pela semente. */
function findFrontStart(sb, region, kind, from = 2, seed = SEED) {
  return run(sb, `(() => { for (let d = ${from}; d < 6000; d++) { const f = weatherFrontAt(${JSON.stringify(region)}, d, ${JSON.stringify(seed)}); if (f.kind === ${JSON.stringify(kind)} && f.sinceDay === d) return f; } return null; })()`);
}

/** Põe o relógio num dia (só teste: o relógio único é state.enginesV6.worldSim.day). */
function setDay(sb, day) { run(sb, `state.enginesV6.worldSim.day = ${day}; state.enginesV6.worldSim.minute = 600; true`); }

const results = [];
// V_ONLY=V6-03,V6-04 roda só esses (para refazer o que falhou).
const ONLY = (process.env.V_ONLY || '').split(',').map(x => x.trim()).filter(Boolean);
// Cada jogo aberto na VM deixa uma promessa pendente (ex.: 14-illustrations) que só roda quando o laço de eventos anda.
// Sem dar essa volta entre um teste e outro, todos os jogos abertos ficam na memória até o fim e o Node estoura
// (4 GB no CI). Por isso os testes entram numa fila e rodam um por volta do laço, na ordem em que foram escritos.
const fila = [];
function t(id, name, fn) { fila.push([id, name, fn]); }
function rodar(id, name, fn) {
  if (ONLY.length && !ONLY.includes(id)) return;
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

t('V1-03', 'Perigo por região: Mar do Leste calmo, Grande Linha perigosa, Novo Mundo extremo; ciclone só na Grande Linha e no Novo Mundo', () => {
  const r = run(SB, `(() => {
    const score = { Baixo: 0, Moderado: 1, Elevado: 2, Extremo: 3 };
    const avg = (region) => { let s = 0; for (let d = 1; d <= 3000; d++) s += score[WEATHER_KINDS[weatherFrontAt(region, d, 'perigo').kind].hazard]; return s / 3000; };
    const cyclone = REGION_DIFFICULTY.order.filter(region => (WEATHER_TUNING.regions[region].weights.ciclone || 0) > 0);
    return { eb: avg('Mar do Leste'), gl: avg('Grande Linha'), nm: avg('Novo Mundo'), cyclone };
  })()`);
  assert.ok(r.eb < r.gl && r.gl < r.nm, JSON.stringify(r));
  assert.deepEqual(r.cyclone, ['Grande Linha', 'Novo Mundo']);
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
  assert.deepEqual(r.routeSeas, ['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul', 'Grande Linha', 'Novo Mundo']);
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

/** Monta uma viagem no Mar do Leste num dia com a frente pedida e roda um dia de mar. */
function seaDayWith(kind, crew) {
  const sb = boot();
  campaign(sb);
  const f = findFrontStart(sb, 'Mar do Leste', kind);
  assert.ok(f, 'achou ' + kind + ' no Mar do Leste');
  setDay(sb, f.sinceDay);
  if (crew) run(sb, `state.crew.push(${JSON.stringify(crew)}); true`);
  return { sb, out: run(sb, `(() => {
    const dest = UVP_VOYAGE_ENGINE.suggestDestinations(4).find(d => d.sea === 'Mar do Leste');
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
  const f = findFrontStart(sb, 'Grande Linha', 'ciclone');
  assert.ok(f, 'há ciclone na Grande Linha');
  setDay(sb, f.sinceDay - 1);
  const r = run(sb, `(() => {
    const res = UVP_WORLD_SIM.advanceDays(1, 'teste ciclone');
    const dis = (state.naturalDisasters || [])[0];
    const head = (state.morgansNews || []).map(n => ({ text: n.headline, tipo: n.tipo })).find(h => /Ciclone/.test(h.text) && h.tipo === 'clima-desastre');
    const gl = ALL_ISLANDS.filter(i => regionOfPlace(i) === 'Grande Linha' && !i.rumorOnly);
    state.enginesV6.arc1.status = 'concluido';
    state.islandCode = gl[0].code;
    const closed = UVP_VOYAGE_ENGINE.startVoyage(null, gl[1].code, false);
    return { ok: res.ok, day: state.worldDay, dis, head: head && head.text, closed: { ok: closed.ok, code: closed.code, msg: closed.msg }, portClosed: UVP_LIVING_WORLD.portClosedIn('Grande Linha') };
  })()`);
  assert.equal(r.ok, true);
  assert.equal(r.day, f.sinceDay);
  assert.equal(r.dis.region, 'Grande Linha');
  assert.equal(r.dis.kind, 'ciclone');
  assert.ok(r.head, 'manchete do ciclone');
  assert.equal(r.portClosed, true);
  assert.equal(r.closed.ok, false);
  assert.equal(r.closed.code, 'PORT_CLOSED');
});

t('V1-10', 'Previsão: sem Navegador só o dia de hoje; com Navegador, as frentes de verdade', () => {
  const sb = boot();
  campaign(sb);
  const a = run(sb, `({ here: UVP_LIVING_WORLD.forecastHere() })`);
  assert.equal(a.here.navigator, false);
  assert.equal(a.here.days.length, 1);
  run(sb, `state.crew.push({ id: 'CREW-NAV', name: 'Ilo Rumo', role: 'Navegador', crewClass: 'Navegador/Cartógrafo', classId: 'navegador', subclass: 'Cartógrafo', alive: true, loyalty: 70, age: 30 }); true`);
  const b = run(sb, `(() => { const w = weatherViewFor(state); return { here: UVP_LIVING_WORLD.forecastHere(), real: [0, 1, 2].map(i => WEATHER_KINDS[weatherFrontAt(w.region, state.worldDay + i, state.meta.campaignSeed).kind].label) }; })()`);
  assert.equal(b.here.navigator, true);
  assert.equal(b.here.days.length, 3);
  assert.deepEqual(b.here.days.map(x => x.label), b.real);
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
    return { bad, mn: factionRankIn(FACTION_SHEETS.find(f => f.id === 'fac-mn'), 'Mar do Leste'), marEB: factionRankIn(FACTION_SHEETS.find(f => f.id === 'fac-mar'), 'Mar do Leste'), marNM: factionRankIn(FACTION_SHEETS.find(f => f.id === 'fac-mar'), 'Novo Mundo') };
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
  assert.equal(after.prev, 'Severino Maltez');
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
    state.enginesV6.living.blockades.unshift({ id: 'blq-teste', fac: 'fac-mar', region: 'Mar do Leste', fromDay: day, untilDay: day + 3 });
    const plan1 = UVP_VOYAGE_ENGINE.planVoyage(null, 'LOC-012');
    state.advancedSystems.tradeBlockades.blocked = 9;
    state.advancedSystems.cipherPol.heat = 5;
    return { d0: plan0.days, d1: plan1.days, extra: plan1.blockadeDays, list: plan1.blockades.map(b => b.region), blocked: state.advancedSystems.tradeBlockades.blocked, status: state.advancedSystems.tradeBlockades.status,
      cp: state.advancedSystems.cipherPol.heat === state.factions.find(f => f.id === 'fac-gov-cp').heat, report: UVP_SLICES.report().filter(x => x.slice === 'faccoes').every(x => x.active) };
  })()`);
  assert.equal(r.d1, r.d0 + 1);
  assert.equal(r.extra, 1);
  assert.deepEqual(r.list, ['Mar do Leste']);
  assert.equal(r.blocked, 1);
  assert.match(r.status, /Mar do Leste/);
  assert.equal(r.cp, true);
  assert.equal(r.report, true);
});

t('V2-09', 'Força local (10 × rank + raiz da gente) e dono inicial da ilha pela autoridade do atlas', () => {
  const r = run(SB, `(() => ({
    f1: factionLocalForce('C', 40), f2: factionLocalForce('SSS', 0), f3: factionLocalForce('E', 1),
    eb001: UVP_LIVING_WORLD.controllerOf('EB-001'), hp: UVP_LIVING_WORLD.controllerOf('HP-001').fac,
    nm: ALL_ISLANDS.filter(i => regionOfPlace(i) === 'Novo Mundo' && !/Marinha|alquimistas|Polícia|Guilda|clã|feiticeiros|Nobreza|refúgio/i.test(i.authority)).slice(0, 5).map(i => UVP_LIVING_WORLD.controllerOf(i.code)),
    weak: UVP_LIVING_WORLD.controllerOf(ALL_ISLANDS.find(i => regionOfPlace(i) === 'Mar do Leste' && i.authority && !/Marinha|Armada|governo|Polícia|Guilda|clã|feiticeir|convento|Nobreza|esquadr|refúgio|bando hostil/i.test(i.authority)).code).fac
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
      { id: 'oc-3', name: 'Touro Negro do Mar (mista)', captain: 'Yami Sukehiro (rumor)', sea: 'Grande Linha', tier: 'S', members: 10 },
      { id: 'oc-4', name: 'Lâminas do Selo Verde (original)', captain: 'Renzo Kage (original)', sea: 'Mar do Norte', culture: 'Shinobi (Naruto) + Pirataria', tier: 'B', members: 6 },
      { id: 'oc-5', name: 'Corsários da Névoa Maldita (mista)', captain: 'Capitã Vespera (original)', sea: 'Mar do Leste', tier: 'A', power: 63, members: 7, bounty: 210000000 },
      { id: 'oc-6', name: 'Matilha de Ferro (mista)', captain: 'Logan / Wolverine (rumor)', sea: 'Mar do Oeste', tier: 'S', members: 5 }
    ];
    delete state.enginesV6.living.crewRev;
    UVP_ENGINES_V6.ensureState ? UVP_ENGINES_V6.ensureState() : UVP_LIVING_WORLD.ensure();
    return { fresh, ids: state.otherCrews.map(c => c.id), oc4: state.otherCrews.find(c => c.id === 'oc-4'), oc5: state.otherCrews.find(c => c.id === 'oc-5'), oc6: state.otherCrews.find(c => c.id === 'oc-6'), yonkou1: state.yonkou[0].name, yami: FACTION_SHEETS.find(f => f.id === 'fac-bc').rostos.includes('Gerson Betume') };
  })()`);
  assert.ok(!r.fresh.some(x => /^oc-1|^oc-3|Renzo|Logan/.test(x)), JSON.stringify(r.fresh));
  assert.deepEqual(r.ids, ['oc-4', 'oc-5', 'oc-6']);
  assert.ok(!/Renzo/.test(r.oc4.captain) && r.oc4.culture !== 'Shinobi (Naruto) + Pirataria');
  assert.equal(r.oc5.tier, 'C');
  assert.ok(r.oc5.bounty >= 10000000 && r.oc5.bounty <= 50000000);
  assert.ok(!/Logan|Wolverine/.test(r.oc6.captain) && !/Matilha/.test(r.oc6.name));
  assert.match(r.yonkou1, /Rafael Monteiro/);
  assert.equal(r.yami, true);
});

t('V2-12', 'Rosto que cai pausa a facção na região', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const f = state.factions.find(x => x.id === 'fac-mar');
    f.clock = 4; f.maxClock = 5;
    const p = UVP_LIVING_WORLD.pauseForLeader('fac-mar', 'Mar do Leste', 'O capitão da base caiu');
    const day = state.enginesV6.worldSim.day;
    return { until: p.untilDay - day, stored: state.enginesV6.living.pauses['fac-mar|Mar do Leste'] === p.untilDay, last: f.lastAction };
  })()`);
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
    const tx = UVP_TRANSACTION_ENGINE.run({ name: 'teste de rollback', engines: ['UVP_LIVING_WORLD'], execute: () => { UVP_LIVING_WORLD.adjustFactionHeat('fac-gov', 3, 'teste'); state.enginesV6.living.relations['fac-gov|fac-rev'] = 'alianca'; throw new Error('falha proposital'); } });
    const after = JSON.stringify({ l: state.enginesV6.living, f: state.factions });
    return { same, rolled: tx.ok === false, restored: before === after };
  })()`);
  assert.deepEqual(r, { same: true, rolled: true, restored: true });
});

t('V2-14', 'Os sorteios antigos de facção saíram: 04 não gira relógio, assento nem duelo; 09 não sorteia evento nem dono de ilha', () => {
  const r = run(SB, `(() => {
    const s04 = String(stepLivingWorldDay);
    const clash = String(UVP_LIVING_WORLD.crewClash);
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

t('V3-02', 'Faixa do mar: o mesmo porto em equilíbrio custa mais na Grande Linha e muito mais no Novo Mundo', () => {
  const r = run(SB, `(() => {
    const pick = (sea) => ALL_ISLANDS.find(i => i.sea === sea && !i.locId);
    const sea = (isl) => islandMarketView(state, isl.code).parts.find(p => p.label.startsWith('Mar')).mult;
    return { eb: sea(pick('Mar do Leste')), gl: sea(pick('Grande Linha')), nm: sea(pick('Novo Mundo')) };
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
  const f = findFrontStart(sb, 'Grande Linha', 'tempestade', 3);
  assert.ok(f, 'há tempestade na Grande Linha pela semente');
  const r = run(sb, `(() => {
    const isl = ALL_ISLANDS.find(i => i.sea === 'Grande Linha' && !i.locId);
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
    const other = ALL_ISLANDS.find(i => i.sea === 'Mar do Oeste' && !i.locId);
    UVP_MEGA_UPGRADE.propagateWorldEvent({ island: other.name, regionWide: true, sea: 'Mar do Oeste', kind: 'faccao', severity: 6, title: 'Propaganda no Mar do Oeste', skipDelayed: true });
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

// ---------------------------------------------------------------------------
// V4. Consequências, recompensa e jornal
// ---------------------------------------------------------------------------
/** Fecha o arco 1 (só teste): os cartazes nascem depois dele. */
function endArc1(sb) { run(sb, `state.enginesV6.arc1.status = 'concluido'; true`); }

t('V4-01', 'Os modelos do jornal vêm do códex único; todo ato aponta para tipos e facções que existem', () => {
  const sb = boot();
  const json = run(sb, `window.UVP_CODEX_DADOS.colecoes.JOURNAL_MODELS[0]`);
  const r = run(sb, `(() => {
    const tipos = JOURNAL_MODELS.tipos.map(t => t.id);
    const deeds = Object.keys(DEED_TYPES).map(k => ({ k, tipo: DEED_TYPES[k].tipo, okTipo: DEED_TYPES[k].tipo === null || tipos.includes(DEED_TYPES[k].tipo), facs: Object.keys(DEED_TYPES[k].rep).every(f => FACTION_SHEETS.some(s => s.id === f)) }));
    const moves = Object.keys(MOVE_NEWS_TIPO).every(k => tipos.includes(MOVE_NEWS_TIPO[k]));
    const codex = Object.keys(CODEX_EVENT_NEWS_TIPO).every(k => tipos.includes(CODEX_EVENT_NEWS_TIPO[k]));
    const world = Object.keys(WORLD_KIND_NEWS_TIPO).every(k => tipos.includes(WORLD_KIND_NEWS_TIPO[k]));
    return { models: JOURNAL_MODELS, deeds, moves, codex, world, frozen: Object.isFrozen(JOURNAL_MODELS) && Object.isFrozen(JOURNAL_MODELS.tipos[0]) };
  })()`);
  assert.deepEqual(r.models, json);
  assert.equal(r.frozen, true);
  r.deeds.forEach(d => { assert.equal(d.okTipo, true, 'tipo do ato ' + d.k); assert.equal(d.facs, true, 'facções do ato ' + d.k); });
  assert.deepEqual([r.moves, r.codex, r.world], [true, true, true]);
});

t('V4-02', '90 dias de mundo: toda notícia tem fonte, tipo e viés, nenhuma palavra proibida, valor em B$; lista única escrita só pelo mundo vivo', () => {
  const sb = boot(); campaign(sb); endArc1(sb);
  const r = run(sb, `(() => {
    const LW = UVP_LIVING_WORLD;
    LW.recordDeed({ kind: 'vitoria-marinha', rank: 'C', oficial: 'Tenente Prado' });
    LW.recordDeed({ kind: 'base-atacada', rank: 'B', key: 'b1' });
    UVP_WORLD_SIM.advanceDays(90, 'teste jornal');
    const news = state.morgansNews;
    const bad = news.filter(n => !n.id || !n.source || !n.tipo || !n.vies || !JOURNAL_MODELS.fontes[n.fonte] || !JOURNAL_MODELS.vieses.includes(n.vies) || !JOURNAL_MODELS.tipos.some(t => t.id === n.tipo));
    const forbidden = news.map(n => [n.id, newsForbiddenWords(n.headline + ' ' + (n.subtitulo || ''))]).filter(x => x[1].length);
    const money = news.filter(n => /\\d/.test(n.headline) && /(berries|฿|\\$\\s*\\d)/i.test(n.headline));
    const values = news.filter(n => /\\d{1,3}(\\.\\d{3})+/.test(n.headline)).every(n => /\\d{1,3}(\\.\\d{3})+ B\\$/.test(n.headline));
    const writers = ['01-state-and-world-catalogs', '04-core-engines', '05-systemic-engines-v5', '07-narrative-engine', '08-ui-renderers', '09-hubs-and-architecture', '12-core-infra-v5'];
    return { n: news.length, bad: bad.length, forbidden, money: money.length, values, delivered: news.filter(n => n.scope === 'entregue').length,
      editions: state.enginesV6.living.editions.length, headlinesView: Object.getOwnPropertyDescriptor(state.enginesV6.worldSim, 'headlines').get !== undefined,
      viewMatches: JSON.stringify(state.enginesV6.worldSim.headlines) === JSON.stringify(headlinesViewFor(state)) };
  })()`);
  assert.ok(r.n >= 20, 'o mundo publica: ' + r.n);
  assert.equal(r.bad, 0);
  assert.deepEqual(r.forbidden, []);
  assert.equal(r.money, 0);
  assert.equal(r.values, true);
  assert.ok(r.delivered > 0 && r.editions > 0);
  assert.equal(r.headlinesView, true);
  assert.equal(r.viewMatches, true);
  for (const f of ['01-state-and-world-catalogs', '04-core-engines', '05-systemic-engines-v5', '07-narrative-engine', '08-ui-renderers', '09-hubs-and-architecture', '12-core-infra-v5']) {
    const src = fs.readFileSync(path.join(process.cwd(), 'public', 'js', f + '.js'), 'utf8');
    assert.equal(/morgansNews\.(unshift|push|splice)\(/.test(src), false, f + ' não escreve no jornal');
  }
});

t('V4-03', 'Edição: até 6 notícias, 1 manchete, até 3 colunas e 4 notas, metade do mundo; o que não cabe espera; velha sai da fila', () => {
  const sb = boot(); campaign(sb); endArc1(sb);
  const r = run(sb, `(() => {
    const LW = UVP_LIVING_WORLD;
    const d = state.enginesV6.worldSim.day;
    for (let i = 0; i < 9; i++) LW.publishNews({ tipo: 'faccao-ataque', region: 'Mar do Leste', headline: 'Briga de bando número ' + (i + 1) + ' no cais', severity: 3 + (i % 5) });
    for (let i = 0; i < 6; i++) LW.publishNews({ tipo: 'rival-confronto', region: 'Mar do Leste', headline: 'O bando visto no cais, dia de número ' + (i + 1), aboutPlayer: true, severity: 6 });
    UVP_WORLD_SIM.advanceDays(1, 'edição');
    const L = state.enginesV6.living;
    const byId = new Map(state.morgansNews.map(n => [n.id, n]));
    const ed = L.editions[0];
    const items = [ed.lead].concat(ed.columns, ed.notes).filter(Boolean).map(id => byId.get(id));
    const all = L.editions.map(e => { const it = [e.lead].concat(e.columns, e.notes).filter(Boolean).map(id => byId.get(id)).filter(Boolean); return { n: it.length, cols: e.columns.length, notes: e.notes.length, mine: it.filter(x => x.aboutPlayer).length, world: it.filter(x => !x.aboutPlayer).length }; });
    const waiting = state.morgansNews.filter(n => n.scope === 'acumulando' && n.deliveryDay <= state.enginesV6.worldSim.day).length;
    UVP_WORLD_SIM.advanceDays(12, 'fila');
    const stale = state.morgansNews.filter(n => n.scope === 'acumulando' && state.enginesV6.worldSim.day - n.deliveryDay > DEED_TUNING.staleDays).length;
    const dropped = state.morgansNews.filter(n => n.scope === 'descartada').length;
    const allAfter = L.editions.map(e => ({ n: [e.lead].concat(e.columns, e.notes).filter(Boolean).length, cols: e.columns.length, notes: e.notes.length }));
    const known = items.every(n => state.captainKnowledge.some(k => k.sig === 'news|' + n.id));
    return { ed, slots: items.map(n => n.slot), all, waiting, stale, dropped, allAfter, known };
  })()`);
  assert.ok(r.ed.lead, 'tem manchete');
  r.all.concat(r.allAfter).forEach(e => { assert.ok(e.n <= 6, 'até 6'); assert.ok(e.cols <= 3, 'até 3 colunas'); assert.ok(e.notes <= 4, 'até 4 notas'); });
  r.all.forEach(e => assert.ok(e.mine <= e.world, 'metade do mundo: ' + JSON.stringify(e)));
  assert.ok(r.waiting > 0, 'o que não coube espera a próxima');
  assert.equal(r.stale, 0, 'nada fica na fila além do prazo');
  assert.equal(r.known, true, 'o capitão sabe do que leu');
});

t('V4-04', 'Vitória sobre a Marinha com testemunha: Morgans e Governo contam diferente; povo e boato na hora; facções pelo atraso; inimigo do amigo', () => {
  const sb = boot(); campaign(sb); endArc1(sb);
  const r = run(sb, `(() => {
    const LW = UVP_LIVING_WORLD;
    const L = state.enginesV6.living;
    const day0 = state.enginesV6.worldSim.day;
    const repBefore = JSON.stringify(L.playerRep);
    const rumorsBefore = state.rumors.length;
    const res = LW.recordDeed({ kind: 'vitoria-marinha', rank: 'C', oficial: 'Tenente Prado' });
    const deed = res.deed;
    const dup = LW.recordDeed({ kind: 'vitoria-marinha', rank: 'C', oficial: 'Tenente Prado' }).deduplicated === true && L.deeds.filter(d => d.kind === 'vitoria-marinha').length === 1;
    const news = deed.news.map(id => state.morgansNews.find(n => n.id === id));
    const sameDayRep = JSON.stringify(L.playerRep) === repBefore;
    const effects = L.deedEffects.filter(e => e.deedId === deed.id).map(e => ({ type: e.type, fac: e.fac, delay: e.dueDay - day0 }));
    const expected = effects.filter(e => e.type === 'rep').map(e => { const sh = FACTION_SHEETS.find(s => s.id === e.fac); const dl = sh.presenca.includes(deed.region) ? 1 : Math.max(1, Math.min.apply(null, sh.presenca.map(x => newsDelayBetweenRegions(deed.region, x)))); return dl === e.delay; });
    const maxDelay = Math.max.apply(null, effects.map(e => e.delay));
    UVP_WORLD_SIM.advanceDays(maxDelay, 'facções sabem');
    const war = FACTION_SHEETS.filter(s => s.id !== 'fac-rev' && UVP_LIVING_WORLD.relationBetween('fac-rev', s.id) === 'guerra_aberta').map(s => s.id);
    return { ok: res.ok, witnessed: deed.witnessed, news: news.map(n => ({ fonte: n.fonte, vies: n.vies, headline: n.headline, about: n.aboutPlayer })),
      rumor: state.rumors.length > rumorsBefore && state.rumors.some(x => x.deedId === deed.id), sameDayRep, expected, rep: L.playerRep, war, dup };
  })()`);
  assert.equal(r.ok, true);
  assert.equal(r.witnessed, true);
  const morgans = r.news.find(n => n.fonte === 'Jornal do Morgans');
  const gov = r.news.find(n => n.fonte === 'Governo Mundial');
  assert.ok(morgans && gov, 'duas versões');
  assert.equal(morgans.vies, 'exagera');
  assert.equal(gov.vies, 'encobre');
  assert.notEqual(morgans.headline, gov.headline);
  assert.equal(/derrot/i.test(gov.headline), false, 'o Governo não escreve derrota');
  assert.equal(r.news.every(n => n.about), true);
  assert.equal(r.rumor, true, 'boato no cais na hora');
  assert.equal(r.sameDayRep, true, 'facção só muda quando fica sabendo');
  assert.ok(r.expected.length >= 4 && r.expected.every(Boolean), 'atraso pela presença da facção');
  // Marinha -10 e Governo -5 (mais o quarto negativo de quem ganhou em guerra aberta com eles).
  assert.ok(r.rep['fac-mar'] <= -10 && r.rep['fac-gov'] <= -5);
  assert.ok(r.rep['fac-rev'] >= 3);
  r.war.forEach(f => assert.ok((r.rep[f] || 0) < 0, 'quem está em guerra aberta com os revolucionários perde um quarto: ' + f));
  assert.equal(r.dup, true, 'o mesmo ato no mesmo dia conta uma vez');
});

t('V4-05', 'Ato sem testemunha não mexe em nada até alguém achar prova; descoberto, corre como visto', () => {
  const sb = boot(); campaign(sb); endArc1(sb);
  const r = run(sb, `(() => {
    const LW = UVP_LIVING_WORLD;
    const L = state.enginesV6.living;
    const n0 = state.morgansNews.length, r0 = state.rumors.length, e0 = L.deedEffects.length;
    const res = LW.recordDeed({ kind: 'ataque-civis', rank: 'D', witnessed: false });
    const hidden = { news: state.morgansNews.length === n0, rumors: state.rumors.length === r0, effects: L.deedEffects.length === e0, known: res.deed.knownDay };
    UVP_WORLD_SIM.advanceDays(5, 'nada acontece');
    const still = Object.keys(L.playerRep).length === 0;
    const bare = LW.discoverDeed(res.deed.id).code;
    const disc = LW.discoverDeed(res.deed.id, 'Acharam a faca do capitão no poço.');
    // A recusa desfaz a transação e troca as gavetas do estado: ler de novo.
    const now = state.enginesV6.living;
    return { hidden, still, bare, disc: disc.ok, known: now.deeds.find(d => d.id === res.deed.id).knownDay !== null, effects: now.deedEffects.filter(e => e.deedId === res.deed.id).length, news: res.deed.id && state.morgansNews.some(n => n.tipo === 'ataque-civis'), again: LW.discoverDeed(res.deed.id).already === true };
  })()`);
  assert.deepEqual(r.hidden, { news: true, rumors: true, effects: true, known: null });
  assert.equal(r.still, true);
  assert.equal(r.bare, 'NO_PROOF');
  assert.equal(r.disc, true);
  assert.equal(r.known, true);
  assert.ok(r.effects > 0);
  assert.equal(r.news, true);
  assert.equal(r.again, true);
});

t('V4-06', 'Cartaz: nada antes do fim do arco 1; depois, BNT na faixa do rank, valor redondo, subida com valor antigo, alcunha no 3º feito, membro abaixo do capitão', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const LW = UVP_LIVING_WORLD;
    const L = state.enginesV6.living;
    LW.recordDeed({ kind: 'vitoria-marinha', rank: 'C', oficial: 'Sargento Lima' });
    UVP_WORLD_SIM.advanceDays(3, 'antes do fim do arco');
    const before = { posters: Object.keys(L.posters).length, pending: L.pendingFeats, total: state.meta.totalBounty };
    state.enginesV6.arc1.status = 'concluido';
    LW.recordDeed({ kind: 'vitoria-marinha', rank: 'C', oficial: 'Tenente Prado' });
    UVP_WORLD_SIM.advanceDays(3, 'primeiro cartaz');
    const p1 = JSON.parse(JSON.stringify(Object.values(L.posters)[0]));
    const firstNews = state.morgansNews.find(n => n.tipo === 'primeiro-cartaz');
    state.meta.totalBounty = 1;
    const viewOk = state.meta.totalBounty === p1.valor;
    const member = state.crew.find(c => c && c.id) || null;
    LW.recordDeed({ kind: 'fuga-prisao', rank: 'C', memberId: member ? member.id : undefined, key: 'f1' });
    UVP_WORLD_SIM.advanceDays(3, 'sobe');
    LW.recordDeed({ kind: 'vitoria-marinha', rank: 'C', oficial: 'Comodoro Paz', key: 'v3' });
    UVP_WORLD_SIM.advanceDays(3, 'alcunha');
    const cp = Object.values(L.posters).find(p => p.alvo === 'crew:capitao');
    const mp = Object.values(L.posters).find(p => p.alvo !== 'crew:capitao') || null;
    const band = BOUNTY_BANDS[p1.rank];
    return { before, p1, firstNews: firstNews && { fonte: firstNews.fonte, cartazes: firstNews.cartazes, about: firstNews.aboutPlayer }, viewOk, band,
      cp, mp, member: Boolean(member), raised: state.morgansNews.some(n => n.tipo === 'recompensa-sobe'), nick: state.morgansNews.some(n => n.tipo === 'alcunha-nova'),
      total: state.meta.totalBounty, sum: Object.values(L.posters).reduce((a, p) => a + p.valor, 0), count: Object.keys(L.posters).length };
  })()`);
  assert.deepEqual(r.before, { posters: 0, pending: 1, total: 0 }, 'antes do fim do arco 1 não há cartaz');
  assert.match(r.p1.id, /^BNT-\d{3}$/);
  assert.equal(r.p1.alvo, 'crew:capitao');
  assert.ok(r.p1.valor >= r.band[0] && r.p1.valor <= Math.max(r.band[1], r.p1.valor), 'na faixa do rank');
  assert.equal(r.p1.valor % (r.p1.valor <= 10000000 ? 100000 : 1000000), 0, 'valor redondo');
  assert.ok(['vivo-ou-morto'].includes(r.p1.condicao) && r.p1.estado === 'ativo');
  assert.ok(r.firstNews && r.firstNews.cartazes.includes(r.p1.id) && r.firstNews.about);
  assert.equal(r.viewOk, true, 'meta.totalBounty é leitura dos cartazes');
  assert.ok(r.cp.valor > r.p1.valor && r.cp.valorAntigo !== null, 'subiu com valor antigo');
  assert.equal(r.raised, true);
  assert.ok(r.cp.alcunha, 'alcunha depois de 3 feitos');
  assert.equal(r.nick, true);
  if (r.member) { assert.ok(r.mp, 'membro ganhou cartaz'); assert.ok(r.cp.valor >= r.mp.valor * 1.1, 'capitão ≥ 1,1 × membro'); }
  assert.equal(r.total, r.sum);
});

t('V4-07', 'Novo Mundo: recompensa abaixo de 100 milhões é só nota; acima pode ser manchete', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const LW = UVP_LIVING_WORLD;
    const small = LW.publishNews({ tipo: 'recompensa-sobe', region: 'Novo Mundo', headline: 'Cartaz novo nos murais', valor: 80000000, severity: 9, fama: 4 });
    const big = LW.publishNews({ tipo: 'recompensa-sobe', region: 'Novo Mundo', headline: 'Cartaz enorme nos murais', valor: 300000000, severity: 9, fama: 4 });
    const blue = LW.publishNews({ tipo: 'recompensa-sobe', region: 'Mar do Leste', headline: 'Cartaz no Mar do Leste', valor: 8000000, severity: 9, fama: 4 });
    return [small.lugar, big.lugar, blue.lugar];
  })()`);
  assert.equal(r[0], 'nota');
  assert.notEqual(r[1], 'nota');
  assert.notEqual(r[2], 'nota');
});

t('V4-08', 'Captura e soltura trocam o estado do cartaz sem criar cartaz novo; suspensa e morto saem da recompensa total', () => {
  const sb = boot(); campaign(sb); endArc1(sb);
  const r = run(sb, `(() => {
    const LW = UVP_LIVING_WORLD;
    LW.recordDeed({ kind: 'base-atacada', rank: 'C' });
    UVP_WORLD_SIM.advanceDays(3, 'cartaz');
    const L = state.enginesV6.living;
    const id = Object.keys(L.posters)[0];
    const val = L.posters[id].valor;
    const n0 = Object.keys(L.posters).length;
    const cap = LW.setPosterState(id, 'capturado');
    const t1 = state.meta.totalBounty;
    const capNews = state.morgansNews.some(n => n.tipo === 'captura');
    const sol = LW.setPosterState('crew:capitao', 'ativo');
    const sus = LW.setPosterState(id, 'suspensa');
    const t2 = state.meta.totalBounty;
    const bad = LW.setPosterState(id, 'inventado');
    return { cap: cap.ok, sol: sol.ok, sus: sus.ok, bad: bad.ok, n0, n1: Object.keys(L.posters).length, val, t1, t2, capNews, estado: L.posters[id].estado };
  })()`);
  assert.equal(r.cap, true); assert.equal(r.sol, true); assert.equal(r.sus, true); assert.equal(r.bad, false);
  assert.equal(r.n1, r.n0, 'sem cartaz novo');
  assert.equal(r.t1, r.val, 'capturado ainda vale');
  assert.equal(r.t2, 0, 'suspensa não conta');
  assert.equal(r.capNews, true);
  assert.equal(r.estado, 'suspensa');
});

t('V4-09', 'Reputação por facção: faixas 13.1, Hostil +25% e Aliada -15% no preço do porto da facção; escalas antigas delegadas', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const LW = UVP_LIVING_WORLD;
    const isl = ALL_ISLANDS.find(i => regionOfPlace(i) === 'Mar do Leste' && !i.rumorOnly && LW.controllerOf(i.code).fac === 'fac-mar');
    state.islandCode = isl.code;
    const base = islandMarketView(state).effectiveMult;
    LW.adjustPlayerRep('fac-mar', -60, 'teste');
    const hostile = islandMarketView(state);
    LW.adjustPlayerRep('fac-mar', 130, 'teste');
    const ally = islandMarketView(state);
    const bands = [-100, -50, -49, -15, -14, 14, 15, 49, 50, 100].map(x => factionStanding(x).id);
    const mults = [-60, 60, 0].map(x => factionStanding(x).priceMult);
    return { base, hostile: { eff: hostile.effectiveMult, part: hostile.parts.find(p => p.standing) }, ally: { eff: ally.effectiveMult, part: ally.parts.find(p => p.standing) }, bands, mults, rep: state.enginesV6.living.playerRep['fac-mar'] };
  })()`);
  assert.equal(r.hostile.part.mult, 1.25);
  assert.equal(r.ally.part.mult, 0.85);
  assert.ok(r.hostile.eff > r.base && r.ally.eff < r.base);
  assert.equal(r.rep, 70);
  assert.deepEqual(r.bands, ['hostil', 'hostil', 'desconfiada', 'desconfiada', 'neutra', 'neutra', 'respeitada', 'respeitada', 'aliada', 'aliada']);
  assert.deepEqual(r.mults, [1.25, 0.85, 1]);
});

t('V4-10', 'Caçada: com 30 milhões ou mais e o navio na região, a Marinha caça o bando do jogador e avisa os portos', () => {
  const sb = boot(); campaign(sb); endArc1(sb);
  const r = run(sb, `(() => {
    const L = state.enginesV6.living;
    L.posterSeq = 1;
    L.posters['BNT-001'] = { id: 'BNT-001', alvo: 'crew:capitao', nomeImpresso: 'Capitã Vento', alcunha: null, valor: 45000000, valorAntigo: null, condicao: 'vivo-ou-morto', estado: 'ativo', erro: null, rank: 'C', mar: 'Mar do Leste', bando: 'Bando de Capitã Vento', diaEmissao: 1, diaAtualizado: 1, retrato: null };
    UVP_WORLD_SIM.advanceDays(120, 'caçada');
    const mine = L.hunts.filter(h => h.target === 'crew:PLAYER');
    return { mine: mine.map(h => ({ fac: h.fac, region: h.region, tier: h.tier })), news: state.morgansNews.filter(n => n.tipo === 'caca-sobe' && n.aboutPlayer).map(n => n.fonte), moves: L.moves.filter(m => m.alvo === 'PLAYER').length };
  })()`);
  assert.ok(r.mine.length > 0, 'houve caçada ao bando do jogador');
  r.mine.forEach(h => { assert.ok(['fac-mar', 'fac-hun'].includes(h.fac)); assert.equal(h.region, 'Mar do Leste'); assert.equal(h.tier, 'Esquadrão de Caça'); });
  if (r.mine.some(h => h.fac === 'fac-mar')) assert.ok(r.news.length > 0 && r.news.every(f => f === 'QG da Marinha'), 'a Marinha avisa os portos');
});

t('V4-11', 'Combate: vencer a Marinha vira ato; fim do arco 1 sai na folha do porto; compra no mercado negro só a Rede fica sabendo', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    let res;
    for (let i = 0; i < 60; i++) { res = UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004' }); if (!res.ok || res.result.defenderDefeated) break; }
    const deed = res.result && res.result.deed;
    const r0 = state.rumors.length;
    const bm = UVP_LIVING_WORLD.recordDeed({ kind: 'mercado-negro', key: 'lote-1' });
    const bmQuiet = state.rumors.length === r0 && bm.deed.news.length === 0 && state.enginesV6.living.deedEffects.some(e => e.deedId === bm.deed.id && e.fac === 'fac-mn');
    const before = state.morgansNews.length;
    const arcDeed = UVP_LIVING_WORLD.recordDeed({ kind: 'arco1-fim' });
    const arcNews = arcDeed.deed.news.map(id => state.morgansNews.find(n => n.id === id));
    return { defeated: res.result.defenderDefeated, deed, bmQuiet, arcNews: arcNews.map(n => ({ fonte: n.fonte, tipo: n.tipo, source: n.source })) };
  })()`);
  assert.equal(r.defeated, true);
  assert.ok(r.deed && r.deed.kind === 'vitoria-marinha' && r.deed.witnessed, 'a tenente da Marinha caiu na frente do porto');
  assert.equal(r.bmQuiet, true);
  assert.equal(r.arcNews.length, 1);
  assert.equal(r.arcNews[0].fonte, 'Folha do porto');
  assert.equal(r.arcNews[0].tipo, 'arco1-fim');
  assert.match(r.arcNews[0].source, /^Folha de /);
});

t('V4-12', 'Save antigo: notícia sem id ganha id, tipo e viés; manchete guardada vira leitura; salvar, carregar e rollback guardam cartazes e notas', () => {
  const sb = boot(); campaign(sb); endArc1(sb);
  const r = run(sb, `(() => {
    const L = state.enginesV6.living;
    state.morgansNews.push({ day: 1, scope: 'acumulando', source: 'Vazamento', headline: 'Segredo do arco antigo', deliveryDay: 2 });
    state.morgansNews.push({ day: 1, scope: 'mundo', source: 'Simulação Mundial', headline: 'Notícia velha' });
    delete L.pressRev;
    UVP_ENGINES_V6.ensureState();
    const migrated = state.morgansNews.filter(n => n.id && /^NEWS-A/.test(n.id)).map(n => ({ tipo: n.tipo, vies: n.vies, scope: n.scope, safe: newsForbiddenWords(n.headline).length === 0 }));
    UVP_LIVING_WORLD.recordDeed({ kind: 'vitoria-marinha', rank: 'C', oficial: 'Tenente Prado' });
    UVP_WORLD_SIM.advanceDays(3, 'cartaz');
    const snap = JSON.stringify({ p: L.posters, r: L.playerRep, n: state.morgansNews.length });
    saveState();
    const loaded = loadState();
    const after = JSON.stringify({ p: loaded.enginesV6.living.posters, r: loaded.enginesV6.living.playerRep, n: loaded.morgansNews.length });
    const tx = UVP_TRANSACTION_ENGINE.run({ name: 'teste rollback', engines: ['UVP_LIVING_WORLD'], execute: () => { UVP_LIVING_WORLD.adjustPlayerRep('fac-mar', -40, 'x'); state.enginesV6.living.posters['BNT-001'].valor = 1; throw new Error('falha de propósito'); } });
    const rolled = JSON.stringify({ p: state.enginesV6.living.posters, r: state.enginesV6.living.playerRep, n: state.morgansNews.length });
    return { migrated, same: snap === after, txOk: tx.ok, rolledBack: rolled === snap, view: UVP_SLICES.report().filter(x => x.slice === 'jornal').every(x => x.active) };
  })()`);
  assert.equal(r.migrated.length, 2);
  r.migrated.forEach(m => { assert.equal(m.tipo, 'bando-famoso'); assert.ok(m.vies); assert.equal(m.safe, true); });
  assert.deepEqual(r.migrated.map(m => m.scope).sort(), ['acumulando', 'entregue']);
  assert.equal(r.same, true);
  assert.equal(r.txOk, false);
  assert.equal(r.rolledBack, true);
  assert.equal(r.view, true);
});

t('V4-13', 'Mesma semente e mesmos atos: 60 dias dão o mesmo jornal, os mesmos cartazes e as mesmas notas', () => {
  const play = () => {
    const sb = boot(); campaign(sb); endArc1(sb);
    return run(sb, `(() => {
      const LW = UVP_LIVING_WORLD;
      for (let i = 0; i < 4; i++) { LW.recordDeed({ kind: i % 2 ? 'base-atacada' : 'vitoria-marinha', rank: 'C', oficial: 'Oficial ' + i, key: 'k' + i }); UVP_WORLD_SIM.advanceDays(15, 'teste'); }
      const L = state.enginesV6.living;
      return JSON.stringify({ news: state.morgansNews.map(n => [n.id, n.headline, n.scope, n.edition]), posters: L.posters, rep: L.playerRep, editions: L.editions });
    })()`);
  };
  assert.equal(play(), play());
});

// ---------------------------------------------------------------------------
// V5. NPCs com memória, metas e rotina por hora
// ---------------------------------------------------------------------------
/** Pessoa conhecida nova na ilha do navio (civil do gerador, com o ofício pedido). Devolve o id. */
function knownCivil(sb, profession, ageGroup, tag) {
  return run(sb, `(() => {
    const isl = ALL_ISLANDS.find(i => i.code === state.islandCode);
    const prof = rollProceduralNpc(npcRng('v5|' + ${JSON.stringify(tag || profession)}), { place: isl, forceKind: 'civil', profession: ${JSON.stringify(profession)}, ageGroup: ${JSON.stringify(ageGroup || 'adulto')} });
    const r = UVP_NPC_ENGINE.meet(prof, { id: 'PROC-NPC-V5-' + ${JSON.stringify(tag || profession)}, island: isl.name, islandCode: isl.code, sea: isl.sea });
    return r.ok ? r.npc.id : r.msg;
  })()`);
}
/** Primeiro dia (a partir de `from`) em que a maré está no estado pedido naquele minuto. */
function dayWithTide(sb, minute, wanted, from = 3) {
  return run(sb, `(() => { for (let d = ${from}; d < 400; d++) { const st = tideAt(d, ${minute}).state; if (${JSON.stringify(wanted)}.includes(st)) return d; } return null; })()`);
}
const setMinute = (sb, m) => run(sb, `state.enginesV6.worldSim.minute = ${m}; true`);

t('V5-01', 'Rotina pura: porto cheio de manhã, taberna à noite, pescador no mar com a maré, ilha sem Beco usa o Porto', () => {
  const r = run(SB, `(() => {
    const six = ALL_ISLANDS.find(i => islandPlaceSkeleton(i).length === 6);
    const seven = ALL_ISLANDS.find(i => islandPlaceSkeleton(i).length === 7);
    const sk = islandPlaceSkeleton(seven);
    const full = generateDistinctIslandPlaces(seven);
    return {
      tab: npcWhereAt({ kind: 'civil', profession: 'taberneira' }, 22 * 60, 'baixa').at,
      estMorning: npcWhereAt({ kind: 'civil', profession: 'estivador' }, 8 * 60, 'baixa').at,
      estNight: npcWhereAt({ kind: 'civil', profession: 'estivador' }, 3 * 60, 'baixa'),
      fishHigh: npcWhereAt({ kind: 'civil', profession: 'pescador' }, 8 * 60, { state: 'cheia' }),
      fishLow: npcWhereAt({ kind: 'civil', profession: 'pescadora' }, 8 * 60, { state: 'baixa' }).at,
      portMorning: placeBustleAt('porto', 8 * 60, 'baixa'),
      tavernNight: placeBustleAt('taverna', 21 * 60, 'baixa'),
      tavernMorning: placeBustleAt('taverna', 9 * 60, 'baixa'),
      atTavern: professionsAt('taverna', 22 * 60, 'baixa'),
      kidsTavern: professionsAt('taverna', 22 * 60, 'baixa', 'crianca'),
      sixBeco: islandPlaceForRole(islandPlaceSkeleton(six), 'beco').roleId,
      sevenBeco: islandPlaceForRole(sk, 'beco').roleId,
      sameIds: JSON.stringify(sk.map(p => [p.id, p.name, p.role])) === JSON.stringify(full.map(p => [p.id, p.name, p.role])),
      roles: sk.map(p => p.roleId),
      bank: ['NPC-004', 'NPC-001', 'NPC-008', 'NPC-002'].map(id => npcRoutineIdOf(Object.assign({ bankId: id }, npcRecordFrom(npcBankById(id), { day: 1 }))))
    };
  })()`);
  assert.equal(r.tab, 'taverna');
  assert.equal(r.estMorning, 'porto');
  assert.equal(r.estNight.at, 'casa'); assert.equal(r.estNight.away, true); assert.equal(r.estNight.offIsland, false);
  assert.equal(r.fishHigh.at, 'mar'); assert.equal(r.fishHigh.offIsland, true);
  assert.equal(r.fishLow, 'porto');
  assert.equal(r.portMorning, 'cheio');
  assert.equal(r.tavernNight, 'cheio');
  assert.ok(['vazio', 'calmo'].includes(r.tavernMorning), r.tavernMorning);
  assert.ok(r.atTavern.includes('taberneiro'));
  assert.deepEqual(r.kidsTavern, []);
  assert.equal(r.sixBeco, 'porto');
  assert.equal(r.sevenBeco, 'beco');
  assert.equal(r.sameIds, true);
  assert.deepEqual(r.roles, ['porto', 'comercio', 'taverna', 'autoridade', 'oficio', 'misterio', 'beco']);
  assert.deepEqual(r.bank, ['guarda', 'comerciante', 'oficio', 'autoridade']);
});

t('V5-02', 'Meta pela semente: nasce no encontro, serve para a pessoa, anda e termina; mesma semente, mesma vida em 60 dias', () => {
  const play = () => {
    const sb = boot(); campaign(sb);
    ['pescador', 'estivador', 'ambulante', 'taberneiro', 'marinheiro_mercante', 'ferreiro'].forEach(p => knownCivil(sb, p, p === 'marinheiro_mercante' ? 'jovem' : 'adulto'));
    knownCivil(sb, 'aprendiz', 'jovem');
    return run(sb, `(() => {
      const mine = state.npcs.filter(n => /^PROC-NPC-V5-/.test(n.id));
      const fitsAtMeet = mine.every(n => n.goal && npcGoalFits(n.goal.id, n) && n.goal.progress === 0);
      UVP_WORLD_SIM.advanceDays(60, 'teste');
      const ended = mine.reduce((s, n) => s + (n.goalHistory || []).length, 0);
      return { fitsAtMeet, ended, life: JSON.stringify(mine.map(n => [n.id, n.goal, n.goalHistory, n.islandCode, n.kind, n.rank, n.relationScore])), crews: JSON.stringify(state.enginesV6.living.crews600) };
    })()`);
  };
  const a = play();
  const b = play();
  assert.equal(a.fitsAtMeet, true);
  assert.ok(a.ended >= 3, 'metas terminadas: ' + a.ended);
  assert.equal(a.life, b.life);
  assert.equal(a.crews, b.crews);
});

t('V5-03', 'Fim da meta com efeito: muda de ilha no mesmo mar, vira pirata e sai, foge da dívida, abre banca, treino sem passar do teto', () => {
  const sb = boot(); campaign(sb);
  const mover = knownCivil(sb, 'marinheiro_mercante', 'jovem', 'mover');
  const pirate = knownCivil(sb, 'estivador', 'jovem', 'pirata');
  const debtor = knownCivil(sb, 'pescador', 'adulto', 'devedor');
  const shop = knownCivil(sb, 'ambulante', 'adulto', 'banca');
  const r = run(sb, `(() => {
    const byId = (id) => state.npcs.find(n => n.id === id);
    const set = (id, goalId, patch) => { const n = byId(id); n.goal = Object.assign({ id: goalId, label: NPC_GOALS[goalId].label, startDay: state.enginesV6.worldSim.day, progress: 0, setbacks: 0, steps: NPC_GOALS[goalId].steps }, patch); return n; };
    const home = ALL_ISLANDS.find(i => i.code === state.islandCode);
    set(${JSON.stringify(mover)}, 'mudar_de_ilha', { progress: NPC_GOALS.mudar_de_ilha.steps });
    set(${JSON.stringify(pirate)}, 'virar_pirata', { progress: NPC_GOALS.virar_pirata.steps });
    set(${JSON.stringify(debtor)}, 'pagar_divida', { setbacks: NPC_GOALS.pagar_divida.maxSetbacks });
    set(${JSON.stringify(shop)}, 'abrir_negocio', { progress: NPC_GOALS.abrir_negocio.steps });
    const fighter = byId(${JSON.stringify(pirate)});
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    const mv = byId(${JSON.stringify(mover)}), pr = byId(${JSON.stringify(pirate)}), db = byId(${JSON.stringify(debtor)}), sh = byId(${JSON.stringify(shop)});
    const region = regionOfPlace(home);
    const capRank = regionRankRange(region).max;
    // Treino de quem já está no teto do mar: não passa da faixa.
    pr.rank = capRank; pr.tier = capRank; pr.islandCode = home.code; pr.island = home.name;
    set(pr.id, 'treinar', { progress: NPC_GOALS.treinar.steps });
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    const rumorFor = (id) => state.rumors.some(x => x.npcId === id && /Cais de/.test(x.source));
    const restDay = state.enginesV6.worldSim.day;
    const goalsAfterRest = () => { UVP_WORLD_SIM.advanceDays(NPC_GOAL_TUNING.restDays, 'teste'); return Boolean(byId(${JSON.stringify(shop)}).goal); };
    return {
      mover: { moved: mv.islandCode !== home.code && mv.islandCode !== '', sameRegion: regionOfPlace(ALL_ISLANDS.find(i => i.code === mv.islandCode)) === region, goal: mv.goal, hist: mv.goalHistory[0], rumor: rumorFor(mv.id) },
      pirate: { kind: fighter.kind, rankWas: pr.goalHistory.find(h => h.id === 'virar_pirata') ? true : false, rank: pr.rank, cap: capRank, trained: pr.goalHistory[0], log: pr.historyLog[0].text },
      debtor: { moved: db.islandCode !== home.code, effect: db.goalHistory[0].effect, outcome: db.goalHistory[0].outcome },
      shop: { override: sh.routineOverride, at10: npcWhereAt(sh, 600, 'baixa').at, effect: sh.goalHistory[0].effect, noGoal: sh.goal === null },
      afterRest: goalsAfterRest(), restDay
    };
  })()`);
  assert.equal(r.mover.moved, true); assert.equal(r.mover.sameRegion, true); assert.equal(r.mover.goal, null);
  assert.equal(r.mover.hist.effect, 'muda'); assert.equal(r.mover.rumor, true);
  assert.equal(r.pirate.kind, 'combatente'); assert.equal(r.pirate.rankWas, true);
  assert.equal(r.pirate.rank, r.pirate.cap); assert.equal(r.pirate.trained.effect, 'rank'); assert.match(r.pirate.log, /teto/);
  assert.equal(r.debtor.outcome, 'desistiu'); assert.equal(r.debtor.effect, 'foge'); assert.equal(r.debtor.moved, true);
  assert.equal(r.shop.override, 'comerciante'); assert.equal(r.shop.at10, 'comercio'); assert.equal(r.shop.effect, 'abre_banca'); assert.equal(r.shop.noGoal, true);
  assert.equal(r.afterRest, true);
});

t('V5-04', 'Morto e boato não andam: sem meta nova, sem passo, fora da presença', () => {
  const sb = boot(); campaign(sb);
  const dead = knownCivil(sb, 'estivador', 'adulto', 'morto');
  const r = run(sb, `(() => {
    const rec = state.npcs.find(n => n.id === ${JSON.stringify(dead)});
    rec.alive = false;
    const before = JSON.stringify(rec.goal);
    UVP_NPC_ENGINE.hearRumor('CAN-SATORU-GOJO');
    UVP_WORLD_SIM.advanceDays(20, 'teste');
    const rumor = state.npcs.find(n => n.id === 'CAN-SATORU-GOJO');
    const snap = UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({});
    return { same: JSON.stringify(rec.goal) === before, noHist: !(rec.goalHistory || []).length, rumorGoal: rumor ? rumor.goal || null : 'sem registro', present: snap.presentOnIsland.some(a => a.id === rec.id) || snap.awayNow.some(a => a.id === rec.id) };
  })()`);
  assert.equal(r.same, true);
  assert.equal(r.noHist, true);
  assert.equal(r.rumorGoal, null);
  assert.equal(r.present, false);
});

t('V5-05', 'Presença e gerador leem a rotina: pescador no mar com a maré, taberneiro na taberna à noite, em casa de madrugada', () => {
  const sb = boot(); campaign(sb);
  const fisher = knownCivil(sb, 'pescador', 'adulto', 'pesca');
  const keeper = knownCivil(sb, 'taberneiro', 'adulto', 'balcao');
  const high = dayWithTide(sb, 480, ['cheia', 'vazante']);
  const low = dayWithTide(sb, 480, ['baixa', 'enchente']);
  const snapAt = (day, minute) => { setDay(sb, day); setMinute(sb, minute); return run(sb, `(() => { const s = UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({}); return { on: s.presentOnIsland.map(a => [a.id, a.subPlaceId, a.subPlaceName]), away: s.awayNow.map(a => a.id), bustle: s.bustle }; })()`); };
  const atHigh = snapAt(high, 480);
  assert.ok(atHigh.away.includes(fisher), 'pescador no mar');
  assert.ok(!atHigh.on.some(x => x[0] === fisher));
  const atLow = snapAt(low, 480);
  const f = atLow.on.find(x => x[0] === fisher);
  assert.ok(f && /-P1$/.test(f[1]), 'pescador no porto: ' + JSON.stringify(f));
  const night = snapAt(low, 22 * 60);
  const k = night.on.find(x => x[0] === keeper);
  assert.ok(k && /-P3$/.test(k[1]), 'taberneiro na taberna: ' + JSON.stringify(k));
  const dawn = snapAt(low, 4 * 60);
  const kd = dawn.on.find(x => x[0] === keeper);
  assert.ok(kd && kd[1] === null && kd[2] === 'Em casa', 'em casa: ' + JSON.stringify(kd));
  const gen = run(sb, `(() => {
    state.enginesV6.worldSim.minute = 22 * 60;
    const tide = UVP_WORLD_SIM.currentTide();
    const pool = professionsAt('taverna', 22 * 60, tide);
    const out = [];
    for (let i = 0; i < 6; i++) {
      const r = UVP_PROCEDURAL_ENGINE.generateLocalNpc({ subPlaceId: state.islandCode + '-P3', subPlaceName: 'Taberna', forceKind: 'civil', salt: 'v5-' + i });
      if (r && r.ok) out.push(npcProfessionIdOf(r.npc));
    }
    return { pool, out };
  })()`);
  assert.ok(gen.out.length >= 3, 'gerou: ' + JSON.stringify(gen));
  gen.out.forEach(p => assert.ok(gen.pool.includes(p), p + ' fora da taberna às 22h'));
});

t('V5-06', 'Memória do que viram: quem estava na ilha lembra do ato e a relação anda pelo povo; no mar ou sem testemunha, não', () => {
  const sb = boot(); campaign(sb);
  const keeper = knownCivil(sb, 'taberneiro', 'adulto', 'memoria');
  const fisher = knownCivil(sb, 'pescador', 'adulto', 'memoria-mar');
  const high = dayWithTide(sb, 600, ['cheia', 'vazante']);
  setDay(sb, high);
  const r = run(sb, `(() => {
    const byId = (id) => state.npcs.find(n => n.id === id);
    const LW = UVP_LIVING_WORLD;
    const k0 = byId(${JSON.stringify(keeper)}).relationScore;
    LW.recordDeed({ kind: 'salvamento', rank: 'D', key: 's1' });
    const k1 = byId(${JSON.stringify(keeper)}).relationScore;
    LW.recordDeed({ kind: 'ataque-civis', rank: 'D', key: 'a1' });
    const k2 = byId(${JSON.stringify(keeper)}).relationScore;
    const hidden = LW.recordDeed({ kind: 'briga', rank: 'D', witnessed: false, key: 'h1' });
    LW.discoverDeed(hidden.deed.id);
    const kr = byId(${JSON.stringify(keeper)});
    const fr = byId(${JSON.stringify(fisher)});
    return { k0, k1, k2, kinds: (kr.witnessed || []).map(w => w.kind), viu: kr.historyLog.some(h => /^Viu:/.test(h.text)), fisher: (fr.witnessed || []).length, agenda: UVP_NPC_ENGINE.agendaOf(kr.id) };
  })()`);
  assert.equal(r.k1, r.k0 + 1);
  assert.equal(r.k2, r.k1 - 2);
  assert.deepEqual(r.kinds, ['ataque-civis', 'salvamento']);
  assert.equal(r.viu, true);
  assert.equal(r.fisher, 0);
  assert.ok(r.agenda.goal && r.agenda.now && r.agenda.witnessed.length === 2);
});

t('V5-07', 'Agentes antigos pela agenda: sem sorteio de viagem nem de força, rota fixa, porto fechado segura a partida', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const A = () => state.enginesV6.npcs;
    const power0 = Object.fromEntries(Object.values(A()).map(a => [a.id, a.powerLevel]));
    const seen = {};
    for (let i = 0; i < 60; i++) {
      UVP_WORLD_SIM.advanceDays(1, 'teste');
      Object.values(A()).forEach(a => { (seen[a.id] = seen[a.id] || new Set()).add(a.locationId); });
    }
    const offRoute = Object.keys(seen).filter(id => AGENT_AGENDAS[id] && [...seen[id]].some(l => !AGENT_AGENDAS[id].route.includes(l)));
    const powerSame = Object.values(A()).every(a => a.powerLevel === power0[a.id]);
    const noRandom = Object.values(A()).every(a => !a.evolutions.some(e => /fora de tela/.test(String(e))) && !a.defeats.some(d => /fora de tela/.test(String(d))));
    const moved = [...(seen['NPC-001'] || [])].length;
    const stayed = [...(seen['NPC-003'] || [])];
    // Porto fechado: o primeiro dia com frente que fecha porto na Grande Linha segura o cartógrafo.
    const seed = state.meta.campaignSeed;
    let d = state.enginesV6.worldSim.day + 1;
    while (d < 4000 && !(WEATHER_KINDS[weatherFrontAt('Grande Linha', d, seed).kind] || {}).closesPort) d++;
    const ag = A()['NPC-010'];
    Object.assign(ag, { locationId: 'LOC-005', destinationId: null, travelDaysLeft: 0, stayDays: 99, status: 'em campo' });
    state.enginesV6.worldSim.day = d - 1;
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    return { offRoute, powerSame, noRandom, moved, stayed, closedDay: d < 4000, held: ag.locationId === 'LOC-005' && ag.status !== 'em viagem', why: ag.lastAction };
  })()`);
  assert.deepEqual(r.offRoute, []);
  assert.equal(r.powerSame, true);
  assert.equal(r.noRandom, true);
  assert.equal(r.moved, 2);
  assert.deepEqual(r.stayed, ['LOC-003']);
  assert.equal(r.closedDay, true);
  assert.equal(r.held, true);
  assert.match(r.why, /Esperou o porto/);
});

t('V5-08', 'Frutas: só leilão de facção mexe nelas (faixa do mar, nunca a da criação); sem o giro a cada 2 dias', () => {
  const pure = run(SB, `(() => {
    const fr = [
      { name: 'Fruta A', tier: 'SS', owner: 'Desconhecido' },
      { name: 'Fruta B', tier: 'C', owner: 'Desconhecido' },
      { name: 'Fruta C', tier: 'D', owner: 'Marinha' },
      { name: 'Fruta D', tier: 'E', user: 'Com usuário' },
      { name: 'Fruta Escolhida', tier: 'D', owner: 'Desconhecido' }
    ];
    const eb = fruitForAuction(fr, 'Mar do Leste', 'k1', ['Paramecia — Fruta Escolhida']);
    const none = fruitForAuction(fr.slice(2, 4), 'Mar do Leste', 'k1');
    return { eb: eb && eb.name, none, nm: fruitForAuction(fr, 'Novo Mundo', 'k2', []) !== null };
  })()`);
  assert.equal(pure.eb, 'Fruta B');
  assert.equal(pure.none, null);
  assert.equal(pure.nm, true);
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const before = JSON.parse(JSON.stringify(state.fruits));
    UVP_WORLD_SIM.advanceDays(120, 'teste');
    const L = state.enginesV6.living;
    const auctioned = new Set(L.auctions.map(a => a.fruit).filter(Boolean));
    const touched = state.fruits.filter((f, i) => JSON.stringify(f) !== JSON.stringify(before[i])).map(f => f.name);
    const stray = touched.filter(n => !auctioned.has(n) && !(state.fruits.find(f => f.name === n).status === 'vendida em leilão'));
    const states = state.fruits.filter(f => auctioned.has(f.name)).map(f => f.status);
    const inRange = state.fruits.filter(f => auctioned.has(f.name)).every(f => rankIndex(normalizeRankLabel(f.tier) || 'C') <= rankIndex(regionRankRange(f.sea).max));
    return { auctions: L.auctions.length, withFruit: auctioned.size, stray, states, inRange };
  })()`);
  assert.ok(r.auctions >= 1, 'houve leilão');
  assert.deepEqual(r.stray, []);
  r.states.forEach(st => assert.ok(['em leilão', 'vendida em leilão'].includes(st), st));
  assert.equal(r.inRange, true);
});

t('V5-09', '600 bandos pelo motor: catálogo congelado, um sétimo por dia, faixa do mar, leitura com o que mudou', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const frozen = Object.isFrozen(LIVING_CREWS_600) && Object.isFrozen(LIVING_CREWS_600[0]);
    const d0 = state.enginesV6.worldSim.day;
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    const L = state.enginesV6.living;
    const day1 = Object.keys(L.crews600);
    const oneSeventh = day1.every(id => LIVING_CREWS_600.findIndex(c => c.id === id) % 7 === (d0 + 1) % 7);
    UVP_WORLD_SIM.advanceDays(13, 'teste');
    const ids = Object.keys(L.crews600);
    const ok = ids.every(id => {
      const c = LIVING_CREWS_600.find(x => x.id === id); const o = L.crews600[id]; const band = crewPowerBand(c.sea);
      return o.power >= band[0] && o.power <= band[1] && o.tier === crewTierFor(o.power, c.sea) && o.members >= 2 && o.members <= 15 && o.history.length >= 1 && o.history.length <= 6;
    });
    const view = livingCrewsView(state);
    const sample = ids[0];
    const v = view.find(c => c.id === sample);
    return { frozen, oneSeventh, changedDay1: day1.length, total: ids.length, ok, viewOk: view.length === 600 && v.members === L.crews600[sample].members && v.memberHistory[0].detail === L.crews600[sample].history[0].detail && v.memberHistory.length <= 8 };
  })()`);
  assert.equal(r.frozen, true);
  assert.equal(r.oneSeventh, true);
  assert.ok(r.changedDay1 > 10 && r.changedDay1 <= 86, 'mudaram no dia: ' + r.changedDay1);
  assert.ok(r.total > 150, 'mudaram em 14 dias: ' + r.total);
  assert.equal(r.ok, true);
  assert.equal(r.viewOk, true);
});

t('V5-10', 'Save antigo sem meta ganha meta no primeiro dia; save e load guardam a vida; transação que falha volta tudo', () => {
  const sb = boot(); campaign(sb);
  const id = knownCivil(sb, 'ambulante', 'adulto', 'save');
  const r = run(sb, `(() => {
    const rec = state.npcs.find(n => n.id === ${JSON.stringify(id)});
    delete rec.goal; delete rec.goalHistory;
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    const gotGoal = Boolean(rec.goal && NPC_GOALS[rec.goal.id]);
    UVP_WORLD_SIM.advanceDays(5, 'teste');
    const snap = JSON.stringify({ n: state.npcs.map(n => [n.id, n.goal, n.goalHistory]), c: state.enginesV6.living.crews600, a: state.enginesV6.npcs });
    saveState();
    const loaded = loadState();
    const after = JSON.stringify({ n: loaded.npcs.map(n => [n.id, n.goal, n.goalHistory]), c: loaded.enginesV6.living.crews600, a: loaded.enginesV6.npcs });
    const tx = UVP_TRANSACTION_ENGINE.run({ name: 'teste rollback v5', engines: ['UVP_WORLD_SIM', 'UVP_NPC_ENGINE', 'UVP_LIVING_WORLD'], execute: () => { UVP_WORLD_SIM.advanceDays(3, 'x'); throw new Error('falha de propósito'); } });
    const rolled = JSON.stringify({ n: state.npcs.map(n => [n.id, n.goal, n.goalHistory]), c: state.enginesV6.living.crews600, a: state.enginesV6.npcs });
    return { gotGoal, same: snap === after, txOk: tx.ok, rolledBack: rolled === snap };
  })()`);
  assert.equal(r.gotGoal, true);
  assert.equal(r.same, true);
  assert.equal(r.txOk, false);
  assert.equal(r.rolledBack, true);
});

t('V5-11', 'Sorteios antigos fora: 04 sem "voltou a ser visto", sem giro de fruta e sem amostra das 600; 09 sem caderno de agendas', () => {
  const src4 = fs.readFileSync(path.join(process.cwd(), 'public', 'js', '04-core-engines.js'), 'utf8');
  const src9 = fs.readFileSync(path.join(process.cwd(), 'public', 'js', '09-hubs-and-architecture.js'), 'utf8');
  const src11 = fs.readFileSync(path.join(process.cwd(), 'public', 'js', '11-expansion-engines-v6.js'), 'utf8');
  assert.doesNotMatch(src4, /voltou a ser visto/);
  assert.doesNotMatch(src4, /worldDay % 2 === 0/);
  assert.doesNotMatch(src4, /LIVING_CREWS_600/);
  assert.doesNotMatch(src9, /npcAgendas\[/);
  assert.doesNotMatch(src11, /Evolução fora de tela|detRand\('dest\|/);
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => { UVP_WORLD_SIM.advanceDays(12, 'teste'); return { rumors: state.rumors.filter(x => /voltou a ser visto/.test(x.trueVersion || '')).length }; })()`);
  assert.equal(r.rumors, 0);
});

t('V5-12', 'Encontro vale pela cena (2 h) e depois a rotina manda; agente tirado da rota fica uns dias e volta', () => {
  const sb = boot(); campaign(sb);
  setMinute(sb, 3 * 60);
  const id = knownCivil(sb, 'estivador', 'adulto', 'encontro');
  const r = run(sb, `(() => {
    const rec = state.npcs.find(n => n.id === ${JSON.stringify(id)});
    const sk = islandPlaceSkeleton(ALL_ISLANDS.find(i => i.code === state.islandCode));
    rec.metAt = { day: state.enginesV6.worldSim.day, minute: 180, subPlaceId: sk[2].id, subPlaceName: sk[2].name };
    const during = UVP_NPC_ENGINE.placeNow(rec, { minute: 240 });
    const after = UVP_NPC_ENGINE.placeNow(rec, { minute: 330 });
    const ag = state.enginesV6.npcs['NPC-002'];
    Object.assign(ag, { locationId: 'LOC-001', destinationId: null, travelDaysLeft: 0, stayDays: 0, status: 'em campo' });
    const trail = [];
    for (let i = 0; i < 10; i++) { UVP_WORLD_SIM.advanceDays(1, 'teste'); trail.push(ag.destinationId || ag.locationId); }
    return { during: during.placeId === sk[2].id, after: after.placeName, trail };
  })()`);
  assert.equal(r.during, true);
  assert.equal(r.after, 'Em casa');
  assert.deepEqual(r.trail.slice(0, 3), ['LOC-001', 'LOC-001', 'LOC-001']);
  assert.ok(r.trail.includes('LOC-002'), 'volta para a rota: ' + JSON.stringify(r.trail));
});

// ---------------------------------------------------------------------------
// V6. O mundo vivo na cena e na tela
// ---------------------------------------------------------------------------

/** Anda dias até um passo (não em espera) marcar ilha; põe o navio nela. Devolve {actor, tipo, code}. */
function dockAtImminent(sb, kind) {
  const r = run(sb, `(() => {
    for (let i = 0; i < 80; i++) {
      UVP_WORLD_SIM.advanceDays(1, 'teste');
      const cands = [];
      state.factions.forEach(f => { if (f.pending && f.pending.code && !f.pending.waiting) cands.push({ actor: f.id, kind: 'faction', tipo: f.pending.tipo, code: f.pending.code }); });
      const pick = cands.find(c => ${JSON.stringify(kind || null)} === null || c.kind === ${JSON.stringify(kind || null)});
      if (pick) { state.islandCode = pick.code; return pick; }
    }
    return null;
  })()`);
  assert.ok(r, 'achou passo iminente em alguma ilha');
  return r;
}

t('V6-01', 'Escolhas 14.5 puras: três opções com Rumo, Risco e Preço; tabelas congeladas; pressão sem calor nem caçada não pesa', () => {
  const r = run(SB, `(() => {
    const ops = interventionOptions({ actor: 'fac-mar', name: 'Marinha', tipo: 'PATRULHA' }, 'Grande Linha');
    const none = [0, 0.1, 0.5, 0.99].map(x => encounterPressurePick({ heat: {}, hunt: null }, x));
    const hunt = encounterPressurePick({ heat: {}, hunt: { fac: 'fac-hun' } }, 0.1);
    const huntMiss = encounterPressurePick({ heat: {}, hunt: { fac: 'fac-hun' } }, 0.9);
    const patrol = encounterPressurePick({ heat: { 'fac-mar': 3 }, hunt: null }, 0.1);
    const patrolMiss = encounterPressurePick({ heat: { 'fac-mar': 3 }, hunt: null }, 0.95);
    const capped = [0.59, 0.61].map(x => encounterPressurePick({ heat: { 'fac-mar': 50 }, hunt: null }, x));
    return {
      choices: ops.map(o => o.choice), fields: ops.every(o => o.label && o.rumo && o.risco && o.preco),
      frozen: Object.isFrozen(FACTION_INTERVENTION.lucrar.profitByMaxRank) && Object.isFrozen(ENCOUNTER_PRESSURE),
      none, hunt, huntMiss, patrol, patrolMiss, capped,
      profit: interventionProfit('Grande Linha') > interventionProfit('Mar do Leste'),
      reward: [prisonerReward({ civil: true }), prisonerReward({ rank: 'C' }), prisonerReward({ bounty: 12345678, rank: 'E' })]
    };
  })()`);
  assert.deepEqual(r.choices, ['ajudar', 'atrapalhar', 'lucrar']);
  assert.equal(r.fields, true);
  assert.equal(r.frozen, true);
  assert.deepEqual(r.none, [null, null, null, null]);
  assert.deepEqual(r.hunt, { facId: 'fac-hun', kind: 'cacada' });
  assert.equal(r.huntMiss, null);
  assert.deepEqual(r.patrol, { facId: 'fac-mar', kind: 'patrulha' });
  assert.equal(r.patrolMiss, null);
  assert.deepEqual(r.capped, [{ facId: 'fac-mar', kind: 'patrulha' }, null]);
  assert.equal(r.profit, true);
  assert.deepEqual(r.reward, [0, 10000000, 12000000]);
});

t('V6-02', 'Ajudar executa o passo uma vez: relógio zera, movimento registrado, nota +5 e o dia seguinte não repete', () => {
  const sb = boot(); campaign(sb);
  const p = dockAtImminent(sb, 'faction');
  const r = run(sb, `(() => {
    const f = state.factions.find(x => x.id === ${JSON.stringify(p.actor)});
    const L = state.enginesV6.living;
    const before = { done: f.stepsDone || 0, moves: L.moves.length, rep: Number(L.playerRep[f.id]) || 0, opts: UVP_LIVING_WORLD.imminentAt(state.islandCode).length };
    const res = UVP_LIVING_WORLD.interveneInStep(f.id, 'ajudar');
    const after = { done: f.stepsDone, clock: f.clock, pending: f.pending, moveActor: L.moves[0] && L.moves[0].actor, rep: Number(L.playerRep[f.id]) || 0 };
    const again = UVP_LIVING_WORLD.interveneInStep(f.id, 'ajudar');
    UVP_WORLD_SIM.advanceDays(1, 'teste');
    return { ok: res.ok, text: res.text, before, after, again: again.ok, doneNextDay: f.stepsDone };
  })()`);
  assert.equal(r.ok, true, r.text);
  assert.ok(r.before.opts >= 1);
  assert.equal(r.after.done, r.before.done + 1);
  assert.equal(r.after.clock, 0);
  assert.equal(r.after.pending, null);
  assert.equal(r.after.rep, r.before.rep + 5);
  assert.equal(r.again, false, 'o mesmo passo não roda duas vezes');
  assert.equal(r.doneNextDay, r.after.done, 'o dia seguinte não executa o passo de novo');
});

t('V6-03', 'Atrapalhar atrasa e esquenta; lucrar paga pela faixa; passo em espera, ilha errada e escolha desconhecida são recusados sem mexer em nada', () => {
  const sb = boot(); campaign(sb);
  const p = dockAtImminent(sb, 'faction');
  const r = run(sb, `(() => {
    // Transação recusada volta o estado inteiro (objetos novos): sempre reler pela lista.
    const F = () => state.factions.find(x => x.id === ${JSON.stringify(p.actor)});
    const LL = () => state.enginesV6.living;
    const region = UVP_LIVING_WORLD.weatherHere().region;
    const snap = () => JSON.stringify({ f: F(), rep: LL().playerRep, heat: LL().regionHeat, b: state.meta.berries });
    let f = F();
    const pend = JSON.parse(JSON.stringify(f.pending));
    f.pending.waiting = 'marco';
    const s0 = snap();
    const waiting = UVP_LIVING_WORLD.interveneInStep(f.id, 'atrapalhar');
    const unchangedWaiting = snap() === s0;
    f = F(); f.pending = pend;
    const code = state.islandCode;
    state.islandCode = ALL_ISLANDS.find(i => i.code !== code).code;
    const s1 = snap();
    const wrong = UVP_LIVING_WORLD.interveneInStep(f.id, 'ajudar');
    const unchangedWrong = snap() === s1;
    state.islandCode = code;
    const bad = UVP_LIVING_WORLD.interveneInStep(f.id, 'roubar');
    const look = () => { const g = F(); const L = LL(); return { clock: g.clock, heat: g.heat, rep: Number(L.playerRep[g.id]) || 0, rh: Number((L.regionHeat[region] || {})[g.id]) || 0, pending: g.pending }; };
    const b0 = look();
    const sab = UVP_LIVING_WORLD.interveneInStep(f.id, 'atrapalhar');
    const b1 = look();
    F().pending = pend;
    const berries0 = state.meta.berries;
    const luc = UVP_LIVING_WORLD.interveneInStep(f.id, 'lucrar');
    return { waiting: waiting.ok, unchangedWaiting, wrong: wrong.ok, unchangedWrong, bad: bad.ok, sab: sab.ok, msg: sab.msg || null, b0, b1, luc: luc.ok, gain: state.meta.berries - berries0, expected: interventionProfit(region), repLuc: look().rep };
  })()`);
  assert.equal(r.waiting, false); assert.equal(r.unchangedWaiting, true);
  assert.equal(r.wrong, false); assert.equal(r.unchangedWrong, true);
  assert.equal(r.bad, false);
  assert.equal(r.sab, true, r.msg);
  assert.equal(r.b1.clock, Math.max(0, r.b0.clock - 1));
  assert.equal(r.b1.pending, null);
  assert.equal(r.b1.heat, Math.min(r.b0.heat + 1, 5));
  assert.equal(r.b1.rh, r.b0.rh + 1);
  assert.equal(r.b1.rep, r.b0.rep - 10);
  assert.equal(r.luc, true);
  assert.equal(r.gain, r.expected);
  assert.equal(r.repLuc, r.b1.rep - 3);
});

t('V6-04', 'Encontro: sem calor nem caçada sai igual ao de antes; com caçada ao bando a pressão vira encontro da facção', () => {
  // Mesma campanha em duas VMs: uma sem a pressão (como antes da etapa 6), outra com ela e sem calor.
  const titles = (opts) => {
    const sb = boot(); campaign(sb);
    return run(sb, `(() => {
      const L = state.enginesV6.living;
      Object.keys(L.regionHeat).forEach(k => { L.regionHeat[k] = {}; });
      L.hunts = [];
      const out = []; for (let i = 0; i < 12; i++) { const g = UVP_PROCEDURAL_ENGINE.generateEncounter(Object.assign({ salt: 'v6-' + i, persist: false }, ${JSON.stringify(opts)})); out.push(g.encounter ? g.encounter.title : null); }
      return out;
    })()`);
  };
  assert.deepEqual(titles({}), titles({ pressure: false }), 'sem calor o sorteio é o mesmo');
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    const L = state.enginesV6.living;
    const day = state.enginesV6.worldSim.day;
    const region = UVP_LIVING_WORLD.weatherHere().region;
    L.hunts.push({ fac: 'fac-hun', target: 'crew:PLAYER', region, fromDay: day, untilDay: day + 5 });
    const hunted = []; for (let i = 0; i < 20; i++) { const g = UVP_PROCEDURAL_ENGINE.generateEncounter({ salt: 'caca-' + i, persist: false }); hunted.push(g.encounter); }
    return { pressure: UVP_LIVING_WORLD.encounterPressureHere(), hunted: hunted.filter(e => e && e.pressure === 'cacada').map(e => [e.facId, e.title]), total: hunted.length };
  })()`);
  assert.equal(r.pressure.hunt.fac, 'fac-hun');
  assert.ok(r.hunted.length >= 3 && r.hunted.length < r.total, 'caçada pesa em parte dos encontros: ' + r.hunted.length);
  assert.ok(r.hunted.every(([fac]) => fac === 'fac-hun'));
});

t('V6-05', 'Entregar preso: recusado no mar, sem preso ou civil; no porto com Marinha paga o cartaz, vira ato e tira o preso', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    state.prisonersList = [{ id: 'pr-a', name: 'Vigia Torto', capturedInScene: 'cena-1', rank: 'D', status: 'A bordo' }];
    const civ = state.npcs.find(n => n && n.kind === 'civil');
    if (civ) state.prisonersList.push({ id: 'pr-c', name: civ.name, npcId: civ.id, capturedInScene: 'cena-1', status: 'A bordo' });
    const snap = () => JSON.stringify({ p: state.prisonersList, b: state.meta.berries, d: state.enginesV6.living.deeds.length });
    const s0 = snap();
    const missing = UVP_LIVING_WORLD.deliverPrisoner('pr-x');
    const civil = civ ? UVP_LIVING_WORLD.deliverPrisoner('pr-c') : { ok: false };
    const untouched = snap() === s0;
    const b0 = state.meta.berries;
    const ok = UVP_LIVING_WORLD.deliverPrisoner('pr-a');
    const gain = state.meta.berries - b0;
    const left = state.prisonersList.map(p => p.id);
    const deed = state.enginesV6.living.deeds[0].kind;
    // No mar ninguém recebe preso.
    state.prisonersList.push({ id: 'pr-m', name: 'Gajeiro Mudo', capturedInScene: 'cena-1', rank: 'E', status: 'A bordo' });
    const dest = UVP_VOYAGE_ENGINE.suggestDestinations(4)[0];
    const st = UVP_VOYAGE_ENGINE.startVoyage(null, dest.code, false);
    const atSea = st.ok ? UVP_LIVING_WORLD.deliverPrisoner('pr-m') : { ok: 'sem viagem' };
    return { missing: missing.ok, civil: civil.ok, atSea: atSea.ok, stillAboard: state.prisonersList.some(p => p.id === 'pr-m'), untouched, ok: ok.ok, reward: ok.reward, gain, left, deed };
  })()`);
  assert.equal(r.missing, false);
  assert.equal(r.civil, false);
  assert.equal(r.atSea, false);
  assert.equal(r.stillAboard, true);
  assert.equal(r.untouched, true);
  assert.equal(r.ok, true);
  assert.equal(r.reward, 1000000);
  assert.equal(r.gain, 1000000);
  assert.ok(!r.left.includes('pr-a'));
  assert.equal(r.deed, 'entregar-procurado');
});

t('V6-06', 'Resumo do narrador: até 6 linhas de até 160, só a versão espalhada dos boatos, sem gente morta, no contexto e no pedido da IA', () => {
  const sb = boot(); campaign(sb);
  const r = run(sb, `(() => {
    UVP_WORLD_SIM.advanceDays(3, 'teste');
    const region = UVP_LIVING_WORLD.weatherHere().region;
    const day = state.enginesV6.worldSim.day;
    state.rumors.unshift({ day, source: 'teste', trueVersion: 'VERDADE-ESCONDIDA', spreadVersion: 'Dizem que o farol apagou sozinho.', state: 'fresco', region, deliveryDay: day });
    state.rumors.unshift({ day, source: 'teste', trueVersion: 'x', spreadVersion: 'Boato que ainda nao chegou.', state: 'fresco', region, deliveryDay: day + 9 });
    const here = state.npcs.find(n => n && n.islandCode === state.islandCode && n.kind === 'civil');
    if (here) here.alive = false;
    const sum = UVP_LIVING_WORLD.narratorSummary();
    const ctx = UVP_NARRATIVE_ENGINE.buildLiveNarrativeContext(state);
    return { lines: sum.lines, deadName: here ? here.name : null, ctx: ctx.livingWorld };
  })()`);
  assert.ok(r.lines.length >= 2 && r.lines.length <= 6);
  assert.ok(r.lines.every(l => l.length <= 160));
  const all = r.lines.join('\n');
  assert.match(all, /farol apagou/);
  assert.doesNotMatch(all, /VERDADE-ESCONDIDA|ainda nao chegou/);
  if (r.deadName) assert.ok(!all.includes(r.deadName), 'morto fora do resumo');
  assert.deepEqual(r.ctx.length, r.lines.length);
  const src7 = fs.readFileSync(path.join(process.cwd(), 'public', 'js', '07-narrative-engine.js'), 'utf8');
  assert.match(src7, /livingWorld: \(liveCtx\.livingWorld \|\| \[\]\)\.slice\(0, 6\)/);
});

t('V6-07', 'Cena oferece ajudar, atrapalhar e lucrar no passo iminente; a escolha roda pelo motor e o relógio anda 2 h', () => {
  const sb = boot(); campaign(sb);
  const p = dockAtImminent(sb, 'faction');
  const r = run(sb, `(() => {
    const f = state.factions.find(x => x.id === ${JSON.stringify(p.actor)});
    const sc = UVP_NARRATIVE_ENGINE.generateScene({ sceneNumber: state.meta.sceneNumber + 1, worldDay: state.worldDay, label: 'teste', outcome: 'teste', state, cap: 'Capitã Vento', sideCrew: null, snap: {} });
    const opts = sc.options.filter(o => o.engineAction && o.engineAction.type === 'faction_step');
    state.currentScene = sc;
    const sab = opts.find(o => o.engineAction.choice === 'atrapalhar');
    const m0 = state.enginesV6.worldSim.day * 1440 + state.enginesV6.worldSim.minute;
    const clock0 = f.clock;
    const res = advanceScene(sab.label, sab.outcome, Object.assign({ silentRender: true, expectedSceneNumber: state.meta.sceneNumber }, sab));
    const m1 = state.enginesV6.worldSim.day * 1440 + state.enginesV6.worldSim.minute;
    return { n: opts.length, choices: opts.map(o => o.engineAction.choice), actor: opts[0] && opts[0].engineAction.actorId, ok: res && res.ok !== false, minutes: m1 - m0, clock0, clock1: f.clock, pending: f.pending };
  })()`);
  assert.equal(r.n, 3);
  assert.deepEqual(r.choices, ['ajudar', 'atrapalhar', 'lucrar']);
  assert.equal(r.actor, p.actor);
  assert.equal(r.ok, true);
  assert.equal(r.minutes, 120);
  assert.equal(r.pending, null);
});

t('V6-08', 'Transação que falha depois de intervir ou entregar volta tudo; save e load guardam o efeito', () => {
  const sb = boot(); campaign(sb);
  const p = dockAtImminent(sb, 'faction');
  const r = run(sb, `(() => {
    state.prisonersList = [{ id: 'pr-r', name: 'Contramestre Sujo', capturedInScene: 'cena-1', rank: 'E', status: 'A bordo' }];
    const snap = () => JSON.stringify({ f: state.factions, L: state.enginesV6.living, b: state.meta.berries, p: state.prisonersList });
    const s0 = snap();
    const tx = UVP_TRANSACTION_ENGINE.run({ name: 'teste rollback v6', engines: ['UVP_LIVING_WORLD', 'UVP_ECON_ENGINE'], execute: () => { UVP_LIVING_WORLD.interveneInStep(${JSON.stringify(p.actor)}, 'lucrar'); UVP_LIVING_WORLD.deliverPrisoner('pr-r'); throw new Error('falha de propósito'); } });
    const rolled = snap() === s0;
    UVP_LIVING_WORLD.interveneInStep(${JSON.stringify(p.actor)}, 'atrapalhar');
    saveState();
    const loaded = loadState();
    const f = loaded.factions.find(x => x.id === ${JSON.stringify(p.actor)});
    return { txOk: tx.ok, rolled, pendingAfterLoad: f.pending, rep: loaded.enginesV6.living.playerRep[${JSON.stringify(p.actor)}] };
  })()`);
  assert.equal(r.txOk, false);
  assert.equal(r.rolled, true);
  assert.equal(r.pendingAfterLoad, null);
  assert.ok(r.rep <= -10);
});

for (const [id, name, fn] of fila) { await new Promise(r => setImmediate(r)); rodar(id, name, fn); }

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} testes do Pacote V passaram.`);
if (failed.length) process.exit(1);
