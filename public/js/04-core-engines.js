// === UVP MODULE 04: MOTORES CENTRAIS (MUNDO VIVO, QUERIES, MEMÓRIA, UPDATE & REGISTRO DE PODERES) ===
/**
 * Efeitos do mundo vivo para o dia que acabou de começar: facções, bandos rivais,
 * 600 tripulações, assentos de título, notícias, juros, motores sistêmicos e evento
 * aleatório a cada 3 dias. NÃO avança o relógio: quem chama é
 * UVP_WORLD_SIM.advanceDays (módulo 11), uma vez por dia, dentro da transação dele.
 * @param {string} sourceLabel origem do avanço (ex.: 'automático', 'cena 12', 'Mesa Mestre')
 * @param {object|null} tx transação corrente (para enfileirar eventos no UVP_EVENT_BUS)
 * @returns {{ok: boolean, worldDay: number, fac: string, triggeredRandom?: boolean}}
 */
function stepLivingWorldDay(sourceLabel = 'manual', tx = null) {
  enforceLockedAges();
  // Pick a random faction/culture event
  const ev = WORLD_TICK_EVENTS[(state.worldDay + state.factions.length) % WORLD_TICK_EVENTS.length];

  // Advance independent clocks on factions & other crews
  state.factions.forEach((f, idx) => {
    if ((state.worldDay + idx) % 2 === 0) {
      f.clock = (f.clock + 1) % (f.maxClock + 1);
      if (f.clock === f.maxClock) {
        f.heat = Math.min(5, f.heat + 1);
        f.lastAction = `Movimento grande concluído em ${f.region} (sem esperar o capitão).`;
      } else {
        f.lastAction = `Relógio avançou para ${f.clock}/${f.maxClock} em ${f.region}.`;
      }
    }
  });
  const seasList = ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'];
  state.otherCrews.forEach((c, idx) => {
    c.clock = (c.clock + 1) % (c.maxClock + 1);
    if ((state.worldDay + idx) % 2 === 0) {
      c.power = Math.min(99, (c.power || 50) + 1);
      c.bounty = (c.bounty || 0) + 10000000;
    }
    // Rank natural pelo poder; o rank mostrado fica na faixa do mar onde o bando está (REGION_DIFFICULTY).
    const naturalTier = c.power >= 92 ? 'SSS' : c.power >= 84 ? 'SS' : c.power >= 74 ? 'S' : c.power >= 60 ? 'A' : c.power >= 48 ? 'B' : c.power >= 34 ? 'C' : c.power >= 24 ? 'D' : 'E';
    c.tier = clampRankToRegion(naturalTier, c.sea);
    if ((state.worldDay + idx) % 4 === 0) {
      const gained = (state.worldDay % 2 === 0);
      c.members = Math.max(2, (c.members || 5) + (gained ? 1 : -1));
      c.status = gained ? `Recrutou 1 novo membro (${c.members} trip.).` : `Perdeu/saiu 1 membro após conflito (${c.members} trip.).`;
    } else if (c.clock === 0) {
      // Só muda para um mar cuja faixa de rank comporta o bando (um bando do Novo Mundo não desce ao East Blue).
      const fits = seasList.filter(sea => { const r = regionRankRange(sea); const i = RANK_TIERS.indexOf(naturalTier); return i >= RANK_TIERS.indexOf(r.min) && i <= RANK_TIERS.indexOf(r.max); });
      if (fits.length) c.sea = fits[(state.worldDay + idx) % fits.length];
      c.tier = clampRankToRegion(naturalTier, c.sea);
      c.status = `Mudou de rota para ${c.sea} (${c.tier}).`;
    } else {
      c.status = `Ativa em ${c.sea} · Poder ${c.power} (${c.tier}).`;
    }
  });
  // Sample evolution across the 600 living crews (power, bounty, member join/leave history)
  for (let k = 0; k < 6; k++) {
    const idx = (state.worldDay * 13 + k * 79) % LIVING_CREWS_600.length;
    const lc = LIVING_CREWS_600[idx];
    const gained = (state.worldDay + k) % 2 === 0;
    lc.members = Math.max(2, lc.members + (gained ? 1 : -1));
    lc.power = Math.min(99, Math.max(15, lc.power + (gained ? 1 : -1)));
    const actor = CAP_NAMES[(state.worldDay + k * 3) % CAP_NAMES.length];
    lc.memberHistory.unshift({
      day: state.worldDay,
      who: actor,
      event: gained ? 'Entrada' : 'Saída',
      detail: `${actor} ${gained ? 'entrou no bando' : 'saiu/foi perdido em confronto'} no ${lc.sea}.`
    });
    if (lc.memberHistory.length > 8) lc.memberHistory.length = 8;
    lc.status = gained ? `Recrutou ${actor} (${lc.members} trip.).` : `Perdeu ${actor} (${lc.members} trip.).`;
  }

  // Occasional crew vs crew clash!
  if (state.worldDay % 3 === 0 && state.otherCrews.length >= 2) {
    const a = state.otherCrews[state.worldDay % state.otherCrews.length];
    const b = state.otherCrews[(state.worldDay + 1) % state.otherCrews.length];
    if (a && b && a.id !== b.id) {
      const win = (a.power || 50) >= (b.power || 50) ? a : b;
      const lose = win === a ? b : a;
      win.power = Math.min(99, (win.power || 50) + 2);
      lose.members = Math.max(2, (lose.members || 5) - 1);
      addLedger('CONFRONTO', `${win.name} venceu confronto contra ${lose.name} (perdeu 1 membro).`);
    }
  }

  // Accumulate Morgans Newspaper (never delivered instantly unless player opens/delivers)
  state.morgansNews.unshift({
    day: state.worldDay,
    scope: 'acumulando',
    source: ev.fac,
    headline: ev.headline
  });
  if (state.morgansNews.length > 25) state.morgansNews.length = 25;

  // Rumor Distortion (true version vs spread version)
  state.rumors.unshift({
    day: state.worldDay,
    source: ev.fac,
    trueVersion: ev.distTrue,
    spreadVersion: ev.distSpread,
    state: 'distorcido'
  });
  if (state.rumors.length > 15) state.rumors.length = 15;

  // Living Economy fluctuation
  const eco = state.economy.find(e => e.item === ev.ecoItem) || state.economy[state.worldDay % state.economy.length];
  if (eco) {
    const delta = (state.worldDay % 3 === 0 ? -1 : 1) * ev.ecoDelta;
    eco.price = Math.max(50, eco.price + delta);
    eco.trend = delta > 0 ? 'subindo' : 'caindo';
  }

  // Memory System: LIVING past NPCs (alive !== false) may organically return via rumor/news!
  if (state.worldDay % 4 === 1 && Array.isArray(state.npcs) && state.npcs.length) {
    const living = state.npcs.filter(n => n.alive !== false);
    if (living.length) {
      const ret = living[state.worldDay % living.length];
      ret.lastSeenDay = state.worldDay;
      ret.memoryNote = `Sinal de retorno no Dia ${state.worldDay} (relação: ${ret.relation || 'neutro'}).`;
      state.morgansNews.unshift({
        day: state.worldDay,
        scope: 'acumulando',
        source: 'Memória / Rumor',
        headline: `${ret.name} (${ret.relation || 'neutro'}) voltou a ser visto em circulação — pessoa do passado ainda viva.`
      });
      addLedger('MEMÓRIA', `Retorno possível detectado (vivo): ${ret.name} [${ret.relation || 'neutro'}].`);
    }
  }

  // Trigger Delayed Consequences countdown
  state.delayedConsequences.forEach(dc => {
    if (dc.status === 'aguardando') {
      dc.turnsLeft = Math.max(0, dc.turnsLeft - 1);
      if (dc.turnsLeft === 0) {
        dc.status = 'ativa';
        addLedger('CONSEQUÊNCIA', `Consequência atrasada disparou: ${dc.title}`);
        showToast(`Consequência atrasada ativa: ${dc.title}`, 'err');
      }
    }
  });

  // Devil Fruits circulating in the living world
  if (Array.isArray(state.fruits) && state.fruits.length && state.worldDay % 2 === 0) {
    const fIdx = state.worldDay % state.fruits.length;
    const fr = state.fruits[fIdx];
    const seas = ['East Blue', 'West Blue', 'North Blue', 'South Blue', 'Grand Line', 'Novo Mundo'];
    fr.sea = seas[(state.worldDay + fIdx) % seas.length];
    fr.status = fr.status === 'rumor' ? 'em circulação' : 'rumor';
    fr.rumorNote = `Último boato no Dia ${state.worldDay} vindo de ${fr.sea}.`;
  }

  // Organic Shichibukai, Yonkou & Admiral seat changes (lose seat, vacate, or return!)
  // Player ONLY learns through Morgans Newspaper when delivered, or if nearby.
  if (state.worldDay % 4 === 0 && Array.isArray(state.shichibukai) && state.shichibukai.length) {
    const slot = state.shichibukai[state.worldDay % state.shichibukai.length];
    if (slot.status === 'ativo' && slot.origin !== 'Jogador') {
      slot.prevHolder = slot.name;
      slot.name = `Vaga Aberta #${slot.seat}`;
      slot.status = 'vago';
      slot.note = `Cargo perdido em disputa/incidente no Dia ${state.worldDay}.`;
      state.morgansNews.unshift({ day: state.worldDay, scope: 'acumulando', source: 'Governo Mundial', headline: `Shichibukai #${slot.seat}: ${slot.prevHolder} perdeu o cargo!` });
    } else if (slot.status === 'vago') {
      if (slot.prevHolder) {
        slot.name = slot.prevHolder;
        slot.status = 'ativo';
        slot.note = `Retornou ao cargo no Dia ${state.worldDay}.`;
        state.morgansNews.unshift({ day: state.worldDay, scope: 'acumulando', source: 'Governo Mundial', headline: `Shichibukai #${slot.seat}: ${slot.name} retornou ao cargo!` });
      } else if (state.otherCrews && state.otherCrews.length) {
        const rising = state.otherCrews[state.worldDay % state.otherCrews.length];
        slot.name = `${rising.captain}`;
        slot.status = 'ativo';
        slot.tier = rising.tier || 'A';
        slot.origin = rising.culture;
        slot.note = `Assumiu vaga aberta no Dia ${state.worldDay}.`;
        state.morgansNews.unshift({ day: state.worldDay, scope: 'acumulando', source: 'Jornal do Morgans', headline: `Novo Shichibukai no assento #${slot.seat}: ${slot.name}!` });
      }
    }
  }
  if (state.worldDay % 6 === 0 && Array.isArray(state.yonkou) && state.yonkou.length) {
    const ySlot = state.yonkou[state.worldDay % state.yonkou.length];
    const isNear = (state.meta.startingSea === 'Novo Mundo');
    if (ySlot.status !== 'em disputa') {
      ySlot.prevHolder = ySlot.name;
      ySlot.status = 'em disputa';
      state.morgansNews.unshift({ day: state.worldDay, scope: isNear ? 'entregue' : 'acumulando', source: 'Novo Mundo', headline: `Trono de Yonkou #${ySlot.seat} (${ySlot.prevHolder}) entrou em disputa após confronto.` });
    } else {
      ySlot.status = 'ativo';
      state.morgansNews.unshift({ day: state.worldDay, scope: isNear ? 'entregue' : 'acumulando', source: 'Novo Mundo', headline: `${ySlot.name} retomou e firmou o assento de Yonkou #${ySlot.seat}.` });
    }
  }
  if (state.worldDay % 7 === 0 && Array.isArray(state.admirals) && state.admirals.length) {
    const ad = state.admirals[state.worldDay % state.admirals.length];
    ad.stance = ad.stance === 'Afastado / em revisão' ? 'Retornou à ativa' : 'Afastado / em revisão';
    state.morgansNews.unshift({ day: state.worldDay, scope: 'acumulando', source: 'QG da Marinha', headline: `Movimentação no alto comando: ${ad.name} — ${ad.stance}.` });
  }

  // Dynamic Climate per sea
  if (Array.isArray(state.routeWeather)) {
    const wPool = ['Brisa leve', 'Neblina densa', 'Chuva fina', 'Calmaria', 'Tempestade seca', 'Vento de proa'];
    const rw = state.routeWeather[state.worldDay % state.routeWeather.length];
    if (rw) {
      rw.weather = wPool[(state.worldDay + rw.sea.length) % wPool.length];
      rw.effect = rw.weather.includes('Tempestade') ? 'Desgaste maior em casco/mastro' : rw.weather === 'Calmaria' ? 'Viagem lenta, pesca estável' : 'Efeito moderado na rota';
    }
  }

  // Secret Leak Risk grows organically
  if (Array.isArray(state.secrets)) {
    state.secrets.forEach(sec => {
      if (!sec.leaked) {
        sec.risk = Math.min(100, (sec.risk || 10) + 5);
        if (sec.risk >= 100) {
          sec.leaked = true;
          state.morgansNews.unshift({ day: state.worldDay, scope: 'acumulando', source: 'Vazamento', headline: `Segredo vazado no mar: ${sec.title}` });
          addLedger('SEGREDO', `VAZOU: "${sec.title}" chegou ao Jornal do Morgans.`);
        }
      }
    });
  }

  // Autonomous evolution of the 20 advanced systems
  if (state.advancedSystems) {
    const as = state.advancedSystems;
    if (state.worldDay % 5 === 0) {
      as.cipherPol.heat = Math.min(5, (as.cipherPol.heat || 1) + 1);
      as.cipherPol.status = as.cipherPol.heat >= 4 ? 'alerta' : 'vigilante';
    }
    if (state.worldDay % 4 === 0) {
      as.blackMarket.lots = 1 + (state.worldDay % 5);
      as.tradeBlockades.blocked = state.worldDay % 3 === 0 ? 1 : 0;
      as.tradeBlockades.status = as.tradeBlockades.blocked ? 'estreito bloqueado' : 'estável';
    }
    if (state.worldDay % 6 === 0) {
      as.territoryWar.wars = (as.territoryWar.wars || 0) + 1;
      as.enemyLearning.notes = (as.enemyLearning.notes || 0) + 1;
      as.destinyCards.seeds = (as.destinyCards.seeds || 2) + 1;
    }
  }

  // Natural disasters (#23) & debt interest (#27)
  if (state.worldDay % 9 === 0) {
    const disList = ['Ciclone no estreito', 'Maré anômala', 'Erupção costeira', 'Tempestade elétrica'];
    const dName = disList[state.worldDay % disList.length];
    if (!Array.isArray(state.naturalDisasters)) state.naturalDisasters = [];
    state.naturalDisasters.unshift({ day: state.worldDay, name: dName, note: 'Afeta rotas e preços regionais.' });
    if (state.naturalDisasters.length > 8) state.naturalDisasters.length = 8;
    state.morgansNews.unshift({ day: state.worldDay, scope: 'acumulando', source: 'Clima Extremo', headline: `Desastre natural: ${dName} fecha rotas temporariamente.` });
  }
  if (Array.isArray(state.debts)) {
    state.debts.forEach(db => { if (db.amount > 0) db.amount = Math.round(db.amount * 1.05); });
  }

  if (typeof enforceLockedAges === 'function') enforceLockedAges();
  if (typeof window !== 'undefined') {
    const pulseCorrId = 'PULSE-D' + (state.worldDay || 1) + '-' + String(sourceLabel || 'auto');
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.stepAutonomousWorld === 'function') {
      window.UVP_MEGA_UPGRADE.stepAutonomousWorld(sourceLabel);
    }
    if (window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.stepOnWorldPulse === 'function') {
      window.UVP_SYSTEMIC_ENGINES.stepOnWorldPulse(sourceLabel);
    }
    // Motores v6 e passo do mundo V3 não são chamados daqui: o v6 roda no próprio
    // advanceDays e o V3 ouve WORLD_DAY_STARTED no UVP_EVENT_BUS (módulo 09).
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.revealByContext === 'function') {
      if (sourceLabel === 'manual-autorizado' || String(sourceLabel || '').startsWith('sim-v3-')) {
        window.UVP_LORE_ATLAS.revealByContext({ source: 'Jornal do Morgans (tempo autorizado)' });
      }
    }
    if (window.UVP_EXPANSAO_COLOSSAL && (state.worldDay || 1) % 2 === 0) {
      window.UVP_EXPANSAO_COLOSSAL.revealByWorldContext('Ciclo do Mundo Vivo');
      const exp = window.UVP_EXPANSAO_COLOSSAL;
      const nextEvt = exp.db && Array.isArray(exp.db.events) ? exp.db.events.find(e2 => !exp.isEventActivated(e2.id)) : null;
      if (nextEvt) {
        const kk = exp.ensureExpansaoState();
        if (kk) {
          kk.activatedEvents[nextEvt.id] = true;
          exp.discoverEntity(nextEvt.id, 'rumor', 'Mundo Vivo contínuo');
        }
      }
    }
    if (window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
      window.UVP_CAUSALITY_ENGINE.recordCause({
        type: 'WORLD_PULSE',
        label: `Pulso do Mundo Dia ${state.worldDay} (${sourceLabel})`,
        worldDay: state.worldDay || 1,
        entities: [ev.fac || 'WORLD'],
        engines: ['UVP_WORLD_SIM', 'UVP_SYSTEMIC_ENGINES', 'UVP_ENGINES_V6']
      });
    }
    const dayPayload = { day: state.worldDay || 1, source: sourceLabel };
    if (tx) {
      tx.queueEvent('WORLD_DAY_STARTED', dayPayload, { sourceEngine: 'UVP_WORLD_SIM', correlationId: pulseCorrId + '-START' });
      tx.queueEvent('WORLD_PULSE_COMPLETED', dayPayload, { sourceEngine: 'UVP_WORLD_SIM', correlationId: pulseCorrId });
    } else if (window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.emit === 'function') {
      window.UVP_EVENT_BUS.emit('WORLD_DAY_STARTED', dayPayload, { sourceEngine: 'UVP_WORLD_SIM', correlationId: pulseCorrId + '-START' });
      window.UVP_EVENT_BUS.emit('WORLD_PULSE_COMPLETED', dayPayload, { sourceEngine: 'UVP_WORLD_SIM', correlationId: pulseCorrId });
    }
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.applyVisualAtmosphere === 'function') {
      window.UVP_MEGA_UPGRADE.applyVisualAtmosphere();
    }
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere === 'function') {
      window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
    }
  }

  // Occasional autonomous random event during world tick
  if (state.worldDay % 3 === 0) {
    triggerRandomLivingEvent('mundo vivo');
    return { ok: true, worldDay: state.worldDay, triggeredRandom: true, fac: ev.fac };
  }

  addLedger('MUNDO', `Dia ${state.worldDay} (${sourceLabel}): ${ev.fac} avançou; notícia acumulada no Morgans e rumor distorcido.`);
  return { ok: true, worldDay: state.worldDay, fac: ev.fac };
}

/**
 * Pulso do mundo vivo: avança 1 dia respeitando a trava de tempo manual.
 * É só uma porta de entrada para UVP_WORLD_SIM.advanceDays(1), o único comando
 * de tempo; por isso o botão da Mesa e o pulso dão o mesmo resultado.
 * @param {string} sourceLabel origem ('automático', 'manual-autorizado', 'cena N'...)
 * @returns {{ok: boolean, worldDay: number, fac?: string, triggeredRandom?: boolean}}
 */
function pulseLivingWorld(sourceLabel = 'manual') {
  const tc = ensureTimeControl();
  const src = String(sourceLabel || '');
  const isAuthorized = src === 'manual-autorizado' || src === 'autorizado-jogador' || src.startsWith('sim-v3-');
  if (tc.manualOnly && !isAuthorized) {
    enforceLockedAges();
    return { blockedByTimeLock: true, day: state.worldDay };
  }
  let res;
  if (typeof window !== 'undefined' && window.UVP_WORLD_SIM && typeof window.UVP_WORLD_SIM.advanceDays === 'function') {
    const adv = window.UVP_WORLD_SIM.advanceDays(1, src, { skipVoyageIfSceneAdvanced: true });
    if (!adv || adv.ok === false) {
      return { ok: false, rolledBack: Boolean(adv && adv.rolledBack), error: (adv && (adv.msg || adv.error)) || 'Avanço de dia recusado.' };
    }
    const living = (adv.livingWorld && adv.livingWorld[adv.livingWorld.length - 1]) || {};
    res = Object.assign({ ok: true }, living, { worldDay: state.worldDay });
  } else {
    // Sem o módulo 11 (testes isolados): avança o relógio aqui mesmo.
    state.worldDay += 1;
    res = stepLivingWorldDay(src, null);
    if (typeof saveState === 'function') saveState();
  }
  if (!res.triggeredRandom) {
    updateHeader();
    renderAll();
    if (res.fac) showToast(`Dia Mundial ${state.worldDay}: mundo avançou sozinho (${res.fac}).`, 'info');
  }
  return res;
}

// Deterministic FNV-1a / Mulberry32 PRNG (V3) — zero reliance on Math.random() for gameplay state
let _uvpRngCounter = 0;
function uvpRand(salt = '') {
  _uvpRngCounter = (_uvpRngCounter + 1) | 0;
  const seedBase = (typeof state !== 'undefined' && state)
    ? ((state.rngSeed || 202607) + '|' + (state.worldDay || 1) + '|' + ((state.meta && state.meta.sceneNumber) || 0) + '|' + _uvpRngCounter + '|' + salt)
    : ('boot|' + _uvpRngCounter + '|' + salt);
  let h = 2166136261;
  for (let i = 0; i < seedBase.length; i++) {
    h ^= seedBase.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let t = (h >>> 0) + 0x6D2B79F5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function uvpMakeId(prefix) {
  const n = Math.floor(uvpRand(prefix) * 100000).toString(36);
  const d = (typeof state !== 'undefined' && state) ? (state.worldDay || 1) : 1;
  return `${prefix}-d${d}-${(_uvpRngCounter >>> 0).toString(36)}-${n}`;
}

function triggerRandomLivingEvent(source = 'sorteio') {
  const exec = (tx) => {
    const insideArc = Boolean(state.started && state.arc && state.arc.activePoint > 0);
    const eligible = RANDOM_EVENTS_POOL.filter(ev => !ev.arcOnly || insideArc);
    const totalWeight = eligible.reduce((acc, ev) => acc + (ev.weight || 10), 0);
    let roll = uvpRand('evt-' + source) * totalWeight;
    let ev = eligible[0];
    for (const cand of eligible) {
      roll -= (cand.weight || 10);
      if (roll <= 0) { ev = cand; break; }
    }
    const resultText = ev.effect(state);
    if (!Array.isArray(state.rareEvents)) state.rareEvents = [];
    state.rareEvents.unshift({
      day: state.worldDay,
      kind: ev.kind,
      label: ev.label,
      title: ev.title,
      desc: ev.desc,
      result: resultText,
      source,
      island: state.meta.location || 'Mar aberto'
    });
    if (state.rareEvents.length > 16) state.rareEvents.length = 16;
    if (typeof window !== 'undefined' && window.UVP_WORLD_SYNC && typeof window.UVP_WORLD_SYNC.syncShipHull === 'function') {
      window.UVP_WORLD_SYNC.syncShipHull('meta');
    }
    addLedger('EVENTO', `[${ev.label}] ${ev.title} → ${resultText}`);
    if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
      window.UVP_CAUSALITY_ENGINE.recordCause({
        type: 'LIVING_EVENT',
        label: `[${ev.label}] ${ev.title}`,
        worldDay: state.worldDay || 1,
        entities: [state.meta.location || 'Mar aberto'],
        engines: ['UVP_WORLD_SIM', 'UVP_WORLD_SYNC']
      });
    }
    if (tx) tx.queueEvent('LIVING_EVENT_FIRED', { kind: ev.kind, title: ev.title, result: resultText }, { sourceEngine: 'UVP_WORLD_SIM' });
    else saveState();
    return { ok: true, ev, resultText };
  };
  let out;
  if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
    const txRes = window.UVP_TRANSACTION_ENGINE.run({ name: 'Evento vivo (' + source + ')', engines: ['UVP_WORLD_SIM'], execute: exec });
    if (!txRes.ok) return { ok: false, error: txRes.error };
    out = txRes.result;
  } else {
    out = exec(null);
  }
  updateHeader();
  renderAll();
  if (out && out.ev) showToast(`${out.ev.label}: ${out.ev.title} (${out.resultText})`, out.ev.kind === 'ruim' || out.ev.kind === 'inimigo' || out.ev.kind === 'combate' ? 'err' : 'ok');
  return out;
}

function triggerCrewClash() {
  if (!state.otherCrews || state.otherCrews.length < 2) return { ok: false, reason: 'insufficient_crews' };
  const exec = (tx) => {
    const i = Math.floor(uvpRand('clash-i') * state.otherCrews.length);
    let j = Math.floor(uvpRand('clash-j') * state.otherCrews.length);
    if (j === i) j = (i + 1) % state.otherCrews.length;
    const a = state.otherCrews[i], b = state.otherCrews[j];
    const win = (a.power || 50) >= (b.power || 50) ? a : b;
    const lose = win === a ? b : a;
    win.power = Math.min(99, (win.power || 50) + 3);
    win.bounty = (win.bounty || 0) + 25000000;
    lose.power = Math.max(20, (lose.power || 50) - 2);
    lose.members = Math.max(1, (lose.members || 5) - 1);
    win.status = `Venceu duelo contra ${lose.name}!`;
    lose.status = `Derrotada por ${win.name} (-1 membro).`;
    addLedger('CONFRONTO', `[Duelo Vivo] ${win.name} (${win.tier}) venceu ${lose.name} (${lose.tier}).`);
    if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
      window.UVP_CAUSALITY_ENGINE.recordCause({
        type: 'CREW_CLASH',
        label: `${win.name} venceu ${lose.name}`,
        worldDay: state.worldDay || 1,
        entities: [win.name, lose.name],
        engines: ['UVP_WORLD_SIM']
      });
    }
    if (tx) tx.queueEvent('CREW_CLASH_RESOLVED', { winner: win.name, loser: lose.name }, { sourceEngine: 'UVP_WORLD_SIM' });
    else saveState();
    return { ok: true, win, lose };
  };
  let out;
  if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
    const txRes = window.UVP_TRANSACTION_ENGINE.run({ name: 'Confronto entre tripulações', engines: ['UVP_WORLD_SIM'], execute: exec });
    if (!txRes.ok) return { ok: false, error: txRes.error };
    out = txRes.result;
  } else {
    out = exec(null);
  }
  renderMundo();
  if (out && out.win) showToast(`Confronto: ${out.win.name} venceu ${out.lose.name}!`, 'info');
  return out;
}

function challengeTitleSeat(kind, seatNum, ctx = {}) {
  // TRAVA ABSOLUTA: ninguém (nem jogador nem outra tripulação) assume cargo ou duela à distância manualmente.
  if (!ctx || !ctx.isNarratorEvent) {
    showToast('Bloqueado: cargos e duelos dependem da história, proximidade e vitória (Shichibukai exige convite da Marinha).', 'err');
    return { allowed: false, reason: 'noRemoteDuelOrSeatClaim' };
  }
  const exec = (tx) => {
    if (kind === 'shichibukai') {
      const slot = (state.shichibukai || []).find(x => x.seat === seatNum);
      if (!slot) return { ok: false, allowed: false, reason: 'slot_not_found' };
      if (!ctx.marineInvited || !ctx.respectStory || !ctx.hasFeatsFamePower) {
        return { ok: false, allowed: false, reason: 'shichibukaiRequiresMarineInvite' };
      }
      slot.name = ctx.challengerName || slot.name;
      slot.status = 'ativo';
      slot.tier = ctx.powerTier || 'A';
      slot.origin = ctx.origin || 'Convite Oficial da Marinha';
      slot.note = `Convidado pela Marinha no Dia ${state.worldDay} (feitos, fama e poder reconhecidos).`;
      addLedger('SHICHIBUKAI', `${slot.name} aceitou convite oficial da Marinha para o assento #${seatNum}.`);
      if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
        window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'TITLE_SEAT_CHANGED', label: `Shichibukai #${seatNum}: ${slot.name}`, worldDay: state.worldDay || 1, entities: [slot.name], engines: ['UVP_WORLD_SIM'] });
      }
      if (tx) tx.queueEvent('TITLE_SEAT_CHANGED', { kind, seatNum, name: slot.name }, { sourceEngine: 'UVP_WORLD_SIM' });
      else saveState();
      return { ok: true, allowed: true };
    }
    if (kind === 'yonkou') {
      const slot = (state.yonkou || []).find(x => x.seat === seatNum);
      if (!slot) return { ok: false, allowed: false, reason: 'slot_not_found' };
      if (!ctx.proximity || !ctx.won || !ctx.respectStory) {
        return { ok: false, allowed: false, reason: 'seatTakeoverRequiresProximityAndVictory' };
      }
      slot.name = ctx.challengerName || slot.name;
      slot.status = 'ativo';
      slot.note = `Assumiu posto após confronto próximo e vitória no Dia ${state.worldDay}.`;
      addLedger('YONKOU', `${slot.name} tomou o assento Yonkou #${seatNum} após encontro próximo e vitória.`);
      if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
        window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'TITLE_SEAT_CHANGED', label: `Yonkou #${seatNum}: ${slot.name}`, worldDay: state.worldDay || 1, entities: [slot.name], engines: ['UVP_WORLD_SIM'] });
      }
      if (tx) tx.queueEvent('TITLE_SEAT_CHANGED', { kind, seatNum, name: slot.name }, { sourceEngine: 'UVP_WORLD_SIM' });
      else saveState();
      return { ok: true, allowed: true };
    }
    return { ok: false, allowed: false, reason: 'unsupported_kind' };
  };
  let out;
  if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
    const txRes = window.UVP_TRANSACTION_ENGINE.run({ name: 'Disputa de assento (' + kind + ' #' + seatNum + ')', engines: ['UVP_WORLD_SIM'], throwOnResultFalse: true, execute: exec });
    out = (txRes && txRes.result) ? txRes.result : { allowed: false, reason: txRes.error || 'tx_reverted' };
  } else {
    out = exec(null);
  }
  if (out && out.allowed) renderMundo();
  return out;
}

function toggleAutoTick() {
  const tc = ensureTimeControl();
  if (tc.manualOnly) {
    state.autoTickEnabled = false;
    if (autoTickTimer) { clearInterval(autoTickTimer); autoTickTimer = null; }
    if (typeof showToast === 'function') showToast('Avanço automático pausado; destrave para ligar o pulso contínuo.', 'info');
    if (typeof saveState === 'function') saveState();
    if (typeof renderMundo === 'function') renderMundo();
    return;
  }
  state.autoTickEnabled = !state.autoTickEnabled;
  if (autoTickTimer) { clearInterval(autoTickTimer); autoTickTimer = null; }
  if (state.autoTickEnabled) {
    autoTickTimer = setInterval(() => pulseLivingWorld('automático'), state.autoTickSec * 1000);
    showToast(`Pulso automático ligado (a cada ${state.autoTickSec}s · idades travadas).`, 'ok');
  } else {
    showToast('Pulso automático pausado.', 'info');
  }
  saveState();
  renderMundo();
}

// =========================================================================
// VECTOR SEARCH (COSINE), VOICE & AUDIT
// =========================================================================

function syncStoryQuestsFromWorld() {
  if (!Array.isArray(state.quests)) state.quests = [];
  if (!Array.isArray(state.delayedConsequences)) state.delayedConsequences = [];

  // Normalize existing quests with rich metadata (read-only story links)
  state.quests.forEach(q => {
    if (!q.category) q.category = 'Secundária';
    if (!q.status) q.status = 'ativa';
    if (!q.island) q.island = state.meta.location || 'East Blue';
    if (!q.origin) q.origin = 'Acontecimento orgânico da história';
    if (!q.impact) q.impact = 'Desdobramento ligado ao curso do mundo vivo';
    if (!q.linkedNpc) q.linkedNpc = '—';
    if (!q.linkedItem) q.linkedItem = '—';
    if (!q.linkedFaction) q.linkedFaction = '—';
    if (!Array.isArray(q.progressLog)) q.progressLog = [];
  });

  // Sync organic delayed consequences from active debts & marine heat
  const totalDebt = (state.debts || []).reduce((a, d) => a + (d.amount || 0), 0);
  if (totalDebt > 0 && !state.delayedConsequences.some(dc => dc.autoKey === 'debt-collector')) {
    state.delayedConsequences.push({
      autoKey: 'debt-collector',
      title: `Cobrança clandestina de dívida (${fmtBerries(totalDebt)})`,
      origin: 'Mercado Negro & Dívidas (juros 5%/dia)',
      severity: totalDebt >= 20000 ? 'Alta' : 'Média',
      turnsLeft: 3,
      status: 'aguardando',
      linkedSystem: 'Mercado Negro / Dívidas'
    });
  }
  if (state.marineHeat && state.marineHeat.level >= 2 && !state.delayedConsequences.some(dc => dc.autoKey === 'marine-patrol')) {
    state.delayedConsequences.push({
      autoKey: 'marine-patrol',
      title: `Patrulha reforçada da Marinha (${state.marineHeat.level}★ · ${state.marineHeat.label})`,
      origin: 'Sistema de Justiça & Vigilância da Marinha',
      severity: state.marineHeat.level >= 4 ? 'Crítica' : 'Alta',
      turnsLeft: 2,
      status: 'aguardando',
      linkedSystem: 'Marinha / Wanted'
    });
  }
  if ((state.prisonersList || []).length > 0 && !state.delayedConsequences.some(dc => dc.autoKey === 'prisoner-escape')) {
    const pName = state.prisonersList[0].name;
    state.delayedConsequences.push({
      autoKey: 'prisoner-escape',
      title: `Risco de fuga ou retaliação ligada a ${pName}`,
      origin: 'Prisioneiros & Interrogatório',
      severity: 'Média',
      turnsLeft: 4,
      status: 'aguardando',
      linkedSystem: 'Prisioneiros'
    });
  }
}


function applyCrewActivity(memberId, activityId) {
  const m = (state.crew || []).find(x => String(x.id) === String(memberId));
  const act = CREW_ACTIVITIES.find(a => a.id === activityId);
  if (!m || !act) return { ok: false, msg: 'Tripulante ou atividade inválida.' };
  if (typeof m.stamina !== 'number') m.stamina = 100;
  if (m.restedThisScene) {
    showToast(`${m.name} descansou nesta cena; só poderá agir no próximo dia/cena.`, 'err');
    return { ok: false, msg: 'Descansou nesta cena.' };
  }
  if (act.id !== 'descansar' && m.stamina < act.cost) {
    showToast(`${m.name} está sem estamina suficiente (${m.stamina}% < ${act.cost}%). Coloque para descansar!`, 'err');
    return { ok: false, msg: 'Estamina insuficiente.' };
  }
  const exec = (tx) => {
    const target = (state.crew || []).find(x => String(x.id) === String(memberId));
    if (!target) return { ok: false, msg: 'Tripulante não encontrado.' };
    if (act.id === 'descansar') {
      target.stamina = Math.min(100, (target.stamina || 0) + 45);
      target.restedThisScene = true;
      target.lastActivity = 'Descansou (+45% estamina · livre no próximo dia)';
      addLedger('ESTAMINA', `${target.name} descansou (+45% estamina). Travado para novas ações até mudar a cena/dia.`);
    } else {
      target.stamina = Math.max(0, target.stamina - act.cost);
      target.lastActivity = `${act.label} (-${act.cost}% estamina)`;
      if (!Array.isArray(target.historyLog)) target.historyLog = [];
      target.historyLog.unshift({ day: state.worldDay || 1, text: `Atividade (${act.where}): ${act.label} — ${act.gain}.` });
      if (act.id === 'pescar_conves' && state.survivalState) state.survivalState.rations = Math.min(100, (state.survivalState.rations || 80) + 4);
      if (act.id === 'manutencao_casco') {
        state.meta.hull = Math.min(100, (state.meta.hull || 100) + 3);
        if (typeof window !== 'undefined' && window.UVP_WORLD_SYNC) window.UVP_WORLD_SYNC.syncShipHull('meta');
      }
      if (act.id === 'cozinhar_banquete' && state.crewMorale) state.crewMorale.morale = Math.min(100, (state.crewMorale.morale || 78) + 4);
      addLedger('TRIPULAÇÃO', `${target.name}: ${act.label} (-${act.cost}% estamina).`);
    }
    if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
      window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'CREW_ACTIVITY', label: `${target.name}: ${act.label}`, worldDay: state.worldDay || 1, entities: [String(target.id)], engines: ['UVP_SYSTEMIC_ENGINES', 'UVP_WORLD_SYNC'] });
    }
    if (tx) tx.queueEvent('CREW_ACTIVITY_DONE', { memberId: target.id, activityId: act.id }, { sourceEngine: 'UVP_SYSTEMIC_ENGINES' });
    else saveState();
    return { ok: true, member: target.name, activity: act.label };
  };
  let out;
  if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
    const txRes = window.UVP_TRANSACTION_ENGINE.run({ name: 'Atividade da tripulação (' + m.name + ')', engines: ['UVP_SYSTEMIC_ENGINES', 'UVP_WORLD_SYNC'], resources: ['crew:' + memberId], execute: exec });
    if (!txRes.ok) return { ok: false, error: txRes.error };
    out = txRes.result;
  } else {
    out = exec(null);
  }
  (typeof renderTripulacaoV2 === 'function' ? renderTripulacaoV2() : renderTripulacao());
  if (typeof updateHeader === 'function') updateHeader();
  showToast(act.id === 'descansar' ? `${m.name} descansou (+45% estamina).` : `${m.name} concluiu: ${act.label}!`, 'ok');
  return out;
}

function advanceCrewStaminaAndFreeWill() {
  (state.crew || []).forEach(m => {
    if (typeof m.stamina !== 'number') m.stamina = 100;
    const choseSomething = !!m.lastActivity;
    if (!choseSomething && !m.restedThisScene) {
      const pool = CREW_ACTIVITIES.filter(a => a.id !== 'descansar' && a.cost <= m.stamina);
      if (pool.length) {
        const pick = pool[Math.floor(uvpRand('crew-fw-' + (m.name || '')) * pool.length)];
        m.stamina = Math.max(0, m.stamina - pick.cost);
        if (!Array.isArray(m.historyLog)) m.historyLog = [];
        m.historyLog.unshift({ day: state.worldDay || 1, text: `[Livre arbítrio] Escolheu sozinho: ${pick.label} (guiado por personalidade e sonhos).` });
      }
    }
    if (!m.restedThisScene) m.stamina = Math.min(100, m.stamina + 15);
    m.restedThisScene = false;
    m.lastActivity = '';
  });
}

function syncVectorMemory() {
  ensureVideoIntegrationState();
  if (typeof window !== 'undefined' && window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.rebuildIndex === 'function') {
    const count = window.UVP_VECTOR_MEMORY.rebuildIndex('syncVectorMemory');
    const stats = window.UVP_VECTOR_MEMORY.getStats();
    const pubSample = window.UVP_VECTOR_MEMORY.search('oceano ilha cena tripulacao', { forGm: false, topK: 40 });
    state.vectorIndex = pubSample.map(d => ({
      id: d.id,
      layer: d.layer || 'memoria',
      kind: d.kind || 'Registro',
      owner: d.owner || 'Mundo',
      witnesses: [d.owner || 'Mundo'],
      title: String(d.title || '').slice(0, 120),
      text: String(d.text || '').slice(0, 400),
      importance: d.importance || 3
    }));
    addLedger('MEMORIA', `Memória Vetorial Unificada (UVP_VECTOR_MEMORY v${stats.version}) sincronizada: ${count} documentos (${stats.publicCount} públicos · ${stats.gmOnlyCount} GM · ${stats.vocabSize} termos).`);
    saveState();
    return count;
  }
  const docs = [];
  const push = (layer, kind, owner, title, text, importance = 1, witnesses = []) => {
    docs.push({
      id: `${kind}:${docs.length + 1}`,
      layer,
      kind,
      owner: owner || 'Mundo',
      witnesses: witnesses.length ? witnesses : [owner || 'Mundo'],
      title: String(title || '').slice(0, 120),
      text: String(text || '').slice(0, 600),
      importance
    });
  };
  if (state.currentScene) push('curta', 'cena', 'Tripulação', `Cena ${state.currentScene.id}: ${state.currentScene.title}`, state.currentScene.premise, 5);
  (state.sceneArchive || []).slice(0, 60).forEach(s => push('media', 'cena', 'Tripulação', `${s.id}: ${s.title || ''}`, `${s.text || ''} Escolha: ${s.choice || ''}`, 4));
  (state.storyCards || []).forEach(c => push('memoria', 'estado-mundo', 'Mundo', c.title, `${c.keys || ''} ${c.text || ''}`, 4));
  (state.factions || []).forEach(f => push('longa', 'figura', f.name, f.name, `${f.culture || ''} ${f.relation || ''}`, 3));
  (state.quests || []).forEach(q => push('media', 'missao', q.owner || 'Tripulação', q.title, `${q.status || ''} ${q.goal || ''}`, 4));
  (state.rumors || []).forEach(r => push('media', 'segredo', 'Mundo', r.source || r.title || 'Rumor', `${r.spreadVersion || r.text || ''} ${r.source || ''}`, 3));
  (state.crew || []).forEach(c => push('memoria', 'tripulante', c.name, `${c.name} (${c.role || ''})`, `${c.personality || ''} ${c.bio || ''}`, 5));
  (state.npcs || []).forEach(n => push('longa', 'personagem', n.name, n.name, `${n.role || ''} ${n.culture || ''} ${n.memoryNote || ''}`, 3));
  state.vectorIndex = docs;
  addLedger('MEMORIA', `Índice vetorial sincronizado (fallback): ${docs.length} documentos.`);
  saveState();
  return docs.length;
}

function hybridMemorySearch(query, witnessName = '', opts = {}) {
  if (typeof window !== 'undefined' && window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.search === 'function') {
    const allowGm = Boolean(opts && (opts.forGm === true || opts.includeHiddenTruth === true));
    return window.UVP_VECTOR_MEMORY.search(query || '', {
      witness: witnessName || '',
      forGm: allowGm,
      includeHiddenTruth: allowGm,
      domain: opts && opts.domain ? String(opts.domain) : '',
      locationId: opts && opts.locationId ? String(opts.locationId) : '',
      sea: opts && opts.sea ? String(opts.sea) : '',
      topK: Number((opts && opts.topK) || 20)
    });
  }
  if (!state.vectorIndex || !state.vectorIndex.length) syncVectorMemory();
  const qTokens = tokenize(query || '');
  if (!qTokens.length) return [];
  const candidates = state.vectorIndex.filter(d => {
    if (!witnessName) return true;
    return d.owner === 'Mundo' || d.owner === witnessName || (d.witnesses || []).includes(witnessName);
  });
  const scored = candidates.map(d => {
    const hay = `${d.title} ${d.text} ${d.kind} ${d.owner}`.toLowerCase();
    const dTokens = tokenize(hay);
    let hits = 0;
    qTokens.forEach(t => { if (hay.includes(t)) hits += 1; });
    const lexical = hits / (qTokens.length + 0.5);
    const vecSim = dTokens.length ? (hits / Math.sqrt(dTokens.length * qTokens.length)) : 0;
    return { doc: d, lexical, vecSim, importance: d.importance || 1 };
  }).filter(x => x.lexical > 0);
  const byLex = [...scored].sort((a, b) => b.lexical - a.lexical);
  const byVec = [...scored].sort((a, b) => b.vecSim - a.vecSim);
  const rrf = new Map();
  byLex.forEach((x, idx) => rrf.set(x.doc.id, (rrf.get(x.doc.id) || 0) + 1 / (60 + idx)));
  byVec.forEach((x, idx) => rrf.set(x.doc.id, (rrf.get(x.doc.id) || 0) + 1 / (60 + idx)));
  return scored
    .map(x => ({ ...x.doc, score: ((rrf.get(x.doc.id) || 0) * 100) + x.importance * 0.2 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
}

function buildSessionChecklist() {
  const headHash = (state.ledger && state.ledger[0] && state.ledger[0].hash) ? state.ledger[0].hash : '0000000000000000';
  const openDeadlines = (state.quests || []).filter(q => q.status === 'ativa').length;
  const clocksRunning = (state.worldClocks || []).length;
  const nm = state.newspaperMeta || { accumulated: 0, delivered: 0, rumorsHeard: 0 };
  return [
    { label: 'Jogada do capitão', value: state.pendingChoice ? 'pendente' : 'nenhuma pendente' },
    { label: 'Ponto do arco', value: `ponto ${(state.arc && state.arc.currentPoint) || 1} é o foco da decisão` },
    { label: 'Jornal do Morgans', value: `${nm.accumulated || 0} acumuladas — entregar em cena` },
    { label: 'Prazos urgentes', value: `${openDeadlines} aberto(s) cobrando` },
    { label: 'Relógios do mundo', value: `${clocksRunning} quente(s) andando sem depender do capitão` },
    { label: 'Encontro raro', value: 'recarga' },
    { label: 'Autonomia da tripulação', value: state.crew.length ? 'todos com passo próprio ou ação recente' : 'aguardando recrutamento em arco' },
    { label: 'Ledger de eventos', value: `${(state.ledger || []).length} cena(s)/registro(s) encadeados · hash ${headHash}` }
  ];
}

function exportCodexMarkdown() {
  const lines = [
    '# Cofre do Códex — Uma Vida de Pirata (' + crewDisplayName() + ')',
    `> Exportado em ${new Date().toLocaleString('pt-BR')} · Navio: ${shipDisplayName()} · Dia ${state.worldDay || 1} · Cena ${state.meta.sceneNumber || 0}`,
    '',
    '## Tripulação',
    ...((state.crew || []).length ? state.crew.map(c => `- [[${c.name}]] — ${c.role || 'Tripulante'} (${c.age || '?'} anos) · Voz: ${c.voiceActor || 'pt-BR'}`) : ['- Nenhum tripulante recrutado ainda.']),
    '',
    '## Facções',
    ...((state.factions || []).map(f => `- [[${f.name}]] — ${f.culture || ''} (${f.relation || 'neutra'})`)),
    '',
    '## Missões Ativas',
    ...((state.quests || []).map(q => `- [[${q.title}]] — ${q.status}`)),
    '',
    '## Regras e Travas (33)',
    ...ADVENTURE_RULES_33.map(r => `- **${r.id}. ${r.title}** (${r.tag}): ${r.desc}`),
    '',
    '## Cenas Arquivadas',
    ...((state.sceneArchive || []).length ? state.sceneArchive.map(s => `### [[${s.id}]] ${s.title || ''}\n${s.text || ''}\n- Escolha: ${s.choice || '—'}\n`) : ['- Nenhuma cena gravada ainda.'])
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'cofre-do-codex-lavender.md';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Cofre do Códex (.md) exportado!', 'ok');
}

function exportWorldPackageJson() {
  const pkg = {
    manifest: {
      format: 'covel-world-package-v1',
      app: 'Uma Vida de Pirata — ' + crewDisplayName(),
      exportedAt: new Date().toISOString(),
      ledgerHeadHash: state.meta.ledgerHeadHash || '0000000000000000',
      modules: PROJECTS_INTEGRATED_16.map(p => p.name),
      rulesCount: ADVENTURE_RULES_33.length,
      voicesCount: VOICE_LIBRARY_PTBR.length,
      locksActive: Object.values(state.locks || {}).filter(Boolean).length
    },
    appConfig: state.appConfig,
    voiceAssignments: state.voiceAssignments,
    state
  };
  const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pacote-do-mundo-lavender.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Pacote do mundo (.json) exportado!', 'ok');
}

function fullRereadIntegration() {
  ensureItemsCatalog();
  hydrateCanonRulesAndSupernovas();
  hydrateAllProfiles();
  ensureVideoIntegrationState();
  const indexed = syncVectorMemory();
  const snap = collectFullContextSnapshot();
  const bat = run10SceneAuditBattery('releitura completa');
  saveState();
  renderAll();
  showToast(`Releitura completa concluída: ${indexed} docs na memória · bateria ${bat.passed}/${bat.total} OK.`, 'ok');
  return { indexed, bat, snap };
}


// === UVP_UPDATE_SYSTEM (CP0 — SISTEMA OFICIAL DE ATUALIZACAO FUTURA) ===
(function () {
  const STORE_KEY = 'uvp_update_system_v1';
  const EXCLUSIONS = Object.freeze([
    { id: 'EXCL-CM-DATES', desc: 'Datas antigas / CM / 1522 / Calendário Marítimo', re: /\b1522\b|\bCalendário Marítimo\b|\bCM\b/ },
    { id: 'EXCL-FORCED-TIMESKIP', desc: 'Time skips forçados / prazos Semana ou Mês', re: /\bSemana\s+\d+|\bMês\s+\d+|forcedTimeSkip\s*:\s*true/i },
    { id: 'EXCL-AGE-PROGRESSION', desc: 'Envelhecimento automático (idades devem seguir travadas)', re: /agesLocked\s*:\s*false|ageProgression\s*:\s*true/i },
    { id: 'EXCL-SPOILER-LEAK', desc: 'Exposição de Verdade do Autor fora da Mesa Mestre', re: /exposeAuthorTruthInCodex\s*:\s*true/i },
    { id: 'EXCL-DUP-CODEX-PANELS', desc: 'Remoção do Códex Unificado', re: /removeCodexHubUnified\s*:\s*true/i }
  ]);
  const ROLE_PERMS = {
    player: ['read'],
    gm: ['read', 'write', 'run_tests', 'stage', 'backup', 'rollback', 'read_logs'],
    admin: ['read', 'write', 'run_tests', 'stage', 'backup', 'migrate', 'apply', 'rollback', 'read_logs', 'manage_versions']
  };

  function escHtml(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function redact(txt) {
    return String(txt ?? '')
      .replace(/(api[_-]?key|token|secret|password|authorization|bearer)\s*[:=]\s*(['"]?)([A-Za-z0-9._\-+/=]{6,})\2/gi, '$1=[REDACTED]')
      .replace(/AIza[0-9A-Za-z\-_]{20,}/g, '[REDACTED_API_KEY]')
      .replace(/sk-[A-Za-z0-9]{16,}/g, '[REDACTED_TOKEN]');
  }

  // Pure-JS SHA-256 matching Node crypto.createHash('sha256') identically in any environment
  function sha256Hex(str) {
    const utf8 = unescape(encodeURIComponent(typeof str === 'string' ? str : JSON.stringify(str ?? '')));
    const bytes = [];
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));
    const l = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const hi = Math.floor(l / 0x100000000);
    const lo = l >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < bytes.length; i += 64) {
      const W = new Array(64);
      for (let t = 0; t < 16; t++) {
        W[t] = (bytes[i + t*4] << 24) | (bytes[i + t*4 + 1] << 16) | (bytes[i + t*4 + 2] << 8) | bytes[i + t*4 + 3];
      }
      for (let t = 16; t < 64; t++) {
        const s0 = rr(W[t-15], 7) ^ rr(W[t-15], 18) ^ (W[t-15] >>> 3);
        const s1 = rr(W[t-2], 17) ^ rr(W[t-2], 19) ^ (W[t-2] >>> 10);
        W[t] = (W[t-16] + s0 + W[t-7] + s1) | 0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = rr(e, 6) ^ rr(e, 11) ^ rr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[t] + W[t]) | 0;
        const S0 = rr(a, 2) ^ rr(a, 13) ^ rr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H = H.map((x, idx) => (x + [a,b,c,d,e,f,g,h][idx]) | 0);
    }
    return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }

  function canonicalBody(pkg) {
    return JSON.stringify({
      id: pkg.id || '',
      name: pkg.name || '',
      version: pkg.version || '',
      date: pkg.date || '',
      description: pkg.description || '',
      origin: pkg.origin || '',
      kind: pkg.kind || 'code-package',
      minCompatibleVersion: pkg.minCompatibleVersion || '0.0.0',
      targetVersion: pkg.targetVersion || pkg.version || '',
      dependencies: pkg.dependencies || [],
      affectedComponents: pkg.affectedComponents || [],
      filesAdded: pkg.filesAdded || [],
      filesModified: pkg.filesModified || [],
      filesRemoved: pkg.filesRemoved || [],
      migrations: pkg.migrations || [],
      infrastructureReqs: pkg.infrastructureReqs || [],
      requiredPermissions: pkg.requiredPermissions || [],
      installInstructions: pkg.installInstructions || '',
      requiredTests: pkg.requiredTests || [],
      approvalCriteria: pkg.approvalCriteria || [],
      rollbackSupported: pkg.rollbackSupported !== false,
      payload: pkg.payload || {}
    });
  }

  function parseSemver(v) {
    const m = String(v || '').trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
  }
  function cmpSemver(a, b) {
    const pa = parseSemver(a), pb = parseSemver(b);
    if (!pa || !pb) return NaN;
    for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
    return 0;
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.schema === 'uvp-runtime-updater/v1') return parsed;
      }
    } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:updater-load', e); }
    return {
      schema: 'uvp-runtime-updater/v1',
      installedVersion: '3.1.0',
      role: 'admin',
      staging: null,
      runtimePatches: {},
      backups: [],
      history: [],
      logs: []
    };
  }
  function saveStore(st) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:updater-save', e); }
  }
  function addLog(st, phase, status, message, meta) {
    st.logs.push({
      ts: new Date().toISOString(),
      phase,
      status,
      message: redact(message),
      meta: meta ? JSON.parse(redact(JSON.stringify(meta))) : {}
    });
    if (st.logs.length > 150) st.logs = st.logs.slice(-150);
  }

  function buildSamplePackage() {
    const pkg = {
      id: 'PKG-RUNTIME-311',
      name: 'Pacote de Compatibilidade e Notas de Campo',
      version: '3.1.1',
      date: 'Era Única',
      description: 'Adiciona seção de notas seguras ao runtime preservando travas, idades e dados existentes.',
      origin: 'Mesa Mestre / Autorizado',
      kind: 'module-update',
      minCompatibleVersion: '3.0.0',
      targetVersion: '3.1.1',
      dependencies: [],
      affectedComponents: ['runtimeConfig', 'codexNotes'],
      filesAdded: ['runtime/updateNotes.json'],
      filesModified: [],
      filesRemoved: [],
      migrations: [{ id: 'MIG-RT-001', op: 'set-meta-defaults', idempotent: true, reversible: true, defaults: { updateChannelNote: 'Era Única · Sem time skip' } }],
      infrastructureReqs: ['localStorage'],
      requiredPermissions: ['read', 'write', 'stage', 'backup', 'migrate', 'apply', 'rollback'],
      installInstructions: 'Validar em staging, rodar testes e aplicar atomicamente.',
      requiredTests: ['manifest', 'security', 'compatibility', 'sandbox-migration', 'health', 'rollback'],
      approvalCriteria: ['0 conflitos bloqueantes', 'todas as travas canônicas preservadas', 'idades travadas'],
      rollbackSupported: true,
      payload: {
        runtimeConfig: { safeNotesEnabled: true, preserveAllData: true },
        codexNotes: [{ id: 'NOTE-UP-1', title: 'Registro de Campo Contínuo', summary: 'Adicionado pelo canal oficial sem alterar dados existentes.' }]
      }
    };
    pkg.integrityHash = sha256Hex(canonicalBody(pkg));
    pkg.signature = { signer: 'uvp-local-key', tokenHash: sha256Hex('uvp:' + pkg.id + ':' + pkg.integrityHash).slice(0, 16) };
    return pkg;
  }

  function analyzePackage(pkg, st) {
    const errors = [];
    const warnings = [];
    const securityFindings = [];
    const conflicts = [];

    if (!pkg || typeof pkg !== 'object') {
      return { ok: false, readyToApply: false, errors: ['JSON inválido ou vazio.'], warnings, securityFindings, conflicts };
    }
    ['id', 'name', 'version', 'description', 'origin', 'targetVersion'].forEach(f => {
      if (!pkg[f] || String(pkg[f]).trim() === '') errors.push('Campo obrigatório ausente: ' + f);
    });
    if (!parseSemver(pkg.version) || !parseSemver(pkg.targetVersion)) errors.push('Versão SemVer inválida.');
    const computedHash = sha256Hex(canonicalBody(pkg));
    if (!pkg.integrityHash) errors.push('integrityHash SHA-256 ausente.');
    else if (pkg.integrityHash !== computedHash) errors.push('Falha de integridade: SHA-256 divergente (esperado ' + computedHash.slice(0, 16) + '...).');

    // Compatibility
    const minC = cmpSemver(st.installedVersion, pkg.minCompatibleVersion || '0.0.0');
    const tgtC = cmpSemver(pkg.targetVersion, st.installedVersion);
    if (Number.isNaN(minC) || minC < 0 || Number.isNaN(tgtC) || tgtC < 0) {
      conflicts.push({ type: 'VERSION_INCOMPATIBLE', severity: 'blocking', message: 'Versão instalada (' + st.installedVersion + ') incompatível com min=' + (pkg.minCompatibleVersion || '?') + ' / target=' + pkg.targetVersion });
    }

    // Dependencies & cycle check
    const appliedIds = new Set((st.history || []).filter(h => h.action === 'APPLY').map(h => h.pkgId));
    (pkg.dependencies || []).forEach(d => {
      const did = typeof d === 'string' ? d : d.id;
      if (did === pkg.id || (d && Array.isArray(d.requires) && d.requires.includes(pkg.id))) {
        conflicts.push({ type: 'CIRCULAR_DEPENDENCY', severity: 'blocking', message: 'Dependência circular envolvendo ' + did });
      } else if (!appliedIds.has(did) && !(d && d.optional)) {
        conflicts.push({ type: 'MISSING_DEPENDENCY', severity: 'blocking', message: 'Dependência ausente: ' + did });
      }
    });

    // Security scan
    const serialized = JSON.stringify(pkg.payload || {});
    const rawStr = JSON.stringify(pkg);
    if (/\b(eval\s*\(|new\s+Function\s*\(|execSync|spawnSync|child_process)\b/i.test(serialized)) {
      securityFindings.push({ id: 'SEC-EXEC', severity: 'critical', message: 'Código dinâmico ou shell não permitido detectado.' });
    }
    if (/(AIza[0-9A-Za-z\-_]{20,}|sk-[A-Za-z0-9]{16,})/.test(rawStr)) {
      securityFindings.push({ id: 'SEC-SECRET', severity: 'critical', message: 'Segredo/chave privada detectada no pacote.' });
    }
    if (/selfGrantPermissions|bypassAuth|disableSecurity|locks\s*=\s*\{\s*\}/i.test(serialized)) {
      securityFindings.push({ id: 'SEC-PRIV', severity: 'critical', message: 'Tentativa de escalonamento de privilégios ou remoção de segurança.' });
    }
    if (pkg.payload && pkg.payload.grantPermissions) {
      securityFindings.push({ id: 'SEC-SELF-GRANT', severity: 'critical', message: 'Pacote tentou conceder privilégios a si próprio.' });
    }

    // Canonical locks, exclusions, and data preservation checks
    EXCLUSIONS.forEach(ex => {
      if (ex.re.test(serialized)) {
        conflicts.push({ type: 'INTENTIONAL_EXCLUSION', severity: 'blocking', message: 'Tentativa de reintroduzir recurso removido (' + ex.id + '): ' + ex.desc });
      }
    });
    if (pkg.payload && pkg.payload.resetExistingData === true) {
      conflicts.push({ type: 'DATA_WIPE_RISK', severity: 'blocking', message: 'Pacote tenta redefinir dados existentes do save para padrão vazio.' });
    }
    if (pkg.payload && pkg.payload.locksOverride) {
      conflicts.push({ type: 'LOCKS_CONFLICT', severity: 'approval-required', message: 'Pacote altera travas canônicas existentes; exige aprovação manual.' });
    }
    if ((pkg.filesRemoved || []).length > 0) {
      conflicts.push({ type: 'REMOVAL_APPROVAL', severity: 'approval-required', message: 'Pacote declara remoção de itens (' + pkg.filesRemoved.join(', ') + ').' });
    }

    // Permissions check
    const allowed = new Set(ROLE_PERMS[st.role] || []);
    const missingPerms = (pkg.requiredPermissions || []).filter(p => !allowed.has(p));
    if (missingPerms.length) errors.push('Permissões insuficientes: ' + missingPerms.join(', '));

    const secOk = securityFindings.filter(f => f.severity === 'critical' || f.severity === 'high').length === 0;
    const blocking = conflicts.filter(c => c.severity === 'blocking');
    const approvalReq = conflicts.filter(c => c.severity !== 'blocking');
    const readyToApply = errors.length === 0 && secOk && blocking.length === 0 && approvalReq.length === 0;

    return {
      ok: errors.length === 0 && secOk && blocking.length === 0,
      readyToApply,
      computedHash,
      errors,
      warnings,
      securityFindings,
      conflicts,
      blockingCount: blocking.length,
      approvalRequiredCount: approvalReq.length
    };
  }

  function receivePackage(input, opts = {}) {
    const st = loadStore();
    let pkg;
    try {
      pkg = typeof input === 'string' ? JSON.parse(input) : JSON.parse(JSON.stringify(input));
    } catch (e) {
      addLog(st, 'RECEBIMENTO', 'ERR', 'JSON malformado rejeitado em staging: ' + e.message);
      saveStore(st);
      return { ok: false, error: 'JSON inválido: ' + e.message };
    }
    const analysis = analyzePackage(pkg, st);
    st.staging = {
      receivedAt: new Date().toISOString(),
      approvedConflicts: !!opts.approveConflicts,
      testsPassed: false,
      lastTestReport: null,
      lastStressReport: null,
      analysis,
      package: pkg
    };
    addLog(st, 'STAGING', analysis.ok ? 'ISOLADO' : 'REJEITADO', 'Pacote ' + (pkg.id || 'sem-id') + ' analisado em staging sem alterar o jogo ativo', {
      errors: analysis.errors.length,
      conflicts: analysis.conflicts.length,
      security: analysis.securityFindings.length
    });
    saveStore(st);
    return { ok: true, staging: st.staging };
  }

  function runHealthCheck() {
    const st = loadStore();
    const expAud = window.UVP_EXPANSAO_COLOSSAL && window.UVP_EXPANSAO_COLOSSAL.auditExpansao ? window.UVP_EXPANSAO_COLOSSAL.auditExpansao() : { ok: false, passed: 0, totalChecks: 0, pct: 0, locksCount: 0, uniqueIds: 0 };
    const loreSp = window.UVP_LORE_ATLAS && window.UVP_LORE_ATLAS.auditAntiSpoiler ? window.UVP_LORE_ATLAS.auditAntiSpoiler() : { ok: false, leaks: [] };
    const tc = typeof ensureTimeControl === 'function' ? ensureTimeControl() : { agesLocked: false, manualOnly: true };
    const checks = [
      { id: 'H-LOCKS', ok: expAud.locksCount >= (typeof canonLocksExpected === 'function' ? canonLocksExpected() : 60) && state && state.locks && state.locks.grandLineLockedUntilReady === false, label: 'Travas canônicas', detail: expAud.locksCount + '/' + (typeof canonLocksExpected === 'function' ? canonLocksExpected() : 60) + ' travas íntegras' },
      { id: 'H-EXP', ok: !!expAud.ok, label: 'Expansão & IDs únicos', detail: expAud.passed + '/' + expAud.totalChecks + ' (' + expAud.pct + '%) · ' + expAud.uniqueIds + '/116 IDs' },
      { id: 'H-AGES', ok: tc.agesLocked === true && tc.manualOnly === false, label: 'Tempo vivo & Idades travadas', detail: 'agesLocked=' + tc.agesLocked + ' · manualOnly=' + tc.manualOnly },
      { id: 'H-SPOILER', ok: !!loreSp.ok, label: 'Blindagem Anti-Spoiler', detail: loreSp.ok ? '0 vazamentos' : (loreSp.leaks.length + ' vazamentos') },
      { id: 'H-PERSIST', ok: typeof STORAGE_KEY === 'string' && !!state && state.schemaVersion === CURRENT_SCHEMA_VERSION, label: 'Persistência & Schema', detail: 'schemaVersion=' + (state ? state.schemaVersion : '?') + ' · backups=' + st.backups.length }
    ];
    const ok = checks.every(c => c.ok);
    addLog(st, 'SAUDE', ok ? 'OK' : 'ALERTA', 'Verificação de saúde runtime concluída', { passed: checks.filter(c => c.ok).length, total: checks.length });
    saveStore(st);
    return { ok, checkedAt: new Date().toISOString(), checks, installedVersion: st.installedVersion };
  }

  function runIsolatedTests() {
    const st = loadStore();
    if (!st.staging || !st.staging.package) {
      return { ok: false, error: 'Nenhum pacote em staging para testar.' };
    }
    const pkg = st.staging.package;
    const a = analyzePackage(pkg, st);
    const saveCopy = JSON.parse(JSON.stringify(state || {}));
    const saveHashBefore = sha256Hex(saveCopy);

    // 1. Sandbox migration test on isolated state copy
    let migOk = true;
    try {
      const mList = Array.isArray(pkg.migrations) ? pkg.migrations : [];
      saveCopy.meta = saveCopy.meta || {};
      mList.forEach(m => {
        if (m.reversible === false) migOk = false;
        if (m.op === 'set-meta-defaults' && m.defaults) Object.assign(saveCopy.meta, m.defaults);
      });
    } catch (e) { migOk = false; }

    // 2. Regression & isolated rollback simulation on copy
    const activeSaveHashNow = sha256Hex(state || {});
    const isolationOk = activeSaveHashNow === saveHashBefore;
    const health = runHealthCheck();

    const tests = [
      { name: 'Integridade SHA-256 & Manifesto', ok: a.errors.length === 0 },
      { name: 'Scanner de Segurança & Permissões', ok: a.securityFindings.length === 0 },
      { name: 'Compatibilidade & Exclusões', ok: a.blockingCount === 0 },
      { name: 'Migração Isolada Não-Destrutiva', ok: migOk },
      { name: 'Isolamento do Save Ativo (0 mutação)', ok: isolationOk },
      { name: 'Saúde do Ecossistema (travas canônicas / 13 checks)', ok: health.ok }
    ];
    const allPassed = tests.every(t => t.ok);
    const stFresh = loadStore();
    if (stFresh.staging) {
      stFresh.staging.testsPassed = allPassed;
      stFresh.staging.lastTestReport = { executedAt: new Date().toISOString(), ok: allPassed, tests };
    }
    addLog(stFresh, 'TESTES', allPassed ? 'APROVADO' : 'FALHOU', 'Bateria isolada em staging: ' + tests.filter(t => t.ok).length + '/' + tests.length);
    saveStore(stFresh);
    return stFresh.staging ? stFresh.staging.lastTestReport : { executedAt: new Date().toISOString(), ok: allPassed, tests };
  }

  function runRuntimeStressTest(iterations = 250) {
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const snapJson = JSON.stringify(state || {});
    const baseHash = sha256Hex(snapJson);
    let errors = 0;
    let maxLatencyMs = 0;

    for (let i = 0; i < iterations; i++) {
      const s0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      try {
        const clone = JSON.parse(snapJson);
        clone.worldDay = (clone.worldDay || 1) + 1;
        const h = sha256Hex(clone.meta || {});
        if (!h || h.length !== 64) errors++;
      } catch (e) { errors++; }
      const dt = ((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - s0;
      if (dt > maxLatencyMs) maxLatencyMs = dt;
    }

    // Verify 100-scene causal simulation keeps active state untouched
    const sim = window.UVP_WORLD_STEP_V3 && window.UVP_WORLD_STEP_V3.simulate100ScenesV3 ? window.UVP_WORLD_STEP_V3.simulate100ScenesV3() : { ok: false };
    const afterHash = sha256Hex(JSON.stringify(state || {}));
    const totalMs = Math.round((((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0) * 100) / 100;
    const integrityPreserved = baseHash === afterHash && errors === 0 && !!sim.ok;

    const report = {
      executedAt: new Date().toISOString(),
      iterations,
      sim100Ok: !!sim.ok,
      errors,
      totalMs,
      maxIterationMs: Math.round(maxLatencyMs * 100) / 100,
      integrityPreserved,
      ok: integrityPreserved
    };
    const st = loadStore();
    if (st.staging) st.staging.lastStressReport = report;
    addLog(st, 'ESTRESSE', report.ok ? 'OK' : 'FALHA', 'Teste de estresse runtime (' + iterations + ' ciclos + sim100) em ' + totalMs + 'ms', { errors, integrityPreserved });
    saveStore(st);
    return report;
  }

  function createSeparatedBackup(label) {
    const st = loadStore();
    const backupId = 'bk-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    const codeLayer = JSON.parse(JSON.stringify(st.runtimePatches || {}));
    const dataLayer = JSON.parse(JSON.stringify(state || {}));
    const backup = {
      backupId,
      createdAt: new Date().toISOString(),
      label: label || 'Ponto de restauração manual',
      installedVersion: st.installedVersion,
      codeLayer,
      codeSha256: sha256Hex(codeLayer),
      dataLayer,
      dataSha256: sha256Hex(dataLayer)
    };
    st.backups.unshift(backup);
    if (st.backups.length > 15) st.backups = st.backups.slice(0, 15);
    addLog(st, 'BACKUP', 'CRIADO', 'Backup separado (módulos runtime + dados) criado: ' + backupId);
    saveStore(st);
    return backup;
  }

  function rollbackToBackup(backupId, reason) {
    const st = loadStore();
    const bk = st.backups.find(b => b.backupId === backupId);
    if (!bk) return { ok: false, error: 'Backup não encontrado: ' + backupId };

    // 1. Restore DATA separately
    const restoredData = JSON.parse(JSON.stringify(bk.dataLayer));
    if (sha256Hex(restoredData) !== bk.dataSha256) {
      return { ok: false, error: 'Checksum do backup de dados inválido.' };
    }
    Object.keys(state).forEach(k => delete state[k]);
    Object.assign(state, restoredData);
    const restoredExactSha256 = sha256Hex(state);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:restore', e); }

    // 2. Restore RUNTIME PATCHES separately
    const restoredCode = JSON.parse(JSON.stringify(bk.codeLayer));
    st.runtimePatches = restoredCode;
    st.installedVersion = bk.installedVersion;
    st.history.push({
      action: 'ROLLBACK',
      backupId,
      revertedToVersion: bk.installedVersion,
      reason: reason || 'Rollback solicitado pela Mesa Mestre',
      at: new Date().toISOString()
    });
    addLog(st, 'ROLLBACK', 'OK', 'Rollback comprovado (dados e módulos restaurados separadamente) para versão ' + bk.installedVersion);
    saveStore(st);
    if (typeof renderAll === 'function') renderAll(true);
    return { ok: true, revertedToVersion: bk.installedVersion, dataSha256: restoredExactSha256, exactMatch: restoredExactSha256 === bk.dataSha256 };
  }

  function applyStagedPackage(opts = {}) {
    let st = loadStore();
    if (!st.staging || !st.staging.package) return { ok: false, error: 'Nenhum pacote em staging.' };
    const pkg = st.staging.package;
    const analysis = analyzePackage(pkg, st);
    const conflictOk = analysis.blockingCount === 0 && (analysis.approvalRequiredCount === 0 || !!opts.approveConflicts || !!st.staging.approvedConflicts);

    if (!analysis.ok || !conflictOk) {
      addLog(st, 'APLICACAO', 'BLOQUEADO', 'Aplicação bloqueada por conflito ou verificação pendente em ' + pkg.id);
      saveStore(st);
      return { ok: false, blocked: true, analysis };
    }
    if (!st.staging.testsPassed) {
      const t = runIsolatedTests();
      if (!t.ok) return { ok: false, blocked: true, testReport: t };
      st = loadStore();
    }

    const bk = createSeparatedBackup('Pré-atualização ' + pkg.id + ' (' + st.installedVersion + ' -> ' + pkg.targetVersion + ')');
    st = loadStore();
    try {
      // Idempotent reversible runtime migrations
      (pkg.migrations || []).forEach(m => {
        if (m.op === 'set-meta-defaults' && m.defaults) {
          state.meta = state.meta || {};
          Object.keys(m.defaults).forEach(k => {
            if (state.meta[k] === undefined || opts.overwriteDefaults) state.meta[k] = m.defaults[k];
          });
        }
      });
      if (opts.simulateMidApplyFailure) {
        throw new Error('FALHA_CONTROLADA_SIMULADA: abortando e revertendo via rollback automático.');
      }
      st.runtimePatches[pkg.id] = { version: pkg.targetVersion, appliedAt: new Date().toISOString(), payload: pkg.payload || {} };
      const prevVer = st.installedVersion;
      st.installedVersion = pkg.targetVersion;
      if (typeof saveState === 'function') saveState();
      saveStore(st);

      const health = runHealthCheck();
      if (!health.ok) throw new Error('Saúde pós-atualização reprovada.');

      st = loadStore();
      st.history.push({
        action: 'APPLY',
        pkgId: pkg.id,
        name: pkg.name,
        fromVersion: prevVer,
        toVersion: pkg.targetVersion,
        backupId: bk.backupId,
        integrityHash: pkg.integrityHash,
        at: new Date().toISOString()
      });
      st.staging = null;
      addLog(st, 'APLICACAO', 'SUCESSO', 'Atualização ' + pkg.id + ' (' + pkg.targetVersion + ') aplicada com saúde OK');
      saveStore(st);
      if (typeof renderAll === 'function') renderAll(true);
      return { ok: true, applied: true, fromVersion: prevVer, toVersion: pkg.targetVersion, backupId: bk.backupId, health };
    } catch (err) {
      st = loadStore();
      addLog(st, 'APLICACAO', 'FALHA_ROLLBACK', err.message);
      saveStore(st);
      const rb = rollbackToBackup(bk.backupId, 'Rollback automático: ' + err.message);
      return { ok: false, applied: false, rolledBack: true, error: err.message, rollback: rb };
    }
  }

  function renderPanel(hostEl, onRerender) {
    if (!hostEl) return;
    const st = loadStore();
    const health = runHealthCheck();
    const staged = st.staging;
    const a = staged ? staged.analysis : null;

    hostEl.innerHTML =
      '<div class="uvp-hub-card flex flex-wrap items-center justify-between gap-3">' +
        '<div>' +
          '<strong class="text-slate-100">Infraestrutura Oficial de Atualizações Futuras</strong>' +
          '<div class="uvp-hub-meta">Versão instalada: <span class="tabular-nums text-amber-200">' + escHtml(st.installedVersion) + '</span> · Backups: <span class="tabular-nums">' + st.backups.length + '</span> · Histórico: <span class="tabular-nums">' + st.history.length + '</span> · Saúde: <span class="' + (health.ok ? 'text-emerald-300' : 'text-rose-300') + '">' + (health.ok ? 'Saudável' : 'Alerta') + '</span></div>' +
        '</div>' +
        '<div class="flex flex-wrap gap-1.5">' +
          '<button id="up-load-sample" class="uvp-hub-btn whitespace-nowrap">Carregar Modelo JSON</button>' +
          '<button id="up-backup-now" class="uvp-hub-btn whitespace-nowrap">Criar Backup Agora</button>' +
          '<button id="up-stress-btn" class="uvp-hub-btn whitespace-nowrap">Teste de Estresse</button>' +
          '<button id="up-export-all" class="uvp-hub-btn whitespace-nowrap">Exportar Registro JSON</button>' +
        '</div>' +
      '</div>' +
      '<div class="grid lg:grid-cols-2 gap-3">' +
        '<div class="uvp-hub-card space-y-2">' +
          '<div class="font-semibold text-slate-100">1. Receber Pacote JSON em Staging Isolado</div>' +
          '<textarea id="up-pkg-input" rows="6" class="w-full bg-slate-950 border border-slate-700 rounded-lg p-2 text-[11px] font-mono text-slate-200" placeholder="Cole aqui o pacote JSON oficial de atualização...">' + (staged ? escHtml(JSON.stringify(staged.package, null, 2)) : '') + '</textarea>' +
          '<div class="flex flex-wrap items-center gap-2">' +
            '<button id="up-stage-btn" class="uvp-hub-btn active whitespace-nowrap">Enviar para Staging</button>' +
            '<label class="uvp-hub-btn cursor-pointer whitespace-nowrap">Importar arquivo .json<input id="up-file-in" type="file" accept=".json,application/json" class="hidden" /></label>' +
          '</div>' +
          '<div class="uvp-hub-meta">Nota de arquitetura: no navegador, pacotes aplicam-se sobre configurações/migrações/módulos runtime sem escrita direta em disco do servidor; alterações de código-fonte no repositório utilizam o motor CLI oficial (/scripts/update-engine.mjs).</div>' +
        '</div>' +
        '<div class="uvp-hub-card space-y-2">' +
          '<div class="font-semibold text-slate-100">2. Diagnóstico em Staging, Testes e Aplicação</div>' +
          (staged
            ? '<div class="space-y-1.5 text-[11px]">' +
                '<div class="text-slate-200"><strong>' + escHtml(staged.package.id || '?') + '</strong> · ' + escHtml(staged.package.name || 'Sem nome') + ' (' + escHtml(staged.package.version || '?') + ')</div>' +
                '<div class="uvp-hub-meta tabular-nums">Hash SHA-256: ' + escHtml((staged.package.integrityHash || 'ausente').slice(0, 20)) + '...</div>' +
                (a.errors.length ? '<div class="text-rose-300">Erros: ' + escHtml(a.errors.join(' | ')) + '</div>' : '<div class="text-emerald-300">Manifesto e integridade verificados.</div>') +
                (a.securityFindings.length ? '<div class="text-rose-300">Segurança: ' + escHtml(a.securityFindings.map(f => f.message).join(' | ')) + '</div>' : '<div class="text-emerald-300">Scanner de segurança sem bloqueios.</div>') +
                (a.conflicts.length ? '<div class="text-amber-200">Conflitos (' + a.conflicts.length + '): ' + escHtml(a.conflicts.map(c => c.message).join(' | ')) + '</div>' : '<div class="text-emerald-300">0 conflitos com travas ou exclusões.</div>') +
                (staged.lastTestReport ? '<div class="text-slate-200">Testes: ' + (staged.lastTestReport.ok ? 'Aprovados (' + staged.lastTestReport.tests.length + '/' + staged.lastTestReport.tests.length + ')' : 'Reprovados') + '</div>' : '') +
                '<div class="flex flex-wrap gap-1.5 pt-1">' +
                  '<button id="up-run-tests" class="uvp-hub-btn whitespace-nowrap">Rodar Testes Isolados</button>' +
                  (a.approvalRequiredCount > 0 && a.blockingCount === 0 ? '<button id="up-approve-conf" class="uvp-hub-btn whitespace-nowrap">' + (staged.approvedConflicts ? 'Conflitos Aprovados' : 'Aprovar Conflito Manual') + '</button>' : '') +
                  '<button id="up-apply-btn" class="uvp-hub-btn active whitespace-nowrap">Aplicar Atualização</button>' +
                  '<button id="up-sim-fail-btn" class="uvp-hub-btn whitespace-nowrap">Testar Falha + Rollback</button>' +
                  '<button id="up-discard-stage" class="uvp-hub-btn whitespace-nowrap">Limpar Staging</button>' +
                '</div>' +
              '</div>'
            : '<div class="text-slate-400 py-4">Nenhum pacote em staging. Cole um JSON ou carregue o modelo oficial para iniciar a análise isolada.</div>') +
          '<div id="up-action-out" class="text-[11px] text-amber-200"></div>' +
        '</div>' +
      '</div>' +
      '<div class="grid lg:grid-cols-2 gap-3">' +
        '<div class="uvp-hub-card space-y-2">' +
          '<div class="font-semibold text-slate-100">Backups Separados (Módulos + Dados) & Rollback</div>' +
          (st.backups.length
            ? '<div class="space-y-1.5 max-h-48 overflow-y-auto">' + st.backups.map(b =>
                '<div class="flex items-center justify-between gap-2 border-b border-slate-800 pb-1">' +
                  '<div class="min-w-0"><div class="text-slate-200 truncate">' + escHtml(b.label) + '</div><div class="uvp-hub-meta tabular-nums">' + escHtml(b.backupId) + ' · v' + escHtml(b.installedVersion) + '</div></div>' +
                  '<button data-up-rb="' + escHtml(b.backupId) + '" class="uvp-hub-btn whitespace-nowrap">Rollback</button>' +
                '</div>').join('') + '</div>'
            : '<div class="text-slate-400">Nenhum ponto de restauração criado ainda.</div>') +
        '</div>' +
        '<div class="uvp-hub-card space-y-2">' +
          '<div class="font-semibold text-slate-100">Histórico & Logs Recentes (Segredos Redigidos)</div>' +
          '<div class="space-y-1 max-h-48 overflow-y-auto text-[11px]">' +
            st.logs.slice(-8).reverse().map(l => '<div class="border-b border-slate-800/70 pb-0.5"><span class="text-amber-200 tabular-nums">' + escHtml(l.phase) + '</span> · <span class="text-slate-300">' + escHtml(l.status) + '</span> — ' + escHtml(l.message) + '</div>').join('') +
          '</div>' +
        '</div>' +
      '</div>';

    const outEl = hostEl.querySelector('#up-action-out');
    const setOut = (msg) => { if (outEl) outEl.textContent = msg; };

    const bSample = hostEl.querySelector('#up-load-sample');
    if (bSample) bSample.addEventListener('click', () => {
      const sample = buildSamplePackage();
      receivePackage(sample);
      if (onRerender) onRerender();
    });
    const bStage = hostEl.querySelector('#up-stage-btn');
    if (bStage) bStage.addEventListener('click', () => {
      const raw = (hostEl.querySelector('#up-pkg-input') || {}).value || '';
      const r = receivePackage(raw);
      if (!r.ok) { setOut(r.error); return; }
      if (onRerender) onRerender();
    });
    const fIn = hostEl.querySelector('#up-file-in');
    if (fIn) fIn.addEventListener('change', ev => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => { receivePackage(String(reader.result || '')); if (onRerender) onRerender(); };
      reader.readAsText(f);
    });
    const bTests = hostEl.querySelector('#up-run-tests');
    if (bTests) bTests.addEventListener('click', () => { runIsolatedTests(); if (onRerender) onRerender(); });
    const bAppConf = hostEl.querySelector('#up-approve-conf');
    if (bAppConf) bAppConf.addEventListener('click', () => {
      const cur = loadStore();
      if (cur.staging) { cur.staging.approvedConflicts = !cur.staging.approvedConflicts; saveStore(cur); }
      if (onRerender) onRerender();
    });
    const bApply = hostEl.querySelector('#up-apply-btn');
    if (bApply) bApply.addEventListener('click', () => {
      const res = applyStagedPackage();
      if (!res.ok) setOut(res.error || 'Aplicação bloqueada em staging.');
      if (onRerender) onRerender();
    });
    const bSimFail = hostEl.querySelector('#up-sim-fail-btn');
    if (bSimFail) bSimFail.addEventListener('click', () => {
      const res = applyStagedPackage({ simulateMidApplyFailure: true });
      setOut(res.rolledBack ? 'Falha simulada provocada e revertida via rollback automático (' + res.rollback.revertedToVersion + ').' : 'Simulação concluída.');
      if (onRerender) onRerender();
    });
    const bDisc = hostEl.querySelector('#up-discard-stage');
    if (bDisc) bDisc.addEventListener('click', () => {
      const cur = loadStore();
      cur.staging = null;
      addLog(cur, 'STAGING', 'LIMPO', 'Pacote removido de staging sem alterações no aplicativo');
      saveStore(cur);
      if (onRerender) onRerender();
    });
    const bBk = hostEl.querySelector('#up-backup-now');
    if (bBk) bBk.addEventListener('click', () => { createSeparatedBackup('Backup manual Mesa Mestre'); if (onRerender) onRerender(); });
    const bStress = hostEl.querySelector('#up-stress-btn');
    if (bStress) bStress.addEventListener('click', () => {
      const rep = runRuntimeStressTest(250);
      setOut('Estresse concluído: ' + rep.iterations + ' ciclos + sim100 em ' + rep.totalMs + 'ms · erros=' + rep.errors);
      if (onRerender) onRerender();
    });
    const bExp = hostEl.querySelector('#up-export-all');
    if (bExp) bExp.addEventListener('click', () => {
      const dataStr = JSON.stringify(loadStore(), null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'uvp-update-backups-history.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    hostEl.querySelectorAll('[data-up-rb]').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-up-rb');
      rollbackToBackup(id, 'Rollback manual pela Mesa Mestre');
      if (onRerender) onRerender();
    }));
  }

  window.UVP_UPDATE_SYSTEM = Object.freeze({
    version: '1.0.0',
    sha256Hex,
    canonicalBody,
    buildSamplePackage,
    loadStore,
    analyzePackage,
    receivePackage,
    runHealthCheck,
    runIsolatedTests,
    runRuntimeStressTest,
    createSeparatedBackup,
    rollbackToBackup,
    applyStagedPackage,
    renderPanel
  });
})();
// === /UVP_UPDATE_SYSTEM ===

// === UVP_POWER_REGISTRY (DECOUPLED POWER SYSTEMS CONTRACT v1.0) ===
(function initUvpPowerRegistry() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_POWER_REGISTRY) return;

  const providers = new Map();
  const uiState = {
    activeProvider: 'overview',
    q: '',
    filterA: 'Todos',
    filterB: 'Todos',
    page: 1,
    perPage: 12
  };

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function norm(v) {
    return String(v == null ? '' : v)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function slugId(prefix, val, idx) {
    const clean = norm(val).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 36);
    return prefix + '-' + (clean || idx);
  }

  /**
   * Registers an independent power system provider adhering to the integration contract.
   * Each provider retains its own native schema, validation rules, and metadata.
   */
  function registerProvider(spec) {
    if (!spec || typeof spec !== 'object' || !spec.id || !spec.label) {
      return { ok: false, error: 'Provedor inválido: id e label são obrigatórios.' };
    }
    if (typeof spec.getRecords !== 'function') {
      return { ok: false, error: 'Provedor precisa expor getRecords().' };
    }
    const frozen = {
      id: String(spec.id),
      label: String(spec.label),
      shortLabel: String(spec.shortLabel || spec.label),
      domainType: String(spec.domainType || 'independente'),
      energySource: String(spec.energySource || 'Própria'),
      schemaFields: Array.isArray(spec.schemaFields) ? spec.schemaFields.slice() : [],
      rulesSummary: String(spec.rulesSummary || ''),
      filterALabel: String(spec.filterALabel || 'Categoria'),
      filterBLabel: String(spec.filterBLabel || 'Classificação'),
      getFilterAOptions: typeof spec.getFilterAOptions === 'function' ? spec.getFilterAOptions : () => ['Todos'],
      getFilterBOptions: typeof spec.getFilterBOptions === 'function' ? spec.getFilterBOptions : () => ['Todos'],
      matchFilterA: typeof spec.matchFilterA === 'function' ? spec.matchFilterA : () => true,
      matchFilterB: typeof spec.matchFilterB === 'function' ? spec.matchFilterB : () => true,
      getRecords: spec.getRecords,
      toCombatAdapter: typeof spec.toCombatAdapter === 'function' ? spec.toCombatAdapter : (r) => ({
        providerId: spec.id,
        id: r.id || r.name,
        name: r.name,
        cost: r.cost || 'Conforme regras do sistema',
        limit: r.limit || 'Nenhuma limitação registrada',
        category: r.category || r.type || spec.label
      }),
      renderCard: typeof spec.renderCard === 'function' ? spec.renderCard : (r) => {
        const a = toCombatAdapterDefault(spec.id, r);
        return '<div class="uvp-pwr-card">' +
          '<div class="font-semibold text-slate-100">' + escHtml(a.name) + '</div>' +
          '<div class="uvp-pwr-meta">' + escHtml(a.category) + '</div>' +
          '<div class="text-xs text-slate-300">' + escHtml(r.desc || r.summary || '') + '</div>' +
        '</div>';
      },
      isBuiltIn: Boolean(spec.isBuiltIn)
    };
    providers.set(frozen.id, frozen);
    return { ok: true, id: frozen.id };
  }

  function toCombatAdapterDefault(providerId, r) {
    return {
      providerId,
      id: (r && (r.id || r.code || r.name)) || 'sem-id',
      name: (r && (r.name || r.title)) || 'Sem nome',
      cost: (r && r.cost) || 'Não especificado',
      limit: (r && r.limit) || 'Não especificado',
      category: (r && (r.category || r.type || r.system)) || providerId
    };
  }

  function unregisterProvider(id) {
    const p = providers.get(id);
    if (!p || p.isBuiltIn) return { ok: false, error: 'Provedores nativos protegidos contra remoção.' };
    providers.delete(id);
    return { ok: true };
  }

  function listProviders() {
    return Array.from(providers.values()).map(p => {
      const recs = p.getRecords() || [];
      return {
        id: p.id,
        label: p.label,
        shortLabel: p.shortLabel,
        domainType: p.domainType,
        energySource: p.energySource,
        schemaFields: p.schemaFields,
        rulesSummary: p.rulesSummary,
        count: recs.length,
        isBuiltIn: p.isBuiltIn
      };
    });
  }

  function getProvider(id) {
    return providers.get(id) || null;
  }

  function searchAll(rawQuery, limitPerProvider = 6) {
    const q = norm(rawQuery);
    if (!q) return [];
    const out = [];
    providers.forEach(p => {
      const recs = p.getRecords() || [];
      const hits = recs.filter(r => norm(JSON.stringify(r)).includes(q)).slice(0, limitPerProvider);
      hits.forEach(r => out.push(p.toCombatAdapter(r)));
    });
    return out;
  }

  function getRelationshipMatrix() {
    const exp = window.UVP_EXPANSAO_COLOSSAL || null;
    const expMatrix = (exp && exp.db && Array.isArray(exp.db.nullificationMatrix)) ? exp.db.nullificationMatrix : [];
    const expCols = (exp && exp.db && Array.isArray(exp.db.matrixCols)) ? exp.db.matrixCols : [];
    const legacy = (typeof POWER_INTERACTION_MATRIX !== 'undefined' && Array.isArray(POWER_INTERACTION_MATRIX)) ? POWER_INTERACTION_MATRIX : [];
    return { expCols, expMatrix, legacy };
  }

  // ---------- REGISTER 5 INDEPENDENT BUILT-IN PROVIDERS ----------
  /** Rank da escala única (RANK_RULES, módulo 02) de um registro do Códex; '—' quando não é item, técnica, habilidade ou fruta. */
  const codexRank = (kind, r) => (typeof rankOf === 'function' ? rankOf(kind, r) : null) || '—';
  const rankBadge = (rank) => '<span class="pill !py-0 !px-1.5 !text-[10px] font-mono shrink-0 ' + (typeof getTierBadge === 'function' ? getTierBadge(rank) : '') + '">Rank ' + escHtml(rank) + '</span>';

  registerProvider({
    id: 'fruits',
    label: 'Akuma no Mi (Frutas)',
    shortLabel: 'Frutas',
    domainType: 'Fonte de Poder Biológica/Mística',
    energySource: 'Física / Vigor (fraqueza: água do mar e Kairoseki)',
    schemaFields: ['name', 'type', 'tier', 'origin', 'owner', 'status', 'bmPrice', 'rarity'],
    rulesSummary: 'Uma fruta por usuário (salvo exceção canônica). Não pode ser adicionada manualmente sem evento/origem válida.',
    filterALabel: 'Tipo',
    filterBLabel: 'Origem',
    isBuiltIn: true,
    getRecords: () => (typeof FRUITS_CATALOG !== 'undefined' && Array.isArray(FRUITS_CATALOG)) ? FRUITS_CATALOG : [],
    getFilterAOptions: () => ['Todos', 'Paramecia', 'Logia', 'Zoan', 'Zoan Mítica', 'Zoan Ancestral'],
    getFilterBOptions: () => ['Todos', 'Canônica', 'Mítica', 'Original'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.type).includes(norm(val)),
    matchFilterB: (r, val) => val === 'Todos' || norm(r.origin).includes(norm(val)),
    toCombatAdapter: (r, idx = 0) => ({
      providerId: 'fruits',
      id: r.id || slugId('fruit', r.name, idx),
      name: r.name,
      category: r.type || 'Fruta',
      tier: codexRank('fruit', r),
      cost: 'Vigor físico · perda permanente da natação',
      limit: 'Água do mar, Kairoseki e Haki do Armamento contra Logia',
      owner: r.owner || 'Sem usuário'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.name) + '</div>' +
          rankBadge(codexRank('fruit', r)) +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span>' + escHtml(r.type || 'Tipo indefinido') + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.origin || 'Origem') + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.status || 'Status') + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 space-y-1 pt-1 border-t border-slate-800/70">' +
          '<div><span class="text-slate-400">Portador:</span> ' + escHtml(r.owner || 'Livre') + '</div>' +
          '<div><span class="text-slate-400">Raridade:</span> ' + escHtml(r.rarity || 'Padrão') + '</div>' +
          (r.bmPrice ? '<div class="font-mono text-[11px] text-amber-200/90">Mercado negro: ' + Number(r.bmPrice).toLocaleString('pt-BR') + ' B</div>' : '') +
        '</div>' +
      '</div>'
  });

  registerProvider({
    id: 'jutsus',
    label: 'Jutsus (Ninjutsu / Taijutsu / Genjutsu)',
    shortLabel: 'Jutsus',
    domainType: 'Técnica de Chakra',
    energySource: 'Chakra (físico + espiritual)',
    schemaFields: ['id', 'name', 'category', 'rank', 'nature', 'origin', 'cost', 'limit', 'desc'],
    rulesSummary: 'Ranks S/SS/A/B/C/D/E exigem domínio de natureza e reserva compatível de Chakra; selos e limitações preservados.',
    filterALabel: 'Categoria',
    filterBLabel: 'Rank',
    isBuiltIn: true,
    getRecords: () => (typeof JUTSUS_CATALOG_3000 !== 'undefined' && Array.isArray(JUTSUS_CATALOG_3000)) ? JUTSUS_CATALOG_3000 : [],
    getFilterAOptions: () => ['Todos', 'Ninjutsu', 'Taijutsu', 'Genjutsu', 'Fuinjutsu', 'Senjutsu', 'Kinjutsu', 'Shinjutsu', 'Kenjutsu'],
    getFilterBOptions: () => ['Todos', 'SS', 'S', 'A', 'B', 'C', 'D', 'E'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.category).includes(norm(val)),
    matchFilterB: (r, val) => val === 'Todos' || String(r.rank || '').toUpperCase() === val.toUpperCase(),
    toCombatAdapter: (r) => ({
      providerId: 'jutsus',
      id: r.id,
      name: r.name,
      category: r.category + ' (' + r.nature + ')',
      tier: codexRank('ability', r),
      cost: r.cost || 'Chakra variável',
      limit: r.limit || 'Requer domínio de selos/natureza'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.name) + '</div>' +
          rankBadge(codexRank('ability', r)) +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span class="font-mono">' + escHtml(r.id) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.category) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.nature || 'Neutra') + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 leading-relaxed">' + escHtml(r.desc || '') + '</div>' +
        '<div class="text-[11px] text-slate-400 space-y-1 pt-1.5 border-t border-slate-800/70">' +
          '<div><strong class="text-slate-300">Custo:</strong> ' + escHtml(r.cost || 'Padrão') + '</div>' +
          '<div><strong class="text-slate-300">Limite:</strong> ' + escHtml(r.limit || 'Sem registro') + '</div>' +
        '</div>' +
      '</div>'
  });

  registerProvider({
    id: 'jujutsu',
    label: 'Jujutsu (Energia Amaldiçoada)',
    shortLabel: 'Jujutsu',
    domainType: 'Feitiçaria & Domínios',
    energySource: 'Energia Amaldiçoada (negativa / reversa)',
    schemaFields: ['id', 'name', 'category', 'grade', 'origin', 'sureHit', 'cost', 'limit', 'desc'],
    rulesSummary: 'Técnicas Inatas, Barreiras, Expansões de Domínio (acerto garantido) e Votos Vinculativos com contrapeso real.',
    filterALabel: 'Categoria',
    filterBLabel: 'Grau',
    isBuiltIn: true,
    getRecords: () => (typeof JUJUTSU_CATALOG !== 'undefined' && Array.isArray(JUJUTSU_CATALOG)) ? JUJUTSU_CATALOG : [],
    getFilterAOptions: () => ['Todos', 'Técnica Inata', 'Expansão de Domínio', 'Barreira', 'Energia Reversa', 'Shikigami', 'Voto Vinculativo'],
    getFilterBOptions: () => ['Todos', 'Grau Especial', 'Grau 1', 'Semi-Grau 1', 'Grau 2', 'Grau 3', 'Grau 4'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.category).includes(norm(val)),
    matchFilterB: (r, val) => val === 'Todos' || norm(r.grade).includes(norm(val)),
    toCombatAdapter: (r) => ({
      providerId: 'jujutsu',
      id: r.id,
      name: r.name,
      category: r.category,
      tier: codexRank('ability', r),
      cost: r.cost || 'Energia Amaldiçoada',
      limit: r.limit || 'Contrapedida via Domínio Simples ou Amplificação'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.name) + '</div>' +
          '<span class="flex items-center gap-1 shrink-0"><span class="font-mono text-[10px] text-amber-300">' + escHtml(r.grade || '-') + '</span>' + rankBadge(codexRank('ability', r)) + '</span>' +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span class="font-mono">' + escHtml(r.id) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.category) + '</span><span aria-hidden="true">·</span>' +
          '<span>Acerto garantido: ' + escHtml(r.sureHit || 'Não') + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 leading-relaxed">' + escHtml(r.desc || '') + '</div>' +
        '<div class="text-[11px] text-slate-400 space-y-1 pt-1.5 border-t border-slate-800/70">' +
          '<div><strong class="text-slate-300">Custo:</strong> ' + escHtml(r.cost || 'Padrão') + '</div>' +
          '<div><strong class="text-slate-300">Contrapeso:</strong> ' + escHtml(r.limit || 'Sem registro') + '</div>' +
        '</div>' +
      '</div>'
  });

  registerProvider({
    id: 'universal_powers',
    label: 'Poderes Universais (Haki, Nen, Ki, Respiração)',
    shortLabel: 'Universais',
    domainType: 'Disciplinas de Vontade & Corpo',
    energySource: 'Vontade / Aura / Vitalidade',
    schemaFields: ['id', 'system', 'sub', 'stage', 'rank', 'cost', 'limit', 'desc'],
    rulesSummary: 'Estágios progressivos independentes de Akuma no Mi, funcionam como ponte tática e contrapeso universal.',
    filterALabel: 'Sistema',
    filterBLabel: 'Rank',
    isBuiltIn: true,
    getRecords: () => (typeof UNIVERSAL_POWERS_4 !== 'undefined' && Array.isArray(UNIVERSAL_POWERS_4)) ? UNIVERSAL_POWERS_4 : [],
    getFilterAOptions: () => ['Todos', 'Haki', 'Nen', 'Ki', 'Respiração'],
    getFilterBOptions: () => ['Todos', 'Básico', 'Intermediário', 'Avançado', 'Mestre'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.system).includes(norm(val)),
    matchFilterB: (r, val) => val === 'Todos' || norm(r.rank).includes(norm(val)),
    toCombatAdapter: (r) => ({
      providerId: 'universal_powers',
      id: r.id,
      name: r.stage || (r.system + ' — ' + r.sub),
      category: r.system + ' · ' + r.sub,
      tier: codexRank('ability', r),
      cost: r.cost || 'Foco/Fôlego',
      limit: r.limit || 'Exige treino contínuo'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.stage || r.sub) + '</div>' +
          '<span class="flex items-center gap-1 shrink-0"><span class="text-[10px] text-emerald-300">' + escHtml(r.rank || '') + '</span>' + rankBadge(codexRank('ability', r)) + '</span>' +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span class="font-mono">' + escHtml(r.id) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.system) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.sub) + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 leading-relaxed">' + escHtml(r.desc || '') + '</div>' +
        '<div class="text-[11px] text-slate-400 space-y-1 pt-1.5 border-t border-slate-800/70">' +
          '<div><strong class="text-slate-300">Custo:</strong> ' + escHtml(r.cost || 'Padrão') + '</div>' +
          '<div><strong class="text-slate-300">Limite:</strong> ' + escHtml(r.limit || 'Sem registro') + '</div>' +
        '</div>' +
      '</div>'
  });

  registerProvider({
    id: 'techniques_styles',
    label: 'Técnicas, Passivas & Motor de Combate',
    shortLabel: 'Técnicas & Passivas',
    domainType: 'Execução Tática & Regras de Resolução',
    energySource: 'Multisistema (conforme origem)',
    schemaFields: ['id', 'kind', 'name', 'group', 'cost', 'limit', 'desc'],
    rulesSummary: 'Separa passivas (efeito contínuo), técnicas ativas (ação tática) e regras do motor de combate (50 módulos).',
    filterALabel: 'Natureza',
    filterBLabel: 'Grupo',
    isBuiltIn: true,
    getRecords: () => {
      const exp = window.UVP_EXPANSAO_COLOSSAL || null;
      const db = (exp && exp.db) ? exp.db : {};
      const out = [];
      (db.techniques || []).forEach((t, i) => out.push(Object.assign({ id: t.id || ('TEC-' + (i + 1)), kind: 'Técnica Ativa', group: t.system || t.type || 'Combate' }, t)));
      (db.passives || []).forEach((p, i) => out.push(Object.assign({ id: p.id || ('PAS-' + (i + 1)), kind: 'Passiva', group: p.system || p.category || 'Atributo' }, p)));
      (db.powerSystems || []).forEach((s, i) => out.push(Object.assign({ id: s.id || ('SYS-' + (i + 1)), kind: 'Sistema', group: s.origin || 'Base', desc: s.summary || s.desc || '' }, s)));
      ((typeof POWER_ENGINE_50 !== 'undefined' && Array.isArray(POWER_ENGINE_50)) ? POWER_ENGINE_50 : []).forEach(e => {
        out.push({ id: 'PE-' + String(e.id).padStart(2, '0'), kind: 'Motor de Combate', name: e.name, group: e.group || 'Resolução', desc: e.desc || '', cost: 'Automático na cena', limit: 'Submetido às travas canônicas' });
      });
      return out;
    },
    getFilterAOptions: () => ['Todos', 'Técnica Ativa', 'Passiva', 'Sistema', 'Motor de Combate'],
    getFilterBOptions: () => ['Todos'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.kind) === norm(val),
    matchFilterB: () => true,
    toCombatAdapter: (r) => ({
      providerId: 'techniques_styles',
      id: r.id,
      name: r.name,
      category: r.kind + ' · ' + (r.group || ''),
      tier: r.kind === 'Técnica Ativa' ? codexRank('martial_technique', r) : r.kind === 'Passiva' ? codexRank('passive', r) : '—',
      cost: r.cost || 'Conforme técnica',
      limit: r.limit || 'Conforme pré-requisito'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.name || r.id) + '</div>' +
          '<span class="flex items-center gap-1 shrink-0"><span class="text-[11px] text-amber-300">' + escHtml(r.kind) + '</span>' + (r.kind === 'Técnica Ativa' ? rankBadge(codexRank('martial_technique', r)) : r.kind === 'Passiva' ? rankBadge(codexRank('passive', r)) : '') + '</span>' +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span class="font-mono">' + escHtml(r.id) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.group || 'Geral') + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 leading-relaxed">' + escHtml(r.desc || r.effect || r.summary || '') + '</div>' +
        (r.cost || r.limit ? '<div class="text-[11px] text-slate-400 pt-1.5 border-t border-slate-800/70 space-y-1">' +
          (r.cost ? '<div><strong class="text-slate-300">Custo:</strong> ' + escHtml(r.cost) + '</div>' : '') +
          (r.limit ? '<div><strong class="text-slate-300">Limite:</strong> ' + escHtml(r.limit) + '</div>' : '') +
        '</div>' : '') +
      '</div>'
  });

  /**
   * Provedor dos 12 sistemas de poder (um por universo do mundo único) e da Akuma no Mi.
   * Os registros são as técnicas de POWER_SYSTEMS_12 e AKUMA_POWER_SYSTEM (02); a regra de
   * quem afeta quem vem de POWER_NATURE_MATRIX e é aplicada pelo UVP_POWER_ENGINE (11).
   */
  registerProvider({
    id: 'power_systems_12',
    label: 'Sistemas de Poder (12 afinidades + Akuma no Mi)',
    shortLabel: 'Afinidades',
    domainType: 'Afinidade do personagem com estágios de domínio',
    energySource: 'Reserva própria de cada sistema (sobe com o estágio)',
    schemaFields: ['id', 'name', 'systemLabel', 'universe', 'nature', 'stage', 'cost', 'kind', 'power', 'note'],
    rulesSummary: 'Na criação: 1 afinidade, ou 1 fruta + 1 afinidade. A técnica exige estágio e energia. Nenhum poder anula todos os outros: o efeito depende da natureza da energia (ex.: Haki fere maldição, chakra não).',
    filterALabel: 'Sistema',
    filterBLabel: 'Estágio',
    isBuiltIn: true,
    getRecords: () => {
      const out = [];
      const systems = (typeof POWER_SYSTEMS_12 !== 'undefined' && Array.isArray(POWER_SYSTEMS_12)) ? POWER_SYSTEMS_12 : [];
      systems.forEach(sys => (sys.techniques || []).forEach(t => out.push(Object.assign({
        systemId: sys.id, systemLabel: sys.label, universe: sys.universe, nature: t.natureOverride || sys.nature
      }, t))));
      if (typeof AKUMA_POWER_SYSTEM !== 'undefined' && AKUMA_POWER_SYSTEM && AKUMA_POWER_SYSTEM.techniquesByType) {
        Object.keys(AKUMA_POWER_SYSTEM.techniquesByType).forEach(type => (AKUMA_POWER_SYSTEM.techniquesByType[type] || []).forEach(t => out.push(Object.assign({
          systemId: 'akuma_no_mi', systemLabel: 'Akuma no Mi (' + type + ')', universe: 'One Piece',
          nature: (AKUMA_POWER_SYSTEM.natureByType && AKUMA_POWER_SYSTEM.natureByType[type]) || 'MATERIA'
        }, t))));
      }
      return out;
    },
    getFilterAOptions: () => ['Todos'].concat(((typeof POWER_SYSTEMS_12 !== 'undefined') ? POWER_SYSTEMS_12 : []).map(s => s.label), ['Akuma no Mi']),
    getFilterBOptions: () => ['Todos', '1', '2', '3', '4', '5'],
    matchFilterA: (r, val) => val === 'Todos' || norm(r.systemLabel).includes(norm(val)),
    matchFilterB: (r, val) => val === 'Todos' || String(r.stage) === String(val),
    toCombatAdapter: (r) => ({
      providerId: 'power_systems_12',
      id: r.id,
      name: r.name,
      category: r.systemLabel + ' · ' + r.kind,
      tier: codexRank('technique', r),
      cost: r.cost + ' de energia',
      limit: 'Exige estágio ' + r.stage + ' de domínio'
    }),
    renderCard: (r) =>
      '<div class="uvp-pwr-card">' +
        '<div class="flex items-start justify-between gap-2">' +
          '<div class="font-semibold text-slate-100 leading-snug">' + escHtml(r.name) + '</div>' +
          '<span class="flex items-center gap-1 shrink-0"><span class="font-mono text-[10px] text-amber-300">Estágio ' + escHtml(String(r.stage)) + '</span>' + rankBadge(codexRank('technique', r)) + '</span>' +
        '</div>' +
        '<div class="uvp-pwr-meta">' +
          '<span class="font-mono">' + escHtml(r.id) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.systemLabel) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.universe) + '</span><span aria-hidden="true">·</span>' +
          '<span>' + escHtml(r.kind) + '</span>' +
        '</div>' +
        '<div class="text-xs text-slate-300 leading-relaxed">' + escHtml(r.note || '') + '</div>' +
        '<div class="text-[11px] text-slate-400 space-y-1 pt-1.5 border-t border-slate-800/70">' +
          '<div><strong class="text-slate-300">Custo:</strong> ' + escHtml(String(r.cost)) + ' de energia' + (r.power ? ' · <strong class="text-slate-300">Força:</strong> ' + escHtml(String(r.power)) : '') + '</div>' +
          '<div><strong class="text-slate-300">Natureza:</strong> ' + escHtml(r.nature) + '</div>' +
        '</div>' +
      '</div>'
  });

  function renderOverviewHtml(list) {
    const totalRecords = list.reduce((sum, p) => sum + p.count, 0);
    const matrix = getRelationshipMatrix();
    const matrixRows = matrix.expMatrix.map(row => {
      if (Array.isArray(row)) {
        return '<tr>' + row.map(cell => '<td>' + escHtml(cell) + '</td>').join('') + '</tr>';
      }
      const sysName = row.system || row.name || row.from || '-';
      const detail = row.vs || row.summary || row.effect || row.rule || JSON.stringify(row);
      return '<tr><td class="font-semibold text-amber-200 whitespace-nowrap">' + escHtml(sysName) + '</td><td>' + escHtml(detail) + '</td></tr>';
    }).join('');
    const legacyRows = matrix.legacy.map(m =>
      '<tr><td class="font-semibold text-slate-100 whitespace-nowrap">' + escHtml(m.a || m.pair || m.from || '-') + '</td>' +
      '<td class="text-sky-300 whitespace-nowrap">' + escHtml(m.b || m.vs || m.to || '') + '</td>' +
      '<td class="text-slate-300">' + escHtml(m.rule || m.effect || m.desc || '') + '</td></tr>'
    ).join('');

    return '' +
      '<div class="uvp-pwr-kpi-strip">' +
        '<div class="uvp-pwr-kpi"><div class="uvp-pwr-kpi-label">Sistemas Independentes</div><div class="uvp-pwr-kpi-value">' + list.length + '</div></div>' +
        '<div class="uvp-pwr-kpi"><div class="uvp-pwr-kpi-label">Registros Totais</div><div class="uvp-pwr-kpi-value">' + totalRecords.toLocaleString('pt-BR') + '</div></div>' +
        '<div class="uvp-pwr-kpi"><div class="uvp-pwr-kpi-label">Regras de Anulação</div><div class="uvp-pwr-kpi-value">' + (matrix.expMatrix.length + matrix.legacy.length) + '</div></div>' +
        '<div class="uvp-pwr-kpi"><div class="uvp-pwr-kpi-label">Contrato Plugável</div><div class="uvp-pwr-kpi-value text-emerald-400">Ativo</div></div>' +
      '</div>' +
      '<div class="space-y-2">' +
        '<h3 class="font-display text-base font-bold text-slate-100">Bancos Independentes Registrados</h3>' +
        '<p class="text-xs text-slate-400">Cada sistema preserva seus próprios campos, custos e limitações. Combate, Fichas e Mesa Mestre consomem os dados através do adaptador comum, pronto para receber novos sistemas sem desmontar o aplicativo.</p>' +
        '<div class="uvp-pwr-grid">' +
          list.map(p =>
            '<button type="button" data-pwr-open="' + escHtml(p.id) + '" class="uvp-pwr-card text-left hover:border-amber-400/50 transition-colors cursor-pointer">' +
              '<div class="flex items-baseline justify-between gap-2">' +
                '<span class="font-semibold text-slate-100">' + escHtml(p.label) + '</span>' +
                '<span class="font-mono text-sm text-amber-300 tabular-nums">' + p.count.toLocaleString('pt-BR') + '</span>' +
              '</div>' +
              '<div class="uvp-pwr-meta">' + escHtml(p.domainType) + '</div>' +
              '<div class="text-xs text-slate-300">' + escHtml(p.rulesSummary) + '</div>' +
              '<div class="text-[11px] text-slate-400 pt-1 border-t border-slate-800/70">Energia: ' + escHtml(p.energySource) + ' · Campos: <span class="font-mono">' + p.schemaFields.length + '</span></div>' +
            '</button>'
          ).join('') +
        '</div>' +
      '</div>' +
      '<div class="uvp-pwr-card space-y-2 overflow-x-auto">' +
        '<h3 class="font-display text-base font-bold text-slate-100">Matriz de Relações, Anulações e Contrapesos</h3>' +
        '<p class="text-xs text-slate-400">Preserva integralmente as regras estabelecidas entre sistemas (nenhuma relação inventada).</p>' +
        (legacyRows ? '<table class="uvp-pwr-table"><thead><tr><th>Sistema A</th><th>Sistema B / Contrapeso</th><th>Regra de Interação</th></tr></thead><tbody>' + legacyRows + '</tbody></table>' : '') +
        (matrixRows ? '<div class="pt-3 border-t border-slate-800/70"><table class="uvp-pwr-table"><thead><tr>' + (matrix.expCols.length ? matrix.expCols.map(c => '<th>' + escHtml(c) + '</th>').join('') : '<th>Sistema</th><th>Regra / Anulação</th>') + '</tr></thead><tbody>' + matrixRows + '</tbody></table></div>' : '') +
      '</div>';
  }

  function renderHub(targetEl) {
    const el = targetEl || (typeof document !== 'undefined' ? document.getElementById('tab-poderes') : null);
    if (!el) return;
    const list = listProviders();
    const curProv = uiState.activeProvider === 'overview' ? null : getProvider(uiState.activeProvider);

    let bodyHtml = '';
    if (!curProv) {
      bodyHtml = renderOverviewHtml(list);
    } else {
      const all = curProv.getRecords() || [];
      const q = norm(uiState.q);
      const filtered = all.filter(r => {
        if (!curProv.matchFilterA(r, uiState.filterA)) return false;
        if (!curProv.matchFilterB(r, uiState.filterB)) return false;
        if (q && !norm(JSON.stringify(r)).includes(q)) return false;
        return true;
      });
      const totalPages = Math.max(1, Math.ceil(filtered.length / uiState.perPage));
      if (uiState.page > totalPages) uiState.page = totalPages;
      const start = (uiState.page - 1) * uiState.perPage;
      const pageItems = filtered.slice(start, start + uiState.perPage);
      const optsA = curProv.getFilterAOptions();
      const optsB = curProv.getFilterBOptions();

      bodyHtml = '' +
        '<div class="uvp-pwr-card space-y-3">' +
          '<div class="flex flex-wrap items-start justify-between gap-3">' +
            '<div class="space-y-1">' +
              '<h3 class="font-display text-lg font-bold text-amber-200">' + escHtml(curProv.label) + '</h3>' +
              '<div class="uvp-pwr-meta">' +
                '<span>' + escHtml(curProv.domainType) + '</span><span aria-hidden="true">·</span>' +
                '<span>Energia: ' + escHtml(curProv.energySource) + '</span><span aria-hidden="true">·</span>' +
                '<span class="font-mono tabular-nums">' + filtered.length.toLocaleString('pt-BR') + ' / ' + all.length.toLocaleString('pt-BR') + ' registros</span>' +
              '</div>' +
              '<p class="text-xs text-slate-300">' + escHtml(curProv.rulesSummary) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/70">' +
            '<input id="pwr-search" type="text" value="' + escHtml(uiState.q) + '" placeholder="Filtrar por nome, custo, limite, efeito..." class="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500">' +
            (optsA.length > 1 ? '<select id="pwr-filter-a" aria-label="' + escHtml(curProv.filterALabel) + '" class="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">' + optsA.map(o => '<option value="' + escHtml(o) + '"' + (uiState.filterA === o ? ' selected' : '') + '>' + escHtml(curProv.filterALabel) + ': ' + escHtml(o) + '</option>').join('') + '</select>' : '') +
            (optsB.length > 1 ? '<select id="pwr-filter-b" aria-label="' + escHtml(curProv.filterBLabel) + '" class="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">' + optsB.map(o => '<option value="' + escHtml(o) + '"' + (uiState.filterB === o ? ' selected' : '') + '>' + escHtml(curProv.filterBLabel) + ': ' + escHtml(o) + '</option>').join('') + '</select>' : '') +
            '<button type="button" id="pwr-clear" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200 hover:bg-slate-700">Limpar filtros</button>' +
          '</div>' +
        '</div>' +
        (pageItems.length
          ? '<div class="uvp-pwr-grid">' + pageItems.map(r => curProv.renderCard(r)).join('') + '</div>'
          : '<div class="uvp-pwr-empty space-y-2"><div class="text-slate-200 font-semibold">Nenhum registro encontrado</div><div class="text-xs">Tente ajustar a busca ou limpar os filtros ativos.</div></div>') +
        '<div class="flex items-center justify-between gap-2 text-xs text-slate-400 pt-1">' +
          '<span class="font-mono tabular-nums">Página ' + uiState.page + ' de ' + totalPages + '</span>' +
          '<div class="flex items-center gap-2">' +
            '<button type="button" id="pwr-prev" class="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40"' + (uiState.page <= 1 ? ' disabled' : '') + '>Anterior</button>' +
            '<button type="button" id="pwr-next" class="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40"' + (uiState.page >= totalPages ? ' disabled' : '') + '>Próxima</button>' +
          '</div>' +
        '</div>';
    }

    el.innerHTML = '' +
      '<div class="uvp-pwr-shell">' +
        '<div class="uvp-pwr-header">' +
          '<div>' +
            '<h2 class="font-display text-2xl font-bold text-amber-200">Sistemas de Poder</h2>' +
            '<p class="text-xs text-slate-400 mt-1">Bancos independentes conectados por contrato único ao combate, às fichas e à Mesa Mestre.</p>' +
          '</div>' +
          '<div class="uvp-pwr-tabs" role="tablist">' +
            '<button type="button" data-pwr-tab="overview" class="uvp-pwr-tab' + (uiState.activeProvider === 'overview' ? ' active' : '') + '">Visão Geral</button>' +
            list.map(p => '<button type="button" data-pwr-tab="' + escHtml(p.id) + '" class="uvp-pwr-tab' + (uiState.activeProvider === p.id ? ' active' : '') + '">' + escHtml(p.shortLabel) + ' <span class="font-mono opacity-75">(' + p.count + ')</span></button>').join('') +
          '</div>' +
        '</div>' +
        bodyHtml +
      '</div>';

    el.querySelectorAll('[data-pwr-tab],[data-pwr-open]').forEach(btn => {
      btn.addEventListener('click', () => {
        uiState.activeProvider = btn.getAttribute('data-pwr-tab') || btn.getAttribute('data-pwr-open');
        uiState.q = '';
        uiState.filterA = 'Todos';
        uiState.filterB = 'Todos';
        uiState.page = 1;
        renderHub(el);
      });
    });
    const s = el.querySelector('#pwr-search');
    if (s) s.addEventListener('input', () => { uiState.q = s.value; uiState.page = 1; renderHub(el); });
    const fa = el.querySelector('#pwr-filter-a');
    if (fa) fa.addEventListener('change', () => { uiState.filterA = fa.value; uiState.page = 1; renderHub(el); });
    const fb = el.querySelector('#pwr-filter-b');
    if (fb) fb.addEventListener('change', () => { uiState.filterB = fb.value; uiState.page = 1; renderHub(el); });
    const clr = el.querySelector('#pwr-clear');
    if (clr) clr.addEventListener('click', () => { uiState.q = ''; uiState.filterA = 'Todos'; uiState.filterB = 'Todos'; uiState.page = 1; renderHub(el); });
    const prev = el.querySelector('#pwr-prev');
    if (prev) prev.addEventListener('click', () => { if (uiState.page > 1) { uiState.page--; renderHub(el); } });
    const next = el.querySelector('#pwr-next');
    if (next) next.addEventListener('click', () => { uiState.page++; renderHub(el); });
  }

  window.UVP_POWER_REGISTRY = Object.freeze({
    version: '1.0.0',
    registerProvider,
    unregisterProvider,
    listProviders,
    getProvider,
    searchAll,
    getRelationshipMatrix,
    renderHub
  });
})();
// === /UVP_POWER_REGISTRY ===
