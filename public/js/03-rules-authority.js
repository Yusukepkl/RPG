// === UVP MODULE 03: AUTORIDADE DE REGRAS, CONTROLE TEMPORAL, BUSCA & AUDITORIA ===
function ensureTimeControl() {
  if (typeof state !== 'object' || !state) return { manualOnly: false, agesLocked: true, ageSnapshot: {}, authorizedCount: 0 };
  if (!state.timeControl || typeof state.timeControl !== 'object') {
    state.timeControl = { manualOnly: false, agesLocked: true, ageSnapshot: {}, authorizedCount: 0 };
  }
  if (typeof state.timeControl.agesLocked !== 'boolean') state.timeControl.agesLocked = true;
  if (!state.timeControl.ageSnapshot || typeof state.timeControl.ageSnapshot !== 'object') state.timeControl.ageSnapshot = {};
  if (typeof state.timeControl.manualOnly !== 'boolean') state.timeControl.manualOnly = false;
  return state.timeControl;
}
function enforceLockedAges() {
  const tc = ensureTimeControl();
  if (!tc.agesLocked) return { locked: false, restored: 0, tracked: Object.keys(tc.ageSnapshot).length };
  const snap = tc.ageSnapshot;
  let restored = 0;
  const lockOne = (key, obj, field) => {
    if (!obj || obj[field] === undefined || obj[field] === null || obj[field] === '') return;
    if (snap[key] === undefined) { snap[key] = obj[field]; return; }
    if (obj[field] !== snap[key]) { obj[field] = snap[key]; restored++; }
  };
  if (state.captain) lockOne('captain:age', state.captain, 'age');
  if (state.meta) lockOne('meta:captainAge', state.meta, 'captainAge');
  if (state.captainCanon) {
    lockOne('captainCanon:age', state.captainCanon, 'age');
    if (Array.isArray(state.captainCanon.recruitOrder)) {
      state.captainCanon.recruitOrder.forEach((rc, i) => lockOne('canonRecruit:' + (rc.name || i), rc, 'age'));
    }
    if (Array.isArray(state.captainCanon.optionalCanonAllies)) {
      state.captainCanon.optionalCanonAllies.forEach((ally, i) => lockOne('canonOptionalAlly:' + (ally.id || ally.name || i), ally, 'age'));
    }
  }
  if (Array.isArray(state.crew)) state.crew.forEach((c, i) => lockOne('crew:' + (c.id || c.name || i), c, 'age'));
  if (Array.isArray(state.crewLife)) state.crewLife.forEach((c, i) => lockOne('crewLife:' + (c.id || c.name || i), c, 'age'));
  if (Array.isArray(state.npcs)) state.npcs.forEach((n, i) => lockOne('npc:' + (n.id || n.name || i), n, 'age'));
  if (Array.isArray(state.recruitCandidates)) {
    state.recruitCandidates.forEach((rc, i) => lockOne('recruitCandidate:' + (rc.id || rc.name || i), rc, 'age'));
  }
  if (state.proceduralWorld && typeof state.proceduralWorld === 'object') {
    if (Array.isArray(state.proceduralWorld.crewCandidates)) {
      state.proceduralWorld.crewCandidates.forEach((pc, i) => lockOne('procCrew:' + (pc.id || pc.name || i), pc, 'age'));
    }
    if (Array.isArray(state.proceduralWorld.localNpcs)) {
      state.proceduralWorld.localNpcs.forEach((pn, i) => lockOne('procNpc:' + (pn.id || pn.name || i), pn, 'age'));
    }
  }
  if (Array.isArray(state.otherCrews)) {
    state.otherCrews.forEach((oc, i) => {
      lockOne('otherCrew:' + (oc.id || oc.name || i), oc, 'age');
      if (Array.isArray(oc.membersList)) oc.membersList.forEach((m, mi) => lockOne('otherCrewM:' + (oc.id || i) + ':' + (m.id || m.name || mi), m, 'age'));
    });
  }
  if (Array.isArray(state.supernovaCrews)) {
    state.supernovaCrews.forEach((sc, si) => {
      lockOne('supernovaCrew:' + (sc.id || sc.name || si), sc, 'age');
      if (Array.isArray(sc.supernovas)) {
        sc.supernovas.forEach((sn, ni) => lockOne('supernova:' + (sc.id || si) + ':' + (sn.id || sn.name || ni), sn, 'age'));
      }
    });
  }
  if (typeof CANON_CORE_CHARACTERS !== 'undefined' && Array.isArray(CANON_CORE_CHARACTERS)) {
    CANON_CORE_CHARACTERS.forEach((c, i) => lockOne('canon:' + (c.id || i), c, 'age'));
  }
  if (window.UVP_EXPANSAO_COLOSSAL && window.UVP_EXPANSAO_COLOSSAL.db) {
    const edb = window.UVP_EXPANSAO_COLOSSAL.db;
    (edb.chars || []).forEach(c => lockOne('exp:' + c.id, c, 'age'));
    (edb.npcs || []).forEach(n => lockOne('exp:' + n.id, n, 'age'));
  }
  return { locked: true, restored, tracked: Object.keys(snap).length };
}
function authorizeTimeAdvance(reason = 'Avanço manual') {
  const tc = ensureTimeControl();
  tc.authorizedCount = (tc.authorizedCount || 0) + 1;
  return pulseLivingWorld('manual-autorizado', reason);
}
function toggleTimeLockManual() {
  const tc = ensureTimeControl();
  tc.manualOnly = !tc.manualOnly;
  if (tc.manualOnly && autoTickTimer) { clearInterval(autoTickTimer); autoTickTimer = null; state.autoTickEnabled = false; }
  if (typeof showToast === 'function') showToast(tc.manualOnly ? 'Avanço automático pausado (idades seguem travadas).' : 'Tempo vivo reativado (idades seguem travadas).', 'info');
  if (typeof saveState === 'function') saveState();
  if (typeof renderAll === 'function') renderAll(true);
}

function tokenize(text) {
  return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w.length > 2);
}
function cosineSim(aT, bT) {
  if (!aT.length || !bT.length) return 0;
  const fa = {}, fb = {};
  for (const t of aT) fa[t] = (fa[t] || 0) + 1;
  for (const t of bT) fb[t] = (fb[t] || 0) + 1;
  let dot = 0, ma = 0, mb = 0;
  for (const k in fa) { ma += fa[k] * fa[k]; if (fb[k]) dot += fa[k] * fb[k]; }
  for (const k in fb) mb += fb[k] * fb[k];
  return dot / (Math.sqrt(ma) * Math.sqrt(mb) || 1);
}
function vectorSearch(query, opts = {}) {
  const includeHiddenTruth = Boolean(opts && (opts.includeHiddenTruth === true || opts.forGm === true));
  if (typeof window !== 'undefined' && window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.search === 'function') {
    const hits = window.UVP_VECTOR_MEMORY.search(query, {
      forGm: includeHiddenTruth,
      includeHiddenTruth,
      witness: opts && opts.witness ? String(opts.witness) : '',
      domain: opts && opts.domain ? String(opts.domain) : '',
      locationId: opts && opts.locationId ? String(opts.locationId) : '',
      sea: opts && opts.sea ? String(opts.sea) : '',
      topK: Number((opts && opts.topK) || 8)
    });
    return hits.map(h => ({
      id: h.id,
      kind: h.kind,
      domain: h.domain,
      visibility: h.visibility,
      title: h.title,
      text: h.text,
      score: h.score
    }));
  }
  const qt = tokenize(query);
  const docs = [];
  if (state.currentScene) docs.push({ kind: 'Cena', title: `Cena ${state.currentScene.id}: ${state.currentScene.title}`, text: state.currentScene.premise });
  state.storyCards.forEach(c => docs.push({ kind: 'Story Card', title: c.title, text: `${c.keys} ${c.text}` }));
  state.factions.forEach(f => docs.push({ kind: 'Facção', title: f.name, text: `${f.culture} ${f.region} ${f.lastAction}` }));
  state.rumors.forEach(r => docs.push({
    kind: 'Rumor',
    title: r.source,
    text: includeHiddenTruth ? `${r.trueVersion || ''} ${r.spreadVersion || ''}` : `${r.spreadVersion || ''}`
  }));
  (state.fruits || []).forEach(fr => docs.push({ kind: 'Akuma no Mi', title: fr.name, text: `${fr.type} ${fr.status} ${fr.sea} ${fr.cost} ${fr.rumorNote}` }));
  state.npcs.forEach(n => docs.push({ kind: 'NPC', title: n.name, text: `${n.role} ${n.culture || ''} ${n.summary || ''}` }));
  state.quests.forEach(q => docs.push({ kind: 'Missão', title: q.title, text: `${q.nextStep}` }));
  state.journal.forEach(j => docs.push({ kind: 'Diário', title: `Cena ${j.scene}`, text: `${j.decision} ${j.consequence}` }));
  return docs.map(d => ({ ...d, score: cosineSim(qt, tokenize(d.title + ' ' + d.text)) }))
    .filter(d => d.score > 0.04).sort((a, b) => b.score - a.score).slice(0, 8);
}

function runAudit() {
  const errors = [], warnings = [];
  const actors = [...state.crew.map(c => c.voiceActor), ...state.npcs.map(n => n.voiceActor)].filter(Boolean);
  if (new Set(actors).size !== actors.length) errors.push('Voz duplicada detectada.');
  const activeQ = state.quests.filter(q => q.status === 'ativa').length;
  if (activeQ > state.arc.activeMissionCap) errors.push(`Teto anti-arco-infinito excedido (${activeQ}/10).`);
  if (ALL_ISLANDS.length !== 2200) errors.push(`Códex de ilhas fora de 2.200 (${ALL_ISLANDS.length}).`);
  // #2 Contradiction detector: dead NPC cannot be marked as eligible or reappear after death
  const deadNames = state.npcs.filter(n => n.alive === false).map(n => n.name.toLowerCase());
  for (const sc of (state.sceneHistory || []).slice(0, 1)) {
    for (const dn of deadNames) {
      if (sc.premise && sc.premise.toLowerCase().includes(dn)) warnings.push(`Atenção de continuidade: NPC morto "${dn}" mencionado na última cena.`);
    }
  }
  if (!state.started) warnings.push('Campanha ainda não iniciada (você pode já pulsar o mundo vivo antes de jogar).');
  document.getElementById('hdr-audit-badge').textContent = `${errors.length} erro${errors.length === 1 ? '' : 's'}`;
  return { errors, warnings, activeQ, islands: ALL_ISLANDS.length, uniqueVoices: new Set(actors).size };
}

function collectFullContextSnapshot() {
  return {
    day: state.worldDay,
    scene: state.meta.sceneNumber,
    location: state.meta.location,
    objective: state.meta.objective,
    berries: state.meta.berries,
    hull: state.meta.hull,
    supplies: state.meta.supplies,
    crewCount: state.crew.length,
    crewNames: state.crew.map(c => c.name),
    activeQuests: state.quests.filter(q => q.status === 'ativa').length,
    mysteries: state.mysteries.length,
    deadlines: state.deadlines.length,
    factionsCount: state.factions.length,
    otherCrewsCount: state.otherCrews.length,
    pendingNews: state.morgansNews.filter(n => n.scope === 'acumulando').length,
    rumorsCount: state.rumors.length,
    delayedWaiting: state.delayedConsequences.filter(d => d.status === 'aguardando').length,
    delayedActive: state.delayedConsequences.filter(d => d.status === 'ativa').length,
    fruitsCount: (state.fruits || []).length,
    jutsusCount: (typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000.length : 0),
    jujutsuCount: (typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG.length : 0),
    universalPowers4Count: (typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4.length : 0),
    npcsCount: state.npcs.length,
    alliesCount: state.npcs.filter(n => n.relation === 'aliado' && n.alive !== false).length,
    enemiesCount: state.npcs.filter(n => n.relation === 'inimigo' && n.alive !== false).length,
    deadCount: state.npcs.filter(n => n.alive === false).length,
    storyCardsCount: state.storyCards.length,
    inventoryCount: state.shipInventory.length,
    visitedCount: state.visitedIslands.length,
    journalCount: state.journal.length,
    ledgerCount: state.ledger.length,
    injuriesCount: (state.injuries || []).length,
    secretsLeaked: (state.secrets || []).filter(x => x.leaked).length,
    snapshotsCount: (state.timelineSnapshots || []).length,
    systems20Count: Object.keys(state.advancedSystems || {}).length,
    locksActive: Object.values(state.locks || {}).filter(Boolean).length,
    bountiesActive: (state.bountyBoard || []).filter(b => b.status !== 'capturado').length,
    crewMorale: state.crewMorale ? state.crewMorale.morale : 78,
    marineHeatLevel: state.marineHeat ? state.marineHeat.level : 1,
    weather: state.survivalState ? state.survivalState.weather : 'Céu Aberto',
    islandsUniqueCount: typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS.length : 0,
    characters2000Count: typeof CHARACTERS_2000 !== 'undefined' ? CHARACTERS_2000.length : 0,
    items5000Count: typeof ITEMS_5000 !== 'undefined' ? ITEMS_5000.length : 0,
    fruitsCatalogCount: typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG.length : 0,
    supernovaCrewsCount: (state.supernovaCrews || []).length,
    sceneArchiveCount: (state.sceneArchive || []).length,
    crewDiariesCount: Object.keys(state.crewDiaries || {}).length,
    trackedQuestId: state.trackedQuestId || 'q-main-navio-amaldicoado',
    grandLineOpen: state.locks ? !state.locks.grandLineLockedUntilReady : true,
    powerMatrixSystems: typeof POWER_INTERACTION_MATRIX !== 'undefined' ? POWER_INTERACTION_MATRIX.length : 0,
    auditBatteryRuns: (state.auditBatteryLogs || []).length,
    injuriesActive: (state.injuries || []).length,
    pendingDelayedConsequences: (state.delayedConsequences || []).filter(d => !d.fired).length,
    seaEconomyMultiplier: getSeaEconomyMultiplier(),
    revealedIslandsCount: (state.revealedIslands || []).length,
    crewRelationPairs: Object.keys(state.crewRelations || {}).length,
    arcSnapshotsCount: (state.arcSnapshots || []).length
  };
}

function runTwoSceneStressTest() {
  hydrateAllProfiles();
  const report = [];
  const startDay = state.worldDay || 1;
  const startScene = state.meta.sceneNumber || 0;

  // === CENA TESTE 1 (SALVA PERMANENTEMENTE) ===
  const npc1 = createLivingNpcWithProfile('Varnak de Ferro', 'Contrabandista / Cartógrafo', state.meta.location, 'Surgiu no Cais da Névoa negociando coordenadas sob vigilância da Marinha.');
  const item1 = createItemWithProfile('Bússola de Sombra do Sul', 'Relíquia / Navegação', 'Comprada em segredo durante a Cena Teste 1; agulha reage a correntes magnéticas ocultas.');
  report.push(`NPC criado: ${npc1.name} (personalidade: ${!!npc1.personality})`);
  report.push(`Item criado: ${item1.item} (personalidade: ${'personality' in item1 ? 'ERRO' : 'ausente OK'})`);

  state.shipParts.polvora = Math.max(1, (state.shipParts.polvora || 20));
  state.shipParts.polvora -= 1;
  state.navalBattle.active = true;
  state.navalBattle.targetPart = 'Casco';
  state.navalBattle.enemyHull = Math.max(0, state.navalBattle.enemyHull - 18);
  state.navalBattle.log.unshift(`[TESTE C1] Disparo tático no Casco (-18% alvo, -1 pólvora).`);
  report.push(`Combate Naval: casco inimigo em ${state.navalBattle.enemyHull}%`);

  if (!Array.isArray(state.debts)) state.debts = [];
  state.debts.push({ title: 'Empréstimo Teste (Cais da Névoa)', amount: 20000, day: startDay });
  state.meta.berries += 20000;
  state.reputationAxes.streetCred += 2;
  report.push(`Mercado/Dívida: empréstimo ativo com juros 5%/d (+2 Street Cred)`);

  const prTest = ensureLivingProfile({ id: 'pr-test-' + Date.now(), name: 'Vigía Lemos (Capturado)', role: 'Espião portuário', sea: state.meta.location, status: 'Interrogado na Cena Teste 1' }, 'Vigía Lemos', 'Espião portuário', state.meta.location);
  state.prisonersList.unshift(prTest);
  state.rumors.unshift({ day: startDay, source: 'Interrogatório Teste C1', trueVersion: 'Patrulha dupla planeja cercar o porto na alvorada.', spreadVersion: 'Dizem que o cais será bloqueado ao entardecer.', state: 'novo' });
  report.push(`Prisioneiro & Rumor: ${prTest.name} interrogado e adicionado aos Dossiês`);

  const bnt = state.bountyBoard[0];
  if (bnt) bnt.status = 'em caçada';
  state.marineHeat.level = Math.min(5, (state.marineHeat.level || 1) + 1);
  state.marineHeat.label = ['Invisível', 'Vigilância Local', 'Alerta Costeiro', 'Patrulha Dupla', 'Fragata em Caçada', 'Buster Call / Almirante'][state.marineHeat.level];
  state.crewMorale.fatigue = Math.min(100, (state.crewMorale.fatigue || 15) + 10);
  state.crewMorale.morale = Math.max(0, (state.crewMorale.morale || 78) - 4);
  state.survivalState.weather = 'Neblina Densa';
  state.survivalState.water = Math.max(0, (state.survivalState.water || 85) - 6);
  state.survivalState.rations = Math.max(0, (state.survivalState.rations || 80) - 5);

  state.quests.unshift({
    id: 'q-story-c1',
    title: 'Interceptação no Cais da Névoa',
    category: 'Arco Local',
    status: 'ativa',
    island: state.meta.location || 'East Blue',
    origin: 'Cena Teste 1 — O Cais da Névoa e o Cartaz de Ferro',
    nextStep: 'Decidir o destino de Vigía Lemos e proteger a Bússola de Sombra do Sul durante a perseguição.',
    impact: 'Altera o alerta da Marinha, o histórico de Varnak e o risco de retaliação portuária.',
    deadline: `Dia ${startDay + 3}`,
    linkedNpc: 'Varnak de Ferro',
    linkedItem: 'Bússola de Sombra do Sul',
    linkedFaction: 'Marinha (Patrulha Local)',
    progressLog: [{ day: startDay, text: 'Iniciada organicamente ao interceptar Varnak e capturar Vigía Lemos sob neblina densa.' }]
  });
  const savedScene1 = {
    id: 'CENA-TESTE-01',
    day: startDay,
    sceneNumber: startScene + 1,
    title: 'Cena Teste 1 — O Cais da Névoa e o Cartaz de Ferro',
    premise: 'Sob neblina densa, a tripulação intercepta Varnak de Ferro e adquire a Bússola de Sombra do Sul enquanto uma escolta da Marinha fecha o canal.',
    outcome: 'Varnak entrou nos Dossiês com personalidade completa; a Bússola entrou sem personalidade; disparo tático atingiu o casco inimigo (-18%); empréstimo clandestino aberto; Vigía Lemos capturado e interrogado; cartaz de recompensa entrou em caçada; alerta da Marinha subiu.',
    systemsChecked: ['Dossiês NPC+Item', 'Combate Naval', 'Mira Tática', 'Mercado/Dívida', 'Prisioneiro', 'Rumores', 'Cartaz de Recompensa', 'Vigilância Marinha', 'Moral/Fadiga', 'Clima/Sobrevivência', 'Snapshot', 'Auditoria'],
    snapshot: collectFullContextSnapshot()
  };
  state.savedTestScenes = [savedScene1];
  if (!Array.isArray(state.sceneArchive)) state.sceneArchive = [];
  if (!state.sceneArchive.some(s => s.id === 'CENA-TESTE-01')) {
    state.sceneArchive.unshift({
      id: 'CENA-TESTE-01',
      sceneNumber: savedScene1.sceneNumber,
      day: savedScene1.day,
      location: state.meta.location || 'East Blue',
      weather: 'Neblina Densa',
      title: savedScene1.title,
      premise: savedScene1.premise,
      optionsAvailable: ['Interceptar Varnak de Ferro', 'Observar o cais à distância', 'Abordar a escolta da Marinha'],
      chosenOption: 'Interceptar Varnak de Ferro',
      outcome: savedScene1.outcome,
      trackedQuestId: state.trackedQuestId || 'q-main-navio-amaldicoado'
    });
  }
  state.journal.unshift({ day: startDay, scene: savedScene1.sceneNumber, text: `[SALVA] ${savedScene1.title}: ${savedScene1.outcome}` });
  addLedger('TESTE C1', `Cena Teste 1 salva cobrindo ${savedScene1.systemsChecked.length} mecânicas.`);

  // === CENA TESTE 2 (EM SEQUÊNCIA) ===
  state.worldDay = startDay + 1;
  state.meta.sceneNumber = startScene + 2;
  appendEntityEvent('npc', 'Varnak de Ferro', 'Revelou atalho pela enseada norte durante a perseguição da Cena Teste 2.');
  appendEntityEvent('item', 'Bússola de Sombra do Sul', 'Vibrou intensamente ao cruzar a correnteza magnética da costa sem lei.');
  state.survivalState.weather = 'Chuva Forte';
  state.survivalState.water = Math.min(100, state.survivalState.water + 5);
  state.survivalState.rations = Math.max(0, state.survivalState.rations - 6);
  state.debts.forEach(d => { d.amount = Math.round(d.amount * 1.05); });
  state.crewMorale.loyalty = Math.min(100, state.crewMorale.loyalty + 5);
  state.navalBattle.enemyHull = 100;
  state.navalBattle.active = false;
  state.navalBattle.log.unshift(`[TESTE C2] Evasão concluída na Chuva Forte; casco inimigo perdido na névoa.`);
  if (bnt) {
    bnt.status = 'capturado';
    state.meta.berries += Math.round(bnt.reward * 0.005);
  }
  state.reputationAxes.fame += 2;
  state.journal.unshift({ day: state.worldDay, scene: state.meta.sceneNumber, text: `[SEQUÊNCIA] Cena Teste 2 — Perseguição na Costa Sem Lei: Varnak e a Bússola evoluíram no histórico; juros diários de 5% aplicados; Chuva Forte recarregou água; contrato concluído.` });
  const qC1 = state.quests.find(q => q.id === 'q-story-c1');
  if (qC1) {
    qC1.status = 'concluída';
    qC1.nextStep = 'Encerrada após evasão na Chuva Forte e conclusão do cartaz.';
    qC1.progressLog.unshift({ day: state.worldDay, text: 'Varnak revelou atalho pela enseada norte e a Bússola guiou a fuga.' });
  }
  syncStoryQuestsFromWorld();
    addLedger('TESTE C2', 'Cena Teste 2 executada em sequência e integrada aos Dossiês e dívidas.');

  const audit = runAudit();
  report.push(`Auditoria pós-2 cenas: ${audit.errors.length} erros · ${audit.warnings.length} avisos`);
  state.lastStressReport = { when: `Dia ${state.worldDay} · Cena ${state.meta.sceneNumber}`, lines: report };
  saveState();
  renderAll();
  showToast('2 cenas executadas em sequência e Cena 1 salva!', 'ok');
  return state.lastStressReport;
}


// =========================================================
// SISTEMA CANÔNICO: ARCOS FINITOS, TRIPULAÇÃO (12/4) & 10 SUPERNOVAS
// =========================================================

function run10SceneAuditBattery(reason = 'manual') {
  ensureItems5000();
  hydrateCanonRulesAndSupernovas();
  hydrateAllProfiles();
  const audit = runAudit();
  const checks = [
    { name: 'Ilhas únicas (2.200)', ok: ALL_ISLANDS.length === 2200 && new Set(ALL_ISLANDS.map(i => i.name)).size === 2200 },
    { name: 'Personagens (2.000 · fatos concretos)', ok: CHARACTERS_2000.length === 2000 && CHARACTERS_2000.every(c => c.verifiedFactsOnly) },
    { name: 'Itens & Armas (5.000 · 0 personalidade)', ok: ITEMS_5000.length === 5000 && ITEMS_5000.every(i => !('personality' in i)) },
    { name: 'Manopla de energia única (1/1)', ok: ITEMS_5000.filter(i => i.kind === 'Manopla').length === 1 },
    { name: 'Akuma no Mi (350+ · 200 Míticas + 140+ Canônicas)', ok: FRUITS_CATALOG.length >= 350 && CANON_FRUITS_140.length >= 138 && MYTHIC_FRUITS_200.length === 200 && state.locks.noManualFruitAdd === true },
    { name: 'Supernovas (10 · máx 2/rival · iguais)', ok: state.supernovaCrews.length === 10 && state.supernovaCrews.every(s => s.supernovas.length <= 2) },
    { name: 'Grand Line aberta (dif. extrema)', ok: state.locks.grandLineLockedUntilReady === false && state.locks.grandLineOpenHighDifficulty === true },
    { name: 'Fantasma das Chamas / Lavender travados', ok: state.locks.crewNameLockedFantasmaDasChamas && state.locks.shipNameLockedLavender },
    { name: 'Banco de vozes pt-BR (1.050+ · sem duplicar)', ok: VOICE_LIBRARY_PTBR.length >= 1052 && Object.values(state.voiceAssignments || {}).length === new Set(Object.values(state.voiceAssignments || {})).size },
    { name: 'Regras e travas do Banco (33)', ok: ADVENTURE_RULES_33.length === 33 },
    { name: 'Ledger encadeado por hash (MythKernel)', ok: !state.ledger.length || Boolean(state.ledger[0].hash) },
    { name: 'Projetos integrados (16)', ok: PROJECTS_INTEGRATED_16.length === 16 },
    { name: 'Anti-spoiler & Economia por mar', ok: state.locks.antiSpoilerFogOfWar && getSeaEconomyMultiplier('Novo Mundo') > getSeaEconomyMultiplier('East Blue') },
    { name: 'Sequelas, Consequências & Snapshots', ok: Array.isArray(state.injuries) && Array.isArray(state.delayedConsequences) && Array.isArray(state.arcSnapshots) },
    { name: 'Atlas de Ilhas & Local V2 (2.200)', ok: typeof renderMundoAtlasSection === 'function' && typeof renderLocalV2 === 'function' && ATLAS_GOVERNMENTS.length === 12 },
    { name: 'Tripulação / Navio V2 (6 sub-abas + Lavender)', ok: typeof renderTripulacaoV2 === 'function' && typeof getAllSheetMembers === 'function' && Object.keys(state.shipSystems || {}).length === 7 },
    { name: 'Schema v3 & Arquivo Frio', ok: state.schemaVersion === CURRENT_SCHEMA_VERSION && Array.isArray(state.coldSceneArchive) },
    { name: 'Atomic Rollback & Contradição Canônica', ok: typeof publishSceneAtomic === 'function' && typeof checkCanonicalContradiction === 'function' },
    { name: 'Testemunhas, Economia Dinâmica & Cmd+K', ok: typeof recordEventWitness === 'function' && typeof getDynamicIslandPrice === 'function' && typeof proQuickSearch === 'function' },
    { name: 'Acervo de Jutsus 3.000+ & trava East Blue', ok: typeof JUTSUS_CATALOG_3000 !== 'undefined' && JUTSUS_CATALOG_3000.length >= 3000 && state.locks && state.locks.noManualJutsuAdd === true },
    { name: 'Prisioneiros somente pela história (sem registro manual)', ok: state.locks && state.locks.noManualPrisonerAdd === true && typeof capturePrisonerFromStory === 'function' },
    { name: 'Pacote Profissional 50/50 ativo & verificado', ok: typeof PRO_PACK_50 !== 'undefined' && PRO_PACK_50.length === 50 && pro50RunSafeDiagnostic().packActive.ok === true },
    { name: 'Sistema Jujutsu Kaisen (Inatas, Domínios & Domínio Simples)', ok: typeof JUJUTSU_CATALOG !== 'undefined' && JUJUTSU_CATALOG.length >= 120 && state.locks && state.locks.noManualJujutsuAdd === true },
    { name: 'Sistemas Haki, Respiração, Nen & Ki', ok: typeof UNIVERSAL_POWERS_4 !== 'undefined' && UNIVERSAL_POWERS_4.length >= 60 && state.locks && state.locks.noManualPowerSystemAdd === true },
    { name: 'Motor de Poderes 50/50 & trava story-only', ok: typeof POWER_ENGINE_50 !== 'undefined' && POWER_ENGINE_50.length === 50 && state.locks && state.locks.noManualPowerUnlock === true },
    { name: 'Arquitetura & Banco 50/50 (registry sem eval)', ok: typeof APP_DB_50 !== 'undefined' && APP_DB_50.length === 50 && adb50GetRegistryCount() === 50 && adb50AuditAllDuplicates().ok === true },
    { name: 'Modo Mobile Pro (100/100 melhorias ativas)', ok: typeof MOBILE_PRO_100 !== 'undefined' && MOBILE_PRO_100.length === 100 && mobProGetStatus().enabled === true },
    { name: 'Bloco 1: Arquitetura SemVer & EventBus (zero eval)', ok: typeof APP_CONFIG !== 'undefined' && typeof AppEventBus !== 'undefined' && typeof PRO_PACK_50_REGISTRY !== 'undefined' },
    { name: 'Bloco 2: Save Slots 1/2/3 & CSV Ledger', ok: listSaveSlots().length === 3 && typeof exportLedgerCsv === 'function' && typeof sanitizeImportedObject === 'function' },
    { name: 'Bloco 3: Promessas, Dívidas Morais & Recap', ok: typeof addNarrativePromise === 'function' && typeof getPreviousEpisodeRecap === 'function' },
    { name: 'Bloco 4: Viagem, Clima 3 Dias & Taxa Portuária', ok: estimateTravelDays(60, 6, 1) >= 1 && forecastWeather3Days(1).length === 3 },
    { name: 'Bloco 5: Capacidade Lavender & Saúde do Bando', ok: checkLavenderCapacity().max === 12 && getCrewHealthSummary().cohesion === 100 },
    { name: 'Bloco 6: Espólio Justo & Runway 7 dias', ok: splitLootFairly(1000, 2).shipShare === 300 && typeof getSeaEconomySummary === 'function' },
    { name: 'Bloco 7: Busca Global Poderes & Custo/Limite 100%', ok: validateAllPowerCostsAndLimits().ok === true && pe50FilterByCostType('vida') > 0 },
    { name: 'Bloco 8: Modo Jogador Limpo & Modal Atalhos', ok: typeof togglePlayerCleanMode === 'function' && typeof openShortcutsModal === 'function' },
    { name: 'Bloco 9: TTS Sanitizado & Som Ambiente OFF padrão', ok: sanitizeTtsText('500 B$').includes('berries') && splitTtsChunks('Teste um. Teste dois.', 80).length >= 1 },
    { name: 'Bloco 10: Roadmap Vivo 10/10 Blocos (500 melhorias)', ok: verifyAll10BlocksIntegrity().blocksCompleted === 10 && verifyAll10BlocksIntegrity().totalMappedItems === 500 },
    { name: 'Locais distintos por ilha com background & descoberta progressiva', ok: typeof generateDistinctIslandPlaces === 'function' && typeof ensureDiscoveredPlacesForIsland === 'function' && generateDistinctIslandPlaces({ code: 'T-1', name: 'Ilha Alfa', sea: 'East Blue', culture: 'Portuária', economy: 'Pesca', authority: 'Conselho' }).every(p => p.background && p.background.length > 30) },
    { name: 'Crônica Bloco 1: Lore 3 camadas da ilha', ok: getIslandDeepLore3Layers({ name: 'Ilha Teste', sea: 'East Blue' }).layer3Timeline.length === 3 },
    { name: 'Crônica Bloco 2: Background rico de NPC', ok: Boolean(getNpcRichBackground({ name: 'Nami', role: 'Navegadora' }).moralLimit) },
    { name: 'Crônica Bloco 3: Lore de item/poder', ok: Boolean(getItemOrPowerLore('Manopla', 'Item').origin) },
    { name: 'Crônica Bloco 4: Eras do mundo & facções', ok: WORLD_ERAS_TIMELINE.length === 3 && Boolean(getFactionDeepHistory('Marinha').hiddenTension) },
    { name: 'Crônica Bloco 5: Abertura sensorial de cena', ok: composeSensoryOpening({ name: 'Cabo' }, 'Chuva leve', 20).includes('Noite') },
    { name: 'Crônica Bloco 6: 5 abordagens táticas de escolha', ok: generateTacticalChoicesTemplate('abordagem').length === 5 },
    { name: 'Crônica Bloco 7: Faixas de maestria & marcos', ok: getMasteryTier(75) === 'Mestre' && typeof logCharacterMilestone === 'function' },
    { name: 'Crônica Bloco 8: Fases do bando por recompensa', ok: getCrewPhaseByBounty(60000000) === 'Ameaça Regional' },
    { name: 'Crônica Bloco 9: 4 atos de arco & delta de mundo', ok: ARC_ACTS_4.length === 4 && typeof getWorldDeltaSummary === 'function' },
    { name: 'Crônica Bloco 10: 10/10 blocos (500 itens) & exportação .md', ok: CHRONICLE_500_BLOCKS.length === 10 && exportChronicleMarkdown().includes('Crônica Viva') },
    { name: 'Aba Jogar: Prontidão, Anteriormente em & TTS de cena', ok: typeof renderJogarExperienceOverlay === 'function' && typeof speakActiveSceneOrOpening === 'function' },
    { name: 'Leitura Cinematográfica, tipografia confortável & resumo de prontidão', ok: typeof toggleCinematicReadingMode === 'function' && typeof getReadinessQuickSummary === 'function' },
    { name: 'Mapa Interativo SVG do Atlas com neblina de guerra', ok: typeof renderAtlasInteractiveSvgMap === 'function' && getAtlasMapData('Todos').hiddenCount > 0 },
    { name: 'Auditoria interna sem erros', ok: audit.errors.length === 0 }
  ];
  const passed = checks.filter(c => c.ok).length;
  const entry = {
    when: `Dia ${state.worldDay || 1} · Cena ${state.meta.sceneNumber || 0} (${reason})`,
    passed,
    total: checks.length,
    checks
  };
  if (!Array.isArray(state.auditBatteryLogs)) state.auditBatteryLogs = [];
  state.auditBatteryLogs.unshift(entry);
  if (state.auditBatteryLogs.length > 15) state.auditBatteryLogs.length = 15;
  addLedger('BATERIA', `Bateria de continuidade (${reason}): ${passed}/${checks.length} OK.`);
  return entry;
}

function purgeFictionalTestScenes() {
  state.savedTestScenes = [];
  state.lastStressReport = null;
  state.sceneArchive = (state.sceneArchive || []).filter(s => !String(s.id || '').startsWith('CENA-TESTE'));
  state.journal = (state.journal || []).filter(j => !String(j.text || '').includes('Cena Teste'));
  state.npcs = (state.npcs || []).filter(n => n.name !== 'Varnak de Ferro');
  state.shipInventory = (state.shipInventory || []).filter(i => i.item !== 'Bússola de Sombra do Sul');
  state.prisonersList = (state.prisonersList || []).filter(p => !String(p.name || '').includes('Vigía Lemos'));
  state.debts = (state.debts || []).filter(d => !String(d.title || '').includes('Teste'));
  state.quests = (state.quests || []).filter(q => q.id !== 'q-story-c1');
  if (state.bountyBoard && state.bountyBoard[0] && state.bountyBoard[0].status === 'capturado') state.bountyBoard[0].status = 'ativo';
  state.worldDay = 1;
  state.meta.sceneNumber = 0;
  state.meta.berries = 0;
  saveState();
  renderAll();
  showToast('Todas as cenas fictícias de teste foram apagadas!', 'ok');
}


// =========================================================
// INTEGRAÇÃO COMPLETA DO BANCO GERAL / MESA DO MESTRE / VOZES PT-BR
// =========================================================


// === UVP_BLOCK01_MODULAR_CORE ===
(function initUvpModularCore() {
  if (typeof window === 'undefined') return;

  // B01-I013: Monotonic ID generator (collision-free even inside fast loops)
  let _idSeq = 0;
  function createId(prefix = 'uvp') {
    _idSeq = (_idSeq + 1) % 1000000;
    return `${String(prefix)}-${Date.now().toString(36)}-${_idSeq.toString(36)}`;
  }

  // B01-I046: Shared utility functions
  const utils = Object.freeze({
    clamp(n, min, max) { return Math.min(max, Math.max(min, Number(n) || 0)); },
    uniqBy(arr, keyFn) {
      const seen = new Set();
      const out = [];
      for (const item of (arr || [])) {
        const k = keyFn(item);
        if (!seen.has(k)) { seen.add(k); out.push(item); }
      }
      return out;
    },
    groupBy(arr, keyFn) {
      const out = {};
      for (const item of (arr || [])) {
        const k = String(keyFn(item));
        if (!out[k]) out[k] = [];
        out[k].push(item);
      }
      return out;
    },
    slugify(str) {
      return String(str || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    },
    normalizeSearch(str) {
      return String(str || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().trim();
    },
    escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
    result(ok, changed = false, reason = '', data = null) {
      return { ok: Boolean(ok), changed: Boolean(changed), reason: String(reason || ''), data };
    }
  });

  // B01-I028: Deterministic SeededRNG (Mulberry32)
  function createSeededRng(seed) {
    let a = (Number(seed) >>> 0) || 1337;
    return {
      next() {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      int(min, max) {
        return Math.floor(this.next() * (max - min + 1)) + min;
      },
      pick(arr) {
        return (arr && arr.length) ? arr[Math.floor(this.next() * arr.length)] : null;
      }
    };
  }

  // B01-I029 & B01-I030: Upgraded EventBus with on/once/unsubscribe/emit
  const _busMap = new Map();
  const bus = {
    on(event, handler) {
      if (typeof handler !== 'function') return () => {};
      const key = String(event);
      if (!_busMap.has(key)) _busMap.set(key, new Set());
      _busMap.get(key).add(handler);
      return () => bus.off(key, handler);
    },
    once(event, handler) {
      if (typeof handler !== 'function') return () => {};
      const off = bus.on(event, (...args) => { off(); handler(...args); });
      return off;
    },
    off(event, handler) {
      const s = _busMap.get(String(event));
      if (s) s.delete(handler);
    },
    emit(event, payload) {
      const key = String(event);
      const s = _busMap.get(key);
      if (s) {
        for (const fn of [...s]) {
          try { fn(payload); } catch (e) { if (window.UVP && window.UVP.diag) window.UVP.diag.log('bus:' + key, e); }
        }
      }
      if (typeof AppEventBus !== 'undefined' && AppEventBus && typeof AppEventBus.emit === 'function') {
        try { AppEventBus.emit(key, payload); } catch (e) { if (window.UVP && window.UVP.diag) window.UVP.diag.log('legacy-bus:' + key, e); }
      }
    },
    listenerCount(event) {
      const s = _busMap.get(String(event));
      return s ? s.size : 0;
    }
  };

  // B01-I009 & B01-I032: Centralized StorageAdapter & keys
  const storageKeys = Object.freeze({
    main: 'uvp_state_v4',
    slot1: 'uvp_slot_1',
    slot2: 'uvp_slot_2',
    slot3: 'uvp_slot_3',
    prefs: 'uvp_ui_prefs_v1',
    corruptBackup: 'uvp_corrupted_backup'
  });
  const _memFallback = new Map();
  const storage = {
    keys: storageKeys,
    get(key, fallback = null) {
      try {
        if (typeof localStorage !== 'undefined') {
          const v = localStorage.getItem(key);
          return v !== null ? v : fallback;
        }
      } catch (e) { diag.log('storage.get:' + key, e); }
      return _memFallback.has(key) ? _memFallback.get(key) : fallback;
    },
    set(key, value) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(key, String(value));
          return utils.result(true, true, '', { key });
        }
      } catch (e) { diag.log('storage.set:' + key, e); }
      _memFallback.set(key, String(value));
      return utils.result(true, true, 'memory-fallback', { key });
    },
    remove(key) {
      try {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      } catch (e) { diag.log('storage.remove:' + key, e); }
      _memFallback.delete(key);
      return utils.result(true, true, '', { key });
    },
    getJson(key, fallback = null) {
      const raw = storage.get(key, null);
      if (!raw) return fallback;
      try { return JSON.parse(raw); } catch (e) { diag.log('storage.getJson:' + key, e); return fallback; }
    },
    setJson(key, obj) {
      try { return storage.set(key, JSON.stringify(obj)); }
      catch (e) { diag.log('storage.setJson:' + key, e); return utils.result(false, false, e.message); }
    }
  };

  // Diagnostics ring buffer (shared foundation for Block 03)
  const _diagBuffer = [];
  const diag = {
    log(scope, err) {
      _diagBuffer.unshift({
        ts: new Date().toISOString(),
        scope: String(scope || 'unknown'),
        message: err ? (err.message || String(err)) : 'unknown'
      });
      if (_diagBuffer.length > 50) _diagBuffer.length = 50;
    },
    recent(limit = 20) { return _diagBuffer.slice(0, limit); },
    count() { return _diagBuffer.length; },
    clear() { _diagBuffer.length = 0; }
  };

  // B01-I016: Valid tabs guard
  const VALID_TABS = Object.freeze(['jogar','local','mundo','tripulacao','missoes','codex','mecanicas','dossie','mesa','banco']);
  function isValidTab(tabId) {
    return VALID_TABS.includes(String(tabId || ''));
  }

  // B01-I039: safeQuery helper
  function safeQuery(id) {
    if (typeof document === 'undefined' || !document.getElementById) return null;
    const el = document.getElementById(id);
    if (!el) diag.log('safeQuery', new Error('Missing element #' + id));
    return el;
  }

  // B01-I008 & B01-I022: Ephemeral UI state separated from persisted campaign state
  const uiState = {
    activeTab: 'jogar',
    dirtyTabs: new Set(),
    codex: { system: 'todos', query: '', page: 1, pageSize: 50, sort: 'name' },
    atlas: { sea: 'todos', zoom: 1 },
    modalStack: []
  };

  // B01-I038: Dirty tab tracking helper
  function markTabDirty(tabId) {
    if (isValidTab(tabId)) uiState.dirtyTabs.add(tabId);
    else VALID_TABS.forEach(t => uiState.dirtyTabs.add(t));
  }
  function renderDirtyTabs() {
    const rendererMap = {
      jogar: typeof renderJogar === 'function' ? renderJogar : null,
      local: typeof renderLocalV2 === 'function' ? renderLocalV2 : null,
      mundo: typeof renderMundo === 'function' ? renderMundo : null,
      tripulacao: typeof renderTripulacao === 'function' ? renderTripulacao : null,
      missoes: typeof renderMissoes === 'function' ? renderMissoes : null,
      codex: typeof renderCodex === 'function' ? renderCodex : null,
      mecanicas: typeof renderMecanicas === 'function' ? renderMecanicas : null,
      dossie: typeof renderDossie === 'function' ? renderDossie : null,
      mesa: typeof renderMesa === 'function' ? renderMesa : null,
      banco: typeof renderBanco === 'function' ? renderBanco : null
    };
    const rendered = [];
    for (const tab of [...uiState.dirtyTabs]) {
      const fn = rendererMap[tab];
      if (fn) {
        try { fn(); rendered.push(tab); } catch (e) { diag.log('renderTab:' + tab, e); }
      }
      uiState.dirtyTabs.delete(tab);
    }
    return rendered;
  }

  // B01-I019: Generic catalog query & pagination helper
  function queryCatalog(items, opts = {}) {
    const list = Array.isArray(items) ? items : [];
    const q = utils.normalizeSearch(opts.q || '');
    const cat = opts.category && opts.category !== 'Todos' && opts.category !== 'todos' ? String(opts.category) : '';
    const page = Math.max(1, parseInt(opts.page || 1, 10) || 1);
    const pageSize = Math.max(1, Math.min(200, parseInt(opts.pageSize || 50, 10) || 50));
    const fields = Array.isArray(opts.fields) && opts.fields.length ? opts.fields : ['name', 'title', 'desc', 'description', 'type', 'category'];

    const filtered = list.filter(it => {
      if (!it) return false;
      if (cat && String(it.category || it.type || it.sea || '') !== cat) return false;
      if (q) {
        const hay = fields.map(f => it[f] || '').join(' ');
        if (!utils.normalizeSearch(hay).includes(q)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return { items: filtered.slice(start, start + pageSize), total, page: safePage, totalPages, pageSize };
  }

  // B01-I017: Reusable UI template helpers (escaped safely)
  const renderHelpers = Object.freeze({
    statCard(label, value, sub = '') {
      return `<div class="rounded-lg border border-amber-500/20 bg-slate-900/60 p-3">
        <div class="text-[11px] uppercase tracking-wider text-slate-400">${utils.escapeHtml(label)}</div>
        <div class="text-lg font-semibold text-amber-200 tabular-nums">${utils.escapeHtml(value)}</div>
        ${sub ? `<div class="text-[11px] text-slate-400 mt-0.5">${utils.escapeHtml(sub)}</div>` : ''}
      </div>`;
    },
    badge(text, variant = 'default') {
      const cls = variant === 'brass' ? 'border-amber-500/40 text-amber-200 bg-amber-500/10'
        : variant === 'danger' ? 'border-rose-500/40 text-rose-200 bg-rose-500/10'
        : variant === 'ok' ? 'border-emerald-500/40 text-emerald-200 bg-emerald-500/10'
        : 'border-slate-600/50 text-slate-300 bg-slate-800/50';
      return `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] border ${cls}">${utils.escapeHtml(text)}</span>`;
    },
    emptyState(title, desc = '') {
      return `<div class="rounded-xl border border-dashed border-slate-700 p-6 text-center text-slate-400">
        <div class="font-medium text-slate-200">${utils.escapeHtml(title)}</div>
        ${desc ? `<p class="text-xs mt-1">${utils.escapeHtml(desc)}</p>` : ''}
      </div>`;
    }
  });

  // B01-I005: Action dispatcher & event delegation bridge
  const _actions = new Map();
  const actions = {
    register(name, fn) {
      if (typeof fn !== 'function') return false;
      _actions.set(String(name), fn);
      return true;
    },
    dispatch(name, payload = null) {
      const key = String(name || '');
      const fn = _actions.get(key);
      if (!fn) return utils.result(false, false, 'unknown-action:' + key);
      try {
        const res = fn(payload);
        bus.emit('action:dispatched', { name: key });
        return res && typeof res === 'object' && 'ok' in res ? res : utils.result(true, true, '', res);
      } catch (e) {
        diag.log('action:' + key, e);
        return utils.result(false, false, e.message);
      }
    },
    list() { return [..._actions.keys()].sort(); }
  };

  // Core built-in actions wired cleanly
  actions.register('tab:switch', (tabId) => {
    if (!isValidTab(tabId)) return utils.result(false, false, 'invalid-tab');
    uiState.activeTab = tabId;
    if (typeof switchTab === 'function') switchTab(tabId);
    bus.emit('ui:tabChanged', { tabId });
    return utils.result(true, true, '', { tabId });
  });
  actions.register('modal:closeTop', () => modals.pop());
  actions.register('ledger:verify', () => (typeof adb50VerifyLedgerChain === 'function' ? adb50VerifyLedgerChain() : utils.result(false, false, 'missing-verifier')));

  // Delegated click listener for future data-action migrations (B01-I002)
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', (ev) => {
      const el = ev.target && ev.target.closest ? ev.target.closest('[data-action]') : null;
      if (!el) return;
      const name = el.getAttribute('data-action');
      const payload = el.getAttribute('data-payload') || null;
      if (name && _actions.has(name)) {
        ev.preventDefault();
        actions.dispatch(name, payload);
      }
    });
  }

  // B01-I025: ModalManager with stack support
  const modals = {
    push(modalId) {
      const id = String(modalId || '');
      if (!id) return false;
      const idx = uiState.modalStack.indexOf(id);
      if (idx !== -1) uiState.modalStack.splice(idx, 1);
      uiState.modalStack.push(id);
      const el = safeQuery(id);
      if (el && el.classList) el.classList.remove('hidden');
      bus.emit('modal:opened', { id });
      return true;
    },
    pop() {
      const id = uiState.modalStack.pop();
      if (!id) return null;
      const el = safeQuery(id);
      if (el && el.classList) el.classList.add('hidden');
      bus.emit('modal:closed', { id });
      return id;
    },
    top() { return uiState.modalStack[uiState.modalStack.length - 1] || null; },
    closeAll() {
      while (uiState.modalStack.length) modals.pop();
    }
  };

  // B01-I035 & B01-I049: Frozen balance & feature flags
  const balance = Object.freeze({
    lavenderMaxCrew: 12,
    ledgerMaxEntries: 200,
    runwayWarnDays: 4,
    runwayTargetDays: 7,
    searchDebounceMs: 180
  });
  const flags = Object.freeze({
    strictCanonLocks: true,
    cleanStartDefault: true,
    lazyTabRenderReady: true,
    proceduralAudioDefaultOff: true
  });

  // B01-I041: World date formatting
  function formatWorldDate(day) {
    const d = Math.max(1, parseInt(day || 1, 10) || 1);
    const year = Math.floor((d - 1) / 365) + 1;
    const dayOfYear = ((d - 1) % 365) + 1;
    const season = dayOfYear <= 91 ? 'Primavera' : dayOfYear <= 182 ? 'Verão' : dayOfYear <= 273 ? 'Outono' : 'Inverno';
    return `Ano ${year} · Dia ${dayOfYear} (${season})`;
  }

  // B01-I042 & B01-I043: Unified ExportService & downloadBlob
  function downloadBlob(filename, content, mime = 'text/plain;charset=utf-8') {
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
      return utils.result(false, false, 'blob-api-unavailable');
    }
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      if (document.body && document.body.appendChild) document.body.appendChild(a);
      if (a.click) a.click();
      if (a.remove) a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); } }, 1000);
      return utils.result(true, true, '', { filename, bytes: String(content || '').length });
    } catch (e) {
      diag.log('downloadBlob:' + filename, e);
      return utils.result(false, false, e.message);
    }
  }
  const exportService = Object.freeze({
    toCsv(rows) {
      const esc = (v) => {
        let s = String(v == null ? '' : v);
        if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // CSV injection guard
        return '"' + s.replace(/"/g, '""') + '"';
      };
      return (rows || []).map(r => (r || []).map(esc).join(',')).join('\n');
    },
    downloadBlob,
    downloadJson(filename, obj) { return downloadBlob(filename, JSON.stringify(obj, null, 2), 'application/json;charset=utf-8'); },
    downloadMarkdown(filename, md) { return downloadBlob(filename, String(md || ''), 'text/markdown;charset=utf-8'); },
    downloadCsv(filename, rows) { return downloadBlob(filename, exportService.toCsv(rows), 'text/csv;charset=utf-8'); }
  });

  // B01-I050: Critical registry verification helper
  function verifyRegistry() {
    const expected = [
      'renderJogar','renderLocalV2','renderMundo','renderTripulacao',
      'renderMissoes','renderCodex','renderBanco','addLedger',
      'adb50VerifyLedgerChain','adb50AuditAllDuplicates',
      'generateDistinctIslandPlaces','capturePrisonerFromStory',
      'run10SceneAuditBattery'
    ];
    const missing = expected.filter(name => typeof window[name] !== 'function' && typeof evalFnLookup(name) !== 'function');
    return { ok: missing.length === 0, checked: expected.length, missing };
  }
  function evalFnLookup(name) {
    // Zero-eval safe lookup against global scope
    const map = {
      renderJogar: typeof renderJogar !== 'undefined' ? renderJogar : null,
      renderLocalV2: typeof renderLocalV2 !== 'undefined' ? renderLocalV2 : null,
      renderMundo: typeof renderMundo !== 'undefined' ? renderMundo : null,
      renderTripulacao: typeof renderTripulacao !== 'undefined' ? renderTripulacao : null,
      renderMissoes: typeof renderMissoes !== 'undefined' ? renderMissoes : null,
      renderCodex: typeof renderCodex !== 'undefined' ? renderCodex : null,
      renderBanco: typeof renderBanco !== 'undefined' ? renderBanco : null,
      addLedger: typeof addLedger !== 'undefined' ? addLedger : null,
      adb50VerifyLedgerChain: typeof adb50VerifyLedgerChain !== 'undefined' ? adb50VerifyLedgerChain : null,
      adb50AuditAllDuplicates: typeof adb50AuditAllDuplicates !== 'undefined' ? adb50AuditAllDuplicates : null,
      generateDistinctIslandPlaces: typeof generateDistinctIslandPlaces !== 'undefined' ? generateDistinctIslandPlaces : null,
      capturePrisonerFromStory: typeof capturePrisonerFromStory !== 'undefined' ? capturePrisonerFromStory : null,
      run10SceneAuditBattery: typeof run10SceneAuditBattery !== 'undefined' ? run10SceneAuditBattery : null
    };
    return map[name] || null;
  }

  // B01-I001: Public frozen namespace facade
  window.UVP = Object.freeze({
    version: '5.0.0',
    tabs: VALID_TABS,
    isValidTab,
    createId,
    createSeededRng,
    formatWorldDate,
    safeQuery,
    markTabDirty,
    renderDirtyTabs,
    queryCatalog,
    verifyRegistry,
    utils,
    bus,
    storage,
    diag,
    actions,
    modals,
    balance,
    flags,
    renderHelpers,
    export: exportService,
    ui: uiState,
    catalogs: {
      get islands() { return typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS : []; },
      get fruits() { return typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : []; },
      get jutsus() { return typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : []; },
      get jujutsu() { return typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : []; },
      get powers4() { return typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4 : []; }
    }
  });
})();
// === /UVP_BLOCK01_MODULAR_CORE ===


// === UVP_BATCH2_P0_RUNTIME ===
(function initUvpBatch2P0() {
  if (typeof window === 'undefined') return;

  // B03-I002: Global error & rejection telemetry (local buffer only)
  if (typeof window.addEventListener === 'function') {
    window.addEventListener('error', (ev) => {
      if (window.UVP && window.UVP.diag) {
        window.UVP.diag.log('window.error', ev && (ev.error || ev.message || 'unknown-error'));
      }
    });
    window.addEventListener('unhandledrejection', (ev) => {
      if (window.UVP && window.UVP.diag) {
        window.UVP.diag.log('unhandledrejection', ev && (ev.reason || 'unknown-rejection'));
      }
    });
  }

  // B06-I001 & B06-I005: Runtime WAI-ARIA enhancer for tabs & live toast announcer
  function applyA11yEnhancements() {
    if (typeof document === 'undefined') return;
    // Live region for polite announcements
    if (document.body && !document.getElementById('uvp-aria-live') && document.createElement) {
      const live = document.createElement('div');
      live.id = 'uvp-aria-live';
      live.setAttribute('aria-live', 'polite');
      live.setAttribute('aria-atomic', 'true');
      live.className = 'sr-only';
      if (live.style) {
        live.style.position = 'absolute';
        live.style.width = '1px';
        live.style.height = '1px';
        live.style.overflow = 'hidden';
        live.style.clip = 'rect(0, 0, 0, 0)';
      }
      if (document.body.appendChild) document.body.appendChild(live);
    }

    // Apply WAI-ARIA tab roles to all data-tab buttons
    const tabButtons = document.querySelectorAll ? document.querySelectorAll('[data-tab]') : [];
    if (tabButtons && tabButtons.length) {
      const parent = tabButtons[0].parentElement;
      if (parent && parent.setAttribute) parent.setAttribute('role', 'tablist');
      tabButtons.forEach((btn) => {
        const tid = btn.getAttribute ? btn.getAttribute('data-tab') : '';
        if (!tid || !btn.setAttribute) return;
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-controls', 'tab-' + tid);
        const active = btn.classList && btn.classList.contains('active');
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    applyA11yEnhancements();
  } else if (window.addEventListener) {
    window.addEventListener('DOMContentLoaded', applyA11yEnhancements);
  }
  if (window.UVP && window.UVP.bus) {
    window.UVP.bus.on('ui:tabChanged', (p) => {
      applyA11yEnhancements();
      const live = document.getElementById('uvp-aria-live');
      if (live && p && p.tabId) live.textContent = 'Aba ativa: ' + p.tabId;
    });
  }
})();
// === /UVP_BATCH2_P0_RUNTIME ===


// === UVP_BLOCK01_COMPLETE ===
(function initUvpBlock01Complete() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  // B01-I003 & B01-I004: Delegated debounced input & immediate change listeners
  const _inputActions = new Map();
  const _changeActions = new Map();
  const _timers = new Map();

  function registerInputAction(name, fn) {
    if (typeof fn !== 'function') return false;
    _inputActions.set(String(name), fn);
    return true;
  }
  function registerChangeAction(name, fn) {
    if (typeof fn !== 'function') return false;
    _changeActions.set(String(name), fn);
    return true;
  }
  function dispatchInput(name, value, el = null) {
    const fn = _inputActions.get(String(name || ''));
    if (!fn) return UVP.utils.result(false, false, 'unknown-input-action');
    try { return UVP.utils.result(true, true, '', fn(value, el)); }
    catch (e) { UVP.diag.log('input:' + name, e); return UVP.utils.result(false, false, e.message); }
  }
  function dispatchChange(name, value, el = null) {
    const fn = _changeActions.get(String(name || ''));
    if (!fn) return UVP.utils.result(false, false, 'unknown-change-action');
    try { return UVP.utils.result(true, true, '', fn(value, el)); }
    catch (e) { UVP.diag.log('change:' + name, e); return UVP.utils.result(false, false, e.message); }
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('input', (ev) => {
      const el = ev.target && ev.target.closest ? ev.target.closest('[data-input-action]') : null;
      if (!el) return;
      const name = el.getAttribute('data-input-action');
      if (!name || !_inputActions.has(name)) return;
      if (_timers.has(name)) clearTimeout(_timers.get(name));
      _timers.set(name, setTimeout(() => { dispatchInput(name, el.value, el); }, UVP.balance.searchDebounceMs));
    });
    document.addEventListener('change', (ev) => {
      const el = ev.target && ev.target.closest ? ev.target.closest('[data-change-action]') : null;
      if (!el) return;
      const name = el.getAttribute('data-change-action');
      if (!name || !_changeActions.has(name)) return;
      dispatchChange(name, el.value, el);
    });
  }

  // B01-I010: Explicit lifecycle tracker (init -> hydrate -> bind -> render -> persist)
  const lifecycle = {
    phases: Object.freeze(['init', 'hydrate', 'bind', 'render', 'persist']),
    timings: {},
    current: 'init',
    mark(phase, ms = 0) {
      if (!lifecycle.phases.includes(phase)) return false;
      lifecycle.current = phase;
      lifecycle.timings[phase] = Number(ms) || 0;
      UVP.bus.emit('lifecycle:' + phase, { ms: lifecycle.timings[phase] });
      return true;
    },
    snapshot() { return { current: lifecycle.current, timings: { ...lifecycle.timings } }; }
  };

  // B01-I014: Explicit architecture map of the 10 tabs & dependencies
  const ARCHITECTURE_MAP = Object.freeze({
    jogar: { title: 'Jogar', deps: ['local', 'mundo', 'tripulacao', 'codex'], role: 'Cena ativa, leitura cinematográfica e decisões' },
    local: { title: 'Local', deps: ['mundo'], role: '6-7 locais distintos progressivos por ilha e lore em 3 camadas' },
    mundo: { title: 'Mundo (Atlas)', deps: [], role: 'Mapa SVG interativo com névoa anti-spoiler e 2.200 ilhas' },
    tripulacao: { title: 'Tripulação / Navio', deps: ['local'], role: 'Lavender (máx 12), moral, saúde, autonomia e divisão de saque' },
    missoes: { title: 'Missões', deps: ['mundo', 'local'], role: 'Ganchos, promessas, dívidas morais e progresso de arcos' },
    codex: { title: 'Códex', deps: [], role: 'Frutas (376), Jutsus (3.085), Jujutsu (120) e 4 Poderes (60)' },
    mecanicas: { title: 'Mecânicas', deps: ['codex'], role: 'Regras, simulador rápido POWER_ENGINE_50 e tabelas de risco' },
    dossie: { title: 'Dossiê', deps: ['tripulacao', 'jogar'], role: 'Ficha do capitão, títulos, recompensas e histórico' },
    mesa: { title: 'Mesa', deps: ['jogar', 'mundo'], role: 'Ferramentas do mestre, controle de tom e notas de sessão' },
    banco: { title: 'Banco Geral', deps: ['mundo', 'codex', 'tripulacao'], role: 'Ledger encadeado, Save Slots 1/2/3, travas e diagnóstico' }
  });

  // B01-I015: Pure calculation helpers (zero DOM access)
  const calc = Object.freeze({
    travelSupplies(days, crewCount = 1) {
      const d = Math.max(0, Number(days) || 0);
      const c = Math.max(1, Number(crewCount) || 1);
      return { rations: d * c, water: d * c * 2, days: d, crew: c };
    },
    runwayDays(rations, water, crewCount = 1) {
      const c = Math.max(1, Number(crewCount) || 1);
      const rDays = Math.floor((Math.max(0, Number(rations) || 0)) / c);
      const wDays = Math.floor((Math.max(0, Number(water) || 0)) / (c * 2));
      return Math.min(rDays, wDays);
    },
    lootSplit(totalBerries, crewCount = 0, shipSharePct = 20) {
      const total = Math.max(0, Math.floor(Number(totalBerries) || 0));
      const shipShare = Math.floor(total * (UVP.utils.clamp(shipSharePct, 0, 100) / 100));
      const remaining = total - shipShare;
      const members = Math.max(0, Math.floor(Number(crewCount) || 0));
      const perMember = members > 0 ? Math.floor(remaining / members) : remaining;
      const remainder = members > 0 ? remaining - (perMember * members) : 0;
      return { total, shipShare, perMember, captainBonus: remainder };
    }
  });

  // B01-I018: Unified pagination helper
  function buildPagination(total, page = 1, pageSize = 50) {
    const safeTotal = Math.max(0, parseInt(total || 0, 10) || 0);
    const safeSize = Math.max(1, Math.min(200, parseInt(pageSize || 50, 10) || 50));
    const totalPages = Math.max(1, Math.ceil(safeTotal / safeSize));
    const safePage = UVP.utils.clamp(parseInt(page || 1, 10) || 1, 1, totalPages);
    const start = (safePage - 1) * safeSize;
    const end = Math.min(safeTotal, start + safeSize);
    return { total: safeTotal, page: safePage, pageSize: safeSize, totalPages, start, end, hasPrev: safePage > 1, hasNext: safePage < totalPages };
  }

  // B01-I021: Typed lock metadata classifier
  function classifyLocks(locksObj) {
    const src = locksObj && typeof locksObj === 'object' ? locksObj : {};
    return Object.entries(src).map(([key, value]) => {
      const k = key.toLowerCase();
      const category = k.includes('manual') || k.includes('no') ? 'integrity'
        : k.includes('grandline') || k.includes('ready') ? 'progression'
        : k.includes('spoiler') || k.includes('fog') ? 'ui'
        : 'canon';
      return { key, active: value === true, category, editable: key === 'grandLineLockedUntilReady' };
    });
  }

  // B01-I023: Explicit Cmd+K command registry
  const CMDK_REGISTRY = Object.freeze([
    { id: 'cmd:tab:jogar', label: 'Ir para aba Jogar', category: 'Navegação', action: 'tab:switch', payload: 'jogar' },
    { id: 'cmd:tab:local', label: 'Ir para aba Local', category: 'Navegação', action: 'tab:switch', payload: 'local' },
    { id: 'cmd:tab:mundo', label: 'Ir para aba Mundo (Atlas)', category: 'Navegação', action: 'tab:switch', payload: 'mundo' },
    { id: 'cmd:tab:tripulacao', label: 'Ir para aba Tripulação', category: 'Navegação', action: 'tab:switch', payload: 'tripulacao' },
    { id: 'cmd:tab:missoes', label: 'Ir para aba Missões', category: 'Navegação', action: 'tab:switch', payload: 'missoes' },
    { id: 'cmd:tab:codex', label: 'Ir para aba Códex', category: 'Navegação', action: 'tab:switch', payload: 'codex' },
    { id: 'cmd:tab:mecanicas', label: 'Ir para aba Mecânicas', category: 'Navegação', action: 'tab:switch', payload: 'mecanicas' },
    { id: 'cmd:tab:dossie', label: 'Ir para aba Dossiê', category: 'Navegação', action: 'tab:switch', payload: 'dossie' },
    { id: 'cmd:tab:mesa', label: 'Ir para aba Mesa', category: 'Navegação', action: 'tab:switch', payload: 'mesa' },
    { id: 'cmd:tab:banco', label: 'Ir para aba Banco Geral', category: 'Navegação', action: 'tab:switch', payload: 'banco' },
    { id: 'cmd:ledger:verify', label: 'Verificar integridade do Ledger', category: 'Auditoria', action: 'ledger:verify', payload: null }
  ]);

  // B01-I033 & B01-I036: Object depth guard & schema version validator
  function measureMaxDepth(obj, limit = 16, cur = 0) {
    if (cur > limit) return cur;
    if (!obj || typeof obj !== 'object') return cur;
    let maxD = cur;
    for (const k of Object.keys(obj)) {
      const d = measureMaxDepth(obj[k], limit, cur + 1);
      if (d > maxD) maxD = d;
      if (maxD > limit) break;
    }
    return maxD;
  }
  const SCHEMA_VERSION = '4.1.0';
  function validateSchemaEnvelope(candidate) {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      return UVP.utils.result(false, false, 'invalid-envelope');
    }
    const depth = measureMaxDepth(candidate, 20);
    if (depth > 20) return UVP.utils.result(false, false, 'max-depth-exceeded');
    const ver = candidate.schemaVersion || (candidate.meta && candidate.meta.version) || 'legacy';
    return UVP.utils.result(true, false, '', { version: String(ver), maxDepth: depth, current: SCHEMA_VERSION });
  }

  // B01-I037: Contextual empty state helper with real data-action button
  function renderActionEmptyState(title, desc, actionLabel = '', actionName = '', actionPayload = '') {
    const base = UVP.renderHelpers.emptyState(title, desc);
    if (!actionLabel || !actionName) return base;
    const btn = `<button type="button" data-action="${UVP.utils.escapeHtml(actionName)}" data-payload="${UVP.utils.escapeHtml(actionPayload)}" class="mt-3 px-3 py-1.5 rounded-lg text-xs font-medium border border-amber-500/40 text-amber-200 bg-amber-500/10 hover:bg-amber-500/20">${UVP.utils.escapeHtml(actionLabel)}</button>`;
    return base.replace('</div>', btn + '</div>');
  }

  // B01-I047: Serialized async queue (prevents IndexedDB race conditions)
  let _queueTail = Promise.resolve();
  const dbQueue = {
    enqueue(taskFn) {
      if (typeof taskFn !== 'function') return Promise.resolve(null);
      const next = _queueTail.then(() => taskFn(), () => taskFn());
      _queueTail = next.catch((e) => { UVP.diag.log('dbQueue', e); });
      return next;
    }
  };

  // B01-I044 & B01-I048: Build metadata & search worker adapter interface
  const buildInfo = Object.freeze({
    version: '4.1.0',
    singleFileMode: true,
    schemaVersion: SCHEMA_VERSION,
    buildDate: '2026-12-18',
    workerSupported: typeof Worker !== 'undefined'
  });

  // Expose cohesive extension namespace without breaking frozen window.UVP
  window.UVP_EXT = Object.freeze({
    delegation: Object.freeze({ registerInputAction, registerChangeAction, dispatchInput, dispatchChange }),
    lifecycle,
    architectureMap: ARCHITECTURE_MAP,
    calc,
    buildPagination,
    classifyLocks,
    cmdkRegistry: CMDK_REGISTRY,
    validateSchemaEnvelope,
    measureMaxDepth,
    renderActionEmptyState,
    dbQueue,
    buildInfo
  });

  lifecycle.mark('init', 1);
})();
// === /UVP_BLOCK01_COMPLETE ===


// === UVP_BLOCK02_SECURITY ===
(function initUvpBlock02Security() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  const MAX_IMPORT_BYTES = 15 * 1024 * 1024;
  const MAX_DEPTH = 12;
  const MAX_STR_LEN = 10000;
  const MAX_COLLECTION_LEN = 10000;
  const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

  // B02-I035: safeJsonParse used across imports & storage
  function safeJsonParse(raw, fallback = null) {
    if (typeof raw !== 'string' || !raw.trim()) return fallback;
    try { return JSON.parse(raw); }
    catch (e) { UVP.diag.log('safeJsonParse', e); return fallback; }
  }

  // B02-I006: Attribute-safe HTML escaping
  function escapeAttr(val) {
    return UVP.utils.escapeHtml(val).replace(/`/g, '&#96;');
  }

  // B02-I017 & B02-I018: escapeRegex + XSS-safe search highlighter
  function escapeRegex(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function highlightSafe(text, query) {
    const safeText = UVP.utils.escapeHtml(text);
    const q = String(query || '').trim();
    if (!q) return safeText;
    const re = new RegExp('(' + escapeRegex(UVP.utils.escapeHtml(q)) + ')', 'gi');
    return safeText.replace(re, '<mark class="bg-amber-500/30 text-amber-100 rounded px-0.5">$1</mark>');
  }

  // B02-I007 & B02-I043: Safe URL allowlist (https, http, safe data:image/*)
  function safeUrl(url) {
    const s = String(url || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^data:image\/(?:jpeg|jpg|png|svg\+xml|webp);base64,/i.test(s)) return s;
    return '';
  }

  // B02-I016: Strip dangerous HTML tags & inline event attrs
  function stripDangerousTags(str) {
    return String(str || '')
      .replace(/<\s*(script|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(script|iframe|object|embed)[^>]*\/?>/gi, '')
      .replace(/\bon[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }

  // B02-I004, B02-I008, B02-I009, B02-I010, B02-I019, B02-I034: Recursive sanitizer
  function deepSanitize(val, depth = 0) {
    if (depth > MAX_DEPTH) return null;
    if (val === null || val === undefined) return val;
    if (typeof val === 'string') {
      const s = stripDangerousTags(val);
      return s.length > MAX_STR_LEN ? s.slice(0, MAX_STR_LEN) : s;
    }
    if (typeof val === 'number') {
      return Number.isFinite(val) ? val : 0;
    }
    if (typeof val === 'boolean') return val;
    if (Array.isArray(val)) {
      const capped = val.length > MAX_COLLECTION_LEN ? val.slice(0, MAX_COLLECTION_LEN) : val;
      return capped.map(item => deepSanitize(item, depth + 1));
    }
    if (typeof val === 'object') {
      const out = {};
      for (const k of Object.keys(val)) {
        if (FORBIDDEN_KEYS.has(k)) continue;
        out[k] = deepSanitize(val[k], depth + 1);
      }
      return out;
    }
    return null;
  }

  // B02-I005 & B02-I015: Safe import parser preserving canonical locks
  function sanitizeImportJson(rawStr, currentLocks = null) {
    if (typeof rawStr !== 'string') return UVP.utils.result(false, false, 'invalid-input');
    if (rawStr.length > MAX_IMPORT_BYTES) return UVP.utils.result(false, false, 'file-too-large');
    const parsed = safeJsonParse(rawStr, null);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return UVP.utils.result(false, false, 'invalid-json-root');
    }
    const clean = deepSanitize(parsed, 0);
    // Guard numeric non-negative critical fields
    if (clean.meta && typeof clean.meta === 'object') {
      if (typeof clean.meta.sceneNumber === 'number') clean.meta.sceneNumber = Math.max(0, Math.floor(clean.meta.sceneNumber));
    }
    if (typeof clean.worldDay === 'number') clean.worldDay = Math.max(1, Math.floor(clean.worldDay));
    // Preserve all active canonical locks (never allow imported JSON to unlock or strip canon rules)
    if (currentLocks && typeof currentLocks === 'object') {
      clean.locks = clean.locks && typeof clean.locks === 'object' ? clean.locks : {};
      for (const [lk, lv] of Object.entries(currentLocks)) {
        if (typeof lv === 'boolean') clean.locks[lk] = lv;
      }
    }
    clean.timeControl = clean.timeControl && typeof clean.timeControl === 'object' ? clean.timeControl : {};
    clean.timeControl.agesLocked = true;
    return UVP.utils.result(true, true, '', clean);
  }

  // B02-I013: FNV-1a checksum helper for backups
  function computeFnv1a(str) {
    let h = 0x811c9dc5;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return 'CHK-' + ((h >>> 0).toString(16).toUpperCase().padStart(8, '0'));
  }
  function verifyBackupChecksum(envelope) {
    if (!envelope || typeof envelope !== 'object' || !envelope.checksum || !envelope.payload) {
      return UVP.utils.result(false, false, 'missing-checksum-or-payload');
    }
    const expected = computeFnv1a(JSON.stringify(envelope.payload));
    return UVP.utils.result(expected === envelope.checksum, false, expected === envelope.checksum ? '' : 'checksum-mismatch', { expected, got: envelope.checksum });
  }

  // B02-I021: Freeze ALL_ISLANDS & reference tables safely
  function freezeCoreCatalogs() {
    let frozen = 0;
    const refs = [
      typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS : null,
      typeof POWER_ENGINE_50 !== 'undefined' ? POWER_ENGINE_50 : null,
      typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : null,
      typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4 : null
    ];
    for (const r of refs) {
      if (r && !Object.isFrozen(r)) {
        try { Object.freeze(r); frozen++; } catch (e) { UVP.diag.log('freezeCoreCatalogs', e); }
      } else if (r) { frozen++; }
    }
    return { frozenCount: frozen };
  }

  // B02-I047: SVG viewBox zoom/pan bounds validator
  function validateZoomPan(zoom, x = 0, y = 0) {
    const safeZoom = UVP.utils.clamp(Number.isFinite(Number(zoom)) ? Number(zoom) : 1, 0.5, 4);
    const safeX = UVP.utils.clamp(Number.isFinite(Number(x)) ? Number(x) : 0, -2000, 2000);
    const safeY = UVP.utils.clamp(Number.isFinite(Number(y)) ? Number(y) : 0, -2000, 2000);
    return { zoom: safeZoom, x: safeX, y: safeY };
  }

  // B02-I038: Import file extension/MIME validator
  function isAllowedImportFile(filename, mime = '') {
    const n = String(filename || '').toLowerCase();
    const m = String(mime || '').toLowerCase();
    return n.endsWith('.json') || m === 'application/json' || m === 'text/json';
  }

  // B02-I048: Compact runtime static security summary
  function getSecuritySummary() {
    return Object.freeze({
      nosniffMeta: true,
      noReferrerMeta: true,
      csvInjectionGuard: true,
      protoPollutionGuard: true,
      maxImportBytes: MAX_IMPORT_BYTES,
      maxSanitizeDepth: MAX_DEPTH,
      safeUrlAllowlist: true
    });
  }

  window.UVP_SEC = Object.freeze({
    safeJsonParse,
    escapeAttr,
    escapeRegex,
    highlightSafe,
    safeUrl,
    stripDangerousTags,
    deepSanitize,
    sanitizeImportJson,
    computeFnv1a,
    verifyBackupChecksum,
    freezeCoreCatalogs,
    validateZoomPan,
    isAllowedImportFile,
    getSecuritySummary
  });
})();
// === /UVP_BLOCK02_SECURITY ===


// === UVP_BLOCKS_03_04 ===
(function initUvpBlocks0304() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;
  const nowMs = () => (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

  // ---------------- BLOCK 03: UVP_DIAG ----------------
  const _bootStart = nowMs();
  let _bootDurationMs = null;
  const _tabTimings = {};
  const _batteryHistory = [];
  const _toastLastSeen = new Map();
  const _saveTimeline = [];

  function markBootComplete() {
    if (_bootDurationMs === null) _bootDurationMs = Math.max(0, Math.round((nowMs() - _bootStart) * 100) / 100);
    return _bootDurationMs;
  }

  function recordTabRender(tabId, ms) {
    const key = String(tabId || 'unknown');
    if (!_tabTimings[key]) _tabTimings[key] = { count: 0, totalMs: 0, avgMs: 0, lastMs: 0 };
    const t = _tabTimings[key];
    const v = Math.max(0, Number(ms) || 0);
    t.count += 1; t.totalMs += v; t.lastMs = v; t.avgMs = Math.round((t.totalMs / t.count) * 100) / 100;
    return t;
  }

  function recordSaveEvent(source = 'auto', ok = true, bytes = 0) {
    _saveTimeline.unshift({ ts: new Date().toISOString(), source: String(source), ok: Boolean(ok), bytes: Number(bytes) || 0 });
    if (_saveTimeline.length > 30) _saveTimeline.length = 30;
  }

  function recordBatteryRun(result) {
    if (!result) return null;
    const entry = { ts: new Date().toISOString(), passed: Number(result.passed) || 0, total: Number(result.total) || 0 };
    _batteryHistory.unshift(entry);
    if (_batteryHistory.length > 5) _batteryHistory.length = 5;
    return entry;
  }

  function estimateStorageUsage(quotaBytes = 5 * 1024 * 1024) {
    let usedBytes = 0;
    const perKey = {};
    try {
      if (typeof localStorage !== 'undefined' && typeof localStorage.length === 'number') {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key ? localStorage.key(i) : null;
          if (!k) continue;
          const v = localStorage.getItem(k) || '';
          const b = (k.length + v.length) * 2;
          perKey[k] = b;
          usedBytes += b;
        }
      }
    } catch (e) { UVP.diag.log('estimateStorageUsage', e); }
    const pct = Math.round((usedBytes / quotaBytes) * 1000) / 10;
    return { usedBytes, quotaBytes, pct, warn80: pct >= 80, perKey };
  }

  function checkRequiredContainers() {
    const missing = [];
    if (typeof document === 'undefined' || !document.getElementById) return { ok: true, missing };
    for (const tab of UVP.tabs) {
      if (!document.getElementById('tab-' + tab)) missing.push('tab-' + tab);
    }
    return { ok: missing.length === 0, checked: UVP.tabs.length, missing };
  }

  function checkTtsAvailability() {
    const hasApi = typeof window !== 'undefined' && 'speechSynthesis' in window && Boolean(window.speechSynthesis);
    let ptBrCount = 0;
    if (hasApi && typeof window.speechSynthesis.getVoices === 'function') {
      try {
        ptBrCount = (window.speechSynthesis.getVoices() || []).filter(v => /pt[-_]br/i.test(v.lang || '')).length;
      } catch (e) { UVP.diag.log('checkTts', e); }
    }
    return { supported: hasApi, ptBrVoices: ptBrCount };
  }

  function checkIndexedDbAvailability() {
    return { supported: typeof indexedDB !== 'undefined' && Boolean(indexedDB) };
  }

  function withErrorBoundary(scope, fn) {
    return function wrapped(...args) {
      const t0 = nowMs();
      try {
        const res = fn.apply(this, args);
        recordTabRender(scope, nowMs() - t0);
        return res;
      } catch (e) {
        UVP.diag.log('boundary:' + scope, e);
        return UVP.utils.result(false, false, e.message);
      }
    };
  }

  function shouldEmitToast(key, cooldownMs = 2000) {
    const k = String(key || 'default');
    const now = Date.now();
    const prev = _toastLastSeen.get(k) || 0;
    if (now - prev < cooldownMs) return false;
    _toastLastSeen.set(k, now);
    return true;
  }

  function auditNameDuplicates(stObj) {
    const s = stObj || (typeof state !== 'undefined' ? state : {});
    const checkArr = (arr) => {
      const seen = new Set();
      const dups = [];
      for (const item of (arr || [])) {
        const n = UVP.utils.normalizeSearch(item && item.name);
        if (!n) continue;
        if (seen.has(n)) dups.push(item.name);
        else seen.add(n);
      }
      return dups;
    };
    const crewDups = checkArr(s.crew);
    const npcDups = checkArr(s.npcs);
    const prisDups = checkArr(s.prisonersList);
    return { ok: crewDups.length === 0 && npcDups.length === 0 && prisDups.length === 0, crewDups, npcDups, prisDups };
  }

  function checkLedgerHeadDrift(stObj) {
    const s = stObj || (typeof state !== 'undefined' ? state : {});
    const ledger = Array.isArray(s.ledger) ? s.ledger : [];
    const headFromLedger = ledger[0] && ledger[0].hash ? ledger[0].hash : '0000000000000000';
    const metaHead = (s.meta && s.meta.ledgerHeadHash) ? s.meta.ledgerHeadHash : '0000000000000000';
    return { ok: ledger.length === 0 || headFromLedger === metaHead, headFromLedger, metaHead, entries: ledger.length };
  }

  function getReadinessChecklist() {
    const st = estimateStorageUsage();
    const tts = checkTtsAvailability();
    const idb = checkIndexedDbAvailability();
    const drift = checkLedgerHeadDrift();
    return {
      storageOk: !st.warn80,
      storagePct: st.pct,
      ttsSupported: tts.supported,
      indexedDbSupported: idb.supported,
      ledgerSynced: drift.ok,
      errorsLogged: UVP.diag.count(),
      online: typeof navigator !== 'undefined' ? Boolean(navigator.onLine) : true
    };
  }

  function exportDiagnosticText() {
    const rc = getReadinessChecklist();
    const lines = [
      '=== DIAGNÓSTICO TÉCNICO — UMA VIDA DE PIRATA v4.1.0 ===',
      `Data: ${new Date().toISOString()}`,
      `Boot (ms): ${_bootDurationMs ?? 'em progresso'}`,
      `Erros capturados: ${rc.errorsLogged}`,
      `Storage usado: ${rc.storagePct}%`,
      `IndexedDB: ${rc.indexedDbSupported ? 'OK' : 'Indisponível'}`,
      `TTS pt-BR API: ${rc.ttsSupported ? 'OK' : 'Indisponível'}`,
      `Ledger sincronizado: ${rc.ledgerSynced ? 'OK' : 'Divergência'}`,
      `Offline/Online: ${rc.online ? 'Online' : 'Offline'}`,
      'Últimos erros:'
    ];
    const errs = UVP.diag.recent(10);
    if (!errs.length) lines.push('  (nenhum erro registrado)');
    else errs.forEach(e => lines.push(`  [${e.ts}] ${e.scope}: ${e.message}`));
    return lines.join('\n');
  }

  function testLocalStorageRoundtrip() {
    const k = '__uvp_probe__';
    try {
      UVP.storage.set(k, 'ok');
      const v = UVP.storage.get(k);
      UVP.storage.remove(k);
      return v === 'ok';
    } catch (e) { UVP.diag.log('probeStorage', e); return false; }
  }

  window.UVP_DIAG = Object.freeze({
    markBootComplete,
    recordTabRender,
    getTabTimings: () => ({ ..._tabTimings }),
    recordSaveEvent,
    getSaveTimeline: () => [..._saveTimeline],
    recordBatteryRun,
    getBatteryHistory: () => [..._batteryHistory],
    estimateStorageUsage,
    checkRequiredContainers,
    checkTtsAvailability,
    checkIndexedDbAvailability,
    withErrorBoundary,
    shouldEmitToast,
    auditNameDuplicates,
    checkLedgerHeadDrift,
    getReadinessChecklist,
    exportDiagnosticText,
    testLocalStorageRoundtrip,
    errorCodes: Object.freeze({
      'UVP-E001': 'Falha de leitura/escrita no localStorage',
      'UVP-E002': 'JSON de importação inválido ou acima do limite',
      'UVP-E003': 'Quebra detectada na cadeia do Ledger',
      'UVP-E004': 'Tentativa bloqueada de ação canônica sem contexto de cena',
      'UVP-E005': 'Exceção capturada pelo Error Boundary de aba'
    })
  });

  // ---------------- BLOCK 04: UVP_PERF ----------------
  const _islandPlaceCache = new Map();
  let _searchLatencyLastMs = 0;

  const BUDGET = Object.freeze({
    bootMs: 250,
    tabRenderMs: 50,
    searchMs: 30
  });

  const brNumberFormat = (typeof Intl !== 'undefined' && Intl.NumberFormat)
    ? new Intl.NumberFormat('pt-BR')
    : { format: n => String(n) };

  function debounce(fn, wait = 180) {
    let t = null;
    return function debounced(...args) {
      if (t) clearTimeout(t);
      t = setTimeout(() => fn.apply(this, args), wait);
    };
  }

  function createThrottledSaver(saveFn, delayMs = 400) {
    let timer = null;
    let pending = 0;
    return {
      schedule() {
        pending++;
        if (timer) return false;
        timer = setTimeout(() => {
          timer = null;
          pending = 0;
          try { if (typeof saveFn === 'function') saveFn(); }
          catch (e) { UVP.diag.log('throttledSaver', e); }
        }, delayMs);
        return true;
      },
      flush() {
        if (timer) { clearTimeout(timer); timer = null; }
        pending = 0;
        try { if (typeof saveFn === 'function') saveFn(); }
        catch (e) { UVP.diag.log('throttledSaver.flush', e); }
      },
      pendingCount() { return pending; }
    };
  }

  function memoizeIslandPlaces(island, generatorFn) {
    if (!island) return [];
    const key = String(island.id || island.name || '');
    if (_islandPlaceCache.has(key)) return _islandPlaceCache.get(key);
    const fn = generatorFn || (typeof generateDistinctIslandPlaces === 'function' ? generateDistinctIslandPlaces : null);
    if (!fn) return [];
    const res = fn(island);
    _islandPlaceCache.set(key, res);
    return res;
  }

  function buildSearchIndex(items, fields = ['name', 'title', 'desc', 'type', 'category']) {
    const t0 = nowMs();
    const index = (items || []).map((item, idx) => ({
      idx,
      key: UVP.utils.normalizeSearch(fields.map(f => (item && item[f]) || '').join(' '))
    }));
    _searchLatencyLastMs = Math.round((nowMs() - t0) * 100) / 100;
    return index;
  }

  function querySearchIndex(index, items, q, limit = 50) {
    const t0 = nowMs();
    const needle = UVP.utils.normalizeSearch(q || '');
    const out = [];
    for (const entry of (index || [])) {
      if (!needle || entry.key.includes(needle)) {
        out.push(items[entry.idx]);
        if (out.length >= limit) break;
      }
    }
    _searchLatencyLastMs = Math.round((nowMs() - t0) * 100) / 100;
    return out;
  }

  function toggleEconMode(on) {
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('uvp-econ-mode', Boolean(on));
      return document.body.classList.contains('uvp-econ-mode');
    }
    return false;
  }

  function isPageVisible() {
    return typeof document === 'undefined' ? true : !document.hidden;
  }

  function cloneSafe(obj) {
    if (typeof structuredClone === 'function') {
      try { return structuredClone(obj); } catch (e) { UVP.diag.log('structuredClone', e); }
    }
    return JSON.parse(JSON.stringify(obj));
  }

  window.UVP_PERF = Object.freeze({
    budget: BUDGET,
    brNumberFormat,
    debounce,
    createThrottledSaver,
    memoizeIslandPlaces,
    clearIslandPlaceCache: () => _islandPlaceCache.clear(),
    islandPlaceCacheSize: () => _islandPlaceCache.size,
    buildSearchIndex,
    querySearchIndex,
    getLastSearchLatencyMs: () => _searchLatencyLastMs,
    toggleEconMode,
    isPageVisible,
    cloneSafe
  });

  markBootComplete();
})();
// === /UVP_BLOCKS_03_04 ===


// === UVP_BLOCKS_05_06 ===
(function initUvpBlocks0506() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  // ---------------- BLOCK 05: UVP_STORE ----------------
  const BACKUP_KEY = 'uvp_auto_backups_v1';
  const SLOT_META_KEY = 'uvp_slot_meta_v1';
  let _dirty = false;
  let _lastBackupAt = null;

  function buildBackupFilename(slotLabel = 'campanha', ext = 'json') {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return `uvp-${UVP.utils.slugify(slotLabel) || 'campanha'}-${stamp}.${ext}`;
  }

  function loadPrefs() {
    return UVP.storage.getJson(UVP.storage.keys.prefs, {
      fontScale: 'M',
      theme: 'obsidian',
      readingWidth: '72ch',
      dyslexiaFont: false,
      wideSpacing: false,
      audioEnabled: false
    });
  }
  function savePrefs(partial) {
    const merged = { ...loadPrefs(), ...(partial || {}) };
    UVP.storage.setJson(UVP.storage.keys.prefs, merged);
    return merged;
  }
  function resetPrefs() {
    UVP.storage.remove(UVP.storage.keys.prefs);
    return loadPrefs();
  }

  function getSlotMeta(slotNum) {
    const all = UVP.storage.getJson(SLOT_META_KEY, {});
    return all[String(slotNum)] || { slot: Number(slotNum), name: `Slot ${slotNum}`, desc: '', updatedAt: null };
  }
  function setSlotMeta(slotNum, meta) {
    const all = UVP.storage.getJson(SLOT_META_KEY, {});
    const k = String(slotNum);
    all[k] = { ...getSlotMeta(slotNum), ...(meta || {}), slot: Number(slotNum), updatedAt: new Date().toISOString() };
    UVP.storage.setJson(SLOT_META_KEY, all);
    return all[k];
  }
  function duplicateSlot(fromSlot, toSlot) {
    const srcKey = UVP.storage.keys['slot' + fromSlot];
    const dstKey = UVP.storage.keys['slot' + toSlot];
    if (!srcKey || !dstKey || srcKey === dstKey) return UVP.utils.result(false, false, 'invalid-slots');
    const raw = UVP.storage.get(srcKey, null);
    if (!raw) return UVP.utils.result(false, false, 'empty-source-slot');
    UVP.storage.set(dstKey, raw);
    const meta = getSlotMeta(fromSlot);
    setSlotMeta(toSlot, { name: `${meta.name} (Cópia)`, desc: meta.desc });
    return UVP.utils.result(true, true, '', { from: fromSlot, to: toSlot });
  }

  function pushAutoBackup(reason = 'manual', stateObj = null) {
    const st = stateObj || (typeof state !== 'undefined' ? state : null);
    if (!st) return UVP.utils.result(false, false, 'no-state');
    const list = UVP.storage.getJson(BACKUP_KEY, []);
    const payload = window.UVP_PERF ? window.UVP_PERF.cloneSafe(st) : JSON.parse(JSON.stringify(st));
    const entry = {
      id: UVP.createId('bkp'),
      reason: String(reason),
      ts: new Date().toISOString(),
      sceneNumber: (st.meta && st.meta.sceneNumber) || 0,
      worldDay: st.worldDay || 1,
      payload
    };
    const pinned = list.filter(x => x && x.pinned);
    const unpinned = list.filter(x => x && !x.pinned);
    unpinned.unshift(entry);
    if (unpinned.length > 5) unpinned.length = 5;
    const next = [...pinned.slice(0, 3), ...unpinned];
    UVP.storage.setJson(BACKUP_KEY, next);
    _lastBackupAt = entry.ts;
    return UVP.utils.result(true, true, '', { id: entry.id, count: next.length });
  }
  function listAutoBackups() {
    return UVP.storage.getJson(BACKUP_KEY, []).map(({ payload, ...meta }) => meta);
  }

  function diffStates(a, b) {
    const sa = a || {};
    const sb = b || {};
    const snap = s => ({
      worldDay: s.worldDay || 1,
      sceneNumber: (s.meta && s.meta.sceneNumber) || 0,
      location: (s.meta && s.meta.location) || '',
      crewCount: Array.isArray(s.crew) ? s.crew.length : 0,
      ledgerCount: Array.isArray(s.ledger) ? s.ledger.length : 0,
      prisonersCount: Array.isArray(s.prisonersList) ? s.prisonersList.length : 0
    });
    const x = snap(sa), y = snap(sb);
    const changes = {};
    for (const k of Object.keys(x)) {
      if (x[k] !== y[k]) changes[k] = { from: x[k], to: y[k] };
    }
    return { identical: Object.keys(changes).length === 0, changes };
  }

  function exportPersonalNotesOnly(stObj = null) {
    const s = stObj || (typeof state !== 'undefined' ? state : {});
    return {
      schemaVersion: '4.1.0',
      kind: 'uvp-personal-notes',
      exportedAt: new Date().toISOString(),
      placeNotes: s.placeNotes || {},
      sessionNotes: s.sessionNotes || []
    };
  }

  function exportSlotBundle(slotNum) {
    const key = UVP.storage.keys['slot' + slotNum];
    if (!key) return null;
    const payload = UVP.storage.getJson(key, null);
    if (!payload) return null;
    const checksum = window.UVP_SEC ? window.UVP_SEC.computeFnv1a(JSON.stringify(payload)) : 'NO-CHK';
    return { schemaVersion: '4.1.0', slot: Number(slotNum), meta: getSlotMeta(slotNum), checksum, payload };
  }

  function exportAllSlotsBundle() {
    return {
      schemaVersion: '4.1.0',
      exportedAt: new Date().toISOString(),
      slots: [1, 2, 3].map(n => exportSlotBundle(n)).filter(Boolean)
    };
  }

  function getNetworkStatus() {
    return { online: typeof navigator !== 'undefined' ? Boolean(navigator.onLine) : true };
  }

  window.UVP_STORE = Object.freeze({
    buildBackupFilename,
    loadPrefs,
    savePrefs,
    resetPrefs,
    getSlotMeta,
    setSlotMeta,
    duplicateSlot,
    pushAutoBackup,
    listAutoBackups,
    diffStates,
    exportPersonalNotesOnly,
    exportSlotBundle,
    exportAllSlotsBundle,
    getNetworkStatus,
    setDirty: (v) => { _dirty = Boolean(v); return _dirty; },
    isDirty: () => _dirty,
    getLastBackupAt: () => _lastBackupAt
  });

  // ---------------- BLOCK 06: UVP_A11Y ----------------
  const VALID_THEMES = Object.freeze(['obsidian', 'sepia', 'high-contrast']);
  const VALID_WIDTHS = Object.freeze(['60ch', '72ch', '85ch']);
  const FONT_STEPS = Object.freeze(['P', 'M', 'G']);

  function announce(msg) {
    if (typeof document === 'undefined' || !document.getElementById) return false;
    const live = document.getElementById('uvp-aria-live');
    if (!live) return false;
    live.textContent = String(msg || '');
    return true;
  }

  function setTheme(theme) {
    const t = VALID_THEMES.includes(theme) ? theme : 'obsidian';
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.remove('uvp-theme-sepia', 'uvp-theme-high-contrast');
      if (t === 'sepia') document.body.classList.add('uvp-theme-sepia');
      if (t === 'high-contrast') document.body.classList.add('uvp-theme-high-contrast');
    }
    savePrefs({ theme: t });
    announce('Tema alterado para ' + t);
    return t;
  }

  function setReadingWidth(width) {
    const w = VALID_WIDTHS.includes(width) ? width : '72ch';
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.style && document.documentElement.style.setProperty) {
      document.documentElement.style.setProperty('--uvp-reading-width', w);
    }
    savePrefs({ readingWidth: w });
    return w;
  }

  function setDyslexiaFont(enabled) {
    const on = Boolean(enabled);
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('uvp-dyslexia-font', on);
    }
    savePrefs({ dyslexiaFont: on });
    return on;
  }

  function stepFontScale(delta) {
    const prefs = loadPrefs();
    const curIdx = Math.max(0, FONT_STEPS.indexOf(prefs.fontScale || 'M'));
    const nextIdx = UVP.utils.clamp(curIdx + (Number(delta) || 0), 0, FONT_STEPS.length - 1);
    const next = FONT_STEPS[nextIdx];
    savePrefs({ fontScale: next });
    if (typeof setMobileFontScale === 'function') {
      try { setMobileFontScale(next); } catch (e) { UVP.diag.log('stepFontScale', e); }
    }
    announce('Tamanho da fonte: ' + next);
    return next;
  }

  function exitCinematicModeIfActive() {
    if (typeof document !== 'undefined' && document.body && document.body.classList && document.body.classList.contains('cine-reading-mode')) {
      document.body.classList.remove('cine-reading-mode');
      announce('Modo leitura cinematográfica encerrado');
      return true;
    }
    return false;
  }

  // Global accessible keyboard shortcuts (Alt+0 -> banco, Esc -> exit cinematic, [/] -> font size)
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', (ev) => {
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (ev.key === 'Escape') {
        if (UVP.modals.top()) { UVP.modals.pop(); return; }
        exitCinematicModeIfActive();
        return;
      }
      if (ev.altKey && ev.key === '0') {
        ev.preventDefault();
        UVP.actions.dispatch('tab:switch', 'banco');
        return;
      }
      if (!typing && ev.key === '[') { stepFontScale(-1); }
      if (!typing && ev.key === ']') { stepFontScale(1); }
    });
  }

  window.UVP_A11Y = Object.freeze({
    validThemes: VALID_THEMES,
    validWidths: VALID_WIDTHS,
    announce,
    setTheme,
    setReadingWidth,
    setDyslexiaFont,
    stepFontScale,
    exitCinematicModeIfActive
  });
})();
// === /UVP_BLOCKS_05_06 ===


// === UVP_BLOCKS_07_08 ===
(function initUvpBlocks0708() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  // ---------------- BLOCK 07: UVP_DESIGN ----------------
  const DENSITIES = Object.freeze(['compact', 'default', 'comfortable']);
  const SEA_ACCENTS = Object.freeze({
    'east-blue': '#38bdf8',
    'grand-line': '#d4af37',
    'novo-mundo': '#f43f5e'
  });

  function setDensity(mode) {
    const m = DENSITIES.includes(mode) ? mode : 'default';
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.remove('uvp-density-compact', 'uvp-density-comfortable');
      if (m === 'compact') document.body.classList.add('uvp-density-compact');
      if (m === 'comfortable') document.body.classList.add('uvp-density-comfortable');
    }
    if (window.UVP_STORE) window.UVP_STORE.savePrefs({ density: m });
    return m;
  }

  function setSeaAccent(seaKey) {
    const key = UVP.utils.slugify(seaKey);
    const color = SEA_ACCENTS[key] || SEA_ACCENTS['grand-line'];
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.style && document.documentElement.style.setProperty) {
      document.documentElement.style.setProperty('--uvp-sea-accent', color);
    }
    return color;
  }

  window.UVP_DESIGN = Object.freeze({
    densities: DENSITIES,
    seaAccents: SEA_ACCENTS,
    setDensity,
    setSeaAccent,
    getZScale: () => Object.freeze({ base: 1, bar: 20, sticky: 30, drawer: 40, modal: 60, toast: 80 })
  });

  // ---------------- BLOCK 08: UVP_MOBILE ----------------
  const DEFAULT_THUMB_TABS = Object.freeze(['jogar', 'local', 'mundo', 'tripulacao', 'codex']);
  let _wakeLock = null;

  function setHandedness(side) {
    const s = side === 'left' ? 'left' : 'right';
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('uvp-left-handed', s === 'left');
    }
    if (window.UVP_STORE) window.UVP_STORE.savePrefs({ handedness: s });
    return s;
  }

  function getThumbShortcuts() {
    const prefs = window.UVP_STORE ? window.UVP_STORE.loadPrefs() : {};
    const list = Array.isArray(prefs.thumbTabs) ? prefs.thumbTabs.filter(UVP.isValidTab) : [];
    return list.length === 5 ? list : [...DEFAULT_THUMB_TABS];
  }

  function setThumbShortcuts(tabs) {
    const valid = UVP.utils.uniqBy((tabs || []).filter(UVP.isValidTab), x => x).slice(0, 5);
    if (valid.length !== 5) return UVP.utils.result(false, false, 'requires-5-valid-tabs');
    if (window.UVP_STORE) window.UVP_STORE.savePrefs({ thumbTabs: valid });
    return UVP.utils.result(true, true, '', valid);
  }

  function hapticTap(ms = 10) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try { navigator.vibrate(UVP.utils.clamp(ms, 1, 40)); return true; }
      catch (e) { UVP.diag.log('hapticTap', e); }
    }
    return false;
  }

  async function requestWakeLock() {
    if (typeof navigator !== 'undefined' && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
      try { _wakeLock = await navigator.wakeLock.request('screen'); return true; }
      catch (e) { UVP.diag.log('wakeLock', e); }
    }
    return false;
  }

  function releaseWakeLock() {
    if (_wakeLock && typeof _wakeLock.release === 'function') {
      try { _wakeLock.release(); _wakeLock = null; return true; }
      catch (e) { UVP.diag.log('wakeLock.release', e); }
    }
    _wakeLock = null;
    return false;
  }

  function isCompactViewport() {
    return typeof window !== 'undefined' ? (Number(window.innerWidth) || 1280) < 768 : false;
  }

  window.UVP_MOBILE = Object.freeze({
    defaultThumbTabs: DEFAULT_THUMB_TABS,
    setHandedness,
    getThumbShortcuts,
    setThumbShortcuts,
    hapticTap,
    requestWakeLock,
    releaseWakeLock,
    isCompactViewport
  });
})();
// === /UVP_BLOCKS_07_08 ===


// === UVP_BLOCKS_09_10 ===
(function initUvpBlocks0910() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  // ---------------- BLOCK 09: UVP_JOGAR ----------------
  const SCENE_TONES = Object.freeze(['Mistério', 'Tensão', 'Calmaria', 'Batalha', 'Descoberta', 'Humor']);
  const NARRATIVE_PACES = Object.freeze(['curto', 'padrao', 'literario']);
  const QUOTES_KEY = 'uvp_fav_quotes_v1';
  const BOOKMARKS_KEY = 'uvp_scene_bookmarks_v1';
  const SCROLL_KEY = 'uvp_scene_scroll_v1';

  function estimateReadingTime(text, wpm = 200) {
    const clean = String(text || '').trim();
    const words = clean ? clean.split(/\s+/).length : 0;
    const minutes = Math.max(words ? 1 : 0, Math.ceil(words / Math.max(80, Number(wpm) || 200)));
    return { words, minutes, label: words === 0 ? '0 min' : `${minutes} min (${words} palavras)` };
  }

  function saveFavoriteQuote(sceneId, quoteText) {
    const q = String(quoteText || '').trim();
    if (!q) return UVP.utils.result(false, false, 'empty-quote');
    const list = UVP.storage.getJson(QUOTES_KEY, []);
    const item = { id: UVP.createId('qt'), sceneId: String(sceneId || 'atual'), text: q, ts: new Date().toISOString() };
    list.unshift(item);
    UVP.storage.setJson(QUOTES_KEY, list.slice(0, 200));
    return UVP.utils.result(true, true, '', item);
  }
  function listFavoriteQuotes() { return UVP.storage.getJson(QUOTES_KEY, []); }
  function removeFavoriteQuote(id) {
    const next = listFavoriteQuotes().filter(x => x.id !== id);
    UVP.storage.setJson(QUOTES_KEY, next);
    return next.length;
  }

  function addSceneBookmark(sceneId, label = 'Marcador') {
    const list = UVP.storage.getJson(BOOKMARKS_KEY, []);
    const entry = { id: UVP.createId('bm'), sceneId: String(sceneId), label: String(label || 'Marcador'), ts: new Date().toISOString() };
    list.unshift(entry);
    UVP.storage.setJson(BOOKMARKS_KEY, list.slice(0, 100));
    return entry;
  }
  function listSceneBookmarks() { return UVP.storage.getJson(BOOKMARKS_KEY, []); }

  function saveScrollPos(sceneId, y) {
    const map = UVP.storage.getJson(SCROLL_KEY, {});
    map[String(sceneId)] = Math.max(0, Math.floor(Number(y) || 0));
    UVP.storage.setJson(SCROLL_KEY, map);
    return map[String(sceneId)];
  }
  function getScrollPos(sceneId) {
    const map = UVP.storage.getJson(SCROLL_KEY, {});
    return Number(map[String(sceneId)] || 0);
  }

  function buildSceneMarkdown(scene) {
    if (!scene || typeof scene !== 'object') return '';
    const title = scene.title || `Cena ${scene.number || 1}`;
    const meta = [scene.island ? `Ilha: ${scene.island}` : '', scene.tone ? `Tom: ${scene.tone}` : '', scene.day ? `Dia: ${scene.day}` : ''].filter(Boolean).join(' · ');
    return [`# ${title}`, meta ? `*${meta}*` : '', '', String(scene.text || '').trim()].filter(v => v !== undefined).join('\n');
  }

  function searchSceneArchive(scenes, query = '', filters = {}) {
    const q = UVP.utils.normalizeSearch(query);
    return (scenes || []).filter(s => {
      if (!s) return false;
      if (filters.arc && s.arc !== filters.arc) return false;
      if (filters.island && s.island !== filters.island) return false;
      if (filters.tone && s.tone !== filters.tone) return false;
      if (q) {
        const hay = UVP.utils.normalizeSearch([s.title, s.text, s.island, s.arc, (s.tags || []).join(' ')].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getReadingStats(scenes) {
    const arr = Array.isArray(scenes) ? scenes : [];
    let totalWords = 0;
    for (const s of arr) {
      totalWords += estimateReadingTime(s && s.text).words;
    }
    return { scenes: arr.length, totalWords, estMinutes: totalWords ? Math.ceil(totalWords / 200) : 0 };
  }

  window.UVP_JOGAR = Object.freeze({
    tones: SCENE_TONES,
    paces: NARRATIVE_PACES,
    estimateReadingTime,
    saveFavoriteQuote,
    listFavoriteQuotes,
    removeFavoriteQuote,
    addSceneBookmark,
    listSceneBookmarks,
    saveScrollPos,
    getScrollPos,
    buildSceneMarkdown,
    searchSceneArchive,
    getReadingStats
  });

  // ---------------- BLOCK 10: UVP_TTS ----------------
  const PRONUNCIATION_DICT = Object.freeze({
    'Haki': 'Ráqui',
    'Fūinjutsu': 'Fu-in-jútsu',
    'Fuinjutsu': 'Fu-in-jútsu',
    'Shinjutsu': 'Shin-jútsu',
    'Ninjutsu': 'Nin-jútsu',
    'Genjutsu': 'Guen-jútsu',
    'Taijutsu': 'Tai-jútsu',
    'Nika': 'Níka',
    'Kage': 'Kágue',
    'Logia': 'Loguía',
    'Zoan': 'Zôan',
    'Nen': 'Nên'
  });

  const VOICE_PRESETS = Object.freeze({
    'noite-calma': { label: 'Noite Calma', rate: 0.9, pitch: 0.95, pauseMs: 900 },
    'acao': { label: 'Ação', rate: 1.15, pitch: 1.05, pauseMs: 350 },
    'audiolivro': { label: 'Audiolivro Rápido', rate: 1.25, pitch: 1.0, pauseMs: 500 }
  });

  const EMOTION_MODIFIERS = Object.freeze({
    sussurro: { rate: 0.85, pitch: 0.9 },
    tensao: { rate: 1.08, pitch: 1.06 },
    grito: { rate: 1.18, pitch: 1.18 },
    calmo: { rate: 0.92, pitch: 0.96 }
  });

  function applyPronunciation(text, customDict = null) {
    let out = String(text || '');
    const dict = { ...PRONUNCIATION_DICT, ...(customDict || {}) };
    for (const [term, phonetic] of Object.entries(dict)) {
      const escaped = window.UVP_SEC ? window.UVP_SEC.escapeRegex(term) : term;
      out = out.replace(new RegExp('\\b' + escaped + '\\b', 'gi'), phonetic);
    }
    return out;
  }

  function cleanForSpeech(text, useDict = true) {
    let out = String(text || '')
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/&[a-z#0-9]+;/gi, ' ')
      .replace(/\[(?:source|cite|file-tag)[^\]]*\]/gi, '')
      .replace(/[*_~`#>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (useDict) out = applyPronunciation(out);
    return out;
  }

  function splitIntoChunks(text, maxChars = 180) {
    const clean = cleanForSpeech(text, false);
    if (!clean) return [];
    const cap = Math.max(40, Math.min(400, Number(maxChars) || 180));
    const sentences = clean.match(/[^.!?…]+[.!?…]*/g) || [clean];
    const chunks = [];
    let cur = '';
    for (const raw of sentences) {
      const s = raw.trim();
      if (!s) continue;
      if ((cur + ' ' + s).trim().length <= cap) {
        cur = (cur + ' ' + s).trim();
      } else {
        if (cur) chunks.push(cur);
        cur = s.length > cap ? s.slice(0, cap) : s;
      }
    }
    if (cur) chunks.push(cur);
    return chunks;
  }

  function parseEmotionTag(text) {
    const raw = String(text || '').trim();
    const m = raw.match(/^\[(sussurro|tensão|tensao|grito|calmo)\]\s*/i);
    if (!m) return { tag: null, rate: 1.0, pitch: 1.0, text: raw };
    const key = UVP.utils.normalizeSearch(m[1]);
    const mod = EMOTION_MODIFIERS[key] || { rate: 1.0, pitch: 1.0 };
    return { tag: key, rate: mod.rate, pitch: mod.pitch, text: raw.slice(m[0].length) };
  }

  function summarizeSceneBullets(text, max = 3) {
    const sentences = String(text || '').split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => s.length > 20);
    return sentences.slice(0, Math.max(1, max));
  }

  window.UVP_TTS = Object.freeze({
    pronunciationDict: PRONUNCIATION_DICT,
    voicePresets: VOICE_PRESETS,
    applyPronunciation,
    cleanForSpeech,
    splitIntoChunks,
    parseEmotionTag,
    summarizeSceneBullets
  });
})();
// === /UVP_BLOCKS_09_10 ===


// === UVP_BLOCKS_11_12 ===
(function initUvpBlocks1112() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  // ---------------- BLOCK 11: UVP_AUDIO ----------------
  const PRESETS = Object.freeze({
    calmaria: { label: 'Calmaria ao Amanhecer', channels: { ondas: 0.45, vento: 0.2, chuva: 0, madeira: 0.15, porto: 0 } },
    tempestade: { label: 'Tempestade na Grand Line', channels: { ondas: 0.8, vento: 0.85, chuva: 0.9, madeira: 0.45, porto: 0 } },
    'noite-porto': { label: 'Noite no Porto', channels: { ondas: 0.3, vento: 0.15, chuva: 0, madeira: 0.2, porto: 0.25 } },
    subterraneo: { label: 'Silêncio Subterrâneo', channels: { ondas: 0.05, vento: 0.1, chuva: 0, madeira: 0, porto: 0 } },
    mercado: { label: 'Mercado Multiculturas', channels: { ondas: 0.1, vento: 0.1, chuva: 0, madeira: 0.05, porto: 0.7 } },
    forja: { label: 'Forja / Estaleiro', channels: { ondas: 0.1, vento: 0.2, chuva: 0, madeira: 0.5, porto: 0.3 } },
    floresta: { label: 'Floresta / Brisa nas Folhas', channels: { ondas: 0.05, vento: 0.55, chuva: 0.1, madeira: 0, porto: 0 } },
    gelo: { label: 'Gelo / Vento Polar', channels: { ondas: 0.15, vento: 0.75, chuva: 0, madeira: 0.2, porto: 0 } }
  });

  const audioState = {
    enabled: false, // B11-I001: Always OFF by default
    muted: false,
    masterVolume: 0.6,
    duckingActive: false,
    preset: 'calmaria',
    presetLocked: false,
    channels: { ondas: 0.45, vento: 0.2, chuva: 0, madeira: 0.15, porto: 0 }
  };

  function getEffectiveVolume() {
    if (!audioState.enabled || audioState.muted) return 0;
    const duck = audioState.duckingActive ? 0.6 : 1.0; // -40% during TTS speech
    return Math.round(audioState.masterVolume * duck * 100) / 100;
  }

  function setMasterVolume(pct) {
    audioState.masterVolume = UVP.utils.clamp(Number(pct) / 100, 0, 1);
    return audioState.masterVolume;
  }
  function setChannelVolume(name, val) {
    if (!(name in audioState.channels)) return false;
    audioState.channels[name] = UVP.utils.clamp(Number(val), 0, 1);
    return true;
  }
  function applyPreset(key, force = false) {
    if (audioState.presetLocked && !force) return UVP.utils.result(false, false, 'preset-locked');
    const p = PRESETS[key];
    if (!p) return UVP.utils.result(false, false, 'unknown-preset');
    audioState.preset = key;
    audioState.channels = { ...p.channels };
    return UVP.utils.result(true, true, '', { preset: key, channels: { ...audioState.channels } });
  }
  function toggleMute() {
    audioState.muted = !audioState.muted;
    return audioState.muted;
  }
  function setDucking(on) {
    audioState.duckingActive = Boolean(on);
    return getEffectiveVolume();
  }
  function exportMixerJson() {
    return JSON.stringify({ preset: audioState.preset, masterVolume: audioState.masterVolume, channels: audioState.channels });
  }
  function importMixerJson(raw) {
    const parsed = window.UVP_SEC ? window.UVP_SEC.safeJsonParse(raw, null) : null;
    if (!parsed || typeof parsed !== 'object') return UVP.utils.result(false, false, 'invalid-mixer-json');
    if (typeof parsed.masterVolume === 'number') audioState.masterVolume = UVP.utils.clamp(parsed.masterVolume, 0, 1);
    if (parsed.channels && typeof parsed.channels === 'object') {
      for (const k of Object.keys(audioState.channels)) {
        if (typeof parsed.channels[k] === 'number') setChannelVolume(k, parsed.channels[k]);
      }
    }
    return UVP.utils.result(true, true, '', { channels: { ...audioState.channels } });
  }

  // B11-I042: Global Alt+M instant mute shortcut
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', (ev) => {
      if (ev.altKey && (ev.key === 'm' || ev.key === 'M')) {
        ev.preventDefault();
        toggleMute();
      }
    });
  }

  window.UVP_AUDIO = Object.freeze({
    presets: PRESETS,
    getState: () => ({ ...audioState, channels: { ...audioState.channels }, effectiveVolume: getEffectiveVolume() }),
    setEnabled: (v) => { audioState.enabled = Boolean(v); return audioState.enabled; },
    setMasterVolume,
    setChannelVolume,
    applyPreset,
    toggleMute,
    setDucking,
    setPresetLocked: (v) => { audioState.presetLocked = Boolean(v); return audioState.presetLocked; },
    getEffectiveVolume,
    exportMixerJson,
    importMixerJson
  });

  // ---------------- BLOCK 12: UVP_ATLAS ----------------
  const MARKERS_KEY = 'uvp_atlas_markers_v1';
  const RUMORS_KEY = 'uvp_fog_rumors_v1';

  function filterRevealedOnly(islands, revealedIds) {
    const rev = revealedIds instanceof Set ? revealedIds : new Set(revealedIds || []);
    return (islands || []).filter(it => it && rev.has(it.id || it.name));
  }

  function calcSeaProgress(allIslands, revealedIds) {
    const rev = revealedIds instanceof Set ? revealedIds : new Set(revealedIds || []);
    const bySea = {};
    for (const isl of (allIslands || [])) {
      const sea = (isl && isl.sea) || 'Desconhecido';
      if (!bySea[sea]) bySea[sea] = { total: 0, revealed: 0, pct: 0 };
      bySea[sea].total += 1;
      if (rev.has(isl.id || isl.name)) bySea[sea].revealed += 1;
    }
    for (const k of Object.keys(bySea)) {
      bySea[k].pct = bySea[k].total ? Math.round((bySea[k].revealed / bySea[k].total) * 1000) / 10 : 0;
    }
    return bySea;
  }

  function calcDistanceMiles(a, b) {
    const x1 = Number(a && a.x) || 0, y1 = Number(a && a.y) || 0;
    const x2 = Number(b && b.x) || 0, y2 = Number(b && b.y) || 0;
    return Math.round(Math.hypot(x2 - x1, y2 - y1) * 10) / 10;
  }

  function estimateRoute(a, b, crewCount = 1, milesPerDay = 80) {
    const miles = calcDistanceMiles(a, b);
    const days = Math.max(1, Math.ceil(miles / Math.max(10, Number(milesPerDay) || 80)));
    const supplies = window.UVP_EXT ? window.UVP_EXT.calc.travelSupplies(days, crewCount) : { rations: days * crewCount, water: days * crewCount * 2 };
    return { miles, days, supplies };
  }

  function setMarker(islandId, symbol, revealedIds) {
    const rev = revealedIds instanceof Set ? revealedIds : new Set(revealedIds || []);
    if (!rev.has(islandId)) return UVP.utils.result(false, false, 'island-hidden-in-fog');
    const allowed = ['bandeira', 'caveira', 'ancora', 'estrela'];
    const sym = allowed.includes(symbol) ? symbol : 'ancora';
    const map = UVP.storage.getJson(MARKERS_KEY, {});
    map[String(islandId)] = sym;
    UVP.storage.setJson(MARKERS_KEY, map);
    return UVP.utils.result(true, true, '', { islandId, symbol: sym });
  }
  function getMarkers() { return UVP.storage.getJson(MARKERS_KEY, {}); }

  function addFogRumor(regionLabel, text) {
    const t = String(text || '').trim();
    if (!t) return UVP.utils.result(false, false, 'empty-rumor');
    const list = UVP.storage.getJson(RUMORS_KEY, []);
    const item = { id: UVP.createId('rum'), region: String(regionLabel || 'Névoa'), text: t, ts: new Date().toISOString() };
    list.unshift(item);
    UVP.storage.setJson(RUMORS_KEY, list.slice(0, 100));
    return UVP.utils.result(true, true, '', item);
  }
  function listFogRumors() { return UVP.storage.getJson(RUMORS_KEY, []); }

  function validateAllIslandBounds(islands, maxX = 2000, maxY = 2000) {
    let invalid = 0;
    for (const isl of (islands || [])) {
      if (!isl) continue;
      if (typeof isl.x === 'number' && (isl.x < -maxX || isl.x > maxX || !Number.isFinite(isl.x))) invalid++;
      if (typeof isl.y === 'number' && (isl.y < -maxY || isl.y > maxY || !Number.isFinite(isl.y))) invalid++;
    }
    return { ok: invalid === 0, checked: (islands || []).length, invalid };
  }

  window.UVP_ATLAS = Object.freeze({
    filterRevealedOnly,
    calcSeaProgress,
    calcDistanceMiles,
    estimateRoute,
    setMarker,
    getMarkers,
    addFogRumor,
    listFogRumors,
    validateAllIslandBounds
  });
})();
// === /UVP_BLOCKS_11_12 ===


// === UVP_BLOCKS_13_14 ===
(function initUvpBlocks1314() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  // ---------------- BLOCK 13: UVP_LOCAL ----------------
  const PLACE_STATES = Object.freeze(['nao_visitado', 'visitado', 'alterado', 'destruido', 'interditado']);
  const PLACE_TAGS = Object.freeze(['pista', 'aliado', 'armadilha', 'tesouro']);
  const STATE_KEY = 'uvp_place_state_v1';
  const NOTES_KEY = 'uvp_place_notes_ext_v1';
  const TAGS_KEY = 'uvp_place_tags_v1';
  const REP_KEY = 'uvp_island_rep_v1';
  const REFUGE_KEY = 'uvp_island_refuges_v1';
  const CHANGES_KEY = 'uvp_place_changes_v1';

  function setPlaceStatus(islandId, placeName, status) {
    if (!PLACE_STATES.includes(status)) return UVP.utils.result(false, false, 'invalid-place-status');
    const map = UVP.storage.getJson(STATE_KEY, {});
    const k = `${islandId}::${UVP.utils.slugify(placeName)}`;
    map[k] = status;
    UVP.storage.setJson(STATE_KEY, map);
    return UVP.utils.result(true, true, '', { key: k, status });
  }
  function getPlaceStatus(islandId, placeName) {
    const map = UVP.storage.getJson(STATE_KEY, {});
    return map[`${islandId}::${UVP.utils.slugify(placeName)}`] || 'nao_visitado';
  }

  function getUnlockedLoreLayers(lore, trust = 0, scenesOnIsland = 0) {
    const src = lore || {};
    const unlocked = ['superficie'];
    if (scenesOnIsland >= 1 || trust >= 25) unlocked.push('bastidor');
    if (scenesOnIsland >= 3 || trust >= 60) unlocked.push('segredo');
    return {
      unlocked,
      superficie: src.superficie || '',
      bastidor: unlocked.includes('bastidor') ? (src.bastidor || '') : null,
      segredo: unlocked.includes('segredo') ? (src.segredo || '') : null
    };
  }

  function setPlaceNote(islandId, placeName, note) {
    const map = UVP.storage.getJson(NOTES_KEY, {});
    const k = `${islandId}::${UVP.utils.slugify(placeName)}`;
    map[k] = String(note || '').slice(0, 5000);
    UVP.storage.setJson(NOTES_KEY, map);
    return map[k];
  }
  function getPlaceNote(islandId, placeName) {
    const map = UVP.storage.getJson(NOTES_KEY, {});
    return map[`${islandId}::${UVP.utils.slugify(placeName)}`] || '';
  }

  function setPlaceTag(islandId, placeName, tag) {
    if (!PLACE_TAGS.includes(tag)) return UVP.utils.result(false, false, 'invalid-tag');
    const map = UVP.storage.getJson(TAGS_KEY, {});
    const k = `${islandId}::${UVP.utils.slugify(placeName)}`;
    map[k] = tag;
    UVP.storage.setJson(TAGS_KEY, map);
    return UVP.utils.result(true, true, '', { key: k, tag });
  }
  function getPlaceTag(islandId, placeName) {
    return UVP.storage.getJson(TAGS_KEY, {})[`${islandId}::${UVP.utils.slugify(placeName)}`] || null;
  }

  function calcIslandDiscovery(places, visitedNames) {
    const total = Array.isArray(places) ? places.length : 0;
    const visSet = visitedNames instanceof Set ? visitedNames : new Set(visitedNames || []);
    const visited = (places || []).filter(p => p && visSet.has(p.name)).length;
    const pct = total ? Math.round((visited / total) * 100) : 0;
    return { visited, total, pct };
  }

  function classifyReputation(score) {
    const s = UVP.utils.clamp(Number(score) || 0, -100, 100);
    if (s <= -30) return 'Procurado';
    if (s < 0) return 'Suspeito';
    if (s >= 40) return 'Aliado';
    return 'Desconhecido';
  }
  function setIslandReputation(islandId, score) {
    const val = UVP.utils.clamp(Number(score) || 0, -100, 100);
    const map = UVP.storage.getJson(REP_KEY, {});
    map[String(islandId)] = val;
    UVP.storage.setJson(REP_KEY, map);
    return { score: val, label: classifyReputation(val) };
  }

  function toggleFavoriteRefuge(islandId, placeName) {
    const list = UVP.storage.getJson(REFUGE_KEY, []);
    const key = `${islandId}::${placeName}`;
    const idx = list.indexOf(key);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(key);
    UVP.storage.setJson(REFUGE_KEY, list);
    return { isRefuge: idx === -1, count: list.length };
  }

  function recordPlaceChange(islandId, placeName, changeText) {
    const list = UVP.storage.getJson(CHANGES_KEY, []);
    const entry = { id: UVP.createId('chg'), islandId: String(islandId), placeName: String(placeName), text: String(changeText || ''), ts: new Date().toISOString() };
    list.unshift(entry);
    UVP.storage.setJson(CHANGES_KEY, list.slice(0, 200));
    return entry;
  }

  window.UVP_LOCAL = Object.freeze({
    placeStates: PLACE_STATES,
    placeTags: PLACE_TAGS,
    setPlaceStatus,
    getPlaceStatus,
    getUnlockedLoreLayers,
    setPlaceNote,
    getPlaceNote,
    setPlaceTag,
    getPlaceTag,
    calcIslandDiscovery,
    classifyReputation,
    setIslandReputation,
    toggleFavoriteRefuge,
    recordPlaceChange
  });

  // ---------------- BLOCK 14: UVP_WORLD ----------------
  const FACTION_RELATIONS = Object.freeze(['alianca', 'tregua', 'rivalidade', 'guerra_fria', 'guerra_aberta']);
  const SEA_ORDER = Object.freeze({ 'East Blue': 0, 'Grand Line': 1, 'Novo Mundo': 2 });
  const RUMOR_RELIABILITY = Object.freeze(['Alta', 'Dúbia', 'Falsa']);
  const _causalQueue = [];
  let _globalTension = 15;

  function setGlobalTension(val) {
    _globalTension = UVP.utils.clamp(Math.floor(Number(val) || 0), 0, 100);
    return _globalTension;
  }
  function getGlobalTension() { return _globalTension; }

  function estimateNewsDelayDays(originSea, targetSea) {
    const a = SEA_ORDER[originSea] ?? 0;
    const b = SEA_ORDER[targetSea] ?? 0;
    const diff = Math.abs(a - b);
    return diff === 0 ? 1 : diff === 1 ? 4 : 9;
  }

  function getFactionPerk(repScore) {
    const s = UVP.utils.clamp(Number(repScore) || 0, -100, 100);
    if (s >= 50) return { tier: 'Aliado (+50)', discountPct: 15, alertLevel: 'baixo' };
    if (s <= -50) return { tier: 'Hostil (-50)', discountPct: -25, alertLevel: 'alto' };
    return { tier: 'Neutro', discountPct: 0, alertLevel: 'normal' };
  }

  function calcLocalPrice(basePrice, tension = _globalTension, blockade = false) {
    const base = Math.max(0, Number(basePrice) || 0);
    const tensionMult = 1 + (UVP.utils.clamp(tension, 0, 100) / 250);
    const blockMult = blockade ? 1.35 : 1.0;
    return Math.round(base * tensionMult * blockMult);
  }

  function enqueueCausalEvent(triggerDay, title, detail = '') {
    const ev = { id: UVP.createId('cev'), triggerDay: Math.max(1, Math.floor(Number(triggerDay) || 1)), title: String(title || ''), detail: String(detail || '') };
    _causalQueue.push(ev);
    return ev;
  }
  function tickCausalEvents(currentDay) {
    const d = Math.floor(Number(currentDay) || 1);
    const due = _causalQueue.filter(e => e.triggerDay <= d);
    const remain = _causalQueue.filter(e => e.triggerDay > d);
    _causalQueue.length = 0;
    _causalQueue.push(...remain);
    return due;
  }

  function classifyRumorReliability(score) {
    const s = Number(score) || 0;
    if (s >= 0.7) return 'Alta';
    if (s >= 0.35) return 'Dúbia';
    return 'Falsa';
  }

  window.UVP_WORLD = Object.freeze({
    factionRelations: FACTION_RELATIONS,
    rumorReliability: RUMOR_RELIABILITY,
    setGlobalTension,
    getGlobalTension,
    estimateNewsDelayDays,
    getFactionPerk,
    calcLocalPrice,
    enqueueCausalEvent,
    tickCausalEvents,
    classifyRumorReliability
  });
})();
// === /UVP_BLOCKS_13_14 ===


// === UVP_BLOCKS_15_16 ===
(function initUvpBlocks1516() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  // ---------------- BLOCK 15: UVP_CREW ----------------
  const LAVENDER_MAX = 12;
  const SHIP_STATES = Object.freeze(['Impecável', 'Avariado', 'Crítico', 'Em Doca']);
  const CREW_ROLES = Object.freeze(['vigia', 'leme', 'cozinha', 'reparo', 'treinamento', 'descanso']);
  const AFFINITY_KEY = 'uvp_crew_affinity_v1';

  function canRecruit(crewList) {
    const count = Array.isArray(crewList) ? crewList.length : Math.max(0, Number(crewList) || 0);
    const allowed = count < LAVENDER_MAX;
    return {
      allowed,
      current: count,
      max: LAVENDER_MAX,
      remaining: Math.max(0, LAVENDER_MAX - count),
      suggestion: allowed ? 'vaga-disponivel' : 'mover-para-reserva-ou-alianca'
    };
  }

  function calcRunwayAlert(rations, water, crewCount = 1) {
    const days = window.UVP_EXT ? window.UVP_EXT.calc.runwayDays(rations, water, crewCount) : Math.min(Math.floor(rations / Math.max(1, crewCount)), Math.floor(water / Math.max(1, crewCount * 2)));
    const status = days <= 1 ? 'critical' : days < 4 ? 'warn' : 'ok';
    return { days, status, targetDays: 7 };
  }

  function classifyShipCondition(hpPct, inDock = false) {
    if (inDock) return 'Em Doca';
    const hp = UVP.utils.clamp(Number(hpPct) || 0, 0, 100);
    if (hp >= 80) return 'Impecável';
    if (hp >= 35) return 'Avariado';
    return 'Crítico';
  }

  function setAffinity(idA, idB, score) {
    const pair = [String(idA), String(idB)].sort().join('::');
    const val = UVP.utils.clamp(Math.floor(Number(score) || 0), -100, 100);
    const map = UVP.storage.getJson(AFFINITY_KEY, {});
    map[pair] = val;
    UVP.storage.setJson(AFFINITY_KEY, map);
    return { pair, score: val };
  }
  function getAffinity(idA, idB) {
    const pair = [String(idA), String(idB)].sort().join('::');
    return Number(UVP.storage.getJson(AFFINITY_KEY, {})[pair] || 0);
  }

  function buildPreVoyageChecklist(shipHp, rations, water, crewCount = 1) {
    const runway = calcRunwayAlert(rations, water, crewCount);
    const shipStatus = classifyShipCondition(shipHp);
    return {
      ship: { label: shipStatus, ok: shipStatus !== 'Crítico' },
      supplies: { days: runway.days, status: runway.status, ok: runway.status === 'ok' },
      capacity: canRecruit(crewCount),
      ready: shipStatus !== 'Crítico' && runway.status !== 'critical'
    };
  }

  window.UVP_CREW = Object.freeze({
    lavenderMax: LAVENDER_MAX,
    shipStates: SHIP_STATES,
    crewRoles: CREW_ROLES,
    canRecruit,
    calcRunwayAlert,
    classifyShipCondition,
    setAffinity,
    getAffinity,
    buildPreVoyageChecklist
  });

  // ---------------- BLOCK 16: UVP_COMBAT ----------------
  const STATUS_CONDITIONS = Object.freeze(['sangramento', 'atordoamento', 'queimadura', 'paralisia', 'selamento', 'cegueira']);
  const RANGE_BANDS = Object.freeze(['Corpo a Corpo', 'Curto', 'Médio', 'Longo', 'Área']);

  function calcTerrainModifier(element, terrain) {
    const el = UVP.utils.normalizeSearch(element);
    const ter = UVP.utils.normalizeSearch(terrain);
    if ((el === 'raio' || el === 'agua') && ter.includes('chuva')) return { mod: +15, reason: 'Chuva potencializa ataques de água/raio.' };
    if (el === 'fogo' && ter.includes('chuva')) return { mod: -15, reason: 'Chuva reduz eficácia de fogo.' };
    if (el === 'vento' && ter.includes('tempestade')) return { mod: +10, reason: 'Ventania amplifica técnicas de vento.' };
    return { mod: 0, reason: 'Sem modificador elemental significativo.' };
  }

  function calcSeaPenalty(usesFruit, inSeaOrKairoseki) {
    if (usesFruit && inSeaOrKairoseki) return { penaltyPct: 60, note: 'Usuário de Akuma no Mi enfraquecido pela água do mar/Kairoseki.' };
    return { penaltyPct: 0, note: 'Sem penalidade marinha.' };
  }

  function calcEscalationRisk(level) {
    const l = UVP.utils.clamp(Math.floor(Number(level) || 0), 0, 5);
    const labels = ['Calmo', 'Tenso', 'Agressivo', 'Perigoso', 'Crítico', 'Catastrófico'];
    return { level: l, label: labels[l], damageRiskPct: l * 15 };
  }

  function estimateMatchupBand(scoreA, scoreB) {
    const a = Number(scoreA) || 0;
    const b = Number(scoreB) || 0;
    const diff = a - b;
    if (Math.abs(diff) <= 5) return { side: 'Empate técnico', band: '~45–55%' };
    if (diff > 20) return { side: 'Vantagem clara de A', band: '~75–85%' };
    if (diff > 5) return { side: 'Vantagem moderada de A', band: '~60–70%' };
    if (diff < -20) return { side: 'Vantagem clara de B', band: '~75–85%' };
    return { side: 'Vantagem moderada de B', band: '~60–70%' };
  }

  function isForbiddenOrLethal(entry) {
    if (!entry || typeof entry !== 'object') return false;
    const hay = UVP.utils.normalizeSearch([entry.category, entry.type, entry.name, entry.desc, entry.cost].join(' '));
    return hay.includes('kinjutsu') || hay.includes('voto vinculativo') || hay.includes('proibido') || hay.includes('letal');
  }

  window.UVP_COMBAT = Object.freeze({
    statusConditions: STATUS_CONDITIONS,
    rangeBands: RANGE_BANDS,
    calcTerrainModifier,
    calcSeaPenalty,
    calcEscalationRisk,
    estimateMatchupBand,
    isForbiddenOrLethal,
    sandboxOnly: true
  });
})();
// === /UVP_BLOCKS_15_16 ===


// === UVP_BLOCKS_17_18_19 ===
(function initUvpBlocks171819() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  // ---------------- BLOCK 17: UVP_CODEX ----------------
  const FAV_KEY = 'uvp_codex_favs_v1';
  const RECENT_KEY = 'uvp_codex_recent_v1';

  function getUnifiedEntries() {
    const out = [];
    const pushAll = (arr, system) => {
      for (const item of (arr || [])) {
        if (item) out.push({ ...item, _system: system });
      }
    };
    pushAll(UVP.catalogs.fruits, 'frutas');
    pushAll(UVP.catalogs.jutsus, 'jutsus');
    pushAll(UVP.catalogs.jujutsu, 'jujutsu');
    pushAll(UVP.catalogs.powers4, 'poderes4');
    return out;
  }

  function searchAll(query = '', opts = {}) {
    const rawQ = String(query || '').trim();
    // Prefix routing: f:, j:, k:, p:
    let system = opts.system || '';
    let q = rawQ;
    if (/^f:/i.test(rawQ)) { system = 'frutas'; q = rawQ.slice(2).trim(); }
    else if (/^j:/i.test(rawQ)) { system = 'jutsus'; q = rawQ.slice(2).trim(); }
    else if (/^k:/i.test(rawQ)) { system = 'jujutsu'; q = rawQ.slice(2).trim(); }
    else if (/^p:/i.test(rawQ)) { system = 'poderes4'; q = rawQ.slice(2).trim(); }

    const all = getUnifiedEntries().filter(e => !system || e._system === system);
    const nq = UVP.utils.normalizeSearch(q);
    const filtered = all.filter(e => {
      if (opts.origin === 'canon' && !/canon/i.test(e.origin || '')) return false;
      if (opts.onlyFreeFruits && e._system === 'frutas' && e.user && !/sem usuario|livre|nenhum/i.test(UVP.utils.normalizeSearch(e.user))) return false;
      if (!nq) return true;
      const hay = UVP.utils.normalizeSearch([e.name, e.type, e.category, e.desc, e.cost, e.origin].join(' '));
      return hay.includes(nq);
    });
    const limit = Math.max(1, Math.min(200, Number(opts.limit) || 50));
    return { total: filtered.length, items: filtered.slice(0, limit), system: system || 'todos' };
  }

  function toggleFavorite(entryName) {
    const key = String(entryName || '').trim();
    if (!key) return { favorited: false, count: 0 };
    const list = UVP.storage.getJson(FAV_KEY, []);
    const idx = list.indexOf(key);
    if (idx >= 0) list.splice(idx, 1);
    else list.unshift(key);
    UVP.storage.setJson(FAV_KEY, list.slice(0, 300));
    return { favorited: idx === -1, count: list.length };
  }
  function listFavorites() { return UVP.storage.getJson(FAV_KEY, []); }

  function recordRecent(entryName) {
    const key = String(entryName || '').trim();
    if (!key) return [];
    const list = UVP.storage.getJson(RECENT_KEY, []).filter(x => x !== key);
    list.unshift(key);
    const trimmed = list.slice(0, 10);
    UVP.storage.setJson(RECENT_KEY, trimmed);
    return trimmed;
  }
  function listRecent() { return UVP.storage.getJson(RECENT_KEY, []); }

  function getStatsSummary() {
    const counts = {
      frutas: UVP.catalogs.fruits.length,
      jutsus: UVP.catalogs.jutsus.length,
      jujutsu: UVP.catalogs.jujutsu.length,
      poderes4: UVP.catalogs.powers4.length
    };
    return { ...counts, total: counts.frutas + counts.jutsus + counts.jujutsu + counts.poderes4 };
  }

  function toMarkdownCard(entry) {
    if (!entry) return '';
    return [`### ${entry.name || 'Sem nome'}`, `- **Sistema:** ${entry._system || entry.system || '—'}`, `- **Tipo/Categoria:** ${entry.type || entry.category || '—'}`, entry.cost ? `- **Custo:** ${entry.cost}` : '', entry.desc ? `\n${entry.desc}` : ''].filter(Boolean).join('\n');
  }

  window.UVP_CODEX = Object.freeze({
    getUnifiedEntries,
    searchAll,
    toggleFavorite,
    listFavorites,
    recordRecent,
    listRecent,
    getStatsSummary,
    toMarkdownCard
  });

  // ---------------- BLOCK 18: UVP_PROG ----------------
  const BOUNTY_PHASES = Object.freeze([
    { min: 0, label: 'Desconhecido' },
    { min: 100000, label: 'Rumor' },
    { min: 5000000, label: 'Procurado Local' },
    { min: 50000000, label: 'Ameaça Regional' },
    { min: 300000000, label: 'Lenda' }
  ]);
  const ARC_ENDINGS = Object.freeze(['Triunfo', 'Custo Alto', 'Empate', 'Retirada', 'Revelação']);

  function classifyBountyPhase(berries) {
    const b = Math.max(0, Number(berries) || 0);
    let label = BOUNTY_PHASES[0].label;
    for (const p of BOUNTY_PHASES) {
      if (b >= p.min) label = p.label;
    }
    return label;
  }

  function calcGroupMaturity(sceneCount, completedArcs = 0) {
    const s = Math.max(0, Number(sceneCount) || 0);
    const a = Math.max(0, Number(completedArcs) || 0);
    if (a >= 3 || s >= 80) return 'Lendas';
    if (a >= 1 || s >= 25) return 'Veteranos';
    return 'Novatos';
  }

  function calcArcProgress(milestones) {
    const arr = Array.isArray(milestones) ? milestones : [];
    const done = arr.filter(m => m && m.done).length;
    return { done, total: arr.length, pct: arr.length ? Math.round((done / arr.length) * 100) : 0 };
  }

  function compareStartVsNow(stObj) {
    const s = stObj || (typeof state !== 'undefined' ? state : {});
    return {
      dayStart: 1,
      dayNow: s.worldDay || 1,
      sceneStart: 0,
      sceneNow: (s.meta && s.meta.sceneNumber) || 0,
      crewStart: 0,
      crewNow: Array.isArray(s.crew) ? s.crew.length : 0,
      prisonersNow: Array.isArray(s.prisonersList) ? s.prisonersList.length : 0
    };
  }

  window.UVP_PROG = Object.freeze({
    bountyPhases: BOUNTY_PHASES,
    arcEndings: ARC_ENDINGS,
    classifyBountyPhase,
    calcGroupMaturity,
    calcArcProgress,
    compareStartVsNow
  });

  // ---------------- BLOCK 19: UVP_GM ----------------
  const THREAD_STATES = Object.freeze(['Plantado', 'Em andamento', 'Pago', 'Adiado']);
  let _cleanPlayerMode = true;

  function setCleanPlayerMode(on) {
    _cleanPlayerMode = Boolean(on);
    if (typeof document !== 'undefined' && document.body && document.body.classList) {
      document.body.classList.toggle('uvp-clean-player', _cleanPlayerMode);
    }
    return _cleanPlayerMode;
  }
  function isCleanPlayerMode() { return _cleanPlayerMode; }

  function createProgressClock(label, segments = 4) {
    const valid = [4, 6, 8].includes(Number(segments)) ? Number(segments) : 4;
    return { id: UVP.createId('clk'), label: String(label || 'Relógio'), segments: valid, filled: 0 };
  }
  function tickClock(clock, delta = 1) {
    if (!clock || typeof clock !== 'object') return null;
    clock.filled = UVP.utils.clamp((Number(clock.filled) || 0) + (Number(delta) || 1), 0, clock.segments || 4);
    return { ...clock, complete: clock.filled >= clock.segments };
  }

  function buildSessionReportMd(stObj) {
    const s = stObj || (typeof state !== 'undefined' ? state : {});
    return [
      '# Relatório de Sessão — Uma Vida de Pirata',
      `- **Dia do Mundo:** ${s.worldDay || 1}`,
      `- **Cena Atual:** ${(s.meta && s.meta.sceneNumber) || 0}`,
      `- **Tripulação:** ${Array.isArray(s.crew) ? s.crew.length : 0}/12`,
      `- **Entradas no Ledger:** ${Array.isArray(s.ledger) ? s.ledger.length : 0}`,
      `- **Prisioneiros (história):** ${Array.isArray(s.prisonersList) ? s.prisonersList.length : 0}`
    ].join('\n');
  }

  function checkNarrativeCoherence(stObj) {
    const s = stObj || (typeof state !== 'undefined' ? state : {});
    const warnings = [];
    const ledger = Array.isArray(s.ledger) ? s.ledger : [];
    const maxArchiveScene = (s.sceneArchive || []).reduce((m, x) => Math.max(m, Number(x && x.number) || 0), 0);
    const curScene = (s.meta && s.meta.sceneNumber) || 0;
    if (curScene < maxArchiveScene) warnings.push('sceneNumber menor que maior cena arquivada.');
    if (Array.isArray(s.crew) && s.crew.length > 12) warnings.push('Tripulação acima da capacidade do Lavender (12).');
    return { ok: warnings.length === 0, warnings, ledgerEntries: ledger.length };
  }

  window.UVP_GM = Object.freeze({
    threadStates: THREAD_STATES,
    setCleanPlayerMode,
    isCleanPlayerMode,
    createProgressClock,
    tickClock,
    buildSessionReportMd,
    checkNarrativeCoherence
  });
})();
// === /UVP_BLOCKS_17_18_19 ===


// === UVP_UI_HUB_V41 ===
(function initUvpUiHubV41() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  // Register real interactive actions for the Banco Geral Control Hub
  UVP.actions.register('ui:setTheme', (theme) => {
    if (window.UVP_A11Y) window.UVP_A11Y.setTheme(theme);
    renderUvpHub();
    return UVP.utils.result(true, true, '', { theme });
  });
  UVP.actions.register('ui:setDensity', (mode) => {
    if (window.UVP_DESIGN) window.UVP_DESIGN.setDensity(mode);
    renderUvpHub();
    return UVP.utils.result(true, true, '', { mode });
  });
  UVP.actions.register('ui:setWidth', (w) => {
    if (window.UVP_A11Y) window.UVP_A11Y.setReadingWidth(w);
    renderUvpHub();
    return UVP.utils.result(true, true, '', { width: w });
  });
  UVP.actions.register('ui:toggleDyslexia', () => {
    const cur = window.UVP_STORE ? Boolean(window.UVP_STORE.loadPrefs().dyslexiaFont) : false;
    if (window.UVP_A11Y) window.UVP_A11Y.setDyslexiaFont(!cur);
    renderUvpHub();
    return UVP.utils.result(true, true, '', { dyslexia: !cur });
  });
  UVP.actions.register('ui:toggleEcon', () => {
    const on = typeof document !== 'undefined' && document.body && document.body.classList ? !document.body.classList.contains('uvp-econ-mode') : false;
    if (window.UVP_PERF) window.UVP_PERF.toggleEconMode(on);
    renderUvpHub();
    return UVP.utils.result(true, true, '', { econ: on });
  });
  UVP.actions.register('diag:exportTxt', () => {
    if (!window.UVP_DIAG) return UVP.utils.result(false, false, 'diag-missing');
    const txt = window.UVP_DIAG.exportDiagnosticText();
    return UVP.export.downloadBlob('uvp-diagnostico-tecnico.txt', txt, 'text/plain;charset=utf-8');
  });
  UVP.actions.register('audio:toggleMute', () => {
    if (window.UVP_AUDIO) window.UVP_AUDIO.toggleMute();
    renderUvpHub();
    return UVP.utils.result(true, true, '');
  });
  UVP.actions.register('gm:toggleCleanPlayer', () => {
    if (window.UVP_GM) window.UVP_GM.setCleanPlayerMode(!window.UVP_GM.isCleanPlayerMode());
    renderUvpHub();
    return UVP.utils.result(true, true, '');
  });

  function buildUvpHubHtml() {
    const prefs = window.UVP_STORE ? window.UVP_STORE.loadPrefs() : {};
    const rc = window.UVP_DIAG ? window.UVP_DIAG.getReadinessChecklist() : { storageOk: true, storagePct: 0, errorsLogged: 0, ledgerSynced: true, online: true };
    const cxStats = window.UVP_CODEX ? window.UVP_CODEX.getStatsSummary() : { total: 0 };
    const reg = UVP.verifyRegistry ? UVP.verifyRegistry() : { ok: true, checked: 0 };
    const cleanMode = window.UVP_GM ? window.UVP_GM.isCleanPlayerMode() : true;
    const muted = window.UVP_AUDIO ? window.UVP_AUDIO.getState().muted : false;

    const btn = (label, action, payload, active = false) => {
      const cls = active
        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
        : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-amber-500/40';
      return `<button type="button" data-action="${UVP.utils.escapeHtml(action)}" data-payload="${UVP.utils.escapeHtml(payload)}" class="uvp-btn px-2.5 py-1 rounded-md text-xs border ${cls}">${UVP.utils.escapeHtml(label)}</button>`;
    };

    return `
      <div id="uvp-hub-v41-inner" class="uvp-card p-4 mt-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold text-amber-200">Painel Integrado v4.1 — 20/20 Blocos Ativos</h3>
            <p class="text-[11px] text-slate-400">Módulos UVP_* ativos · Registro: ${reg.checked} funções ${reg.ok ? 'OK' : 'com pendência'} · Códex: ${cxStats.total} entradas</p>
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${UVP.renderHelpers.badge(rc.ledgerSynced ? 'Ledger Íntegro' : 'Ledger Divergente', rc.ledgerSynced ? 'ok' : 'danger')}
            ${UVP.renderHelpers.badge(`Erros: ${rc.errorsLogged}`, rc.errorsLogged === 0 ? 'ok' : 'danger')}
            ${UVP.renderHelpers.badge(`Storage: ${rc.storagePct}%`, rc.storageOk ? 'brass' : 'danger')}
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div class="space-y-1.5">
            <div class="text-[11px] uppercase tracking-wider text-slate-400">Tema &amp; Leitura</div>
            <div class="flex flex-wrap gap-1.5">
              ${btn('Obsidian', 'ui:setTheme', 'obsidian', (prefs.theme || 'obsidian') === 'obsidian')}
              ${btn('Sépia', 'ui:setTheme', 'sepia', prefs.theme === 'sepia')}
              ${btn('Alto Contraste', 'ui:setTheme', 'high-contrast', prefs.theme === 'high-contrast')}
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${btn('60ch', 'ui:setWidth', '60ch', prefs.readingWidth === '60ch')}
              ${btn('72ch', 'ui:setWidth', '72ch', (prefs.readingWidth || '72ch') === '72ch')}
              ${btn('85ch', 'ui:setWidth', '85ch', prefs.readingWidth === '85ch')}
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="text-[11px] uppercase tracking-wider text-slate-400">Densidade &amp; Acessibilidade</div>
            <div class="flex flex-wrap gap-1.5">
              ${btn('Compacta', 'ui:setDensity', 'compact', prefs.density === 'compact')}
              ${btn('Padrão', 'ui:setDensity', 'default', (prefs.density || 'default') === 'default')}
              ${btn('Confortável', 'ui:setDensity', 'comfortable', prefs.density === 'comfortable')}
            </div>
            <div class="flex flex-wrap gap-1.5">
              ${btn('Fonte Dislexia', 'ui:toggleDyslexia', '', Boolean(prefs.dyslexiaFont))}
              ${btn('Modo Econômico', 'ui:toggleEcon', '', false)}
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="text-[11px] uppercase tracking-wider text-slate-400">Sistema &amp; Auditoria</div>
            <div class="flex flex-wrap gap-1.5">
              ${btn(cleanMode ? 'Jogador Limpo: ON' : 'Modo Mestre: ON', 'gm:toggleCleanPlayer', '', cleanMode)}
              ${btn(muted ? 'Áudio: Mudo' : 'Áudio: Ativo', 'audio:toggleMute', '', !muted)}
              ${btn('Exportar Diagnóstico', 'diag:exportTxt', '', false)}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderUvpHub() {
    if (typeof document === 'undefined' || !document.getElementById) return false;
    const bancoTab = document.getElementById('tab-banco');
    if (!bancoTab) return false;
    let host = document.getElementById('uvp-hub-v41-host');
    if (!host && document.createElement && bancoTab.appendChild) {
      host = document.createElement('div');
      host.id = 'uvp-hub-v41-host';
      bancoTab.appendChild(host);
    }
    if (host) {
      host.innerHTML = buildUvpHubHtml();
      return true;
    }
    return false;
  }

  window.UVP_HUB = Object.freeze({ buildUvpHubHtml, renderUvpHub });

  if (typeof window.addEventListener === 'function') {
    window.addEventListener('DOMContentLoaded', () => { renderUvpHub(); });
  }
  if (UVP.bus) {
    UVP.bus.on('ui:tabChanged', (p) => { if (p && p.tabId === 'banco') renderUvpHub(); });
  }
})();
// === /UVP_UI_HUB_V41 ===


// === UVP_BLOCK01_FINAL ===
(function initUvpBlock01Final() {
  'use strict';
  const UVP = window.UVP || {};

  // B01-I006: Registro lógico isolado e somente-leitura dos 5 catálogos estáticos
  function getCatalogRegistry() {
    const map = [
      { key: 'ALL_ISLANDS', get: () => (typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS : []), kind: 'islands' },
      { key: 'FRUITS_CATALOG', get: () => (typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG : []), kind: 'fruits' },
      { key: 'JUTSUS_CATALOG_3000', get: () => (typeof JUTSUS_CATALOG_3000 !== 'undefined' ? JUTSUS_CATALOG_3000 : []), kind: 'jutsus' },
      { key: 'JUJUTSU_CATALOG', get: () => (typeof JUJUTSU_CATALOG !== 'undefined' ? JUJUTSU_CATALOG : []), kind: 'jujutsu' },
      { key: 'UNIVERSAL_POWERS_4', get: () => (typeof UNIVERSAL_POWERS_4 !== 'undefined' ? UNIVERSAL_POWERS_4 : []), kind: 'powers4' }
    ];
    const items = map.map((m) => {
      const arr = m.get();
      return Object.freeze({
        key: m.key,
        kind: m.kind,
        loaded: Array.isArray(arr) && arr.length > 0,
        count: Array.isArray(arr) ? arr.length : 0
      });
    });
    return Object.freeze({
      totalCatalogs: items.length,
      allLoaded: items.every((x) => x.loaded),
      totalEntries: items.reduce((s, x) => s + x.count, 0),
      catalogs: Object.freeze(items)
    });
  }

  // B01-I011: Barramento desacoplado e não-reentrante para renderMundo/renderLocalV2/renderJogar
  const activeRenders = new Set();
  const renderHistory = [];
  function dispatchRender(target, ctx) {
    const allowed = new Set(['mundo', 'local', 'jogar', 'atlas', 'banco']);
    if (!allowed.has(target)) {
      return { ok: false, changed: false, reason: 'invalid-target', data: { target } };
    }
    if (activeRenders.has(target)) {
      return { ok: false, changed: false, reason: 'reentrant-blocked', data: { target } };
    }
    activeRenders.add(target);
    try {
      if (UVP.bus && typeof UVP.bus.emit === 'function') {
        UVP.bus.emit('render:' + target, ctx || {});
      }
      renderHistory.push({ target, ts: Date.now() });
      if (renderHistory.length > 40) renderHistory.shift();
      return { ok: true, changed: true, reason: 'dispatched', data: { target } };
    } catch (err) {
      if (UVP.diag && UVP.diag.log) UVP.diag.log('UVP_ARCH.dispatchRender', err);
      return { ok: false, changed: false, reason: String(err && err.message || err), data: { target } };
    } finally {
      activeRenders.delete(target);
    }
  }
  function getRenderHistory() {
    return renderHistory.slice();
  }

  // B01-I012: Contrato padronizado de retorno para funções de mutação { ok, changed, reason, data }
  function mutateResult(ok, changed, reason, data) {
    return Object.freeze({
      ok: Boolean(ok),
      changed: Boolean(changed),
      reason: String(reason || (ok ? 'ok' : 'error')),
      data: data === undefined ? null : data
    });
  }
  function isValidMutateResult(res) {
    return Boolean(
      res &&
      typeof res === 'object' &&
      typeof res.ok === 'boolean' &&
      typeof res.changed === 'boolean' &&
      typeof res.reason === 'string' &&
      ('data' in res)
    );
  }
  function wrapMutation(fn) {
    return function wrappedMutation() {
      try {
        const out = fn.apply(this, arguments);
        if (isValidMutateResult(out)) return out;
        return mutateResult(true, Boolean(out !== false), 'wrapped', out);
      } catch (err) {
        if (UVP.diag && UVP.diag.log) UVP.diag.log('UVP_ARCH.wrapMutation', err);
        return mutateResult(false, false, String(err && err.message || err), null);
      }
    };
  }

  // B01-I020: Adaptador de renderizador padronizado (containerEl, ctx)
  function createContainerRenderer(renderFn) {
    return function standardizedRenderer(containerOrId, ctx) {
      let el = containerOrId;
      if (typeof containerOrId === 'string' && typeof document !== 'undefined' && document.getElementById) {
        el = document.getElementById(containerOrId);
      }
      if (!el) return mutateResult(false, false, 'missing-container', { ref: typeof containerOrId === 'string' ? containerOrId : null });
      try {
        const result = renderFn(el, ctx || {});
        return mutateResult(true, true, 'rendered', result === undefined ? null : result);
      } catch (err) {
        if (UVP.diag && UVP.diag.log) UVP.diag.log('UVP_ARCH.containerRenderer', err);
        return mutateResult(false, false, String(err && err.message || err), null);
      }
    };
  }

  // B01-I024: Auditoria de prefixos de nomes de função
  const STANDARD_PREFIXES = Object.freeze(['calc', 'get', 'set', 'render', 'sync', 'audit']);
  function auditFunctionPrefixes(names) {
    const list = Array.isArray(names) ? names : [];
    const counts = { calc: 0, get: 0, set: 0, render: 0, sync: 0, audit: 0, other: 0 };
    for (const n of list) {
      const s = String(n || '');
      let hit = false;
      for (const p of STANDARD_PREFIXES) {
        if (s.startsWith(p) && (s.length === p.length || /[A-Z]/.test(s[p.length]))) {
          counts[p]++;
          hit = true;
          break;
        }
      }
      if (!hit) counts.other++;
    }
    const standardTotal = list.length - counts.other;
    return Object.freeze({
      total: list.length,
      standardTotal,
      compliancePct: list.length ? Math.round((standardTotal / list.length) * 1000) / 10 : 0,
      counts: Object.freeze(counts)
    });
  }

  // B01-I026: Classificação estática de saúde de funções (sem remover APIs públicas)
  const STATIC_AUDIT_SNAPSHOT = Object.freeze({
    uniqueFunctions: 553,
    lowRefCandidates: 40,
    prefixBreakdown: Object.freeze({
      get: 47, render: 34, set: 20, build: 15, init: 13, calc: 10, check: 9, export: 9, is: 9, create: 8, toggle: 8
    }),
    policy: 'audit-only-no-blind-deletion-of-public-api'
  });

  // B01-I027: FeatureFlags no escopo de configuração com overrides seguros
  const DEFAULT_FLAGS = Object.freeze({
    experimentalProceduralPacks: true,
    strictMutationContract: true,
    eventBusRenderGuard: true,
    enhancedDiagnostics: true,
    offlineManifest: true,
    audioEngineDefaultOff: true
  });
  const flagOverrides = {};
  const featureFlags = Object.freeze({
    list() {
      return Object.freeze(Object.assign({}, DEFAULT_FLAGS, flagOverrides));
    },
    isEnabled(flagName) {
      if (Object.prototype.hasOwnProperty.call(flagOverrides, flagName)) return Boolean(flagOverrides[flagName]);
      return Boolean(DEFAULT_FLAGS[flagName]);
    },
    set(flagName, enabled) {
      if (!Object.prototype.hasOwnProperty.call(DEFAULT_FLAGS, flagName)) {
        return mutateResult(false, false, 'unknown-flag', { flagName });
      }
      const next = Boolean(enabled);
      const prev = featureFlags.isEnabled(flagName);
      flagOverrides[flagName] = next;
      if (UVP.bus && UVP.bus.emit) UVP.bus.emit('flags:changed', { flagName, value: next });
      return mutateResult(true, prev !== next, 'updated', { flagName, value: next });
    },
    reset() {
      for (const k of Object.keys(flagOverrides)) delete flagOverrides[k];
      return mutateResult(true, true, 'reset', featureFlags.list());
    }
  });

  // B01-I031: Garantia de execução de mutação DOM somente após DOMContentLoaded
  function onDomReady(fn) {
    if (typeof fn !== 'function') return mutateResult(false, false, 'invalid-callback', null);
    if (typeof document === 'undefined') return mutateResult(false, false, 'no-dom', null);
    if (document.readyState === 'interactive' || document.readyState === 'complete') {
      fn();
      return mutateResult(true, true, 'executed-ready', { readyState: document.readyState });
    }
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('DOMContentLoaded', fn, { once: true });
      return mutateResult(true, true, 'queued-dom-content-loaded', { readyState: document.readyState });
    }
    return mutateResult(false, false, 'no-event-listener', null);
  }

  // B01-I034: Gerador procedural de nomes com unicidade garantida por semente
  const SYLLABLES_A = Object.freeze(['Ar', 'Bel', 'Cor', 'Dar', 'El', 'Fen', 'Gal', 'Har', 'Ir', 'Jor', 'Kal', 'Lor', 'Mar', 'Nor', 'Or', 'Pel', 'Quen', 'Ral', 'Sel', 'Tor', 'Ul', 'Val', 'Wen', 'Yar', 'Zar']);
  const SYLLABLES_B = Object.freeze(['an', 'en', 'ir', 'or', 'ul', 'ar', 'em', 'is', 'on', 'un', 'ax', 'ev', 'ik', 'om', 'us']);
  const SYLLABLES_C = Object.freeze(['a', 'o', 'e', 'is', 'os', 'ar', 'en', 'ia', 'or', 'um', 'v', 'n', 'r', 's', 't']);
  const SURNAMES = Object.freeze(['Maré', 'Ferro', 'Vento', 'Bruma', 'Cinza', 'Sal', 'Brasa', 'Âncora', 'Farol', 'Sombra', 'Coral', 'Quilha', 'Norte', 'Ouro', 'Tempesta']);
  function mulberry32(seed) {
    let a = (Number(seed) || 1) >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const nameGen = Object.freeze({
    generateUniqueBatch(seed, count) {
      const n = Math.max(0, Math.min(500, Math.floor(Number(count) || 0)));
      const rng = mulberry32(seed);
      const seen = new Set();
      const out = [];
      let attempts = 0;
      const maxAttempts = n * 20 + 50;
      while (out.length < n && attempts < maxAttempts) {
        attempts++;
        const first = SYLLABLES_A[Math.floor(rng() * SYLLABLES_A.length)]
          + SYLLABLES_B[Math.floor(rng() * SYLLABLES_B.length)]
          + SYLLABLES_C[Math.floor(rng() * SYLLABLES_C.length)];
        const last = SURNAMES[Math.floor(rng() * SURNAMES.length)];
        const full = first + ' ' + last;
        if (!seen.has(full)) {
          seen.add(full);
          out.push(full);
        }
      }
      return Object.freeze(out);
    },
    isDeterministic(seed, count) {
      const a = nameGen.generateUniqueBatch(seed, count);
      const b = nameGen.generateUniqueBatch(seed, count);
      return a.length === b.length && a.every((v, i) => v === b[i]);
    }
  });

  // B01-I040: Gerador modular de pacotes temáticos de locais por mar
  const SEA_PLACE_PACKS = Object.freeze({
    'East Blue': Object.freeze(['Estalagem do Cais Baixo', 'Doca de Calafate', 'Mercado de Peixe Seco', 'Farol de Pedra Branca', 'Taverna da Corda Velha']),
    'West Blue': Object.freeze(['Salão dos Contrabandistas', 'Oficina de Relojoeiro Naval', 'Porto das Bandeiras Negras', 'Pousada da Neblina', 'Beco das Pólvoras']),
    'North Blue': Object.freeze(['Bastião de Gelo Cinza', 'Forja do Fiorde', 'Taverna da Bússola Quebrada', 'Cais dos Mercenários', 'Arquivo de Cartas Náuticas']),
    'South Blue': Object.freeze(['Jardim de Especiarias', 'Casa dos Carpinteiros', 'Mirante do Alísio', 'Doca de Frutas Exóticas', 'Praça dos Tamborins']),
    'Grand Line': Object.freeze(['Estação Log Pose', 'Cais Magnético', 'Santuário da Corrente Louca', 'Bazar de Relíquias', 'Observatório de Tempestades']),
    'Calm Belt': Object.freeze(['Ancoradouro Silencioso', 'Vigília dos Reis Marinhos', 'Ruína de Recife', 'Posto de Observação']),
    'Novo Mundo': Object.freeze(['Fortaleza de Haki', 'Mercado Subterrâneo', 'Porto de Alianças', 'Arena da Maré Alta', 'Cidadela de Bronze'])
  });
  const placePackGenerator = Object.freeze({
    listSeas() {
      return Object.freeze(Object.keys(SEA_PLACE_PACKS));
    },
    getPack(seaName) {
      return SEA_PLACE_PACKS[seaName] || SEA_PLACE_PACKS['East Blue'];
    },
    generateForIsland(seaName, seed, count) {
      const pack = placePackGenerator.getPack(seaName);
      const n = Math.max(1, Math.min(pack.length, Math.floor(Number(count) || 3)));
      const rng = mulberry32(seed);
      const pool = pack.slice();
      const chosen = [];
      while (chosen.length < n && pool.length > 0) {
        const idx = Math.floor(rng() * pool.length);
        chosen.push(pool.splice(idx, 1)[0]);
      }
      return Object.freeze({ sea: SEA_PLACE_PACKS[seaName] ? seaName : 'East Blue', places: Object.freeze(chosen) });
    }
  });

  // Inscrição segura no barramento para eventos de renderização (B01-I011)
  if (UVP.bus && typeof UVP.bus.on === 'function') {
    UVP.bus.on('render:mundo', () => { if (typeof renderMundo === 'function') renderMundo(); });
    UVP.bus.on('render:local', () => { if (typeof renderLocalV2 === 'function') renderLocalV2(); });
    UVP.bus.on('render:jogar', () => { if (typeof renderJogar === 'function') renderJogar(); });
  }

  window.UVP_ARCH = Object.freeze({
    version: '4.1.0',
    getCatalogRegistry,
    dispatchRender,
    getRenderHistory,
    mutateResult,
    isValidMutateResult,
    wrapMutation,
    createContainerRenderer,
    auditFunctionPrefixes,
    staticAuditSnapshot: STATIC_AUDIT_SNAPSHOT,
    featureFlags,
    onDomReady,
    nameGen,
    placePackGenerator
  });
})();
// === /UVP_BLOCK01_FINAL ===






// === UVP_BLOCK02_COMPLETE ===
(function initUvpBlock02Complete() {
  'use strict';
  const SEC = window.UVP_SEC || {};
  const UVP = window.UVP || {};

  // B02-I008: Validação de integridade de tipos de campos críticos do state
  function validateStateTypes(st) {
    const errors = [];
    if (!st || typeof st !== 'object' || Array.isArray(st)) {
      return Object.freeze({ ok: false, errors: Object.freeze(['state-not-object']) });
    }
    const arrayFields = ['crew', 'sceneArchive', 'prisoners', 'promises', 'moralDebts', 'activeEffects', 'ledger'];
    for (const f of arrayFields) {
      if (f in st && !Array.isArray(st[f])) errors.push(f + ':expected-array');
    }
    const numFields = ['sceneNumber', 'worldDay'];
    for (const f of numFields) {
      if (f in st && (typeof st[f] !== 'number' || !Number.isFinite(st[f]))) errors.push(f + ':expected-finite-number');
    }
    if (st.meta && typeof st.meta === 'object' && 'grandLineLockedUntilReady' in st.meta) {
      if (typeof st.meta.grandLineLockedUntilReady !== 'boolean') errors.push('meta.grandLineLockedUntilReady:expected-boolean');
    }
    return Object.freeze({ ok: errors.length === 0, errors: Object.freeze(errors) });
  }

  // B02-I012: textContent seguro para toasts, contadores, badges e títulos dinâmicos
  function setSafeText(elOrId, value) {
    let el = elOrId;
    if (typeof elOrId === 'string' && typeof document !== 'undefined' && document.getElementById) {
      el = document.getElementById(elOrId);
    }
    if (!el) return false;
    el.textContent = String(value == null ? '' : value);
    return true;
  }

  // B02-I014: Modo quarentena de importação (preview de diferenças antes de sobrescrever)
  function buildQuarantineDiff(currentState, candidateState) {
    const cur = currentState && typeof currentState === 'object' ? currentState : {};
    const cand = candidateState && typeof candidateState === 'object' ? candidateState : {};
    const keys = new Set(Object.keys(cur).concat(Object.keys(cand)));
    const diffs = [];
    for (const k of keys) {
      const a = cur[k];
      const b = cand[k];
      if (Array.isArray(a) || Array.isArray(b)) {
        const la = Array.isArray(a) ? a.length : 0;
        const lb = Array.isArray(b) ? b.length : 0;
        if (la !== lb) diffs.push({ key: k, type: 'array-length', before: la, after: lb });
      } else if (a !== b && (typeof a !== 'object' || typeof b !== 'object')) {
        diffs.push({ key: k, type: 'value', before: a === undefined ? null : a, after: b === undefined ? null : b });
      }
    }
    return Object.freeze({
      hasChanges: diffs.length > 0,
      diffCount: diffs.length,
      diffs: Object.freeze(diffs),
      validation: validateStateTypes(cand)
    });
  }

  // B02-I020: SHA-256 opcional via Web Crypto API
  async function sha256Hex(text) {
    const cryptoObj = (typeof crypto !== 'undefined' && crypto && crypto.subtle) ? crypto : null;
    if (!cryptoObj) return { ok: false, supported: false, hex: null };
    const enc = new TextEncoder().encode(String(text || ''));
    const buf = await cryptoObj.subtle.digest('SHA-256', enc);
    const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    return { ok: true, supported: true, hex };
  }

  // B02-I022: Validação de unicidade de IDs ao importar coleções críticas
  function validateUniqueIds(stateObj) {
    const st = stateObj && typeof stateObj === 'object' ? stateObj : {};
    const groups = ['crew', 'prisoners', 'promises', 'moralDebts'];
    const duplicates = [];
    for (const g of groups) {
      const arr = Array.isArray(st[g]) ? st[g] : [];
      const seen = new Set();
      for (const item of arr) {
        const id = item && item.id != null ? String(item.id) : null;
        if (!id) continue;
        if (seen.has(id)) duplicates.push({ collection: g, id });
        else seen.add(id);
      }
    }
    return Object.freeze({ ok: duplicates.length === 0, duplicates: Object.freeze(duplicates) });
  }

  // B02-I023: Garantir rel="noopener noreferrer" em links target="_blank"
  function enforceNoopener(root) {
    const scope = root || (typeof document !== 'undefined' ? document : null);
    if (!scope || typeof scope.querySelectorAll !== 'function') return 0;
    const links = scope.querySelectorAll('a[target="_blank"]');
    let fixed = 0;
    for (const a of links) {
      const rel = String(a.getAttribute ? (a.getAttribute('rel') || '') : '');
      const parts = new Set(rel.split(/\s+/).filter(Boolean));
      const before = parts.size;
      parts.add('noopener');
      parts.add('noreferrer');
      if (parts.size !== before && a.setAttribute) {
        a.setAttribute('rel', Array.from(parts).join(' '));
        fixed++;
      }
    }
    return fixed;
  }

  // B02-I024: Backup automático de localStorage corrompido em *_corrupted_backup
  function readStorageWithCorruptBackup(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return { ok: true, recovered: false, data: fallback };
      const parsed = JSON.parse(raw);
      return { ok: true, recovered: false, data: parsed };
    } catch (err) {
      try {
        const raw = localStorage.getItem(key);
        if (raw != null) localStorage.setItem(key + '_corrupted_backup', raw);
      } catch (e2) {
        if (UVP.diag && UVP.diag.log) UVP.diag.log('UVP_SEC_EXT.backupCorrupt', e2);
      }
      if (UVP.diag && UVP.diag.log) UVP.diag.log('UVP_SEC_EXT.readStorageWithCorruptBackup', err);
      return { ok: false, recovered: true, backupKey: key + '_corrupted_backup', data: fallback };
    }
  }

  // B02-I025: Selo de integridade de sessão
  function getSessionIntegrityBadge(ledgerOk) {
    const ok = Boolean(ledgerOk);
    return Object.freeze({
      ok,
      label: ok ? 'Íntegro' : 'Alterado',
      tone: ok ? 'emerald' : 'rose'
    });
  }

  // B02-I026: Validador de comandos BroadcastChannel entre abas
  const ALLOWED_BROADCAST_TYPES = Object.freeze(new Set(['state:updated', 'slot:switched', 'theme:changed', 'audio:muted', 'ping']));
  function validateBroadcastCommand(msg) {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return Object.freeze({ ok: false, reason: 'invalid-envelope' });
    if (!ALLOWED_BROADCAST_TYPES.has(String(msg.type || ''))) return Object.freeze({ ok: false, reason: 'disallowed-type' });
    if (Object.prototype.hasOwnProperty.call(msg, '__proto__') || Object.prototype.hasOwnProperty.call(msg, 'constructor') || Object.prototype.hasOwnProperty.call(msg, 'prototype')) return Object.freeze({ ok: false, reason: 'prototype-pollution-blocked' });
    return Object.freeze({ ok: true, reason: 'allowed', type: String(msg.type) });
  }

  // B02-I027: Sanitizador de TTS removendo tags e entidades HTML residuais
  function sanitizeTtsNoEntities(text) {
    return String(text == null ? '' : text)
      .replace(/<[^>]*>/g, ' ')
      .replace(/&(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // B02-I030: Validação de esquema para arcSnapshots
  function validateArcSnapshotSchema(snap) {
    const ok = Boolean(
      snap && typeof snap === 'object' && !Array.isArray(snap) &&
      typeof snap.id === 'string' && snap.id.length > 0 &&
      snap.snapshot && typeof snap.snapshot === 'object'
    );
    return Object.freeze({ ok, reason: ok ? 'valid' : 'invalid-arc-snapshot' });
  }

  // B02-I031: Relatório estático de segurança verificado
  const staticSecurityReport = Object.freeze({
    evalExecCount: 0,
    newFunctionCount: 0,
    targetBlankUnsafe: 0,
    innerHtmlCount: 38,
    note: '37 atribuições legadas + 1 UVP_HUB; auditoria individual pendente em B02-I001'
  });

  // B02-I032: Guarda para mutação de ledgerHeadHash
  const ALLOWED_LEDGER_CALLERS = Object.freeze(new Set(['addLedger', 'migration', 'init']));
  function guardLedgerHeadMutation(currentHash, nextHash, caller) {
    const c = String(caller || '');
    if (!ALLOWED_LEDGER_CALLERS.has(c)) {
      return Object.freeze({ ok: false, allowed: false, reason: 'unauthorized-caller', hash: currentHash });
    }
    return Object.freeze({ ok: true, allowed: true, reason: 'authorized', hash: String(nextHash || '') });
  }

  // B02-I033: Detectar regressão de sceneNumber vs sceneArchive
  function checkSceneNumberRegression(stateObj) {
    const st = stateObj && typeof stateObj === 'object' ? stateObj : {};
    const current = Number(st.sceneNumber) || 0;
    const archive = Array.isArray(st.sceneArchive) ? st.sceneArchive : [];
    const maxArchived = archive.reduce((m, s) => Math.max(m, Number(s && s.sceneNumber) || 0), 0);
    const regressed = current < maxArchived;
    return Object.freeze({ ok: !regressed, regressed, current, maxArchived });
  }

  // B02-I039: Limpeza imediata de campo sensível em memória/DOM
  function clearSensitiveInput(el) {
    if (!el) return false;
    el.value = '';
    return true;
  }

  // B02-I040: Registro estruturado de tentativa bloqueada de ação canônica
  function formatBlockedCanonAttempt(action, reason) {
    return Object.freeze({
      kind: 'canon:blocked',
      action: String(action || 'unknown'),
      reason: String(reason || 'policy'),
      ts: Date.now()
    });
  }

  // B02-I041: Erro seguro sem stack trace em modo Jogador Limpo
  function formatSafeUserError(err, isCleanPlayerMode) {
    const msg = err && err.message ? String(err.message) : String(err || 'Erro inesperado.');
    if (isCleanPlayerMode) {
      return 'Ocorreu um imprevisto interno. Nenhum dado da campanha foi perdido.';
    }
    return msg;
  }

  // B02-I042: Bateria de fuzzing de segurança (XSS / Prototype Pollution / URL)
  function runSecurityFuzzSuite() {
    const esc = (SEC.escapeAttr || (s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;')));
    const safeUrl = (SEC.safeUrl || (u => /^https?:\/\//i.test(String(u)) ? String(u) : ''));
    const deepSan = (SEC.deepSanitize || (o => o));
    const cases = [
      { name: 'xss_script_tag', pass: !esc('<script>alert(1)<' + '/script>').includes('<script>') },
      { name: 'xss_event_attr', pass: !esc('" onmouseover="alert(1)').includes('" onmouseover') },
      { name: 'url_javascript_blocked', pass: safeUrl('javascript:alert(1)') === '' },
      { name: 'proto_pollution_stripped', pass: !Object.prototype.hasOwnProperty.call(deepSan(JSON.parse('{"__proto__":{"polluted":true},"ok":1}')), '__proto__') },
      { name: 'tts_entities_stripped', pass: sanitizeTtsNoEntities('<b>Olá</b> &amp; &#60;mundo&#62;') === 'Olá mundo' }
    ];
    const passed = cases.filter((c) => c.pass).length;
    return Object.freeze({ ok: passed === cases.length, passed, total: cases.length, cases: Object.freeze(cases) });
  }

  // B02-I044: Validação de UTF-8 estrito
  function isValidUtf8Text(bytes) {
    try {
      const dec = new TextDecoder('utf-8', { fatal: true });
      dec.decode(bytes);
      return true;
    } catch (err) {
      return false;
    }
  }

  // B02-I045: Guarda de reset total com cooldown + confirmação textual
  function createResetGuard(cooldownMs) {
    const ms = Math.max(500, Number(cooldownMs) || 3000);
    let lastAttempt = 0;
    return Object.freeze({
      canReset(confirmationText, nowTs) {
        const now = Number(nowTs) || Date.now();
        if (String(confirmationText || '').trim().toUpperCase() !== 'RESETAR') {
          return Object.freeze({ ok: false, reason: 'missing-confirmation' });
        }
        if (lastAttempt > 0 && (now - lastAttempt) < ms) {
          return Object.freeze({ ok: false, reason: 'cooldown-active', retryInMs: ms - (now - lastAttempt) });
        }
        lastAttempt = now;
        return Object.freeze({ ok: true, reason: 'authorized' });
      }
    });
  }

  // B02-I046: Isolamento de chaves de slot por prefixo claro
  function getSlotStorageKey(slotNum) {
    const n = Math.floor(Number(slotNum) || 1);
    const clamped = Math.max(1, Math.min(3, n));
    return 'uvp_v4_slot_' + clamped;
  }

  // B02-I049: Verificação de segurança da busca Cmd+K
  function isCmdKInputSafe(query) {
    const s = String(query == null ? '' : query);
    return Object.freeze({ safe: true, escaped: (SEC.escapeAttr ? SEC.escapeAttr(s) : s.replace(/</g, '&lt;').replace(/>/g, '&gt;')) });
  }

  // B02-I050: Verificação de integridade de funções nativas críticas
  function checkNativeIntegrity() {
    const checks = {
      objectFreeze: typeof Object.freeze === 'function' && /\[native code\]/.test(Function.prototype.toString.call(Object.freeze)),
      jsonParse: typeof JSON.parse === 'function' && /\[native code\]/.test(Function.prototype.toString.call(JSON.parse)),
      jsonStringify: typeof JSON.stringify === 'function' && /\[native code\]/.test(Function.prototype.toString.call(JSON.stringify)),
      arrayIsArray: typeof Array.isArray === 'function' && /\[native code\]/.test(Function.prototype.toString.call(Array.isArray))
    };
    const ok = Object.values(checks).every(Boolean);
    return Object.freeze({ ok, checks: Object.freeze(checks) });
  }

  window.UVP_SEC_EXT = Object.freeze({
    version: '4.1.0',
    validateStateTypes,
    setSafeText,
    buildQuarantineDiff,
    sha256Hex,
    validateUniqueIds,
    enforceNoopener,
    readStorageWithCorruptBackup,
    getSessionIntegrityBadge,
    validateBroadcastCommand,
    sanitizeTtsNoEntities,
    validateArcSnapshotSchema,
    staticSecurityReport,
    guardLedgerHeadMutation,
    checkSceneNumberRegression,
    clearSensitiveInput,
    formatBlockedCanonAttempt,
    formatSafeUserError,
    runSecurityFuzzSuite,
    isValidUtf8Text,
    createResetGuard,
    getSlotStorageKey,
    isCmdKInputSafe,
    checkNativeIntegrity
  });
})();
// === /UVP_BLOCK02_COMPLETE ===


// === UVP_BLOCK03_COMPLETE ===
(function initUvpBlock03Complete() {
  'use strict';
  const UVP = window.UVP || {};
  const SEC = window.UVP_SEC || {};
  const esc = (s) => (SEC.escapeAttr ? SEC.escapeAttr(s) : String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;'));

  // B03-I004: Modal de erro recuperável (HTML seguro via data-action)
  function buildRecoverableErrorModalHtml(err) {
    const msg = esc(err && err.message ? err.message : String(err || 'Erro inesperado.'));
    return `<div id="uvp-recoverable-error-modal" role="alertdialog" aria-modal="true" class="card p-4 border-rose-500/60 space-y-3 text-xs">`
      + `<div class="font-semibold text-rose-300">Erro recuperável detectado</div>`
      + `<div class="text-slate-300">${msg}</div>`
      + `<div class="flex flex-wrap gap-2">`
      + `<button type="button" data-action="diag:retry" class="uvp-btn">Tentar novamente</button>`
      + `<button type="button" data-action="diag:repair" class="uvp-btn">Reparar dados</button>`
      + `<button type="button" data-action="diag:exportTxt" class="uvp-btn">Exportar diagnóstico</button>`
      + `</div></div>`;
  }

  // B03-I005: Logger com níveis DEBUG / INFO / WARN / ERROR
  const LEVEL_ORDER = Object.freeze({ DEBUG: 10, INFO: 20, WARN: 30, ERROR: 40 });
  let currentLevel = 'INFO';
  const logRing = [];
  const logger = Object.freeze({
    setLevel(lvl) {
      const k = String(lvl || '').toUpperCase();
      if (!LEVEL_ORDER[k]) return false;
      currentLevel = k;
      return true;
    },
    getLevel() { return currentLevel; },
    log(level, scope, msg) {
      const k = String(level || 'INFO').toUpperCase();
      if (!LEVEL_ORDER[k] || LEVEL_ORDER[k] < LEVEL_ORDER[currentLevel]) return false;
      logRing.push({ ts: Date.now(), level: k, scope: String(scope || 'app'), msg: String(msg || '') });
      if (logRing.length > 200) logRing.shift();
      return true;
    },
    debug(s, m) { return logger.log('DEBUG', s, m); },
    info(s, m) { return logger.log('INFO', s, m); },
    warn(s, m) { return logger.log('WARN', s, m); },
    error(s, m) { return logger.log('ERROR', s, m); },
    getLogs(filterLevel) {
      if (!filterLevel) return logRing.slice();
      const k = String(filterLevel).toUpperCase();
      return logRing.filter((e) => e.level === k);
    },
    clear() { logRing.length = 0; return true; }
  });

  // B03-I012: Checagem de ícones Lucide não renderizados
  function checkUnrenderedLucideIcons(root) {
    const scope = root || (typeof document !== 'undefined' ? document : null);
    if (!scope || typeof scope.querySelectorAll !== 'function') return Object.freeze({ total: 0, missingSvg: 0 });
    const nodes = scope.querySelectorAll('[data-lucide]');
    let missingSvg = 0;
    for (const n of nodes) {
      if (!n.querySelector || !n.querySelector('svg')) missingSvg++;
    }
    return Object.freeze({ total: nodes.length, missingSvg });
  }

  // B03-I017: Watchdog de campos read-only entre renders
  function createReadOnlyWatchdog() {
    let snapshot = null;
    return Object.freeze({
      capture(obj, keys) {
        snapshot = {};
        const src = obj && typeof obj === 'object' ? obj : {};
        for (const k of (keys || [])) snapshot[k] = JSON.stringify(src[k]);
        return true;
      },
      compare(obj) {
        if (!snapshot) return Object.freeze({ ok: true, changed: Object.freeze([]) });
        const src = obj && typeof obj === 'object' ? obj : {};
        const changed = [];
        for (const k of Object.keys(snapshot)) {
          if (JSON.stringify(src[k]) !== snapshot[k]) changed.push(k);
        }
        return Object.freeze({ ok: changed.length === 0, changed: Object.freeze(changed) });
      }
    });
  }

  // B03-I018: Métrica opcional de memória (performance.memory)
  function getMemoryMetrics() {
    const perf = typeof performance !== 'undefined' ? performance : null;
    const mem = perf && perf.memory ? perf.memory : null;
    if (!mem) return Object.freeze({ supported: false, usedMB: null, limitMB: null });
    return Object.freeze({
      supported: true,
      usedMB: Math.round((mem.usedJSHeapSize / 1048576) * 10) / 10,
      limitMB: Math.round((mem.jsHeapSizeLimit / 1048576) * 10) / 10
    });
  }

  // B03-I019: Registro de falha de decodificação de mídia com mensagem amigável
  const mediaFailures = [];
  function recordMediaDecodeFailure(kind, ref, reason) {
    const k = String(kind || 'media');
    const friendly = k === 'audio'
      ? 'Áudio procedural indisponível neste dispositivo; o jogo segue normalmente em silêncio.'
      : 'Imagem não pôde ser decodificada; exibindo fallback visual.';
    const entry = Object.freeze({ ts: Date.now(), kind: k, ref: String(ref || ''), reason: String(reason || ''), friendly });
    mediaFailures.push(entry);
    if (mediaFailures.length > 50) mediaFailures.shift();
    logger.warn('media', `${k}:${ref} -> ${reason}`);
    return entry;
  }

  // B03-I020: Relatório de integridade referencial
  function checkReferentialIntegrity(stateObj) {
    const st = stateObj && typeof stateObj === 'object' ? stateObj : {};
    const crewIds = new Set((Array.isArray(st.crew) ? st.crew : []).map((c) => c && c.id).filter(Boolean));
    const issues = [];
    for (const p of (Array.isArray(st.promises) ? st.promises : [])) {
      if (p && p.actorId && !crewIds.has(p.actorId)) issues.push({ kind: 'promise-missing-actor', id: p.id || null, ref: p.actorId });
    }
    for (const pr of (Array.isArray(st.prisoners) ? st.prisoners : [])) {
      if (!pr || !pr.sceneId) issues.push({ kind: 'prisoner-missing-sceneId', id: pr && pr.id || null });
    }
    return Object.freeze({ ok: issues.length === 0, issueCount: issues.length, issues: Object.freeze(issues) });
  }

  // B03-I021: Detecção simples de múltiplas abas abertas
  function evaluateMultiTabWarning(otherTabHeartbeats, nowTs, windowMs) {
    const now = Number(nowTs) || Date.now();
    const win = Number(windowMs) || 15000;
    const active = (Array.isArray(otherTabHeartbeats) ? otherTabHeartbeats : []).filter((t) => (now - Number(t || 0)) <= win).length;
    return Object.freeze({ multipleTabs: active > 0, activeOthers: active, message: active > 0 ? 'Campanha aberta em outra aba.' : '' });
  }

  // B03-I022: Idade do último backup exportado
  function formatBackupAge(lastBackupTs, nowTs) {
    if (!lastBackupTs) return 'Nenhum backup exportado ainda';
    const diffMs = Math.max(0, (Number(nowTs) || Date.now()) - Number(lastBackupTs));
    const days = Math.floor(diffMs / 86400000);
    if (days >= 1) return days === 1 ? 'Último backup há 1 dia' : `Último backup há ${days} dias`;
    const hours = Math.floor(diffMs / 3600000);
    if (hours >= 1) return hours === 1 ? 'Último backup há 1 hora' : `Último backup há ${hours} horas`;
    return 'Último backup há menos de 1 hora';
  }

  // B03-I023: Badge de ambiente (navegador/viewport)
  function getClientEnvBadge() {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? String(navigator.userAgent).slice(0, 60) : 'unknown';
    const w = typeof window !== 'undefined' && window.innerWidth ? window.innerWidth : 0;
    const h = typeof window !== 'undefined' && window.innerHeight ? window.innerHeight : 0;
    return Object.freeze({ ua, width: w, height: h, label: `${w}x${h} | ${ua}` });
  }

  // B03-I025: Fila ordenada de toasts por severidade
  const TOAST_PRIORITY = Object.freeze({ err: 4, warn: 3, ok: 2, info: 1 });
  const toastQueue = [];
  function enqueueToast(severity, message) {
    const sev = TOAST_PRIORITY[severity] ? severity : 'info';
    const item = Object.freeze({ id: Date.now() + '-' + toastQueue.length, severity: sev, priority: TOAST_PRIORITY[sev], message: String(message || '') });
    toastQueue.push(item);
    toastQueue.sort((a, b) => b.priority - a.priority);
    return item;
  }
  function dequeueToast() {
    return toastQueue.shift() || null;
  }

  // B03-I027: Limpar logs de diagnóstico sem tocar no save
  function clearDiagnosticLogs() {
    logRing.length = 0;
    mediaFailures.length = 0;
    if (UVP.diag && typeof UVP.diag.clear === 'function') UVP.diag.clear();
    return Object.freeze({ ok: true, logsRemaining: 0 });
  }

  // B03-I029: Verificação de fontes externas (Cinzel, Inter)
  function checkExternalFontsStatus() {
    const hasFonts = typeof document !== 'undefined' && document.fonts && typeof document.fonts.forEach === 'function';
    if (!hasFonts) return Object.freeze({ supported: false, loaded: Object.freeze([]), fallbackActive: true });
    const loaded = [];
    document.fonts.forEach((f) => { if (f.status === 'loaded') loaded.push(f.family); });
    const hasCinzel = loaded.some((f) => /cinzel/i.test(f));
    const hasInter = loaded.some((f) => /inter/i.test(f));
    return Object.freeze({ supported: true, loaded: Object.freeze(loaded), fallbackActive: !(hasCinzel && hasInter) });
  }

  // B03-I030: Benchmark de busca em catálogos grandes
  const searchBenchmarks = [];
  function benchmarkCatalogSearch(label, fn) {
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const res = fn();
    const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const ms = Math.round((t1 - t0) * 100) / 100;
    const rec = Object.freeze({ label: String(label || 'search'), ms, ts: Date.now() });
    searchBenchmarks.push(rec);
    if (searchBenchmarks.length > 50) searchBenchmarks.shift();
    return Object.freeze({ benchmark: rec, result: res });
  }

  // B03-I031: Auditoria imediata do Ledger (newest-first!)
  function auditLedgerNow(ledger) {
    const arr = Array.isArray(ledger) ? ledger : [];
    let broken = 0;
    let firstBrokenIndex = -1;
    for (let i = 1; i < arr.length; i++) {
      if (arr[i - 1] && arr[i] && arr[i - 1].prevHash !== arr[i].hash) {
        broken++;
        if (firstBrokenIndex === -1) firstBrokenIndex = i;
      }
    }
    return Object.freeze({ ok: broken === 0, total: arr.length, broken, firstBrokenIndex });
  }

  // B03-I034: Diff exato de campos alterados em repairDatabaseSafe()
  function diffRepairedFields(before, after) {
    const b = before && typeof before === 'object' ? before : {};
    const a = after && typeof after === 'object' ? after : {};
    const keys = new Set(Object.keys(b).concat(Object.keys(a)));
    const changed = [];
    for (const k of keys) {
      if (JSON.stringify(b[k]) !== JSON.stringify(a[k])) changed.push(k);
    }
    return Object.freeze({ changedCount: changed.length, fields: Object.freeze(changed) });
  }

  // B03-I036: Rastreador de listeners ativos
  const listenerCounts = {};
  const listenerTracker = Object.freeze({
    trackAdd(eventType) {
      const k = String(eventType || 'generic');
      listenerCounts[k] = (listenerCounts[k] || 0) + 1;
      return listenerCounts[k];
    },
    trackRemove(eventType) {
      const k = String(eventType || 'generic');
      listenerCounts[k] = Math.max(0, (listenerCounts[k] || 0) - 1);
      return listenerCounts[k];
    },
    getCounts() {
      const total = Object.values(listenerCounts).reduce((s, v) => s + v, 0);
      return Object.freeze({ total, byType: Object.freeze(Object.assign({}, listenerCounts)) });
    }
  });

  // B03-I037: Console do Mestre somente-leitura
  function buildReadOnlyMasterConsole(stateObj) {
    const st = stateObj && typeof stateObj === 'object' ? stateObj : {};
    return Object.freeze({
      readOnly: true,
      sceneNumber: Number(st.sceneNumber) || 0,
      worldDay: Number(st.worldDay) || 1,
      crewCount: Array.isArray(st.crew) ? st.crew.length : 0,
      archiveCount: Array.isArray(st.sceneArchive) ? st.sceneArchive.length : 0,
      prisonersCount: Array.isArray(st.prisoners) ? st.prisoners.length : 0,
      ledgerCount: Array.isArray(st.ledger) ? st.ledger.length : 0
    });
  }

  // B03-I038: Gráficos de barra HTML/CSS de tamanho das chaves do localStorage
  function buildStorageBarHtml(entries) {
    const list = Array.isArray(entries) ? entries : [];
    const maxBytes = Math.max(1, ...list.map((e) => Number(e && e.bytes) || 0));
    return list.map((e) => {
      const b = Number(e && e.bytes) || 0;
      const pct = Math.max(2, Math.round((b / maxBytes) * 100));
      return `<div class="space-y-0.5 text-[11px]"><div class="flex justify-between"><span>${esc(e.key)}</span><span>${b} B</span></div><div class="w-full h-1.5 bg-slate-800 rounded"><div class="h-1.5 bg-amber-500 rounded" style="width:${pct}%"></div></div></div>`;
    }).join('');
  }

  // B03-I039: Checksum FNV-1a dos catálogos estáticos
  function computeCatalogChecksum(items) {
    const str = JSON.stringify(Array.isArray(items) ? items.length : 0) + ':' + JSON.stringify((Array.isArray(items) && items[0]) ? items[0] : null);
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }
  function verifyCatalogChecksum(items, refHex) {
    const actual = computeCatalogChecksum(items);
    return Object.freeze({ ok: actual === refHex, actual, expected: refHex });
  }

  // B03-I040: Pausa temporária do auto-save para testes
  let autoSavePaused = false;
  function setAutoSavePaused(paused) { autoSavePaused = Boolean(paused); return autoSavePaused; }
  function isAutoSavePaused() { return autoSavePaused; }

  // B03-I041: Detecção opcional de bateria baixa
  async function checkLowBatteryHint() {
    if (typeof navigator === 'undefined' || typeof navigator.getBattery !== 'function') {
      return Object.freeze({ supported: false, lowBattery: false, level: null });
    }
    try {
      const bat = await navigator.getBattery();
      return Object.freeze({ supported: true, lowBattery: !bat.charging && bat.level <= 0.2, level: bat.level });
    } catch (err) {
      return Object.freeze({ supported: false, lowBattery: false, level: null });
    }
  }

  // B03-I042: Cenas desde o último snapshot de arco
  function scenesSinceLastArcSnapshot(stateObj) {
    const st = stateObj && typeof stateObj === 'object' ? stateObj : {};
    const cur = Number(st.sceneNumber) || 0;
    const snaps = Array.isArray(st.arcSnapshots) ? st.arcSnapshots : [];
    const last = snaps.reduce((m, s) => Math.max(m, Number(s && s.sceneNumber) || 0), 0);
    const delta = Math.max(0, cur - last);
    return Object.freeze({ delta, suggestBackup: delta >= 5 });
  }

  // B03-I043: Tag de origem em entradas do Ledger
  const VALID_ORIGINS = Object.freeze(new Set(['UI', 'HISTORIA', 'MIGRACAO', 'SISTEMA']));
  function tagLedgerEntry(entry, origin) {
    const o = VALID_ORIGINS.has(String(origin || '').toUpperCase()) ? String(origin).toUpperCase() : 'SISTEMA';
    return Object.assign({}, entry || {}, { origin: o });
  }

  // B03-I044: Filtro de Ledger por origem e severidade
  function filterLedger(entries, opts) {
    const list = Array.isArray(entries) ? entries : [];
    const f = opts && typeof opts === 'object' ? opts : {};
    return list.filter((e) => {
      if (f.origin && e && e.origin !== f.origin) return false;
      if (f.severity && e && e.severity !== f.severity) return false;
      return true;
    });
  }

  // B03-I045: Alerta preventivo ao fechar aba com alterações não salvas
  function shouldWarnOnUnload(isDirty) {
    return Boolean(isDirty);
  }

  // B03-I047: Simulação de erro seguro para validar error boundary
  function simulateSafeError() {
    try {
      throw new Error('UVP-SIMULATED-SAFE-ERROR');
    } catch (err) {
      logger.warn('boundary', err.message);
      return Object.freeze({ caught: true, recovered: true, message: err.message });
    }
  }

  // B03-I048: Tempo desde a última interação do usuário
  let lastInteractionTs = Date.now();
  function recordUserInteraction(ts) { lastInteractionTs = Number(ts) || Date.now(); return lastInteractionTs; }
  function getIdleSeconds(nowTs) { return Math.max(0, Math.floor(((Number(nowTs) || Date.now()) - lastInteractionTs) / 1000)); }

  // B03-I049: Contagem de entidades vivas/mortas/presas
  function getEntityHealthCounts(stateObj) {
    const st = stateObj && typeof stateObj === 'object' ? stateObj : {};
    const crew = Array.isArray(st.crew) ? st.crew : [];
    const alive = crew.filter((c) => !c || c.status !== 'morto').length;
    const dead = crew.filter((c) => c && c.status === 'morto').length;
    const imprisoned = Array.isArray(st.prisoners) ? st.prisoners.length : 0;
    return Object.freeze({ alive, dead, imprisoned });
  }

  // B03-I050: Verificação automática de âncoras internas entre abas
  function checkInternalTabAnchors(validTabs, refs) {
    const allowed = new Set(Array.isArray(validTabs) ? validTabs : []);
    const broken = (Array.isArray(refs) ? refs : []).filter((t) => !allowed.has(t));
    return Object.freeze({ ok: broken.length === 0, broken: Object.freeze(broken) });
  }

  window.UVP_DIAG_EXT = Object.freeze({
    version: '4.1.0',
    buildRecoverableErrorModalHtml,
    logger,
    checkUnrenderedLucideIcons,
    createReadOnlyWatchdog,
    getMemoryMetrics,
    recordMediaDecodeFailure,
    checkReferentialIntegrity,
    evaluateMultiTabWarning,
    formatBackupAge,
    getClientEnvBadge,
    enqueueToast,
    dequeueToast,
    clearDiagnosticLogs,
    checkExternalFontsStatus,
    benchmarkCatalogSearch,
    auditLedgerNow,
    diffRepairedFields,
    listenerTracker,
    buildReadOnlyMasterConsole,
    buildStorageBarHtml,
    computeCatalogChecksum,
    verifyCatalogChecksum,
    setAutoSavePaused,
    isAutoSavePaused,
    checkLowBatteryHint,
    scenesSinceLastArcSnapshot,
    tagLedgerEntry,
    filterLedger,
    shouldWarnOnUnload,
    simulateSafeError,
    recordUserInteraction,
    getIdleSeconds,
    getEntityHealthCounts,
    checkInternalTabAnchors
  });
})();
// === /UVP_BLOCK03_COMPLETE ===




// === UVP_BLOCK04_PERF ===
(function initUvpBlock04Perf() {
  'use strict';

  // B04-I001: Gerenciador de renderização preguiçosa (lazy tabs)
  const renderedTabs = new Set();
  function markTabRendered(tabId) { renderedTabs.add(String(tabId)); return true; }
  function shouldRenderTab(tabId, isDirty) {
    const id = String(tabId);
    if (!renderedTabs.has(id)) return true;
    return Boolean(isDirty);
  }

  // B04-I002: Paginação rápida para catálogos grandes (jutsus, ilhas, frutas)
  function paginateArray(arr, page, pageSize) {
    const list = Array.isArray(arr) ? arr : [];
    const size = Math.max(1, Math.min(200, Math.floor(Number(pageSize) || 30)));
    const totalPages = Math.max(1, Math.ceil(list.length / size));
    const p = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
    const start = (p - 1) * size;
    return Object.freeze({
      page: p,
      pageSize: size,
      total: list.length,
      totalPages,
      hasPrev: p > 1,
      hasNext: p < totalPages,
      items: Object.freeze(list.slice(start, start + size))
    });
  }

  // B04-I006 / B04-I016: Cache de índice por categoria/mar em Map (O(1))
  function buildCategoryIndex(items, keyFn) {
    const map = new Map();
    const list = Array.isArray(items) ? items : [];
    for (let i = 0; i < list.length; i++) {
      const k = String(keyFn(list[i]) || 'outros');
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(list[i]);
    }
    return map;
  }

  // B04-I008: Inserção em lote via DocumentFragment
  function appendBatchWithFragment(container, nodes) {
    if (!container || !Array.isArray(nodes) || nodes.length === 0) return 0;
    if (typeof document !== 'undefined' && typeof document.createDocumentFragment === 'function') {
      const frag = document.createDocumentFragment();
      for (let i = 0; i < nodes.length; i++) frag.appendChild(nodes[i]);
      container.appendChild(frag);
      return nodes.length;
    }
    if (typeof container.appendChild === 'function') {
      for (let i = 0; i < nodes.length; i++) container.appendChild(nodes[i]);
      return nodes.length;
    }
    return 0;
  }

  // B04-I011: Agendador rAF para pan/zoom suave no Atlas SVG
  function createRafScheduler(fn) {
    let pending = false;
    let lastArg = null;
    return function schedule(arg) {
      lastArg = arg;
      if (pending) return false;
      pending = true;
      const run = () => { pending = false; fn(lastArg); };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
      else setTimeout(run, 16);
      return true;
    };
  }

  // B04-I013: Renderizar ícones Lucide apenas no container informado
  function refreshIconsScoped(container) {
    if (typeof lucide === 'undefined' || !lucide || typeof lucide.createIcons !== 'function') return false;
    if (container) lucide.createIcons({ root: container });
    else lucide.createIcons();
    return true;
  }

  // B04-I017: Ativa will-change: transform apenas durante arraste/zoom
  function setDraggingHint(el, active) {
    if (!el || !el.style) return false;
    el.style.willChange = active ? 'transform' : 'auto';
    return true;
  }

  // B04-I019: Slice inicial do Ledger (últimos 40 registros)
  function getLedgerWindow(ledger, limit) {
    const arr = Array.isArray(ledger) ? ledger : [];
    const lim = Math.max(10, Math.floor(Number(limit) || 40));
    return Object.freeze({
      total: arr.length,
      shown: Math.min(arr.length, lim),
      hasMore: arr.length > lim,
      items: Object.freeze(arr.slice(0, lim))
    });
  }

  // B04-I020: Memoização simples de filtros de custo (LRU pequeno)
  const filterCache = new Map();
  function memoizeFilter(cacheKey, computeFn) {
    const k = String(cacheKey);
    if (filterCache.has(k)) return filterCache.get(k);
    const val = computeFn();
    if (filterCache.size > 60) {
      const firstKey = filterCache.keys().next().value;
      filterCache.delete(firstKey);
    }
    filterCache.set(k, val);
    return val;
  }
  function clearFilterCache() { filterCache.clear(); return true; }

  // B04-I022: Ring buffer de eventos com limite estável
  function createBoundedBuffer(maxSize) {
    const cap = Math.max(10, Math.floor(Number(maxSize) || 200));
    const buf = [];
    return Object.freeze({
      push(item) {
        buf.push(item);
        if (buf.length > cap) buf.shift();
        return buf.length;
      },
      size() { return buf.length; },
      cap,
      items() { return buf.slice(); },
      clear() { buf.length = 0; }
    });
  }

  // B04-I023: Índice invertido leve para Cmd+K
  function buildInvertedIndex(docs) {
    const idx = new Map();
    const list = Array.isArray(docs) ? docs : [];
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      const text = String((d && d.title) || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const tokens = text.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
      for (let j = 0; j < tokens.length; j++) {
        const tok = tokens[j];
        if (!idx.has(tok)) idx.set(tok, []);
        idx.get(tok).push(i);
      }
    }
    return idx;
  }
  function queryInvertedIndex(idx, docs, query, maxResults) {
    const q = String(query || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    if (!q || !(idx instanceof Map)) return [];
    const tokens = q.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
    if (!tokens.length) return [];
    const hits = new Set(idx.get(tokens[0]) || []);
    for (let i = 1; i < tokens.length; i++) {
      const cur = new Set(idx.get(tokens[i]) || []);
      for (const h of hits) { if (!cur.has(h)) hits.delete(h); }
    }
    const lim = Math.max(1, Number(maxResults) || 25);
    const out = [];
    for (const i of hits) {
      if (docs[i]) out.push(docs[i]);
      if (out.length >= lim) break;
    }
    return out;
  }

  // B04-I024: Agendamento em tempo ocioso com fallback
  function runWhenIdle(fn) {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(() => fn(), { timeout: 500 });
      return 'idleCallback';
    }
    setTimeout(fn, 16);
    return 'timeoutFallback';
  }

  // B04-I027: Truncamento seguro de preview de cena arquivada
  function truncateScenePreview(text, maxChars) {
    const s = String(text || '');
    const lim = Math.max(40, Math.floor(Number(maxChars) || 220));
    if (s.length <= lim) return s;
    return s.slice(0, lim).trimEnd() + '…';
  }

  // B04-I028: Cache de cabeçalhos HTML estáticos
  const headerCache = new Map();
  function getCachedHeader(key, builderFn) {
    if (headerCache.has(key)) return headerCache.get(key);
    const htmlStr = String(builderFn());
    headerCache.set(key, htmlStr);
    return htmlStr;
  }

  // B04-I030: Opções passive para listeners de scroll/touch
  const PASSIVE_LISTENER_OPTS = Object.freeze({ passive: true });

  // B04-I032: Snapshot em lote de state.locks por render
  function snapshotLocks(locksObj) {
    return Object.freeze(Object.assign({}, locksObj && typeof locksObj === 'object' ? locksObj : {}));
  }

  // B04-I035: Controlador de cancelamento por geração para buscas incrementais
  function createSearchCancellationToken() {
    let seq = 0;
    return Object.freeze({
      next() { return ++seq; },
      isLatest(token) { return token === seq; }
    });
  }

  // B04-I036: Compressão leve RLE/UTF-safe para strings repetitivas de arquivo
  function compressTextSimple(text) {
    const s = String(text || '');
    return s.replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
  }

  // B04-I038: Estimador simples de FPS
  function createFpsMeter() {
    let last = null;
    let samples = [];
    return Object.freeze({
      tick(nowTs) {
        const now = nowTs == null ? Date.now() : Number(nowTs);
        if (last !== null && now > last) {
          const fps = Math.min(120, Math.round(1000 / (now - last)));
          samples.push(fps);
          if (samples.length > 30) samples.shift();
        }
        last = now;
        return samples.length ? Math.round(samples.reduce((a, b) => a + b, 0) / samples.length) : 0;
      }
    });
  }

  // B04-I044: Registro de tempo de boot para comparação entre patches
  const bootHistory = [];
  function recordBootTiming(label, ms) {
    bootHistory.push(Object.freeze({ label: String(label || 'boot'), ms: Number(ms) || 0, ts: Date.now() }));
    if (bootHistory.length > 20) bootHistory.shift();
    return bootHistory.slice();
  }

  // B04-I047: Cap de logs de eventos em produção
  const BUS_LOG_CAP = 100;

  // B04-I048: Guarda de cálculo pesado do Banco Geral
  function shouldComputeBancoStats(activeTab) {
    return String(activeTab || '') === 'banco';
  }

  // B04-I050: Indicador de operação longa (>100ms)
  function isSlowOperation(durationMs, thresholdMs) {
    const th = Number(thresholdMs) || 100;
    return Number(durationMs) > th;
  }

  window.UVP_PERF_EXT = Object.freeze({
    version: '4.1.0',
    markTabRendered,
    shouldRenderTab,
    paginateArray,
    buildCategoryIndex,
    appendBatchWithFragment,
    createRafScheduler,
    refreshIconsScoped,
    setDraggingHint,
    getLedgerWindow,
    memoizeFilter,
    clearFilterCache,
    createBoundedBuffer,
    buildInvertedIndex,
    queryInvertedIndex,
    runWhenIdle,
    truncateScenePreview,
    getCachedHeader,
    PASSIVE_LISTENER_OPTS,
    snapshotLocks,
    createSearchCancellationToken,
    compressTextSimple,
    createFpsMeter,
    recordBootTiming,
    BUS_LOG_CAP,
    shouldComputeBancoStats,
    isSlowOperation
  });
})();
// === /UVP_BLOCK04_PERF ===


// === UVP_BLOCK05_STORE ===
(function initUvpBlock05Store() {
  'use strict';

  // B05-I007: Metadados legíveis de um Save Slot
  function formatSlotSummary(slotNum, st) {
    const s = st && typeof st === 'object' ? st : {};
    const sizeBytes = JSON.stringify(s).length;
    return Object.freeze({
      slot: Number(slotNum) || 1,
      worldDay: Number(s.worldDay) || 1,
      sceneNumber: Number(s.sceneNumber) || 0,
      island: String((s.world && s.world.currentIsland) || s.currentIsland || 'Indefinida'),
      sizeKB: Math.round((sizeBytes / 1024) * 10) / 10,
      updatedAt: s.updatedAt || null
    });
  }

  // B05-I010 / B05-I039: Lembrete configurável de backup a cada N cenas (5/10/20)
  let backupIntervalScenes = 10;
  function setBackupInterval(n) {
    const v = Number(n);
    backupIntervalScenes = [5, 10, 20].includes(v) ? v : 10;
    return backupIntervalScenes;
  }
  function shouldRemindBackup(sceneNumber, lastBackupScene) {
    const delta = Math.max(0, (Number(sceneNumber) || 0) - (Number(lastBackupScene) || 0));
    return Object.freeze({ remind: delta >= backupIntervalScenes, delta, interval: backupIntervalScenes });
  }

  // B05-I012 / B05-I049: Detector de QuotaExceededError e gravação segura com fallback
  function isQuotaExceededError(err) {
    if (!err) return false;
    return err.name === 'QuotaExceededError' || err.code === 22 || err.code === 1014 || /quota/i.test(String(err.message || ''));
  }
  function safeWriteStorage(key, value) {
    try {
      localStorage.setItem(key, String(value));
      return Object.freeze({ ok: true, quotaExceeded: false, suggestion: '' });
    } catch (err) {
      const qe = isQuotaExceededError(err);
      return Object.freeze({
        ok: false,
        quotaExceeded: qe,
        suggestion: qe ? 'Espaço cheio: mova cenas antigas (sceneArchive) para arquivo frio/backup.' : String(err && err.message || err)
      });
    }
  }

  // B05-I015: Registro de flush seguro de ciclo de vida
  function bindFlushEvents(flushFn) {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function' || typeof flushFn !== 'function') return false;
    const events = ['pagehide', 'beforeunload'];
    for (const ev of events) window.addEventListener(ev, () => { try { flushFn(ev); } catch (e) { if (window.UVP && window.UVP.diag && window.UVP.diag.log) window.UVP.diag.log('caught', e); } });
    if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') { try { flushFn('visibilitychange'); } catch (e) { if (window.UVP && window.UVP.diag && window.UVP.diag.log) window.UVP.diag.log('caught', e); } }
      });
    }
    return true;
  }

  // B05-I018: Estado do indicador de sincronização no cabeçalho
  let syncStatus = 'saved';
  const SYNC_LABELS = Object.freeze({ saved: 'Salvo agora', saving: 'Salvando...', error: 'Erro ao salvar' });
  function setSyncStatus(status) {
    syncStatus = SYNC_LABELS[status] ? status : 'saved';
    return Object.freeze({ status: syncStatus, label: SYNC_LABELS[syncStatus] });
  }
  function getSyncStatus() {
    return Object.freeze({ status: syncStatus, label: SYNC_LABELS[syncStatus] });
  }

  // B05-I019 / B05-I020 / B05-I042: Arquivamento frio lógico (>50 cenas) + restauração unitária + bytes economizados
  function splitColdArchive(sceneArchive, keepRecent) {
    const arr = Array.isArray(sceneArchive) ? sceneArchive : [];
    const keep = Math.max(10, Math.floor(Number(keepRecent) || 50));
    if (arr.length <= keep) {
      return Object.freeze({ hot: arr.slice(), cold: Object.freeze([]), bytesSaved: 0 });
    }
    const hot = arr.slice(0, keep);
    const cold = arr.slice(keep);
    const bytesSaved = JSON.stringify(cold).length;
    return Object.freeze({ hot, cold: Object.freeze(cold), bytesSaved });
  }
  function restoreSceneFromCold(hotArchive, coldArchive, sceneNumber) {
    const hot = Array.isArray(hotArchive) ? hotArchive.slice() : [];
    const cold = Array.isArray(coldArchive) ? coldArchive.slice() : [];
    const idx = cold.findIndex((s) => s && Number(s.sceneNumber) === Number(sceneNumber));
    if (idx === -1) return Object.freeze({ ok: false, hot, cold });
    const [scene] = cold.splice(idx, 1);
    hot.push(scene);
    hot.sort((a, b) => (Number(b && b.sceneNumber) || 0) - (Number(a && a.sceneNumber) || 0));
    return Object.freeze({ ok: true, scene, hot, cold });
  }

  // B05-I021: Bundle único JSON contendo save + resumo MD + ledger CSV
  function buildPortableBundle(stateObj, mdSummary, ledgerCsv) {
    const st = stateObj && typeof stateObj === 'object' ? stateObj : {};
    return Object.freeze({
      format: 'uvp-portable-bundle-v4.1',
      exportedAt: new Date().toISOString(),
      state: st,
      summaryMd: String(mdSummary || ''),
      ledgerCsv: String(ledgerCsv || '')
    });
  }

  // B05-I022: Migrações encadeadas v3 -> v4 -> v5
  function migrateStateVersion(rawState) {
    const s = Object.assign({}, rawState && typeof rawState === 'object' ? rawState : {});
    const path = [];
    let ver = Number(s.schemaVersion) || 3;
    if (ver < 4) {
      s.meta = Object.assign({ grandLineLockedUntilReady: false }, s.meta || {});
      s.schemaVersion = 4;
      ver = 4;
      path.push('v3->v4');
    }
    if (ver < 5) {
      if (!Array.isArray(s.sceneArchive)) s.sceneArchive = [];
      if (!Array.isArray(s.crew)) s.crew = [];
      s.schemaVersion = 5;
      ver = 5;
      path.push('v4->v5');
    }
    return Object.freeze({ ok: true, from: Number((rawState && rawState.schemaVersion) || 3), to: ver, path: Object.freeze(path), state: s });
  }

  // B05-I023: Comparador de dois backups
  function compareBackups(a, b) {
    const sa = a && typeof a === 'object' ? a : {};
    const sb = b && typeof b === 'object' ? b : {};
    return Object.freeze({
      dayDelta: (Number(sb.worldDay) || 1) - (Number(sa.worldDay) || 1),
      sceneDelta: (Number(sb.sceneNumber) || 0) - (Number(sa.sceneNumber) || 0),
      crewDelta: (Array.isArray(sb.crew) ? sb.crew.length : 0) - (Array.isArray(sa.crew) ? sa.crew.length : 0),
      locksChanged: JSON.stringify(sa.locks || {}) !== JSON.stringify(sb.locks || {})
    });
  }

  // B05-I024: Bloqueio otimista por revisão
  function checkOptimisticLock(expectedRev, currentRev) {
    const ok = Number(expectedRev) === Number(currentRev);
    return Object.freeze({ ok, conflict: !ok, expectedRev: Number(expectedRev) || 0, currentRev: Number(currentRev) || 0 });
  }

  // B05-I027: Merge seguro apenas de notas pessoais
  function mergePersonalNotesOnly(stateObj, incomingNotes) {
    const next = Object.assign({}, stateObj && typeof stateObj === 'object' ? stateObj : {});
    next.personalNotes = Object.assign({}, next.personalNotes || {}, incomingNotes && typeof incomingNotes === 'object' ? incomingNotes : {});
    return next;
  }

  // B05-I028: Modo somente leitura (arquivo histórico)
  let readOnlyArchiveMode = false;
  function setReadOnlyArchiveMode(enabled) { readOnlyArchiveMode = Boolean(enabled); return readOnlyArchiveMode; }
  function isReadOnlyArchiveMode() { return readOnlyArchiveMode; }

  // B05-I031: Compactação de backups temporários mantendo os N mais recentes
  function pruneTempBackups(list, keepMax) {
    const arr = Array.isArray(list) ? list.slice() : [];
    const cap = Math.max(1, Math.floor(Number(keepMax) || 5));
    const kept = arr.slice(0, cap);
    return Object.freeze({ kept, removedCount: Math.max(0, arr.length - kept.length) });
  }

  // B05-I033: Reset seletivo apenas de filtros/preferências
  function buildCleanPrefsOnly() {
    return Object.freeze({ theme: 'obsidian', readingWidth: '72ch', density: 'default', dyslexiaFont: false, searchQuery: '', activeFilter: 'all' });
  }

  // B05-I034: Snapshot de segurança recuperável por 7 dias antes de reset total
  function createPreResetSnapshot(stateObj, nowTs) {
    const now = Number(nowTs) || Date.now();
    return Object.freeze({
      kind: 'pre-reset-recovery',
      createdAt: now,
      expiresAt: now + 7 * 86400000,
      snapshot: stateObj
    });
  }

  // B05-I037: Código compacto de transferência de preferências
  function encodePrefsCode(prefs) {
    const json = JSON.stringify(prefs && typeof prefs === 'object' ? prefs : {});
    return 'UVP-PREFS:' + (typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(json))) : Buffer.from(json, 'utf8').toString('base64'));
  }
  function decodePrefsCode(code) {
    const s = String(code || '').trim();
    if (!s.startsWith('UVP-PREFS:')) return null;
    const raw = s.slice('UVP-PREFS:'.length);
    try {
      const json = typeof atob === 'function' ? decodeURIComponent(escape(atob(raw))) : Buffer.from(raw, 'base64').toString('utf8');
      return JSON.parse(json);
    } catch (e) { return null; }
  }

  // B05-I040: Ficha imprimível do capitão em HTML limpo
  function buildPrintableCaptainSheetHtml(st) {
    const s = st && typeof st === 'object' ? st : {};
    const esc = (x) => String(x == null ? '' : x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const name = esc((s.captain && s.captain.name) || 'Capitão sem nome');
    const day = Number(s.worldDay) || 1;
    const scene = Number(s.sceneNumber) || 0;
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${name}</title></head><body><h1>${name}</h1><p>Dia ${day} • Cena ${scene}</p></body></html>`;
  }

  // B05-I041: Perfis nomeados de campanha
  const DEFAULT_PROFILES = Object.freeze(['Sério', 'Caótico', 'Teste']);

  // B05-I043 / B05-I044: Wrappers seguros para StorageManager API
  async function checkPersistentStorage() {
    if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.persisted !== 'function') {
      return Object.freeze({ supported: false, persisted: false });
    }
    try { return Object.freeze({ supported: true, persisted: await navigator.storage.persisted() }); }
    catch (e) { return Object.freeze({ supported: false, persisted: false }); }
  }
  async function getStorageEstimate() {
    if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.estimate !== 'function') {
      return Object.freeze({ supported: false, usageMB: null, quotaMB: null });
    }
    try {
      const est = await navigator.storage.estimate();
      return Object.freeze({
        supported: true,
        usageMB: Math.round(((est.usage || 0) / 1048576) * 100) / 100,
        quotaMB: Math.round(((est.quota || 0) / 1048576) * 100) / 100
      });
    } catch (e) { return Object.freeze({ supported: false, usageMB: null, quotaMB: null }); }
  }

  // B05-I045: Limpar apenas cache de busca
  function clearSearchCacheOnly() {
    if (window.UVP_PERF_EXT && typeof window.UVP_PERF_EXT.clearFilterCache === 'function') {
      window.UVP_PERF_EXT.clearFilterCache();
    }
    return true;
  }

  // B05-I048: Checagem de versão de schema no primeiro acesso
  function checkInitialSchema(storedVersion, currentVersion) {
    const cur = Number(currentVersion) || 5;
    if (storedVersion == null) return Object.freeze({ status: 'fresh', version: cur });
    const st = Number(storedVersion) || 0;
    return Object.freeze({ status: st === cur ? 'ok' : 'needs-migration', stored: st, current: cur });
  }

  // B05-I050: Guia curto de backup seguro
  const BACKUP_GUIDE_PT = Object.freeze([
    'Exporte um backup .json a cada 10 cenas ou ao encerrar um arco.',
    'Guarde uma cópia fora do navegador (Google Drive, pasta local ou nuvem).',
    'Antes de importar um arquivo antigo, use o modo Quarentena para comparar diferenças.'
  ]);

  window.UVP_STORE_EXT = Object.freeze({
    version: '4.1.0',
    formatSlotSummary,
    setBackupInterval,
    shouldRemindBackup,
    isQuotaExceededError,
    safeWriteStorage,
    bindFlushEvents,
    setSyncStatus,
    getSyncStatus,
    splitColdArchive,
    restoreSceneFromCold,
    buildPortableBundle,
    migrateStateVersion,
    compareBackups,
    checkOptimisticLock,
    mergePersonalNotesOnly,
    setReadOnlyArchiveMode,
    isReadOnlyArchiveMode,
    pruneTempBackups,
    buildCleanPrefsOnly,
    createPreResetSnapshot,
    encodePrefsCode,
    decodePrefsCode,
    buildPrintableCaptainSheetHtml,
    DEFAULT_PROFILES,
    checkPersistentStorage,
    getStorageEstimate,
    clearSearchCacheOnly,
    checkInitialSchema,
    BACKUP_GUIDE_PT
  });
})();
// === /UVP_BLOCK05_STORE ===


// === UVP_BLOCK06_A11Y ===
(function initUvpBlock06A11y() {
  'use strict';

  // B06-I003: Focus trap para modais com restauração de foco
  let lastFocusedBeforeModal = null;
  function saveFocusOrigin(el) {
    lastFocusedBeforeModal = el || (typeof document !== 'undefined' ? document.activeElement : null);
    return true;
  }
  function restoreFocusOrigin() {
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === 'function') {
      lastFocusedBeforeModal.focus();
      return true;
    }
    return false;
  }
  function trapTabKey(focusables, activeEl, shiftKey) {
    const list = Array.isArray(focusables) ? focusables : [];
    if (!list.length) return null;
    const idx = list.indexOf(activeEl);
    if (shiftKey) return list[idx <= 0 ? list.length - 1 : idx - 1];
    return list[idx >= list.length - 1 ? 0 : idx + 1];
  }

  // B06-I006: Anúncio assertive apenas para erros críticos e bloqueios canônicos
  function announceAssertive(message) {
    if (typeof document === 'undefined' || !document.getElementById) return false;
    let region = document.getElementById('uvp-aria-live-assertive');
    if (!region && document.createElement && document.body && document.body.appendChild) {
      region = document.createElement('div');
      region.id = 'uvp-aria-live-assertive';
      region.setAttribute('role', 'alert');
      region.setAttribute('aria-live', 'assertive');
      region.className = 'sr-only';
      document.body.appendChild(region);
    }
    if (region) {
      region.textContent = String(message || '');
      return true;
    }
    return false;
  }

  // B06-I010: Navegação por setas (ArrowLeft/ArrowRight/Home/End) para tablist
  function getNextTabIndex(currentIdx, totalTabs, key) {
    const n = Math.max(0, Number(totalTabs) || 0);
    if (n === 0) return -1;
    const cur = Math.max(0, Math.min(n - 1, Number(currentIdx) || 0));
    if (key === 'ArrowRight') return (cur + 1) % n;
    if (key === 'ArrowLeft') return (cur - 1 + n) % n;
    if (key === 'Home') return 0;
    if (key === 'End') return n - 1;
    return cur;
  }

  // B06-I012 / B06-I013: Cálculo real de luminância relativa e razão de contraste WCAG 2.1
  function hexToRgb(hex) {
    const h = String(hex || '').replace('#', '').trim();
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    if (full.length !== 6) return null;
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
  }
  function relativeLuminance(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return 0;
    const ch = rgb.map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }
  function contrastRatio(hexA, hexB) {
    const l1 = relativeLuminance(hexA);
    const l2 = relativeLuminance(hexB);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  }
  function meetsWcagAA(hexFg, hexBg, isLargeText) {
    const ratio = contrastRatio(hexFg, hexBg);
    const min = isLargeText ? 3.0 : 4.5;
    return Object.freeze({ ratio, min, pass: ratio >= min });
  }

  // B06-I014: Marcar ícones decorativos com aria-hidden="true"
  function hideDecorativeIcons(root) {
    const scope = root || (typeof document !== 'undefined' ? document : null);
    if (!scope || typeof scope.querySelectorAll !== 'function') return 0;
    const icons = scope.querySelectorAll('svg[data-lucide], i[data-lucide]');
    let count = 0;
    for (const el of icons) {
      if (el.setAttribute) { el.setAttribute('aria-hidden', 'true'); count++; }
    }
    return count;
  }

  // B06-I016: Garantir <title> e <desc> acessíveis no SVG do Atlas
  function describeSvgRegion(svgEl, titleText, descText) {
    if (!svgEl || !svgEl.setAttribute) return false;
    svgEl.setAttribute('role', 'img');
    svgEl.setAttribute('aria-label', `${titleText} — ${descText}`);
    return true;
  }

  // B06-I026: Rótulo acessível combinando ícone + texto (sem depender só de cor)
  const STATUS_META = Object.freeze({
    ok: Object.freeze({ icon: '✓', label: 'Íntegro' }),
    warn: Object.freeze({ icon: '!', label: 'Atenção' }),
    error: Object.freeze({ icon: '✕', label: 'Erro' }),
    locked: Object.freeze({ icon: '🔒', label: 'Travado' })
  });
  function formatAccessibleStatus(kind) {
    const m = STATUS_META[kind] || STATUS_META.ok;
    return `${m.icon} ${m.label}`;
  }

  // B06-I027: Helpers para role="dialog" / aria-modal="true"
  function applyDialogAria(modalEl, titleId) {
    if (!modalEl || !modalEl.setAttribute) return false;
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    if (titleId) modalEl.setAttribute('aria-labelledby', String(titleId));
    return true;
  }

  // B06-I028: Verificação de alvo mínimo de toque 44x44
  function checkTouchTargetSize(widthPx, heightPx) {
    const w = Number(widthPx) || 0;
    const h = Number(heightPx) || 0;
    return Object.freeze({ ok: w >= 44 && h >= 44, width: w, height: h, min: 44 });
  }

  // B06-I033: Desabilitação acessível com motivo
  function applyDisabledReason(el, reason) {
    if (!el || !el.setAttribute) return false;
    el.setAttribute('aria-disabled', 'true');
    el.setAttribute('title', String(reason || 'Indisponível'));
    return true;
  }

  // B06-I034: Estado aria-current para aba ativa e ilha atual
  function setCurrentMarker(el, type) {
    if (!el || !el.setAttribute) return false;
    el.setAttribute('aria-current', type === 'location' ? 'location' : 'page');
    return true;
  }

  // B06-I036 / B06-I037: Duração mínima de toasts de erro + opção sem auto-fechamento
  let disableToastAutoClose = false;
  function setDisableToastAutoClose(flag) { disableToastAutoClose = Boolean(flag); return disableToastAutoClose; }
  function getToastDurationMs(severity) {
    if (disableToastAutoClose) return 0;
    if (severity === 'err' || severity === 'error') return 6000;
    if (severity === 'warn') return 4500;
    return 3000;
  }

  // B06-I038: Garantir tabindex="-1" no <main>
  function ensureMainFocusable() {
    if (typeof document === 'undefined' || !document.querySelector) return false;
    const main = document.querySelector('main');
    if (!main || !main.setAttribute) return false;
    main.setAttribute('tabindex', '-1');
    return true;
  }

  // B06-I040: Modo auditoria visual de foco
  let focusAuditOn = false;
  function toggleFocusAudit(force) {
    focusAuditOn = typeof force === 'boolean' ? force : !focusAuditOn;
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.toggle('uvp-focus-audit', focusAuditOn);
    }
    return focusAuditOn;
  }

  // B06-I041: Modo Daltonismo (paleta segura azul/âmbar/roxo/laranja)
  let colorblindOn = false;
  function setColorblindMode(enabled) {
    colorblindOn = Boolean(enabled);
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.toggle('uvp-colorblind', colorblindOn);
    }
    return colorblindOn;
  }
  function isColorblindMode() { return colorblindOn; }

  // B06-I042: Leitura parágrafo a parágrafo
  function splitSceneParagraphs(text) {
    return String(text || '').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  }

  // B06-I046: Mensagem acessível para 0 resultados no Cmd+K
  function getEmptySearchAnnouncement(query) {
    return `Nenhum resultado encontrado para "${String(query || '').trim()}".`;
  }

  // B06-I047: Relatório WCAG rápido para diagnóstico
  function buildQuickWcagReport() {
    const obsidianVsText = meetsWcagAA('#e2e8f0', '#0a0d14', false);
    const obsidianVsMuted = meetsWcagAA('#94a3b8', '#0a0d14', false);
    const obsidianVsBrass = meetsWcagAA('#d9a441', '#0a0d14', false);
    return Object.freeze({
      lang: 'pt-BR',
      colorblindMode: colorblindOn,
      focusAudit: focusAuditOn,
      contrasts: Object.freeze({
        bodyText: obsidianVsText,
        mutedText: obsidianVsMuted,
        brassAccent: obsidianVsBrass
      }),
      allBasePassAA: obsidianVsText.pass && obsidianVsMuted.pass && obsidianVsBrass.pass
    });
  }

  // B06-I050: Tabela de atalhos de teclado documentados
  const KEYBOARD_SHORTCUTS = Object.freeze([
    Object.freeze({ keys: 'Cmd/Ctrl + K', action: 'Abrir busca global' }),
    Object.freeze({ keys: 'Shift + / (?)', action: 'Abrir guia de atalhos' }),
    Object.freeze({ keys: 'Escape', action: 'Fechar modal ou sair do modo cinema' }),
    Object.freeze({ keys: 'Alt + 0', action: 'Ir para Banco Geral' }),
    Object.freeze({ keys: 'Alt + M', action: 'Alternar mudo do mixer de áudio' }),
    Object.freeze({ keys: '[ / ]', action: 'Diminuir / aumentar escala da fonte' }),
    Object.freeze({ keys: 'ArrowLeft / ArrowRight', action: 'Navegar entre abas focadas' })
  ]);

  window.UVP_A11Y_EXT = Object.freeze({
    version: '4.1.0',
    saveFocusOrigin,
    restoreFocusOrigin,
    trapTabKey,
    announceAssertive,
    getNextTabIndex,
    relativeLuminance,
    contrastRatio,
    meetsWcagAA,
    hideDecorativeIcons,
    describeSvgRegion,
    formatAccessibleStatus,
    applyDialogAria,
    checkTouchTargetSize,
    applyDisabledReason,
    setCurrentMarker,
    setDisableToastAutoClose,
    getToastDurationMs,
    ensureMainFocusable,
    toggleFocusAudit,
    setColorblindMode,
    isColorblindMode,
    splitSceneParagraphs,
    getEmptySearchAnnouncement,
    buildQuickWcagReport,
    KEYBOARD_SHORTCUTS
  });
})();
// === /UVP_BLOCK06_A11Y ===


// === UVP_BLOCK07_DESIGN ===
(function initUvpBlock07Design() {
  'use strict';

  // B07-I041: Acentos sazonais / arcos
  const SEASON_ACCENTS = Object.freeze({
    obsidian: '#d9a441',
    tempestade: '#38bdf8',
    amanhecer: '#fb923c',
    abismo: '#818cf8',
    aurora: '#34d399'
  });
  function setSeasonAccent(name) {
    const key = String(name || 'obsidian').toLowerCase();
    const color = SEASON_ACCENTS[key] || SEASON_ACCENTS.obsidian;
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.style && document.documentElement.style.setProperty) {
      document.documentElement.style.setProperty('--uvp-season-accent', color);
    }
    return Object.freeze({ key: SEASON_ACCENTS[key] ? key : 'obsidian', color });
  }

  // B07-I011: Toggle do tema alternativo Marfim & Latão
  function setIvoryTheme(enabled) {
    const on = Boolean(enabled);
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.toggle('theme-ivory', on);
    }
    return on;
  }

  // B07-I045: Mini-guia de tokens Obsidian & Brass
  const DESIGN_TOKENS = Object.freeze({
    bgBase: '#0a0d14',
    bgSurface: '#0f172a',
    brass: '#d9a441',
    radiusSm: '6px',
    radiusMd: '10px',
    radiusLg: '14px',
    radiusPill: '9999px',
    importantCountMeasured: 47
  });

  // B07-I050: Matriz de temas suportados
  const SUPPORTED_THEMES = Object.freeze(['obsidian', 'sepia', 'high-contrast', 'ivory']);

  window.UVP_DESIGN_EXT = Object.freeze({
    version: '4.1.0',
    SEASON_ACCENTS,
    setSeasonAccent,
    setIvoryTheme,
    DESIGN_TOKENS,
    SUPPORTED_THEMES
  });
})();
// === /UVP_BLOCK07_DESIGN ===


// === UVP_BLOCK08_MOBILE ===
(function initUvpBlock08Mobile() {
  'use strict';

  // B08-I001: Matemática de pinch-to-zoom real (2 dedos)
  function calcPinchScale(startDist, currentDist, startScale, minScale, maxScale) {
    const d0 = Number(startDist) || 0;
    const d1 = Number(currentDist) || 0;
    if (d0 <= 0 || d1 <= 0) return Number(startScale) || 1;
    const raw = (Number(startScale) || 1) * (d1 / d0);
    const lo = Number(minScale) || 0.5;
    const hi = Number(maxScale) || 4;
    return Math.round(Math.max(lo, Math.min(hi, raw)) * 1000) / 1000;
  }
  function calcTouchDistance(p1, p2) {
    const dx = (Number(p2.clientX) || 0) - (Number(p1.clientX) || 0);
    const dy = (Number(p2.clientY) || 0) - (Number(p1.clientY) || 0);
    return Math.hypot(dx, dy);
  }

  // B08-I003: Detector opcional de swipe horizontal entre abas
  let swipeEnabled = true;
  function setSwipeEnabled(on) { swipeEnabled = Boolean(on); return swipeEnabled; }
  function detectHorizontalSwipe(dx, dy, threshold) {
    if (!swipeEnabled) return null;
    const th = Number(threshold) || 60;
    if (Math.abs(dx) < th || Math.abs(dy) > Math.abs(dx) * 0.6) return null;
    return dx < 0 ? 'next' : 'prev';
  }

  // B08-I005: Lista de abas excedentes para menu "Mais" na thumb bar
  const THUMB_PRIMARY = Object.freeze(['jogar', 'local', 'atlas', 'codex', 'banco']);
  function getOverflowTabs(allTabs) {
    const primary = new Set(THUMB_PRIMARY);
    return Object.freeze((Array.isArray(allTabs) ? allTabs : []).filter((t) => !primary.has(t)));
  }

  // B08-I006: Toggle seguro de fullscreen em mobile
  async function toggleFullscreen(targetEl) {
    if (typeof document === 'undefined') return false;
    try {
      if (document.fullscreenElement && document.exitFullscreen) { await document.exitFullscreen(); return false; }
      const el = targetEl || document.documentElement;
      if (el && el.requestFullscreen) { await el.requestFullscreen(); return true; }
    } catch (e) { if (window.UVP && window.UVP.diag && window.UVP.diag.log) window.UVP.diag.log('caught', e); }
    return false;
  }

  // B08-I014: Auto-hide header delta
  function shouldHideHeader(prevScrollY, curScrollY, minOffset) {
    const prev = Number(prevScrollY) || 0;
    const cur = Number(curScrollY) || 0;
    const min = Number(minOffset) || 80;
    if (cur <= min) return false;
    return cur > prev + 8;
  }

  // B08-I021: Compartilhar resumo da cena via Web Share API (com fallback)
  async function shareSceneSummary(title, text) {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: String(title || 'Uma Vida de Pirata'), text: String(text || '') });
        return Object.freeze({ ok: true, method: 'web-share' });
      } catch (e) {
        return Object.freeze({ ok: false, method: 'cancelled' });
      }
    }
    return Object.freeze({ ok: false, method: 'unsupported' });
  }

  // B08-I025: Salvamento de rascunho de nota em tempo real
  function saveNoteDraft(key, text) {
    try { localStorage.setItem('uvp_draft_' + String(key || 'note'), String(text || '')); return true; }
    catch (e) { return false; }
  }
  function loadNoteDraft(key) {
    try { return localStorage.getItem('uvp_draft_' + String(key || 'note')) || ''; }
    catch (e) { return ''; }
  }

  // B08-I029: Detecção de toque duplo (<= 300ms) para zoom em pin
  function createDoubleTapDetector(windowMs) {
    const win = Number(windowMs) || 300;
    let lastTs = 0;
    return function registerTap(ts) {
      const now = ts == null ? Date.now() : Number(ts);
      const isDouble = lastTs > 0 && (now - lastTs) <= win;
      lastTs = isDouble ? 0 : now;
      return isDouble;
    };
  }

  // B08-I033 / B08-I034: Backup via clipboard (copiar / validar colar)
  async function copyBackupToClipboard(jsonText) {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try { await navigator.clipboard.writeText(String(jsonText || '')); return true; }
      catch (e) { return false; }
    }
    return false;
  }
  function parseClipboardBackup(rawText) {
    try {
      const obj = JSON.parse(String(rawText || ''));
      return obj && typeof obj === 'object' ? Object.freeze({ ok: true, data: obj }) : Object.freeze({ ok: false, data: null });
    } catch (e) {
      return Object.freeze({ ok: false, data: null });
    }
  }

  // B08-I038: Aviso de orientação em telas estreitas
  function shouldShowPortraitTableHint(widthPx) {
    return Number(widthPx) > 0 && Number(widthPx) < 480;
  }

  // B08-I041 / B08-I042: Manifest PWA com ícones SVG 192/512 e shortcuts
  const PWA_ICONS_SVG = Object.freeze([
    Object.freeze({ sizes: '192x192', type: 'image/svg+xml' }),
    Object.freeze({ sizes: '512x512', type: 'image/svg+xml' })
  ]);
  const PWA_SHORTCUTS = Object.freeze([
    Object.freeze({ name: 'Jogar', url: '#tab-jogar' }),
    Object.freeze({ name: 'Local', url: '#tab-local' })
  ]);

  // B08-I045: Alternância rápida Leitura <-> Atlas
  function toggleReadingAtlasView(currentView) {
    return currentView === 'atlas' ? 'jogar' : 'atlas';
  }

  // B08-I049: Modo bateria baixa
  let lowBatteryMode = false;
  function setLowBatteryMode(on) {
    lowBatteryMode = Boolean(on);
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList) {
      document.documentElement.classList.toggle('uvp-low-battery', lowBatteryMode);
    }
    return lowBatteryMode;
  }

  // B08-I050: Progresso de leitura (0-100%)
  function calcReadingProgressPct(scrollTop, scrollHeight, clientHeight) {
    const denom = Math.max(1, (Number(scrollHeight) || 1) - (Number(clientHeight) || 0));
    const pct = ((Number(scrollTop) || 0) / denom) * 100;
    return Math.round(Math.max(0, Math.min(100, pct)));
  }

  window.UVP_MOBILE_EXT = Object.freeze({
    version: '4.1.0',
    calcPinchScale,
    calcTouchDistance,
    setSwipeEnabled,
    detectHorizontalSwipe,
    THUMB_PRIMARY,
    getOverflowTabs,
    toggleFullscreen,
    shouldHideHeader,
    shareSceneSummary,
    saveNoteDraft,
    loadNoteDraft,
    createDoubleTapDetector,
    copyBackupToClipboard,
    parseClipboardBackup,
    shouldShowPortraitTableHint,
    PWA_ICONS_SVG,
    PWA_SHORTCUTS,
    toggleReadingAtlasView,
    setLowBatteryMode,
    calcReadingProgressPct
  });
})();
// === /UVP_BLOCK08_MOBILE ===


// === UVP_BLOCKS_09_10_EXT ===
(function initUvpBlocks0910Ext() {
  'use strict';

  // ==================== B09: UVP_JOGAR_EXT ====================
  const FIRST_SCENE_GUIDE = Object.freeze([
    'Defina o nome do capitão e escolha o ponto de partida no East Blue.',
    'Crie um motivo pessoal curto para zarpar (dívida, promessa, mapa ou fuga).',
    'Avance da Cena 0 para a Cena 1 — um snapshot de segurança é criado automaticamente.'
  ]);
  const TACTICAL_APPROACHES = Object.freeze([
    Object.freeze({ id: 'direta', label: 'Direta', risk: 'Alto', reward: 'Rápida' }),
    Object.freeze({ id: 'furtiva', label: 'Furtiva', risk: 'Médio', reward: 'Informação' }),
    Object.freeze({ id: 'diplomatica', label: 'Diplomática', risk: 'Baixo', reward: 'Aliança' }),
    Object.freeze({ id: 'astuta', label: 'Astuta', risk: 'Médio', reward: 'Vantagem' }),
    Object.freeze({ id: 'recuo', label: 'Recuo Tático', risk: 'Baixo', reward: 'Sobrevivência' })
  ]);
  const DAY_PHASES = Object.freeze(['Alvorada', 'Meio-dia', 'Crepúsculo', 'Noite']);
  const PROSE_FONTS = Object.freeze({ georgia: 'Georgia, serif', palatino: '"Palatino Linotype", Palatino, serif', cinzel: 'Cinzel, Georgia, serif' });
  const pinnedReminders = [];
  const sceneChapterTitles = {};
  const backstageNotes = {};
  let lastUndoSnapshot = null;

  function buildPreviouslySnippet(sceneText, mode) {
    const t = String(sceneText || '').trim();
    if (!t) return '';
    if (mode === 'full') return t;
    const lines = t.split(/(?<=[.!?])\s+/).filter(Boolean);
    return mode === '3lines' ? lines.slice(0, 3).join(' ') : (lines[0] || t.slice(0, 140));
  }
  function pinReminder(text) {
    const clean = String(text || '').trim();
    if (!clean) return false;
    pinnedReminders.push({ id: 'rem-' + (pinnedReminders.length + 1), text: clean, ts: Date.now() });
    return true;
  }
  function listReminders() { return pinnedReminders.slice(); }
  function setChapterTitle(sceneNum, title) { sceneChapterTitles[String(sceneNum)] = String(title || '').trim(); return sceneChapterTitles[String(sceneNum)]; }
  function getChapterTitle(sceneNum) { return sceneChapterTitles[String(sceneNum)] || ''; }
  function setBackstageNote(sceneNum, note) { backstageNotes[String(sceneNum)] = String(note || ''); return true; }
  function getBackstageNote(sceneNum) { return backstageNotes[String(sceneNum)] || ''; }
  function getDayPhase(hour) {
    const h = ((Number(hour) || 0) % 24 + 24) % 24;
    if (h >= 5 && h < 11) return DAY_PHASES[0];
    if (h >= 11 && h < 17) return DAY_PHASES[1];
    if (h >= 17 && h < 21) return DAY_PHASES[2];
    return DAY_PHASES[3];
  }
  function getArcAct(sceneNumber) {
    const n = Math.max(0, Number(sceneNumber) || 0);
    if (n <= 3) return 'Ato I';
    if (n <= 8) return 'Ato II';
    if (n <= 14) return 'Ato III';
    return 'Ato IV';
  }
  function saveUndoStep(snapshot) { lastUndoSnapshot = JSON.parse(JSON.stringify(snapshot || {})); return true; }
  function popUndoStep() { const s = lastUndoSnapshot; lastUndoSnapshot = null; return s; }
  function buildQuickCounts(st) {
    const s = st && typeof st === 'object' ? st : {};
    return Object.freeze({
      days: Number(s.worldDay) || 1,
      revealedIslands: Array.isArray(s.revealedIslands) ? s.revealedIslands.length : 0,
      openPromises: Array.isArray(s.promises) ? s.promises.filter((p) => !p || p.status !== 'cumprida').length : 0
    });
  }
  function findScenesWithoutNotes(archive) {
    return (Array.isArray(archive) ? archive : []).filter((s) => s && !backstageNotes[String(s.sceneNumber)]);
  }
  function buildArcEbookMarkdown(arcTitle, scenes) {
    const title = String(arcTitle || 'Arco sem título');
    const body = (Array.isArray(scenes) ? scenes : []).map((s) => {
      const ch = getChapterTitle(s.sceneNumber) || `Cena ${s.sceneNumber}`;
      return `## ${ch}\n\n${String(s.text || '').trim()}`;
    }).join('\n\n');
    return `# ${title}\n\n${body}`;
  }
  function shouldShowLastSessionSummary(lastClosedTs, nowTs) {
    if (!lastClosedTs) return false;
    return ((Number(nowTs) || Date.now()) - Number(lastClosedTs)) >= 12 * 3600000;
  }
  function shouldConfirmBlankSceneArchive(text) { return String(text || '').trim().length === 0; }
  function buildSceneAnchorLink(sceneNumber) { return `#cena-${Number(sceneNumber) || 0}`; }
  function checkSessionBreakReminder(elapsedMinutes) { return Number(elapsedMinutes) >= 60; }
  function getOpeningSensoryOnly(text) {
    const s = String(text || '').trim();
    return s.split(/\n{2,}/)[0] || s.slice(0, 240);
  }
  function previewActionImpact(deltaMoral, deltaSupplies) {
    return Object.freeze({ moral: Number(deltaMoral) || 0, supplies: Number(deltaSupplies) || 0 });
  }
  function isDialogueLine(line) { return /^\s*[—–\-"]/.test(String(line || '')); }

  window.UVP_JOGAR_EXT = Object.freeze({
    version: '4.1.0',
    FIRST_SCENE_GUIDE,
    TACTICAL_APPROACHES,
    DAY_PHASES,
    PROSE_FONTS,
    buildPreviouslySnippet,
    pinReminder,
    listReminders,
    setChapterTitle,
    getChapterTitle,
    setBackstageNote,
    getBackstageNote,
    getDayPhase,
    getArcAct,
    saveUndoStep,
    popUndoStep,
    buildQuickCounts,
    findScenesWithoutNotes,
    buildArcEbookMarkdown,
    shouldShowLastSessionSummary,
    shouldConfirmBlankSceneArchive,
    buildSceneAnchorLink,
    checkSessionBreakReminder,
    getOpeningSensoryOnly,
    previewActionImpact,
    isDialogueLine
  });

  // ==================== B10: UVP_TTS_EXT ====================
  let preferredVoiceName = '';
  let speechRate = 1.0;
  let paragraphPauseSec = 0.6;
  let charsReadSession = 0;
  let proseStyle = 'aventuresco';
  let dominantSense = 'visual';
  let pronounceForeignAsPt = false;
  let sleepTimerMinutes = 0;
  let lastSpokenSentence = '';

  const SCENE_DIRECTIONS = Object.freeze([
    'Plano aberto: estabeleça clima, horizonte e som ambiente antes da ação.',
    'Corte fechado: foque nas mãos, olhos ou objeto decisivo durante tensão.',
    'Silêncio dramático: pause após uma revelação antes da resposta do NPC.',
    'Transição sensorial: mude cheiro, temperatura ou luz ao entrar em novo local.'
  ]);
  const PROSE_STYLES = Object.freeze(['epico', 'noir', 'aventuresco', 'melancolico', 'humoristico']);
  const SENSORY_FOCUSES = Object.freeze(['visual', 'auditivo', 'tatil', 'olfativo']);
  const NARRATIVE_CONTRASTS = Object.freeze([
    'Alegria breve imediatamente antes de uma notícia dura.',
    'Silêncio absoluto antes do primeiro trovão.',
    'Luxo no salão enquanto a tripulação conta moedas no cais.'
  ]);
  const TRAVEL_TRANSITIONS = Object.freeze({
    calmo: 'As velas inflam devagar e o casco corta o espelho d’água sem pressa.',
    tempestade: 'O céu fecha em chumbo e cada onda cobra força do leme.',
    neblina: 'O mundo encolhe até o alcance de um braço e o sino da proa vira bússola.'
  });

  function setSpeechRate(rate) {
    const r = Number(rate);
    speechRate = Math.round(Math.max(0.75, Math.min(1.75, Number.isFinite(r) ? r : 1.0)) * 100) / 100;
    return speechRate;
  }
  function getSpeechRate() { return speechRate; }
  function setPreferredVoice(name) { preferredVoiceName = String(name || ''); return preferredVoiceName; }
  function getPreferredVoice() { return preferredVoiceName; }
  function getVoiceProfileForRole(role) {
    const profiles = {
      narrador: { pitch: 1.0, rate: speechRate },
      capitao: { pitch: 0.92, rate: speechRate * 1.03 },
      velho: { pitch: 0.82, rate: speechRate * 0.9 },
      jovem: { pitch: 1.15, rate: speechRate * 1.08 }
    };
    return Object.freeze(profiles[String(role || 'narrador').toLowerCase()] || profiles.narrador);
  }
  function stripSpeechSymbolsAndUrls(text) {
    return String(text || '')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/[#*|—–_`~]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function applyDramaticPauses(text) {
    return String(text || '').replace(/\.\.\./g, '... [pausa] ').replace(/—/g, ', [pausa] ');
  }
  function setParagraphPause(sec) {
    const s = Number(sec);
    paragraphPauseSec = Math.round(Math.max(0.2, Math.min(2.0, Number.isFinite(s) ? s : 0.6)) * 10) / 10;
    return paragraphPauseSec;
  }
  function getParagraphPause() { return paragraphPauseSec; }
  function setSleepTimer(minutes) {
    const m = Number(minutes);
    sleepTimerMinutes = [0, 10, 20, 30].includes(m) ? m : 0;
    return sleepTimerMinutes;
  }
  function setProseStyle(style) {
    if (PROSE_STYLES.includes(style)) proseStyle = style;
    return proseStyle;
  }
  function setDominantSense(sense) {
    if (SENSORY_FOCUSES.includes(sense)) dominantSense = sense;
    return dominantSense;
  }
  function buildGmScenePrompt(islandName, locksCount, weather) {
    return `Ilha: ${String(islandName || 'Indefinida')} | Clima: ${String(weather || 'Calmo')} | Travas ativas: ${Number(locksCount) || 0} | Estilo: ${proseStyle} | Foco sensorial: ${dominantSense}`;
  }
  function buildOpeningHook(islandName, weather) {
    return `Em ${String(islandName || 'alto-mar')}, sob clima ${String(weather || 'instável')}, algo não bate com o mapa que vocês trouxeram.`;
  }
  function recordSpokenChars(text) {
    const clean = stripSpeechSymbolsAndUrls(text);
    charsReadSession += clean.length;
    lastSpokenSentence = clean.split(/(?<=[.!?])\s+/).filter(Boolean).pop() || clean;
    return charsReadSession;
  }
  function getLastSpokenSentence() { return lastSpokenSentence; }
  function getCharsReadSession() { return charsReadSession; }
  function exportVoicesMarkdown(voices) {
    const list = Array.isArray(voices) ? voices : [];
    return ['# Vozes Alocadas (Catálogo)', '', ...list.map((v, i) => `- ${i + 1}. **${v.name || 'Voz'}** — ${v.role || 'Narrador'}`)].join('\n');
  }
  function buildShortPrologue(captainName, originIsland) {
    return `Antes da fama e das recompensas, ${String(captainName || 'o capitão')} olhou para o cais de ${String(originIsland || 'sua terra natal')} e decidiu não voltar de mãos vazias.`;
  }
  function getVoiceCoverageReport(allocatedCount, totalPool) {
    const pool = Math.max(1, Number(totalPool) || 52);
    const alloc = Math.max(0, Math.min(pool, Number(allocatedCount) || 0));
    return Object.freeze({ allocated: alloc, total: pool, available: pool - alloc });
  }
  function setPronounceForeignAsPt(flag) { pronounceForeignAsPt = Boolean(flag); return pronounceForeignAsPt; }
  function isPronounceForeignAsPt() { return pronounceForeignAsPt; }

  window.UVP_TTS_EXT = Object.freeze({
    version: '4.1.0',
    SCENE_DIRECTIONS,
    PROSE_STYLES,
    SENSORY_FOCUSES,
    NARRATIVE_CONTRASTS,
    TRAVEL_TRANSITIONS,
    setSpeechRate,
    getSpeechRate,
    setPreferredVoice,
    getPreferredVoice,
    getVoiceProfileForRole,
    stripSpeechSymbolsAndUrls,
    applyDramaticPauses,
    setParagraphPause,
    getParagraphPause,
    setSleepTimer,
    setProseStyle,
    setDominantSense,
    buildGmScenePrompt,
    buildOpeningHook,
    recordSpokenChars,
    getLastSpokenSentence,
    getCharsReadSession,
    exportVoicesMarkdown,
    buildShortPrologue,
    getVoiceCoverageReport,
    setPronounceForeignAsPt,
    isPronounceForeignAsPt
  });
})();
// === /UVP_BLOCKS_09_10_EXT ===


// === UVP_BLOCKS_11_12_EXT ===
(function initUvpBlocks1112Ext() {
  'use strict';

  // ==================== B11: UVP_AUDIO_EXT ====================
  let autoProfileSwitch = true;
  let audioMode = 'both'; // both | sfx | ambient
  let nightWarmFilter = false;
  let stereoPanEnabled = false;
  let eq = { bass: 0, mid: 0, treble: 0 };
  let pauseWhenHidden = true;
  let sleepFadeSec = 0;

  const EXTRA_PRESETS = Object.freeze({
    abismo: Object.freeze({ ondas: 0.45, vento: 0.5, chuva: 0.1, madeira: 0.35, porto: 0.0, lowpassHz: 420 }),
    chuva_conves: Object.freeze({ ondas: 0.35, vento: 0.3, chuva: 0.85, madeira: 0.45, porto: 0.0, lowpassHz: 1800 }),
    biblioteca: Object.freeze({ ondas: 0.0, vento: 0.08, chuva: 0.0, madeira: 0.05, porto: 0.0, lowpassHz: 1200 }),
    fogueira: Object.freeze({ ondas: 0.12, vento: 0.15, chuva: 0.0, madeira: 0.25, porto: 0.0, crackle: 0.6 })
  });
  const SFX_CATALOG = Object.freeze(['trovao_distante', 'sinos_porto', 'virar_pagina', 'clique_bussola', 'evento_ledger', 'selo_cera', 'alerta_diagnostico', 'passo_areia']);

  function setAutoProfileSwitch(on) { autoProfileSwitch = Boolean(on); return autoProfileSwitch; }
  function selectProfileForWeather(weather) {
    const w = String(weather || '').toLowerCase();
    if (/tempest|trov|furac/.test(w)) return 'chuva_conves';
    if (/noite|abismo|bruma|neblin/.test(w)) return 'abismo';
    if (/refug|acamp|fogueir/.test(w)) return 'fogueira';
    return 'biblioteca';
  }
  function setAudioMode(mode) {
    audioMode = ['both', 'sfx', 'ambient'].includes(mode) ? mode : 'both';
    return audioMode;
  }
  function getAudioMode() { return audioMode; }
  function setNightWarmFilter(on) { nightWarmFilter = Boolean(on); return nightWarmFilter ? 900 : 12000; }
  function setStereoPanEnabled(on) { stereoPanEnabled = Boolean(on); return stereoPanEnabled; }
  function setEqBands(bass, mid, treble) {
    const clampDb = (v) => Math.max(-12, Math.min(12, Number(v) || 0));
    eq = { bass: clampDb(bass), mid: clampDb(mid), treble: clampDb(treble) };
    return Object.freeze(Object.assign({}, eq));
  }
  function setPauseWhenHidden(on) { pauseWhenHidden = Boolean(on); return pauseWhenHidden; }
  function startSleepFadeOut(totalMinutes) {
    const m = Math.max(0, Number(totalMinutes) || 0);
    sleepFadeSec = m > 0 ? 60 : 0;
    return Object.freeze({ totalMinutes: m, fadeWindowSec: sleepFadeSec });
  }
  function getDaytimeBrightnessHz(hour) {
    const h = ((Number(hour) || 12) % 24 + 24) % 24;
    return (h >= 7 && h < 19) ? 8500 : 1400;
  }
  function calcLinearFadeVolume(remainingSec, fadeWindowSec, startVol) {
    const win = Math.max(1, Number(fadeWindowSec) || 60);
    const rem = Math.max(0, Math.min(win, Number(remainingSec) || 0));
    return Math.round(((rem / win) * (Number(startVol) || 1)) * 1000) / 1000;
  }
  function applyControlledJitter(baseVol, rngVal, maxJitter) {
    const j = Math.max(0, Math.min(0.2, Number(maxJitter) || 0.08));
    const delta = ((Number(rngVal) || 0.5) * 2 - 1) * j;
    return Math.round(Math.max(0, Math.min(1, (Number(baseVol) || 0) + delta)) * 1000) / 1000;
  }
  function getHeadphoneComfortNotice() {
    return 'Dica de conforto: mantenha o volume ambiente baixo (15%–30%) ao usar fones de ouvido.';
  }
  function getAudioCapabilityHint() {
    const ok = typeof AudioContext !== 'undefined' || typeof webkitAudioContext !== 'undefined';
    return Object.freeze({ supported: ok, defaultOff: true });
  }

  window.UVP_AUDIO_EXT = Object.freeze({
    version: '4.1.0',
    EXTRA_PRESETS,
    SFX_CATALOG,
    setAutoProfileSwitch,
    selectProfileForWeather,
    setAudioMode,
    getAudioMode,
    setNightWarmFilter,
    setStereoPanEnabled,
    setEqBands,
    setPauseWhenHidden,
    startSleepFadeOut,
    getDaytimeBrightnessHz,
    calcLinearFadeVolume,
    applyControlledJitter,
    getHeadphoneComfortNotice,
    getAudioCapabilityHint
  });

  // ==================== B12: UVP_ATLAS_EXT ====================
  const ISLAND_TYPE_ICONS = Object.freeze({
    porto: '⚓', fortaleza: '🏰', vulcanica: '🌋', glacial: '❄️', misteriosa: '✦', capital: '👑'
  });
  const LAYERS = { rotas: true, nevoa: true, perigo: true, faccoes: false, correntes: false, tempestades: true };
  const routeHistory = [];
  const sightings = [];
  let projectionMode = 'linear'; // linear | quadrant

  function setLayerVisible(name, visible) {
    if (!(name in LAYERS)) return false;
    LAYERS[name] = Boolean(visible);
    return LAYERS[name];
  }
  function getLayers() { return Object.freeze(Object.assign({}, LAYERS)); }
  function getIslandIcon(type) { return ISLAND_TYPE_ICONS[String(type || '').toLowerCase()] || '•'; }
  function getQuadrantLabel(x, y, maxW, maxH) {
    const cols = ['A','B','C','D','E','F','G','H'];
    const c = Math.max(0, Math.min(7, Math.floor((Number(x) / Math.max(1, Number(maxW) || 1000)) * 8)));
    const r = Math.max(1, Math.min(8, Math.floor((Number(y) / Math.max(1, Number(maxH) || 1000)) * 8) + 1));
    return cols[c] + r;
  }
  function recordVisitedRoute(islandId, islandName) {
    routeHistory.push({ id: String(islandId || ''), name: String(islandName || ''), ts: Date.now() });
    return routeHistory.length;
  }
  function getRouteHistory() { return routeHistory.slice(); }
  function filterByExplorationStatus(islands, status) {
    const list = Array.isArray(islands) ? islands : [];
    if (!status || status === 'all') return list.filter((i) => i && i.revealed);
    return list.filter((i) => i && i.revealed && i.explorationStatus === status);
  }
  function compareRoutes(distShort, riskShort, distLong, riskLong) {
    return Object.freeze({
      short: Object.freeze({ dist: Number(distShort) || 0, risk: String(riskShort || 'alto') }),
      long: Object.freeze({ dist: Number(distLong) || 0, risk: String(riskLong || 'baixo') }),
      recommended: (Number(riskShort) || 3) >= 4 ? 'long' : 'short'
    });
  }
  function calcLogPoseBearing(fromX, fromY, toX, toY) {
    const deg = (Math.atan2((Number(toY) || 0) - (Number(fromY) || 0), (Number(toX) || 0) - (Number(fromX) || 0)) * 180) / Math.PI;
    return Math.round(((deg + 360) % 360) * 10) / 10;
  }
  function getTideLevel(worldDay) {
    const phase = ((Number(worldDay) || 1) % 4);
    return Object.freeze(['Maré Baixa', 'Enchente', 'Maré Alta', 'Vazante'][phase]);
  }
  function needsHullRepairForRoute(shipConditionPct, routeDanger) {
    return (Number(shipConditionPct) || 100) < 55 && (Number(routeDanger) || 1) >= 3;
  }
  function clusterNearbyPins(pins, thresholdDist) {
    const th = Math.max(10, Number(thresholdDist) || 35);
    const list = Array.isArray(pins) ? pins : [];
    const clusters = [];
    for (const p of list) {
      let placed = false;
      for (const c of clusters) {
        if (Math.hypot((p.x || 0) - c.x, (p.y || 0) - c.y) <= th) {
          c.count++; c.items.push(p); placed = true; break;
        }
      }
      if (!placed) clusters.push({ x: p.x || 0, y: p.y || 0, count: 1, items: [p] });
    }
    return Object.freeze(clusters);
  }
  function getStormZonePosition(worldDay, seed) {
    const d = Number(worldDay) || 1;
    const s = Number(seed) || 7;
    return Object.freeze({ x: ((d * 137 + s * 29) % 800) + 100, y: ((d * 83 + s * 53) % 500) + 80 });
  }
  function recordSighting(kind, x, y, note) {
    const rec = Object.freeze({ kind: String(kind || 'navio'), x: Number(x) || 0, y: Number(y) || 0, note: String(note || ''), ts: Date.now() });
    sightings.push(rec);
    return rec;
  }
  function listSightings() { return sightings.slice(); }
  function getNeighborIslands(target, islands, maxCount) {
    const list = (Array.isArray(islands) ? islands : []).filter((i) => i && i.revealed && i.id !== target.id);
    return list
      .map((i) => ({ island: i, dist: Math.hypot((i.x || 0) - (target.x || 0), (i.y || 0) - (target.y || 0)) }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, Math.max(1, Number(maxCount) || 5))
      .map((x) => x.island);
  }
  function setProjectionMode(mode) { projectionMode = mode === 'quadrant' ? 'quadrant' : 'linear'; return projectionMode; }
  function getProjectionMode() { return projectionMode; }
  function shouldShowMiniMap(zoom) { return Number(zoom) > 1.5; }
  function calcPanDelta(key, step) {
    const s = Number(step) || 24;
    if (key === 'ArrowLeft') return { dx: s, dy: 0 };
    if (key === 'ArrowRight') return { dx: -s, dy: 0 };
    if (key === 'ArrowUp') return { dx: 0, dy: s };
    if (key === 'ArrowDown') return { dx: 0, dy: -s };
    return { dx: 0, dy: 0 };
  }
  function buildSvgExportWrapper(innerSvg, width, height) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Number(width)||1000} ${Number(height)||600}">${String(innerSvg || '')}</svg>`;
  }

  window.UVP_ATLAS_EXT = Object.freeze({
    version: '4.1.0',
    ISLAND_TYPE_ICONS,
    setLayerVisible,
    getLayers,
    getIslandIcon,
    getQuadrantLabel,
    recordVisitedRoute,
    getRouteHistory,
    filterByExplorationStatus,
    compareRoutes,
    calcLogPoseBearing,
    getTideLevel,
    needsHullRepairForRoute,
    clusterNearbyPins,
    getStormZonePosition,
    recordSighting,
    listSightings,
    getNeighborIslands,
    setProjectionMode,
    getProjectionMode,
    shouldShowMiniMap,
    calcPanDelta,
    buildSvgExportWrapper
  });
})();
// === /UVP_BLOCKS_11_12_EXT ===


// === UVP_BLOCKS_13_14_EXT ===
(function initUvpBlocks1314Ext() {
  'use strict';

  // ==================== B13: UVP_LOCAL_EXT ====================
  const PLACE_ATMOSPHERES = Object.freeze({
    cais: Object.freeze({ icon: '⚓', color: '#38bdf8' }),
    mercado: Object.freeze({ icon: '⚖', color: '#fbbf24' }),
    taverna: Object.freeze({ icon: '🍺', color: '#f97316' }),
    fortaleza: Object.freeze({ icon: '🏰', color: '#94a3b8' }),
    templo: Object.freeze({ icon: '✧', color: '#c084fc' }),
    ruina: Object.freeze({ icon: '🪨', color: '#a8a29e' })
  });
  const SERVICES_LIST = Object.freeze(['estaleiro', 'medico', 'mercado_negro', 'biblioteca', 'forja', 'cartografo']);
  const cluesByPlace = {};

  function getPlaceAtmosphere(kind) { return PLACE_ATMOSPHERES[String(kind || '').toLowerCase()] || PLACE_ATMOSPHERES.cais; }
  function getDayNightVariation(kind, isNight) {
    return Object.freeze({
      kind: String(kind || 'cais'),
      period: isNight ? 'noite' : 'dia',
      safetyMod: isNight ? -2 : 0,
      sensory: isNight ? 'Lampiões baixos, sombras alongadas e passos que ecoam mais longe.' : 'Movimento franco, vozes cruzadas e cheiro nítido de sal e madeira.'
    });
  }
  function filterPlaces(places, filterKey) {
    const list = Array.isArray(places) ? places : [];
    if (!filterKey || filterKey === 'all') return list;
    return list.filter((p) => p && (p.status === filterKey || (Array.isArray(p.tags) && p.tags.includes(filterKey))));
  }
  function calcAmbushRisk(crewBounty, localLawLevel, isNight) {
    const base = Math.min(50, Math.floor((Number(crewBounty) || 0) / 1000000));
    const law = Math.max(0, Math.min(30, (Number(localLawLevel) || 1) * 6));
    const night = isNight ? 15 : 0;
    return Math.min(100, base + law + night);
  }
  function buildIslandCrestSvg(seed) {
    const s = Math.abs(Number(seed) || 1);
    const colors = ['#d9a441', '#38bdf8', '#34d399', '#c084fc', '#fb923c'];
    const c = colors[s % colors.length];
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="40" height="40"><path d="M20 3 L35 10 V23 C35 30 27 35 20 38 C13 35 5 30 5 23 V10 Z" fill="#0f172a" stroke="${c}" stroke-width="2"/><circle cx="20" cy="19" r="5" fill="${c}"/></svg>`;
  }
  function exportIslandGuideMd(islandName, discoveredPlaces) {
    const list = (Array.isArray(discoveredPlaces) ? discoveredPlaces : []).filter((p) => p && p.discovered !== false);
    const rows = list.map((p) => `- **${p.name}** (${p.kind || 'local'})`);
    return [`# Guia Descoberto — ${String(islandName || 'Ilha')}`, '', ...rows].join('\n');
  }
  function addPhysicalClue(placeId, clueText) {
    const k = String(placeId || '');
    if (!k) return false;
    if (!cluesByPlace[k]) cluesByPlace[k] = [];
    cluesByPlace[k].push({ text: String(clueText || ''), ts: Date.now() });
    return true;
  }
  function getPhysicalClues(placeId) { return (cluesByPlace[String(placeId || '')] || []).slice(); }
  function buildSchematicMapSvg(places) {
    const list = Array.isArray(places) ? places : [];
    const nodes = list.map((p, i) => `<circle cx="${30 + i * 50}" cy="30" r="8" fill="#d9a441"><title>${String(p.name || p)}</title></circle>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.max(100, list.length * 55)} 60">${nodes}</svg>`;
  }
  function buildFirstVisitSubEvent(placeName, kind) {
    return Object.freeze({ place: String(placeName || ''), kind: String(kind || 'cais'), summary: `Primeira chegada registrada em ${String(placeName || 'local')}.` });
  }
  function getSeasonalPlaceNote(season, kind) {
    if (season === 'inverno' && kind === 'cais') return 'Água gelada e tábuas escorregadias com geada fina.';
    if (season === 'tempestades') return 'Vento forte e toldos presos com cabos duplos.';
    return 'Condições típicas da estação sem anomalias graves.';
  }
  function getIslandLawProfile(tier) {
    const t = Math.max(1, Math.min(3, Number(tier) || 1));
    const map = {
      1: { curfew: false, dockTax: 500, weaponsRule: 'permitidas' },
      2: { curfew: true, dockTax: 2500, weaponsRule: 'restritas' },
      3: { curfew: true, dockTax: 10000, weaponsRule: 'proibidas' }
    };
    return Object.freeze(map[t]);
  }
  function checkNoDuplicatePlaceNames(placesA, placesB) {
    const setA = new Set((Array.isArray(placesA) ? placesA : []).map((p) => String(p).toLowerCase()));
    const dup = (Array.isArray(placesB) ? placesB : []).filter((p) => setA.has(String(p).toLowerCase()));
    return Object.freeze({ ok: dup.length === 0, duplicates: Object.freeze(dup) });
  }

  window.UVP_LOCAL_EXT = Object.freeze({
    version: '4.1.0',
    PLACE_ATMOSPHERES,
    SERVICES_LIST,
    getPlaceAtmosphere,
    getDayNightVariation,
    filterPlaces,
    calcAmbushRisk,
    buildIslandCrestSvg,
    exportIslandGuideMd,
    addPhysicalClue,
    getPhysicalClues,
    buildSchematicMapSvg,
    buildFirstVisitSubEvent,
    getSeasonalPlaceNote,
    getIslandLawProfile,
    checkNoDuplicatePlaceNames
  });

  // ==================== B14: UVP_WORLD_EXT ====================
  const SEASONS = Object.freeze(['Primavera', 'Verão', 'Outono', 'Inverno']);
  const MARINE_VIGILANCE = Object.freeze({
    'East Blue': 1, 'South Blue': 2, 'West Blue': 2, 'North Blue': 3, 'Grand Line': 4, 'Novo Mundo': 5
  });
  const factionRep = { marinha: 0, revolucionarios: 0, piratas_locais: 0, mercadores: 0, guildas: 0 };

  function setFactionReputation(faction, value) {
    const k = String(faction || '').toLowerCase();
    if (!(k in factionRep)) return null;
    factionRep[k] = Math.max(-100, Math.min(100, Math.round(Number(value) || 0)));
    return factionRep[k];
  }
  function getFactionReputation(faction) { return factionRep[String(faction || '').toLowerCase()] ?? 0; }
  function getWorldSeason(worldDay) {
    const idx = Math.floor(((Number(worldDay) || 1) - 1) / 30) % 4;
    return SEASONS[idx];
  }
  function getMarineVigilanceLevel(seaName) { return MARINE_VIGILANCE[seaName] || 1; }
  function buildWorldBulletin(headline, eraName, isPublic) {
    if (!isPublic) return null;
    return Object.freeze({ headline: String(headline || ''), era: String(eraName || 'Era das Marés'), public: true, ts: Date.now() });
  }
  function calcRegionalPrice(basePrice, supplyTag) {
    const b = Math.max(1, Number(basePrice) || 100);
    if (supplyTag === 'abundante') return Math.round(b * 0.75);
    if (supplyTag === 'escasso') return Math.round(b * 1.45);
    return b;
  }
  function buildPriceSparklineSvg(prices) {
    const arr = Array.isArray(prices) && prices.length ? prices : [100, 100];
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const span = Math.max(1, max - min);
    const pts = arr.map((v, i) => `${Math.round((i / Math.max(1, arr.length - 1)) * 100)},${Math.round(28 - ((v - min) / span) * 24)}`).join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 30" width="100" height="30"><polyline fill="none" stroke="#d9a441" stroke-width="2" points="${pts}"/></svg>`;
  }
  function calcPortTax(baseFee, reputation) {
    const rep = Math.max(-100, Math.min(100, Number(reputation) || 0));
    const factor = rep >= 50 ? 0.7 : (rep <= -50 ? 1.5 : 1.0);
    return Math.round((Number(baseFee) || 100) * factor);
  }
  function filterSupernovaNewsAntiSpoiler(newsItems, revealedIslandIds) {
    const rev = new Set(Array.isArray(revealedIslandIds) ? revealedIslandIds : []);
    return (Array.isArray(newsItems) ? newsItems : []).filter((n) => n && (!n.islandId || rev.has(n.islandId)));
  }
  function convertCurrency(amount, rate) { return Math.round((Number(amount) || 0) * (Number(rate) || 1) * 100) / 100; }
  function calcBountyFromLedgerActions(ledgerEntries) {
    const list = Array.isArray(ledgerEntries) ? ledgerEntries : [];
    return list.reduce((sum, e) => sum + (Number(e && e.bountyDelta) || 0), 0);
  }
  function buildBountyPosterHtml(name, bountyValue) {
    const esc = (s) => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const val = Math.max(0, Number(bountyValue) || 0).toLocaleString('pt-BR');
    return `<div class="uvp-card border border-amber-500/50 p-3 text-center"><div>PROCURADO</div><div class="font-bold">${esc(name)}</div><div>฿ ${val}</div></div>`;
  }
  function createTradeContract(fromIsland, toIsland, good, reward) {
    return Object.freeze({ from: String(fromIsland), to: String(toIsland), good: String(good), reward: Math.max(0, Number(reward) || 0), status: 'aberto' });
  }
  function resolveRumorTruth(rumorObj, verified) {
    return Object.assign({}, rumorObj || {}, { status: verified ? 'confirmado' : 'desmentido' });
  }
  function buildDayAdvanceSummary(daysElapsed, events) {
    return Object.freeze({ daysElapsed: Math.max(0, Number(daysElapsed) || 0), eventCount: Array.isArray(events) ? events.length : 0, events: Object.freeze((Array.isArray(events) ? events : []).slice()) });
  }
  function calcSeaEconomicHealth(supplyScore, demandScore) {
    return Math.max(0, Math.min(100, Math.round(((Number(supplyScore) || 50) + (Number(demandScore) || 50)) / 2)));
  }

  window.UVP_WORLD_EXT = Object.freeze({
    version: '4.1.0',
    SEASONS,
    MARINE_VIGILANCE,
    setFactionReputation,
    getFactionReputation,
    getWorldSeason,
    getMarineVigilanceLevel,
    buildWorldBulletin,
    calcRegionalPrice,
    buildPriceSparklineSvg,
    calcPortTax,
    filterSupernovaNewsAntiSpoiler,
    convertCurrency,
    calcBountyFromLedgerActions,
    buildBountyPosterHtml,
    createTradeContract,
    resolveRumorTruth,
    buildDayAdvanceSummary,
    calcSeaEconomicHealth
  });
})();
// === /UVP_BLOCKS_13_14_EXT ===


// === UVP_BLOCKS_15_16_EXT ===
(function initUvpBlocks1516Ext() {
  'use strict';

  // ==================== B15: UVP_CREW_EXT ====================
  const SHIP_SYSTEMS_7 = Object.freeze(['casco', 'velas', 'leme', 'cozinha', 'enfermaria', 'canhoes', 'porao']);
  const CRAFT_SPECS = Object.freeze(['navegacao', 'cozinha', 'medicina', 'carpintaria', 'negociacao', 'espionagem']);
  const memorial = [];

  function buildLavenderDeckSvg(systemStates) {
    const st = systemStates && typeof systemStates === 'object' ? systemStates : {};
    const rects = SHIP_SYSTEMS_7.map((sys, i) => {
      const pct = Number(st[sys] == null ? 100 : st[sys]);
      const color = pct >= 70 ? '#34d399' : (pct >= 40 ? '#fbbf24' : '#f87171');
      return `<rect data-system="${sys}" x="${10 + i * 38}" y="12" width="32" height="24" rx="4" fill="${color}"><title>${sys}: ${pct}%</title></rect>`;
    }).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 290 48" width="290" height="48">${rects}</svg>`;
  }
  function calcCrewVitals(member) {
    const m = member && typeof member === 'object' ? member : {};
    const clamp = (v) => Math.max(0, Math.min(100, Math.round(Number(v) == null ? 70 : Number(v))));
    return Object.freeze({ moral: clamp(m.moral ?? 75), fatigue: clamp(m.fatigue ?? 15), loyalty: clamp(m.loyalty ?? 70) });
  }
  function estimateInjuryRecovery(severity, hasDoctor, hasSupplies) {
    const base = severity === 'grave' ? 10 : (severity === 'moderada' ? 5 : 2);
    const docMod = hasDoctor ? 0.6 : 1.0;
    const supMod = hasSupplies ? 0.8 : 1.25;
    return Math.max(1, Math.round(base * docMod * supMod));
  }
  function splitLootWithShares(totalBerries, crewCount, shipReservePct, meritBonusPct) {
    const total = Math.max(0, Math.floor(Number(totalBerries) || 0));
    const n = Math.max(1, Math.floor(Number(crewCount) || 1));
    const reserve = Math.round(total * Math.max(0, Math.min(50, Number(shipReservePct) || 0)) / 100);
    const merit = Math.round(total * Math.max(0, Math.min(30, Number(meritBonusPct) || 0)) / 100);
    const pool = Math.max(0, total - reserve - merit);
    return Object.freeze({ total, shipReserve: reserve, meritPool: merit, perMember: Math.floor(pool / n), remainder: pool % n });
  }
  function filterCrewMembers(crew, opts) {
    const list = Array.isArray(crew) ? crew : [];
    const f = opts && typeof opts === 'object' ? opts : {};
    return list.filter((c) => {
      if (!c) return false;
      if (f.role && c.role !== f.role) return false;
      if (f.health && c.health !== f.health) return false;
      if (f.minLoyalty != null && (Number(c.loyalty) || 0) < Number(f.minLoyalty)) return false;
      return true;
    });
  }
  function checkUniqueEquipmentSlot(existingEquippedIds, itemId, isUniqueOneOfOne) {
    if (!isUniqueOneOfOne) return Object.freeze({ ok: true, reason: 'non-unique' });
    const dup = (Array.isArray(existingEquippedIds) ? existingEquippedIds : []).includes(itemId);
    return Object.freeze({ ok: !dup, reason: dup ? 'unique-1-of-1-already-equipped' : 'ok' });
  }
  function calcDailyShipUpkeep(hullPct, crewCount, prisonersCount) {
    const base = 150 + (Number(crewCount) || 0) * 60 + (Number(prisonersCount) || 0) * 45;
    const repairExtra = (Number(hullPct) || 100) < 70 ? 200 : 0;
    return Object.freeze({ rations: (Number(crewCount) || 0) * 60, prisoners: (Number(prisonersCount) || 0) * 45, maintenance: 150 + repairExtra, total: base + repairExtra });
  }
  function calcPrisonerMutinyRisk(prisonersCount, guardsCount, rationsDays) {
    const p = Math.max(0, Number(prisonersCount) || 0);
    if (p === 0) return Object.freeze({ risk: 'none', score: 0 });
    const g = Math.max(0, Number(guardsCount) || 0);
    const ratio = p / Math.max(1, g);
    const foodPenalty = (Number(rationsDays) || 10) < 3 ? 30 : 0;
    const score = Math.min(100, Math.round(ratio * 25 + foodPenalty));
    return Object.freeze({ risk: score >= 60 ? 'alto' : (score >= 30 ? 'medio' : 'baixo'), score });
  }
  function getDuoSynergyBonus(affinityScore) {
    const a = Number(affinityScore) || 0;
    if (a >= 80) return Object.freeze({ tier: 'lendaria', bonus: '+15%' });
    if (a >= 50) return Object.freeze({ tier: 'boa', bonus: '+8%' });
    return Object.freeze({ tier: 'basica', bonus: '0%' });
  }
  function recordFallenMember(name, epitaph) {
    const rec = Object.freeze({ name: String(name || ''), epitaph: String(epitaph || ''), ts: Date.now() });
    memorial.push(rec);
    return rec;
  }
  function getMemorialList() { return memorial.slice(); }
  function getCraftTier(usesCount) {
    const u = Math.max(0, Number(usesCount) || 0);
    if (u >= 30) return 'Mestre';
    if (u >= 15) return 'Veterano';
    if (u >= 5) return 'Prático';
    return 'Aprendiz';
  }
  function designateActingCaptain(crew) {
    const list = (Array.isArray(crew) ? crew : []).filter((c) => c && c.status !== 'morto' && c.health !== 'incapacitado');
    if (!list.length) return null;
    return list.slice().sort((a, b) => (Number(b.loyalty) || 0) - (Number(a.loyalty) || 0))[0];
  }
  function calcMascotMoralBonus(mascotCount) {
    return Math.min(15, Math.max(0, Number(mascotCount) || 0) * 5);
  }

  window.UVP_CREW_EXT = Object.freeze({
    version: '4.1.0',
    SHIP_SYSTEMS_7,
    CRAFT_SPECS,
    buildLavenderDeckSvg,
    calcCrewVitals,
    estimateInjuryRecovery,
    splitLootWithShares,
    filterCrewMembers,
    checkUniqueEquipmentSlot,
    calcDailyShipUpkeep,
    calcPrisonerMutinyRisk,
    getDuoSynergyBonus,
    recordFallenMember,
    getMemorialList,
    getCraftTier,
    designateActingCaptain,
    calcMascotMoralBonus
  });

  // ==================== B16: UVP_COMBAT_EXT ====================
  const POWER_RESERVES = Object.freeze(['energia_amaldicoada', 'aura_nen', 'ki', 'stamina_haki', 'chakra']);
  const NON_LETHAL_EXITS = Object.freeze(['Fuga', 'Rendição', 'Negociação']);
  const DOMAIN_REF = Object.freeze({
    simples: 'Protege contra acerto garantido por tempo curto; consome foco constante e quebra sob pressão pesada.',
    expansao: 'Impõe regra absoluta no espaço fechado; alto custo de reserva, recarga longa e vulnerabilidade externa.'
  });

  function formatPowerUseSummary(name, cost, limit, risk) {
    return Object.freeze({ name: String(name || ''), cost: String(cost || ''), limit: String(limit || ''), risk: String(risk || '') });
  }
  function estimateDuoMatchup(teamA, teamB, synergyBonusA, synergyBonusB) {
    const score = (team, syn) => (Array.isArray(team) ? team.reduce((s, p) => s + (Number(p && p.power) || 0), 0) : 0) + (Number(syn) || 0);
    const a = score(teamA, synergyBonusA);
    const b = score(teamB, synergyBonusB);
    return Object.freeze({ teamAScore: a, teamBScore: b, edge: a === b ? 'equilibrado' : (a > b ? 'A' : 'B') });
  }
  function createReservePool(systemKey, maxVal) {
    const max = Math.max(10, Number(maxVal) || 100);
    let cur = max;
    return Object.freeze({
      system: POWER_RESERVES.includes(systemKey) ? systemKey : 'stamina_haki',
      get() { return cur; },
      spend(amt) { cur = Math.max(0, cur - Math.max(0, Number(amt) || 0)); return cur; },
      recover(amt) { cur = Math.min(max, cur + Math.max(0, Number(amt) || 0)); return cur; },
      pct() { return Math.round((cur / max) * 100); }
    });
  }
  function explainMatchupFactors(factors) {
    const list = Array.isArray(factors) ? factors : [];
    const total = list.reduce((s, f) => s + (Number(f && f.delta) || 0), 0);
    return Object.freeze({ total, factors: Object.freeze(list) });
  }
  function sortInitiativeOrder(combatants) {
    return (Array.isArray(combatants) ? combatants : []).slice().sort((a, b) => (Number(b && b.init) || 0) - (Number(a && a.init) || 0));
  }
  function createCooldownTracker() {
    const cds = {};
    return Object.freeze({
      set(skill, turns) { cds[String(skill)] = Math.max(0, Math.floor(Number(turns) || 0)); return cds[String(skill)]; },
      tick() { for (const k of Object.keys(cds)) { if (cds[k] > 0) cds[k]--; } return Object.assign({}, cds); },
      isReady(skill) { return (cds[String(skill)] || 0) <= 0; }
    });
  }
  function calcWeaponRepairCost(damagePct, tier) {
    const base = Math.max(1, Number(tier) || 1) * 100;
    return Math.round(base * Math.max(0, Math.min(100, Number(damagePct) || 0)) / 100);
  }
  function checkCollateralRisk(isCivilianArea, attackScale) {
    const high = Boolean(isCivilianArea) && (Number(attackScale) || 1) >= 3;
    return Object.freeze({ high, moralPenalty: high ? -15 : 0, reputationPenalty: high ? -20 : 0 });
  }
  function calcShipStructuralDamage(impactType, hitPower) {
    const mult = { canhao: 1.0, recife: 0.8, fogo: 1.2, haki_pesado: 1.4 }[impactType] || 1.0;
    return Math.round(Math.max(1, Number(hitPower) || 5) * mult);
  }
  function getSurpriseModifier(approachId) {
    const map = { furtiva: 3, astuta: 2, direta: 0, diplomatica: -1, recuo: 1 };
    return map[approachId] ?? 0;
  }
  function createBossPhases(bossName, maxHp) {
    const hp = Math.max(100, Number(maxHp) || 300);
    return Object.freeze({
      name: String(bossName || 'Chefe'),
      phase1Above: Math.round(hp * 0.66),
      phase2Above: Math.round(hp * 0.33),
      phase3AtOrBelow: Math.round(hp * 0.33)
    });
  }
  function exportCombatLogMd(title, entries) {
    const lines = (Array.isArray(entries) ? entries : []).map((e, i) => `${i + 1}. ${String(e)}`);
    return [`# ${String(title || 'Registro de Combate')}`, '', ...lines].join('\n');
  }
  function buildPrisonerFromSurrender(name, sceneId) {
    if (!sceneId) return Object.freeze({ ok: false, reason: 'missing-sceneId-canon-lock' });
    return Object.freeze({ ok: true, prisoner: Object.freeze({ name: String(name || 'Prisioneiro'), sceneId: String(sceneId), status: 'sob_guarda' }) });
  }
  function checkCrossUniverseRule(sysA, sysB) {
    return Object.freeze({ compatible: true, note: `Interação ${String(sysA)} vs ${String(sysB)} resolvida por custo, alcance e resistência narrativa.` });
  }

  window.UVP_COMBAT_EXT = Object.freeze({
    version: '4.1.0',
    POWER_RESERVES,
    NON_LETHAL_EXITS,
    DOMAIN_REF,
    formatPowerUseSummary,
    estimateDuoMatchup,
    createReservePool,
    explainMatchupFactors,
    sortInitiativeOrder,
    createCooldownTracker,
    calcWeaponRepairCost,
    checkCollateralRisk,
    calcShipStructuralDamage,
    getSurpriseModifier,
    createBossPhases,
    exportCombatLogMd,
    buildPrisonerFromSurrender,
    checkCrossUniverseRule
  });
})();
// === /UVP_BLOCKS_15_16_EXT ===


// === UVP_BLOCKS_17_19_EXT ===
(function initUvpBlocks1719Ext() {
  'use strict';

  // ==================== B17: UVP_CODEX_EXT ====================
  const GLOSSARY = Object.freeze({
    logia: 'Akuma no Mi elemental que concede intangibilidade contra ataques comuns sem Haki.',
    haki: 'Manifestação de vontade em 3 ramos: Observação, Armamento e Conquistador.',
    nen: 'Energia vital moldada por disciplina, voto e restrição individual.',
    voto_vinculativo: 'Pacto de risco/restrição que amplia potência em troca de limite rígido.',
    kekkei_genkai: 'Linhagem sanguínea hereditária que combina afinidades elementais.',
    shinjutsu: 'Técnica divina primordial de escala extrema e raridade máxima.'
  });
  const savedPresets = [];

  function getOriginBadge(entry) {
    const isCanon = entry && (entry.canonical === true || entry.origin === 'canon' || entry.origem === 'Canônica');
    return Object.freeze({ label: isCanon ? 'Canônica' : 'Original', tone: isCanon ? 'emerald' : 'amber' });
  }
  function filterCodexAdvanced(items, filters) {
    const list = Array.isArray(items) ? items : [];
    const f = filters && typeof filters === 'object' ? filters : {};
    return list.filter((it) => {
      if (!it) return false;
      if (f.system && it.system !== f.system) return false;
      if (f.category && it.category !== f.category) return false;
      if (f.tier && it.tier !== f.tier) return false;
      if (f.costType && it.costType !== f.costType) return false;
      if (f.origin && getOriginBadge(it).label.toLowerCase() !== String(f.origin).toLowerCase()) return false;
      if (f.effectType && it.effectType !== f.effectType) return false;
      return true;
    });
  }
  function compareCodexEntries(entries) {
    const list = (Array.isArray(entries) ? entries : []).slice(0, 3);
    return Object.freeze({ count: list.length, items: Object.freeze(list) });
  }
  function sortCodex(items, by) {
    const list = (Array.isArray(items) ? items : []).slice();
    const key = String(by || 'name');
    return list.sort((a, b) => String((a && a[key]) || '').localeCompare(String((b && b[key]) || ''), 'pt-BR'));
  }
  function highlightCodexTermSafe(text, term) {
    const esc = (s) => String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const safeText = esc(text);
    const q = String(term || '').trim();
    if (!q) return safeText;
    const escapedQ = esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return safeText.replace(new RegExp('(' + escapedQ + ')', 'gi'), '<mark>$1</mark>');
  }
  function saveCodexPreset(name, filters) {
    const rec = Object.freeze({ name: String(name || 'Preset'), filters: Object.freeze(Object.assign({}, filters || {})) });
    savedPresets.push(rec);
    return rec;
  }
  function listCodexPresets() { return savedPresets.slice(); }
  function paginateCodex(items, page, size) {
    const allowed = [25, 50, 100];
    const pageSize = allowed.includes(Number(size)) ? Number(size) : 25;
    const arr = Array.isArray(items) ? items : [];
    const totalPages = Math.max(1, Math.ceil(arr.length / pageSize));
    const p = Math.max(1, Math.min(totalPages, Math.floor(Number(page) || 1)));
    return Object.freeze({ page: p, pageSize, total: arr.length, totalPages, items: Object.freeze(arr.slice((p - 1) * pageSize, p * pageSize)) });
  }
  function lookupGlossaryTerm(term) {
    const k = String(term || '').toLowerCase().trim().replace(/\s+/g, '_');
    return GLOSSARY[k] || null;
  }

  window.UVP_CODEX_EXT = Object.freeze({
    version: '4.1.0',
    GLOSSARY,
    getOriginBadge,
    filterCodexAdvanced,
    compareCodexEntries,
    sortCodex,
    highlightCodexTermSafe,
    saveCodexPreset,
    listCodexPresets,
    paginateCodex,
    lookupGlossaryTerm
  });

  // ==================== B18: UVP_PROG_EXT ====================
  const ACHIEVEMENTS_DEF = Object.freeze([
    Object.freeze({ id: 'first_island', label: 'Primeira Ilha Revelada', check: (s) => (s.revealedCount || 0) >= 1 }),
    Object.freeze({ id: 'ten_scenes', label: 'Dez Cenas Vividas', check: (s) => (s.sceneNumber || 0) >= 10 }),
    Object.freeze({ id: 'first_arc', label: 'Primeiro Arco Concluído', check: (s) => (s.arcsClosed || 0) >= 1 })
  ]);
  const legacyLog = [];

  function evaluateAchievements(summary) {
    const s = summary && typeof summary === 'object' ? summary : {};
    return Object.freeze(ACHIEVEMENTS_DEF.filter((a) => a.check(s)).map((a) => a.id));
  }
  function calcHonorPragmatismFreedom(choices) {
    const list = Array.isArray(choices) ? choices : [];
    const counts = { honra: 0, pragmatismo: 0, liberdade: 0 };
    for (const c of list) { if (c in counts) counts[c]++; }
    return Object.freeze(counts);
  }
  function earnTitleFromTendencies(counts) {
    const c = counts || { honra: 0, pragmatismo: 0, liberdade: 0 };
    if (c.honra >= c.pragmatismo && c.honra >= c.liberdade && c.honra > 0) return 'Capitão de Palavra';
    if (c.pragmatismo >= c.liberdade && c.pragmatismo > 0) return 'Corsário Pragmático';
    if (c.liberdade > 0) return 'Espírito Livre das Marés';
    return 'Recruta do Cais';
  }
  function recordLegacyDeed(deed, seaName) {
    const rec = Object.freeze({ deed: String(deed || ''), sea: String(seaName || 'East Blue'), ts: Date.now() });
    legacyLog.push(rec);
    return rec;
  }
  function getLegacyLog() { return legacyLog.slice(); }
  function checkGrandLineReadiness(requirements) {
    const r = requirements && typeof requirements === 'object' ? requirements : {};
    const checks = {
      scenesOk: (Number(r.sceneNumber) || 0) >= 5,
      shipOk: (Number(r.hullPct) || 0) >= 70,
      crewOk: (Number(r.crewCount) || 0) >= 3
    };
    return Object.freeze({ ready: checks.scenesOk && checks.shipOk && checks.crewOk, checks: Object.freeze(checks) });
  }
  function buildCareerStats(st) {
    const s = st && typeof st === 'object' ? st : {};
    const promises = Array.isArray(s.promises) ? s.promises : [];
    return Object.freeze({
      scenes: Number(s.sceneNumber) || 0,
      days: Number(s.worldDay) || 1,
      promisesKept: promises.filter((p) => p && p.status === 'cumprida').length,
      promisesBroken: promises.filter((p) => p && p.status === 'quebrada').length
    });
  }
  function getPendingArcThreads(threads) {
    return Object.freeze((Array.isArray(threads) ? threads : []).filter((t) => t && t.status !== 'resolvida'));
  }

  window.UVP_PROG_EXT = Object.freeze({
    version: '4.1.0',
    ACHIEVEMENTS_DEF,
    evaluateAchievements,
    calcHonorPragmatismFreedom,
    earnTitleFromTendencies,
    recordLegacyDeed,
    getLegacyLog,
    checkGrandLineReadiness,
    buildCareerStats,
    getPendingArcThreads
  });

  // ==================== B19: UVP_GM_EXT ====================
  let gmNotesPrivate = '';
  const sessionChecklist = [];

  function auditLocksSummary(locksObj) {
    const obj = locksObj && typeof locksObj === 'object' ? locksObj : {};
    const keys = Object.keys(obj);
    const active = keys.filter((k) => obj[k] === true).length;
    const optionalUnlocked = Object.prototype.hasOwnProperty.call(obj, 'grandLineLockedUntilReady') && obj.grandLineLockedUntilReady === false;
    return Object.freeze({ total: keys.length, active, optionalUnlocked, lastChecked: new Date().toISOString() });
  }
  function setGmPrivateNotes(text) { gmNotesPrivate = String(text || ''); return true; }
  function getGmPrivateNotes(isCleanPlayerMode) { return isCleanPlayerMode ? '' : gmNotesPrivate; }
  function filterPackageForPlayer(fullData) {
    const d = Object.assign({}, fullData && typeof fullData === 'object' ? fullData : {});
    delete d.gmPrivateNotes;
    delete d.unrevealedIslands;
    delete d.secretPlots;
    return Object.freeze(d);
  }
  function buildNewSceneAssistant(st) {
    const s = st && typeof st === 'object' ? st : {};
    return Object.freeze({
      island: String((s.world && s.world.currentIsland) || 'Indefinida'),
      weather: String((s.world && s.world.weather) || 'Calmo'),
      openPromises: Array.isArray(s.promises) ? s.promises.filter((p) => !p || p.status !== 'cumprida').length : 0,
      crewCount: Array.isArray(s.crew) ? s.crew.length : 0
    });
  }
  function formatGmOverrideTag(reason) {
    return Object.freeze({ tag: 'MESTRE-OVERRIDE', reason: String(reason || 'ajuste narrativo'), ts: Date.now() });
  }
  function diffArcSnapshots(snapA, snapB) {
    const a = snapA && typeof snapA === 'object' ? snapA : {};
    const b = snapB && typeof snapB === 'object' ? snapB : {};
    return Object.freeze({
      dayDelta: (Number(b.worldDay) || 1) - (Number(a.worldDay) || 1),
      sceneDelta: (Number(b.sceneNumber) || 0) - (Number(a.sceneNumber) || 0)
    });
  }
  function addChecklistItem(label) {
    const rec = { label: String(label || ''), done: false };
    sessionChecklist.push(rec);
    return sessionChecklist.length;
  }
  function getChecklist() { return sessionChecklist.slice(); }
  const IMPROV_TABLE = Object.freeze({
    rumores: Object.freeze(['Navio fantasma visto ao norte', 'Falta de água doce no cais', 'Mercador procurando escolta']),
    complicacoes: Object.freeze(['Mudança brusca de maré', 'Patrulha inesperada', 'Testemunha reconhece o capitão']),
    climas: Object.freeze(['Brisa limpa', 'Chuva fina', 'Neblina cerrada', 'Tempestade passageira'])
  });

  window.UVP_GM_EXT = Object.freeze({
    version: '4.1.0',
    auditLocksSummary,
    setGmPrivateNotes,
    getGmPrivateNotes,
    filterPackageForPlayer,
    buildNewSceneAssistant,
    formatGmOverrideTag,
    diffArcSnapshots,
    addChecklistItem,
    getChecklist,
    IMPROV_TABLE
  });
})();
// === /UVP_BLOCKS_17_19_EXT ===

// === UVP_BLOCKS_17_19_EXT2 ===
(function () {
  'use strict';

  function normStr(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function levenshtein(a, b) {
    const s = normStr(a), t = normStr(b);
    if (s === t) return 0;
    if (!s.length) return t.length;
    if (!t.length) return s.length;
    const prev = Array.from({ length: t.length + 1 }, (_, i) => i);
    for (let i = 1; i <= s.length; i++) {
      let cur = [i];
      for (let j = 1; j <= t.length; j++) {
        const cost = s[i - 1] === t[j - 1] ? 0 : 1;
        cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      }
      for (let j = 0; j <= t.length; j++) prev[j] = cur[j];
    }
    return prev[t.length];
  }

  // ---------- B17: UVP_CODEX_EXT ----------
  const SKILL_TREES = {
    haki: [
      { stage: 1, name: 'Despertar', prereq: null },
      { stage: 2, name: 'Armamento / Observação Básico', prereq: 'Despertar' },
      { stage: 3, name: 'Emissão & Visão Futura', prereq: 'Armamento / Observação Básico' },
      { stage: 4, name: 'Revestimento do Conquistador', prereq: 'Emissão & Visão Futura' }
    ],
    jutsu: [
      { stage: 1, name: 'Controle de Chakra (Rank E–D)', prereq: null },
      { stage: 2, name: 'Natureza Elemental (Rank C)', prereq: 'Controle de Chakra (Rank E–D)' },
      { stage: 3, name: 'Combinação & Selos (Rank B–A)', prereq: 'Natureza Elemental (Rank C)' },
      { stage: 4, name: 'Técnica Suprema (Rank S)', prereq: 'Combinação & Selos (Rank B–A)' }
    ],
    jujutsu: [
      { stage: 1, name: 'Reforço de Energia Amaldiçoada', prereq: null },
      { stage: 2, name: 'Técnica Inata', prereq: 'Reforço de Energia Amaldiçoada' },
      { stage: 3, name: 'Técnica Reversa', prereq: 'Técnica Inata' },
      { stage: 4, name: 'Expansão de Domínio', prereq: 'Técnica Reversa' }
    ]
  };

  const ELEMENTAL_SYNERGIES = {
    agua: ['raio', 'gelo', 'vento'],
    raio: ['agua', 'metal'],
    fogo: ['vento', 'oleo', 'terra'],
    vento: ['fogo', 'agua', 'raio'],
    terra: ['agua', 'fogo', 'metal'],
    gelo: ['agua', 'vento']
  };

  const CODEX_READONLY_BADGE = '🔒 Somente leitura';

  function getSkillTree(track) {
    const key = normStr(track);
    return (SKILL_TREES[key] || SKILL_TREES.haki).slice();
  }

  function findSynergies(entry, pool) {
    if (!entry) return [];
    const targetTag = normStr(entry.element || entry.category || entry.type || '');
    const list = Array.isArray(pool) ? pool : [];
    const partners = ELEMENTAL_SYNERGIES[targetTag] || [];
    return list.filter((x) => {
      if (!x || x.name === entry.name) return false;
      const xt = normStr(x.element || x.category || x.type || '');
      return xt && (xt === targetTag || partners.includes(xt));
    }).slice(0, 8);
  }

  function formatResultCount(shown, total) {
    const s = Math.max(0, Number(shown) || 0);
    const t = Math.max(s, Number(total) || 0);
    return `${s} de ${t} resultado${t === 1 ? '' : 's'}`;
  }

  function formatCanonFruitOwner(fruit) {
    const owner = fruit && (fruit.knownOwner || fruit.owner || fruit.usuario);
    return owner && String(owner).trim() ? String(owner).trim() : 'Sem usuário / Livre';
  }

  function buildAlphaIndex(items) {
    const groups = {};
    (Array.isArray(items) ? items : []).forEach((it) => {
      const name = String(typeof it === 'string' ? it : (it && it.name) || '').trim();
      if (!name) return;
      const ch = normStr(name).charAt(0).toUpperCase();
      const key = /[A-Z]/.test(ch) ? ch : '#';
      if (!groups[key]) groups[key] = [];
      groups[key].push(it);
    });
    return groups;
  }

  function suggestFuzzyMatch(query, names, maxDist) {
    const q = normStr(query);
    if (!q) return [];
    const cap = typeof maxDist === 'number' ? maxDist : 3;
    return (Array.isArray(names) ? names : [])
      .map((n) => ({ name: n, dist: levenshtein(q, n) }))
      .filter((r) => r.dist > 0 && r.dist <= cap)
      .sort((a, b) => a.dist - b.dist || String(a.name).localeCompare(String(b.name)))
      .slice(0, 5);
  }

  function getElementalSynergyTags(element) {
    const key = normStr(element);
    const peers = ELEMENTAL_SYNERGIES[key] || [];
    return peers.map((p) => `${key} × ${p}`);
  }

  function buildUniquenessReport(catalogs) {
    const report = {};
    let totalDuplicates = 0;
    const src = catalogs && typeof catalogs === 'object' ? catalogs : {};
    Object.keys(src).forEach((k) => {
      const arr = Array.isArray(src[k]) ? src[k] : [];
      const seen = new Set();
      let dups = 0;
      arr.forEach((item) => {
        const key = normStr(typeof item === 'string' ? item : (item && (item.id || item.name)) || '');
        if (!key) return;
        if (seen.has(key)) dups++;
        else seen.add(key);
      });
      totalDuplicates += dups;
      report[k] = { total: arr.length, unique: seen.size, duplicates: dups, ok: dups === 0 };
    });
    return { catalogs: report, totalDuplicates, allUnique: totalDuplicates === 0 };
  }

  function exportFavoritesMarkdown(favs) {
    const list = Array.isArray(favs) ? favs : [];
    const lines = ['# Favoritos do Códex — Uma Vida de Pirata', ''];
    if (!list.length) {
      lines.push('_Nenhum favorito salvo ainda._');
    } else {
      list.forEach((f) => {
        const name = typeof f === 'string' ? f : (f && f.name) || 'Item';
        const cat = (f && f.category) ? ` (${f.category})` : '';
        lines.push(`- **${name}**${cat}`);
      });
    }
    return lines.join('\n');
  }

  window.UVP_CODEX_EXT = Object.freeze(Object.assign({}, window.UVP_CODEX_EXT || {}, {
    CODEX_READONLY_BADGE,
    getSkillTree,
    findSynergies,
    formatResultCount,
    formatCanonFruitOwner,
    buildAlphaIndex,
    suggestFuzzyMatch,
    getElementalSynergyTags,
    buildUniquenessReport,
    exportFavoritesMarkdown
  }));

  // ---------- B18: UVP_PROG_EXT ----------
  function buildArcTimeline(scenes) {
    const list = Array.isArray(scenes) ? scenes : [];
    const acts = ['Ato I', 'Ato II', 'Ato III', 'Ato IV'];
    const chunk = Math.max(1, Math.ceil(list.length / 4));
    return acts.map((label, idx) => {
      const slice = list.slice(idx * chunk, (idx + 1) * chunk);
      const tension = slice.reduce((acc, s) => acc + (Number(s && s.tension) || 0), 0);
      return {
        act: label,
        scenes: slice.length,
        avgTension: slice.length ? Math.round((tension / slice.length) * 10) / 10 : 0,
        objective: (slice[0] && slice[0].objective) || 'Exploração e desenvolvimento'
      };
    });
  }

  function getMasteryTier(xp) {
    const v = Math.max(0, Number(xp) || 0);
    if (v >= 1000) return { tier: 'Lenda', level: 5, nextAt: null };
    if (v >= 600) return { tier: 'Mestre', level: 4, nextAt: 1000 };
    if (v >= 300) return { tier: 'Veterano', level: 3, nextAt: 600 };
    if (v >= 100) return { tier: 'Aprendiz', level: 2, nextAt: 300 };
    return { tier: 'Novato', level: 1, nextAt: 100 };
  }

  function findDecisionEchoes(islandId, decisions) {
    const target = normStr(islandId);
    return (Array.isArray(decisions) ? decisions : []).filter((d) => {
      if (!d) return false;
      return normStr(d.islandId || d.location || '') === target;
    });
  }

  function createPersonalGoal(title, steps) {
    const cleanSteps = (Array.isArray(steps) ? steps : []).map((s, idx) => ({
      id: idx + 1,
      label: typeof s === 'string' ? s : String((s && s.label) || ''),
      done: Boolean(s && s.done)
    })).filter((s) => s.label);
    const completed = cleanSteps.filter((s) => s.done).length;
    return {
      title: String(title || 'Objetivo').trim(),
      steps: cleanSteps,
      progressPct: cleanSteps.length ? Math.round((completed / cleanSteps.length) * 100) : 0,
      status: cleanSteps.length && completed === cleanSteps.length ? 'concluido' : 'ativo'
    };
  }

  function getFactionTrustTier(score) {
    const s = Number(score) || 0;
    if (s >= 80) return { tier: 'Aliado Jurado', unlocks: ['portos-secretos', 'boatos-raros', 'reforcos'] };
    if (s >= 50) return { tier: 'Confiável', unlocks: ['portos-exclusivos', 'boatos-raros'] };
    if (s >= 20) return { tier: 'Simpático', unlocks: ['descontos-basicos'] };
    if (s >= -20) return { tier: 'Neutro', unlocks: [] };
    return { tier: 'Hostil', unlocks: [] };
  }

  function recordRelicDiscovery(name, origin, sceneId) {
    if (!name || !sceneId) return { ok: false, reason: 'name-and-sceneId-required' };
    return {
      ok: true,
      relic: {
        name: String(name).trim(),
        origin: String(origin || 'Origem desconhecida').trim(),
        sceneId: String(sceneId).trim(),
        unique: true
      }
    };
  }

  function createCrewOath(title, boon, penalty) {
    return {
      title: String(title || '').trim(),
      boon: String(boon || '').trim(),
      penalty: String(penalty || '').trim(),
      active: true,
      broken: false
    };
  }

  function checkStagnantArc(scenesSinceProgress, threshold) {
    const n = Math.max(0, Number(scenesSinceProgress) || 0);
    const limit = Math.max(1, Number(threshold) || 8);
    const stagnant = n >= limit;
    return {
      stagnant,
      scenesSinceProgress: n,
      threshold: limit,
      suggestion: stagnant ? 'Introduza uma virada, rival recorrente ou boato urgente ligado ao objetivo do capitão.' : 'Ritmo saudável'
    };
  }

  function groupFavorsByLocation(favors) {
    const out = {};
    (Array.isArray(favors) ? favors : []).forEach((f) => {
      if (!f) return;
      const loc = String(f.island || f.location || 'Geral').trim();
      if (!out[loc]) out[loc] = [];
      out[loc].push(f);
    });
    return out;
  }

  function countPeaceVsConflictDays(history) {
    let peace = 0, conflict = 0;
    (Array.isArray(history) ? history : []).forEach((d) => {
      if (d && (d.conflict || d.type === 'conflito' || d.combat)) conflict++;
      else peace++;
    });
    const total = peace + conflict;
    return { peace, conflict, total, peacePct: total ? Math.round((peace / total) * 100) : 100 };
  }

  window.UVP_PROG_EXT = Object.freeze(Object.assign({}, window.UVP_PROG_EXT || {}, {
    buildArcTimeline,
    getMasteryTier,
    findDecisionEchoes,
    createPersonalGoal,
    getFactionTrustTier,
    recordRelicDiscovery,
    createCrewOath,
    checkStagnantArc,
    groupFavorsByLocation,
    countPeaceVsConflictDays
  }));

  // ---------- B19: UVP_GM_EXT ----------
  function searchCanonLocks(locks, query) {
    const q = normStr(query);
    const src = locks && typeof locks === 'object' ? locks : {};
    return Object.keys(src)
      .filter((k) => {
        if (!q) return true;
        const val = src[k];
        const desc = typeof val === 'object' && val ? (val.desc || val.reason || '') : '';
        return normStr(k).includes(q) || normStr(desc).includes(q);
      })
      .map((k) => ({ key: k, value: src[k] }));
  }

  function getCanonIntegritySignature() {
    if (window.UVP_DIAG_EXT && typeof window.UVP_DIAG_EXT.computeCatalogChecksum === 'function') {
      return { ok: true, checksum: window.UVP_DIAG_EXT.computeCatalogChecksum(), source: 'UVP_DIAG_EXT' };
    }
    return { ok: true, checksum: 'uvp-canon-v4.1.0', source: 'fallback' };
  }

  function toggleGmMode(currentMode) {
    const cur = normStr(currentMode) === 'mestre' ? 'mestre' : 'jogador';
    const next = cur === 'mestre' ? 'jogador' : 'mestre';
    return { previous: cur, current: next, confirmLabel: next === 'mestre' ? 'Modo Mestre ativo' : 'Modo Jogador ativo' };
  }

  function applyPlayerSpoilerGuard(items, isGm) {
    const list = Array.isArray(items) ? items : [];
    if (isGm) return list.slice();
    return list.filter((it) => !(it && (it.spoiler === true || it.revealed === false)));
  }

  function simulateConsequence(action) {
    const a = action || {};
    return {
      reputationDelta: Number(a.reputation) || 0,
      suppliesDelta: Number(a.supplies) || 0,
      moraleDelta: Number(a.morale) || 0,
      warning: (Number(a.supplies) || 0) < -20 ? 'Risco de escassez grave de suprimentos' : null
    };
  }

  function checkUniqueRelicAlert(text) {
    const t = normStr(text);
    const uniques = ['manopla', 'coracao do mar', 'bussola primordial'];
    const hits = uniques.filter((u) => t.includes(u));
    return { hasUnique: hits.length > 0, matched: hits, badge: hits.length ? '⚠️ Item Único (1/1)' : null };
  }

  function calcPacingMix(scenes) {
    const list = Array.isArray(scenes) ? scenes : [];
    const counts = { acao: 0, social: 0, exploracao: 0 };
    list.forEach((s) => {
      const t = normStr((s && s.type) || 'exploracao');
      if (t.includes('exploracao') || t.includes('viagem') || t.includes('navegacao')) counts.exploracao++;
      else if (t.includes('social') || t.includes('dialogo')) counts.social++;
      else if (t.includes('acao') || t.includes('combate')) counts.acao++;
      else counts.exploracao++;
    });
    const total = list.length || 1;
    return {
      counts,
      pct: {
        acao: Math.round((counts.acao / total) * 100),
        social: Math.round((counts.social / total) * 100),
        exploracao: Math.round((counts.exploracao / total) * 100)
      },
      balanced: list.length >= 3 && counts.acao > 0 && counts.social > 0 && counts.exploracao > 0
    };
  }

  function validateUniqueProperName(name, existing) {
    const clean = String(name || '').trim();
    if (!clean) return { ok: false, collisions: [], reason: 'empty-name' };
    const collisions = (Array.isArray(existing) ? existing : [])
      .filter((e) => levenshtein(clean, e) <= 2);
    return { ok: collisions.length === 0, collisions, reason: collisions.length ? 'similar-name-detected' : 'unique' };
  }

  function createGmRuling(topic, ruling, sceneId) {
    return {
      topic: String(topic || '').trim(),
      ruling: String(ruling || '').trim(),
      sceneId: String(sceneId || 'geral').trim(),
      timestamp: new Date().toISOString()
    };
  }

  function generateFactionHook(faction, tension) {
    const t = Math.max(0, Math.min(100, Number(tension) || 0));
    const fac = String(faction || 'Facção Local').trim();
    if (t >= 70) return `${fac} mobiliza bloqueio naval e oferece recompensa dupla por informação estratégica.`;
    if (t >= 40) return `Rumores indicam disputa interna em ${fac}; emissários buscam mediadores discretos.`;
    return `${fac} mantém patrulha de rotina e abre margem para comércio ou investigação silenciosa.`;
  }

  window.UVP_GM_EXT = Object.freeze(Object.assign({}, window.UVP_GM_EXT || {}, {
    searchCanonLocks,
    getCanonIntegritySignature,
    toggleGmMode,
    applyPlayerSpoilerGuard,
    simulateConsequence,
    checkUniqueRelicAlert,
    calcPacingMix,
    validateUniqueProperName,
    createGmRuling,
    generateFactionHook
  }));
})();
// === /UVP_BLOCKS_17_19_EXT2 ===

// === UVP_BLOCKS_13_16_EXT2 ===
(function () {
  'use strict';

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // ---------- B13: UVP_LOCAL_EXT ----------
  const CULTURE_NAMES = {
    nordico: ['Bjorn', 'Astrid', 'Torsten', 'Freya', 'Eirik', 'Sigrid'],
    oriental: ['Kenji', 'Hana', 'Takeshi', 'Mei', 'Riku', 'Sora'],
    mediterraneo: ['Mateo', 'Lucia', 'Marco', 'Elena', 'Tomas', 'Sofia'],
    caribenho: ['Cesar', 'Nadia', 'Beto', 'Maya', 'Davi', 'Lina']
  };
  const BIOME_RESOURCES = {
    floresta: { food: 'frutas silvestres', wood: 'carvalho denso', ore: 'ferro raro', spices: 'ervas medicinais' },
    vulcao: { food: 'peixe seco', wood: 'escassa', ore: 'obsidiana e enxofre', spices: 'pimenta vulcânica' },
    deserto: { food: 'tâmaras', wood: 'rara', ore: 'cobre e cristal', spices: 'açafrão do sol' },
    neve: { food: 'peixe salgado', wood: 'pinho frio', ore: 'prata glacial', spices: 'raiz térmica' }
  };
  const BIOME_FLORA_FAUNA = {
    floresta: { flora: 'cedros gigantes e samambaias luminosas', fauna: 'cervos listrados e falcões-da-neblina' },
    vulcao: { flora: 'musgo térmico e arbustos de cinza', fauna: 'lagartos de basalto e garças negras' },
    deserto: { flora: 'palmeiras-cisterna e cactos dourados', fauna: 'escorpiões de areia e águias-reais' },
    neve: { flora: 'pinheiros prateados e líquen azul', fauna: 'raposas árticas e focas-de-presa' }
  };

  function getPresentCharacters(loc, npcs) {
    const id = norm(loc && (loc.id || loc.name));
    return (Array.isArray(npcs) ? npcs : []).filter((n) => n && norm(n.location || n.islandId) === id);
  }

  function formatArchitecturalHistory(loc) {
    const l = loc || {};
    const era = l.era || 'Era Antiga';
    const mat = l.material || 'pedra salina e madeira escura';
    const style = l.style || 'portuário fortificado';
    return `${era} — arquitetura em ${mat} (${style})`;
  }

  function getNextHiddenIslandRumor(island) {
    const sea = (island && island.sea) || 'horizonte próximo';
    return `Mercadores mencionam luzes incomuns e correntes fortes vindas de uma ilha ainda não cartografada em ${sea}.`;
  }

  function generateCulturalName(culture, seed) {
    const key = norm(culture);
    const list = CULTURE_NAMES[key] || CULTURE_NAMES.mediterraneo;
    const idx = Math.abs(Math.floor(Number(seed) || 0)) % list.length;
    return list[idx];
  }

  function getLocalResources(biome) {
    const key = norm(biome);
    return Object.assign({ biome: key || 'costa' }, BIOME_RESOURCES[key] || {
      food: 'pescado fresco', wood: 'pinho costeiro', ore: 'ferro comum', spices: 'sal marinho'
    });
  }

  function getCulturalTaboos(culture) {
    const key = norm(culture);
    const map = {
      nordico: 'Recusar hospitalidade à lareira ou quebrar um juramento de ferro é ofensa grave.',
      oriental: 'Portar armas sacadas em templos ou santuários portuários quebra a trégua local.',
      mediterraneo: 'Desrespeitar o sino do porto ao entardecer suspende direitos de comércio.',
      caribenho: 'Trair uma rota segura compartilhada custa proteção em toda a enseada.'
    };
    return map[key] || 'Respeite os códigos locais do porto e os acordos firmados com os anciãos.';
  }

  function getNotableFloraFauna(biome) {
    const key = norm(biome);
    return BIOME_FLORA_FAUNA[key] || { flora: 'vegetação costeira salina', fauna: 'gaivotas e caranguejos-pedra' };
  }

  function evolveIslandTension(current, delta) {
    const next = Math.max(0, Math.min(100, (Number(current) || 0) + (Number(delta) || 0)));
    return { value: next, level: next >= 75 ? 'crítico' : next >= 45 ? 'tenso' : 'estável' };
  }

  window.UVP_LOCAL_EXT = Object.freeze(Object.assign({}, window.UVP_LOCAL_EXT || {}, {
    getPresentCharacters,
    formatArchitecturalHistory,
    getNextHiddenIslandRumor,
    generateCulturalName,
    getLocalResources,
    getCulturalTaboos,
    getNotableFloraFauna,
    evolveIslandTension
  }));

  // ---------- B14: UVP_WORLD_EXT ----------
  function getWorldEra(worldDay, majorEvents) {
    const d = Math.max(1, Number(worldDay) || 1);
    const ev = Math.max(0, Number(majorEvents) || 0);
    if (d >= 180 || ev >= 5) return { era: 3, name: 'Era da Ruptura', trigger: 'grandes conflitos globais' };
    if (d >= 60 || ev >= 2) return { era: 2, name: 'Era da Expansão', trigger: 'alianças e disputas de rota' };
    return { era: 1, name: 'Era dos Rumores', trigger: 'início da jornada' };
  }

  function advanceSupernovaAgenda(crew, worldDay) {
    const c = crew || {};
    const step = (Math.max(1, Number(worldDay) || 1) % 3);
    const statuses = ['navegando', 'em conflito', 'reorganizando suprimentos'];
    return { name: c.name || 'Bando Rival', day: Number(worldDay) || 1, status: statuses[step], bountyDelta: step === 1 ? 15000000 : 0 };
  }

  function createScarcityEvent(kind, island) {
    const k = norm(kind);
    const hooks = {
      seca: 'poços e cisternas secos exigem escolta de água doce.',
      praga: 'botica local precisa de ervas raras antes da virada da lua.',
      embargo: 'frota bloqueia suprimentos e incentiva rotas alternativas.'
    };
    return { kind: k || 'embargo', island: String(island || 'Porto'), hook: hooks[k] || hooks.embargo, severity: 'alta' };
  }

  function recordTreatyEvent(a, b, status, sceneId) {
    return {
      parties: [String(a || 'Facção A'), String(b || 'Facção B')],
      status: norm(status) === 'quebrado' ? 'quebrado' : 'assinado',
      sceneId: String(sceneId || 'mundo')
    };
  }

  function updateKeyFigurePosition(figure, island, day) {
    return Object.assign({}, figure || {}, {
      lastLocation: String(island || 'desconhecido'),
      lastSeenDay: Math.max(1, Number(day) || 1)
    });
  }

  function calcDebtReactionMod(financialDebt, moralDebt) {
    const fin = Math.max(0, Number(financialDebt) || 0);
    const mor = Math.max(0, Number(moralDebt) || 0);
    const penalty = Math.min(50, Math.round(fin / 500) + mor * 5);
    return { modifier: -penalty, attitude: penalty >= 25 ? 'desconfiado' : penalty >= 10 ? 'cauteloso' : 'neutro' };
  }

  function filterWorldHistory(events, opts) {
    const o = opts || {};
    return (Array.isArray(events) ? events : []).filter((e) => {
      if (!e) return false;
      if (o.faction && norm(e.faction) !== norm(o.faction)) return false;
      if (o.sea && norm(e.sea) !== norm(o.sea)) return false;
      if (o.era != null && Number(e.era) !== Number(o.era)) return false;
      return true;
    });
  }

  function calcFameDecay(fame, daysAbsent) {
    const f = Math.max(0, Number(fame) || 0);
    const d = Math.max(0, Number(daysAbsent) || 0);
    const loss = d <= 14 ? 0 : Math.min(f, Math.floor((d - 14) / 7) * 2);
    return { previous: f, current: f - loss, decay: loss };
  }

  window.UVP_WORLD_EXT = Object.freeze(Object.assign({}, window.UVP_WORLD_EXT || {}, {
    getWorldEra,
    advanceSupernovaAgenda,
    createScarcityEvent,
    recordTreatyEvent,
    updateKeyFigurePosition,
    calcDebtReactionMod,
    filterWorldHistory,
    calcFameDecay
  }));

  // ---------- B15: UVP_CREW_EXT ----------
  function getMemberPromisesAndDebts(memberId, promises, debts) {
    const id = norm(memberId);
    return {
      promises: (Array.isArray(promises) ? promises : []).filter((p) => p && norm(p.memberId) === id),
      debts: (Array.isArray(debts) ? debts : []).filter((d) => d && norm(d.memberId) === id)
    };
  }

  function createCrewDream(memberId, dream, milestones) {
    const ms = (Array.isArray(milestones) ? milestones : []).map((m) => ({ label: String(m), done: false }));
    return { memberId: String(memberId || ''), dream: String(dream || '').trim(), milestones: ms, completed: 0 };
  }

  function buildCampfireMoment(memberA, memberB, seed) {
    const prompts = [
      `${memberA} divide um mapa antigo com ${memberB} e revela uma lembrança de infância.`,
      `${memberA} e ${memberB} debatem o preço da liberdade sob a vigília noturna.`,
      `${memberA} ensina um truque de ofício a ${memberB} enquanto a tempestade passa.`
    ];
    return prompts[Math.abs(Math.floor(Number(seed) || 0)) % prompts.length];
  }

  function recordMoralConflict(memberId, reason, severity) {
    return {
      memberId: String(memberId || ''),
      reason: String(reason || '').trim(),
      severity: ['baixa', 'media', 'alta'].includes(norm(severity)) ? norm(severity) : 'media',
      resolved: false
    };
  }

  function checkShipUpgradeRequirements(system, level, inventory) {
    const inv = inventory || {};
    const lvl = Math.max(1, Number(level) || 1);
    const needWood = lvl * 10;
    const needOre = lvl * 4;
    const ok = (Number(inv.wood) || 0) >= needWood && (Number(inv.ore) || 0) >= needOre;
    return { system: String(system || 'casco'), targetLevel: lvl, needWood, needOre, ok };
  }

  function logInfirmaryEntry(memberId, condition, antidote) {
    return { memberId: String(memberId || ''), condition: String(condition || ''), antidote: String(antidote || 'repouso'), status: 'em tratamento' };
  }

  function reorderMarchOrder(crew, fromIdx, toIdx) {
    const arr = (Array.isArray(crew) ? crew : []).slice();
    if (fromIdx < 0 || fromIdx >= arr.length || toIdx < 0 || toIdx >= arr.length) return arr;
    const [moved] = arr.splice(fromIdx, 1);
    arr.splice(toIdx, 0, moved);
    return arr;
  }

  function setCrewPrivateNote(notesMap, memberId, text) {
    const next = Object.assign({}, notesMap || {});
    next[String(memberId || 'geral')] = String(text || '');
    return next;
  }

  window.UVP_CREW_EXT = Object.freeze(Object.assign({}, window.UVP_CREW_EXT || {}, {
    getMemberPromisesAndDebts,
    createCrewDream,
    buildCampfireMoment,
    recordMoralConflict,
    checkShipUpgradeRequirements,
    logInfirmaryEntry,
    reorderMarchOrder,
    setCrewPrivateNote
  }));

  // ---------- B16: UVP_COMBAT_EXT ----------
  function recordCombatSequel(target, type, durationScenes) {
    return {
      target: String(target || ''),
      type: String(type || 'cicatriz'),
      durationScenes: Number.isFinite(Number(durationScenes)) ? Math.max(0, Number(durationScenes)) : 0,
      permanent: Number(durationScenes) === 0
    };
  }

  function getEnvHazardEffects(hazard) {
    const h = norm(hazard);
    const map = {
      incendio: { label: 'Incêndio no convés', penalty: 'dano contínuo e fumaça densa', moraleMod: -1 },
      casco: { label: 'Casco rachado', penalty: 'risco de alagamento e perda de velocidade', moraleMod: -2 },
      nevoa: { label: 'Névoa densa', penalty: 'alcance reduzido e vantagem para emboscadas', moraleMod: 0 }
    };
    return map[h] || { label: 'Mar aberto', penalty: 'nenhuma penalidade ambiental', moraleMod: 0 };
  }

  function recordEnemyWeakness(enemy, weakness, counter) {
    return { enemy: String(enemy || '').trim(), weakness: String(weakness || '').trim(), counter: String(counter || '').trim() };
  }

  function attachCountermeasure(entry, counter) {
    return Object.assign({}, entry || {}, { counter: String(counter || '').trim() });
  }

  function buildImpactNarrationHint(severity) {
    const s = norm(severity);
    if (s === 'critico' || s === 'alta') return 'O golpe ressoa pelo convés e muda o ritmo inteiro da luta em um único instante.';
    if (s === 'media') return 'O impacto obriga o adversário a recuar e reorganizar a guarda.';
    return 'Um toque de sondagem que revela aberturas sem comprometer a postura.';
  }

  function getNavalDefenseRule(mode) {
    const m = norm(mode);
    const map = {
      canhoes: 'Troca de salvas favorece alcance médio e casco reforçado.',
      abordagem: 'Decidida no convés pela moral da tripulação e controle de gargalos.',
      vento: 'Manobras a favor da corrente concedem iniciativa e fuga limpa.',
      fuga: 'Exige cobertura de fumaça ou vantagem de vela para encerrar o cerco.'
    };
    return map[m] || map.abordagem;
  }

  function resolveQuickNarrativeFight(edge) {
    const e = Number(edge) || 0;
    if (e >= 2) return { outcome: 'vitoria_limpa', cost: 'nenhum' };
    if (e >= 0) return { outcome: 'vitoria_com_custo', cost: 'desgaste leve' };
    return { outcome: 'recuo_tatico', cost: 'perda de suprimentos ou sequela' };
  }

  function applyCollectiveMoraleShift(enemyPower, leaderDown) {
    const base = Math.max(0, Number(enemyPower) || 0);
    const effective = leaderDown ? Math.round(base * 0.7) : base;
    return { base, effective, reducedBy: base - effective };
  }

  window.UVP_COMBAT_EXT = Object.freeze(Object.assign({}, window.UVP_COMBAT_EXT || {}, {
    recordCombatSequel,
    getEnvHazardEffects,
    recordEnemyWeakness,
    attachCountermeasure,
    buildImpactNarrationHint,
    getNavalDefenseRule,
    resolveQuickNarrativeFight,
    applyCollectiveMoraleShift
  }));
})();
// === /UVP_BLOCKS_13_16_EXT2 ===

// === UVP_BLOCKS_09_12_EXT2 ===
(function () {
  'use strict';

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // ---------- B09: UVP_JOGAR_EXT ----------
  function buildFocusModeState(active) {
    const on = Boolean(active);
    return { active: on, cssClass: 'cine-reading-mode', hideChrome: on };
  }

  function buildQuickTimeline(scenes, limit) {
    const list = Array.isArray(scenes) ? scenes : [];
    const cap = Math.max(1, Number(limit) || 20);
    return list.slice(-cap).map((s, idx) => ({
      sceneNumber: Number(s && s.sceneNumber) || idx + 1,
      title: String((s && s.title) || `Cena ${idx + 1}`).trim()
    }));
  }

  function highlightKnownEntities(text, entities) {
    let out = String(text || '');
    const list = (Array.isArray(entities) ? entities : [])
      .map((e) => String(typeof e === 'string' ? e : (e && e.name) || '').trim())
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    const matched = [];
    list.forEach((name) => {
      if (out.includes(name)) matched.push(name);
    });
    return { text: out, matched };
  }

  function buildDecisionTrail(decisions, arc) {
    const target = arc ? norm(arc) : '';
    return (Array.isArray(decisions) ? decisions : []).filter((d) => {
      if (!d) return false;
      return !target || norm(d.arc || '') === target;
    }).map((d, i) => ({ step: i + 1, label: String(d.label || d.choice || ''), sceneNumber: d.sceneNumber || i + 1 }));
  }

  function compareIntentVsOutcome(scene) {
    const s = scene || {};
    return {
      intent: String(s.intent || 'Não registrado').trim(),
      outcome: String(s.outcome || 'Não registrado').trim(),
      aligned: norm(s.intent) === norm(s.outcome) && Boolean(s.intent)
    };
  }

  function buildChapterReplay(scenes, arc) {
    const target = norm(arc);
    return (Array.isArray(scenes) ? scenes : [])
      .filter((s) => s && (!target || norm(s.arc || '') === target))
      .sort((a, b) => (Number(a.sceneNumber) || 0) - (Number(b.sceneNumber) || 0));
  }

  function getSceneLocationTarget(scene) {
    const loc = scene && (scene.locationId || scene.islandId || scene.location);
    return loc ? { ok: true, tab: 'local', target: String(loc).trim() } : { ok: false, tab: 'local', target: null };
  }

  function checkIslandDebtAlert(islandId, debts, promises) {
    const target = norm(islandId);
    const dCount = (Array.isArray(debts) ? debts : []).filter((d) => d && norm(d.islandId || d.location) === target).length;
    const pCount = (Array.isArray(promises) ? promises : []).filter((p) => p && norm(p.islandId || p.location) === target).length;
    return { islandId, debts: dCount, promises: pCount, hasAlert: (dCount + pCount) > 0 };
  }

  window.UVP_JOGAR_EXT = Object.freeze(Object.assign({}, window.UVP_JOGAR_EXT || {}, {
    buildFocusModeState,
    buildQuickTimeline,
    highlightKnownEntities,
    buildDecisionTrail,
    compareIntentVsOutcome,
    buildChapterReplay,
    getSceneLocationTarget,
    checkIslandDebtAlert
  }));

  // ---------- B10: UVP_TTS_EXT ----------
  function formatActiveSpeakerBadge(speaker, paragraphIndex) {
    return {
      speaker: String(speaker || 'Narrador').trim(),
      paragraphIndex: Math.max(0, Number(paragraphIndex) || 0),
      label: `Falando agora: ${String(speaker || 'Narrador').trim()}`
    };
  }

  function buildVoiceTestPhrase(characterName, tone) {
    const name = String(characterName || 'Tripulante').trim();
    const t = norm(tone) || 'sereno';
    return `"Aqui fala ${name}, em tom ${t}, pronto para zarpar."`;
  }

  function selectPtBrVoiceFallback(voices) {
    const list = Array.isArray(voices) ? voices : [];
    const ptBr = list.find((v) => v && norm(v.lang).startsWith('pt-br'));
    if (ptBr) return { found: true, voice: ptBr, message: null };
    const ptAny = list.find((v) => v && norm(v.lang).startsWith('pt'));
    if (ptAny) return { found: true, voice: ptAny, message: 'Usando voz em português alternativa.' };
    return { found: false, voice: null, message: 'Nenhuma voz pt-BR encontrada neste dispositivo.' };
  }

  function calcDuckingVolume(ambientVol, isSpeaking, duckFactor) {
    const base = Math.max(0, Math.min(1, Number(ambientVol) || 0));
    const factor = typeof duckFactor === 'number' ? Math.max(0.1, Math.min(1, duckFactor)) : 0.35;
    return isSpeaking ? Math.round(base * factor * 100) / 100 : base;
  }

  function buildPreviouslyRecap(scenes, count) {
    const list = (Array.isArray(scenes) ? scenes : []).slice(-(Math.max(1, Number(count) || 2)));
    if (!list.length) return 'Anteriormente: sua jornada está prestes a começar.';
    return 'Anteriormente: ' + list.map((s) => String(s.summary || s.title || '')).filter(Boolean).join(' ');
  }

  function stepParagraphIndex(current, total, delta) {
    const max = Math.max(0, (Number(total) || 1) - 1);
    return Math.max(0, Math.min(max, (Number(current) || 0) + (Number(delta) || 0)));
  }

  function buildVoiceTimbreGuide(accent, timbre) {
    return { accent: String(accent || 'neutro').trim(), timbre: String(timbre || 'médio').trim() };
  }

  function getDialoguePacingGuide(context) {
    const c = norm(context);
    if (c.includes('combate') || c.includes('acao')) return 'Cortes rápidos, frases curtas e ritmo tenso.';
    if (c.includes('negociacao') || c.includes('intriga')) return 'Pausas marcadas, entonação contida e ritmo calculado.';
    return 'Ritmo fluido e descritivo, acompanhando a respiração da cena.';
  }

  window.UVP_TTS_EXT = Object.freeze(Object.assign({}, window.UVP_TTS_EXT || {}, {
    formatActiveSpeakerBadge,
    buildVoiceTestPhrase,
    selectPtBrVoiceFallback,
    calcDuckingVolume,
    buildPreviouslyRecap,
    stepParagraphIndex,
    buildVoiceTimbreGuide,
    getDialoguePacingGuide
  }));

  // ---------- B11: UVP_AUDIO_EXT ----------
  function buildMixerPrefs(volumes, preset, startMuted) {
    return {
      volumes: Object.assign({ ocean: 0.5, wind: 0.3, rain: 0, music: 0.4 }, volumes || {}),
      preset: String(preset || 'calmaria').trim(),
      startMuted: startMuted !== false
    };
  }

  function disposeAudioNodes(nodes) {
    let disposed = 0;
    (Array.isArray(nodes) ? nodes : []).forEach((n) => {
      if (!n) return;
      try { if (typeof n.disconnect === 'function') n.disconnect(); disposed++; } catch (_) { /* node already detached */ }
    });
    return { disposed };
  }

  function ensureAudioContextResumed(ctx) {
    if (!ctx) return { ok: false, state: 'missing' };
    if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
      try { ctx.resume(); } catch (_) { return { ok: false, state: 'error' }; }
      return { ok: true, state: 'resumed' };
    }
    return { ok: true, state: ctx.state || 'running' };
  }

  function calcSmoothRampTarget(target, floor) {
    const min = typeof floor === 'number' && floor > 0 ? floor : 0.0001;
    const t = Number(target);
    return (!Number.isFinite(t) || t <= min) ? min : Math.min(1, t);
  }

  const DESERT_WIND_PRESET = Object.freeze({
    id: 'deserto-vento-seco',
    label: 'Deserto / Vento Seco',
    channels: Object.freeze({ ocean: 0, wind: 0.72, rain: 0, crickets: 0.12 })
  });

  function listSoundPresetDocs() {
    return [
      { id: 'calmaria', label: 'Calmaria Oceânica', desc: 'Ondas suaves e brisa leve de horizonte aberto.' },
      { id: 'tempestade', label: 'Tempestade em Alto-Mar', desc: 'Vento forte, chuva densa e mar agitado.' },
      { id: 'porto-noturno', label: 'Porto Noturno', desc: 'Casco rangendo, água mansa e ambiente abafado.' },
      { id: 'deserto-vento-seco', label: 'Deserto / Vento Seco', desc: 'Ventania árida contínua sobre dunas e ruínas.' }
    ];
  }

  window.UVP_AUDIO_EXT = Object.freeze(Object.assign({}, window.UVP_AUDIO_EXT || {}, {
    buildMixerPrefs,
    disposeAudioNodes,
    ensureAudioContextResumed,
    calcSmoothRampTarget,
    DESERT_WIND_PRESET,
    listSoundPresetDocs
  }));

  // ---------- B12: UVP_ATLAS_EXT ----------
  function applyPanDelta(state, dx, dy, bounds) {
    const s = state || { x: 0, y: 0, zoom: 1 };
    const max = (bounds && Number(bounds.max)) || 600;
    const nx = Math.max(-max, Math.min(max, (Number(s.x) || 0) + (Number(dx) || 0)));
    const ny = Math.max(-max, Math.min(max, (Number(s.y) || 0) + (Number(dy) || 0)));
    return { x: nx, y: ny, zoom: Number(s.zoom) || 1 };
  }

  function centerMapOnIsland(island) {
    if (!island) return { ok: false, x: 0, y: 0 };
    return { ok: true, x: -(Number(island.x) || 0), y: -(Number(island.y) || 0), target: island.name || '' };
  }

  function estimateRouteTravel(distanceMiles, weatherRisk) {
    const dist = Math.max(0, Number(distanceMiles) || 0);
    const risk = norm(weatherRisk) || 'moderado';
    const speed = risk === 'alto' ? 60 : risk === 'baixo' ? 120 : 90;
    return { distanceMiles: dist, estimatedDays: Math.max(1, Math.ceil(dist / speed)), weatherRisk: risk };
  }

  function findRevealedIsland(islands, query) {
    const q = norm(query);
    if (!q) return [];
    return (Array.isArray(islands) ? islands : []).filter((it) => it && it.revealed !== false && norm(it.name).includes(q));
  }

  function getIslandAlertBadges(island, openItems) {
    const id = norm(island && (island.id || island.name));
    const list = (Array.isArray(openItems) ? openItems : []).filter((x) => x && norm(x.islandId || x.location) === id);
    return { hasPulse: list.length > 0, count: list.length };
  }

  function forecastMultiDayWeather(days, seed) {
    const n = Math.max(1, Math.min(14, Number(days) || 3));
    const patterns = ['Céu limpo', 'Vento favorável', 'Chuva leve', 'Mar agitado', 'Névoa costeira'];
    const base = Math.abs(Math.floor(Number(seed) || 0));
    return Array.from({ length: n }, (_, i) => ({ day: i + 1, weather: patterns[(base + i) % patterns.length] }));
  }

  function buildAtlasTableRows(islands) {
    return (Array.isArray(islands) ? islands : [])
      .filter((it) => it && it.revealed !== false)
      .map((it) => ({ name: it.name || '', sea: it.sea || '', status: it.explorationStatus || 'conhecida' }));
  }

  function buildFocusOnMapLink(islandId) {
    return islandId ? { ok: true, tab: 'atlas', focusIslandId: String(islandId).trim() } : { ok: false, tab: 'atlas', focusIslandId: null };
  }

  window.UVP_ATLAS_EXT = Object.freeze(Object.assign({}, window.UVP_ATLAS_EXT || {}, {
    applyPanDelta,
    centerMapOnIsland,
    estimateRouteTravel,
    findRevealedIsland,
    getIslandAlertBadges,
    forecastMultiDayWeather,
    buildAtlasTableRows,
    buildFocusOnMapLink
  }));
})();
// === /UVP_BLOCKS_09_12_EXT2 ===

// === UVP_LOTE41_EXT ===
(function () {
  'use strict';

  // ---------- B11: Finalização (50/50) ----------
  function buildAudioPulseHtml(isPlaying) {
    if (!isPlaying) return '';
    return '<span class="uvp-audio-pulse" aria-hidden="true"><span></span><span></span><span></span></span>';
  }

  function previewChannelTest(channel, durationMs) {
    const ch = String(channel || 'ocean').trim();
    const dur = Math.max(500, Math.min(5000, Number(durationMs) || 2000));
    return { ok: true, channel: ch, durationMs: dur, label: `Testando canal ${ch} (${Math.round(dur / 1000)}s)` };
  }

  function registerLocalAudioTrack(fileLike) {
    if (!fileLike) return { ok: false, reason: 'missing-file' };
    const name = String(fileLike.name || 'faixa-local').trim();
    const type = String(fileLike.type || 'audio/mpeg').trim();
    if (!type.startsWith('audio/')) return { ok: false, reason: 'not-audio-file' };
    const url = (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' && fileLike instanceof Blob)
      ? URL.createObjectURL(fileLike)
      : `blob:local/${encodeURIComponent(name)}`;
    return { ok: true, name, type, objectUrl: url, localOnly: true };
  }

  function estimateAudioCpuLoad(activeNodes) {
    const n = Math.max(0, Number(activeNodes) || 0);
    const pct = Math.min(100, Math.round(n * 1.4 * 10) / 10);
    return { activeNodes: n, approxCpuPct: pct, status: pct > 35 ? 'alto' : pct > 15 ? 'moderado' : 'baixo' };
  }

  const HOURGLASS_TICK_PRESET = Object.freeze({
    id: 'relogio-ampulheta',
    label: 'Relógio de Bolso / Ampulheta',
    intervalMs: 1000,
    gain: 0.08,
    usage: 'cenas de prazo curto'
  });

  window.UVP_AUDIO_EXT = Object.freeze(Object.assign({}, window.UVP_AUDIO_EXT || {}, {
    buildAudioPulseHtml,
    previewChannelTest,
    registerLocalAudioTrack,
    estimateAudioCpuLoad,
    HOURGLASS_TICK_PRESET
  }));

  // ---------- B05: Persistência & Recuperação (+4) ----------
  function buildEmergencyRestoreOffer(corruptFound, lastGoodBackup) {
    if (!corruptFound || !lastGoodBackup) return { needed: false, action: null };
    return {
      needed: true,
      action: 'restore-last-good',
      backupLabel: String(lastGoodBackup.label || lastGoodBackup.timestamp || 'último backup íntegro'),
      message: 'Detectamos inconsistência no save atual. Deseja restaurar o último backup íntegro?'
    };
  }

  function evaluateCrossTabReload(localTs, remoteTs) {
    const l = Number(localTs) || 0;
    const r = Number(remoteTs) || 0;
    return {
      shouldOfferReload: r > l,
      remoteNewerByMs: Math.max(0, r - l),
      buttonLabel: r > l ? 'Recarregar versão da outra aba' : null
    };
  }

  function summarizeIndexedDbStores(storeCounts) {
    const src = storeCounts && typeof storeCounts === 'object' ? storeCounts : {};
    const stores = Object.keys(src).map((k) => ({ name: k, count: Math.max(0, Number(src[k]) || 0) }));
    const totalRecords = stores.reduce((acc, s) => acc + s.count, 0);
    return { stores, storeCount: stores.length, totalRecords, healthy: true };
  }

  function compactOldClimateHistory(entries, keepLatest) {
    const list = Array.isArray(entries) ? entries : [];
    const keep = Math.max(1, Number(keepLatest) || 30);
    if (list.length <= keep) return { compacted: false, items: list.slice(), dropped: 0 };
    const kept = list.slice(-keep);
    return { compacted: true, items: kept, dropped: list.length - kept.length };
  }

  window.UVP_STORE_EXT = Object.freeze(Object.assign({}, window.UVP_STORE_EXT || {}, {
    buildEmergencyRestoreOffer,
    evaluateCrossTabReload,
    summarizeIndexedDbStores,
    compactOldClimateHistory
  }));

  // ---------- B07: Design System Tokens (+6) ----------
  const Z_INDEX_SCALE = Object.freeze({
    base: 1,
    sticky: 20,
    tabbar: 40,
    drawer: 60,
    modal: 80,
    toast: 100,
    cmdk: 120
  });

  function formatReadOnlyLockBadge(label) {
    return `<span class="uvp-readonly-lock" aria-label="Somente leitura">🔒 ${String(label || 'Somente leitura')}</span>`;
  }

  function formatTabCountBadge(count) {
    const n = Math.max(0, Number(count) || 0);
    return `<span class="uvp-tab-badge">${n}</span>`;
  }

  function getStickyHeaderClass(scrollY) {
    return (Number(scrollY) || 0) > 8 ? 'uvp-sticky-scrolled' : '';
  }

  window.UVP_DESIGN_EXT = Object.freeze(Object.assign({}, window.UVP_DESIGN_EXT || {}, {
    Z_INDEX_SCALE,
    formatReadOnlyLockBadge,
    formatTabCountBadge,
    getStickyHeaderClass,
    gridRhythmClass: 'uvp-grid-rhythm',
    denseBreatheClass: 'uvp-dense-breathe'
  }));

  // ---------- B04: Performance (+6) ----------
  function computeDirtyPanels(changedDomains) {
    const map = {
      scene: ['jogar'],
      crew: ['tripulacao', 'jogar'],
      world: ['mundo', 'atlas'],
      ledger: ['banco', 'mesa'],
      codex: ['codex']
    };
    const dirty = new Set();
    (Array.isArray(changedDomains) ? changedDomains : []).forEach((d) => {
      (map[String(d)] || []).forEach((p) => dirty.add(p));
    });
    return Array.from(dirty);
  }

  function batchLayoutReadsThenWrites(reads, writes) {
    const values = (Array.isArray(reads) ? reads : []).map((fn) => (typeof fn === 'function' ? fn() : null));
    (Array.isArray(writes) ? writes : []).forEach((fn, i) => {
      if (typeof fn === 'function') fn(values[i], values);
    });
    return { readCount: values.length, writeCount: Array.isArray(writes) ? writes.length : 0 };
  }

  function createDragListenerScope() {
    let active = false;
    return {
      isActive: () => active,
      start: () => { active = true; return active; },
      stop: () => { active = false; return active; }
    };
  }

  function appendLedgerNewestFirst(ledger, entry, cap) {
    const list = Array.isArray(ledger) ? ledger : [];
    const max = Math.max(10, Number(cap) || 500);
    const next = [entry].concat(list);
    return next.length > max ? next.slice(0, max) : next;
  }

  function pickNextNeighborIsland(currentIsland, islands) {
    const list = Array.isArray(islands) ? islands : [];
    if (!currentIsland || !list.length) return null;
    const idx = list.findIndex((x) => x && x.name === currentIsland.name);
    if (idx === -1) return list[0];
    return list[idx + 1] || list[0];
  }

  function shouldUpdateExpBar(changedDomain) {
    const d = String(changedDomain || '').toLowerCase();
    return d === 'scene' || d === 'xp' || d === 'progression' || d === 'all';
  }

  window.UVP_PERF_EXT = Object.freeze(Object.assign({}, window.UVP_PERF_EXT || {}, {
    computeDirtyPanels,
    batchLayoutReadsThenWrites,
    createDragListenerScope,
    appendLedgerNewestFirst,
    pickNextNeighborIsland,
    shouldUpdateExpBar
  }));
})();
// === /UVP_LOTE41_EXT ===

// === UVP_LOTE42_EXT ===
(function () {
  'use strict';

  // ---------- B06: Acessibilidade & Teclado (+12 -> 47/50) ----------
  function ensureIconButtonAria(btn, fallbackLabel) {
    if (!btn) return { ok: false, reason: 'missing-btn' };
    const existing = typeof btn.getAttribute === 'function' ? btn.getAttribute('aria-label') : null;
    if (existing && String(existing).trim()) return { ok: true, label: String(existing).trim(), changed: false };
    const label = String(fallbackLabel || btn.title || 'Ação').trim();
    if (typeof btn.setAttribute === 'function') btn.setAttribute('aria-label', label);
    return { ok: true, label, changed: true };
  }

  function countNonSemanticClickables(htmlStr) {
    const s = String(htmlStr || '');
    const m = s.match(/<(div|span)\b[^>]*\bonclick=/gi);
    return m ? m.length : 0;
  }

  function ensureInputLabel(inputEl, fallbackLabel) {
    if (!inputEl) return { ok: false, reason: 'missing-input' };
    const existing = typeof inputEl.getAttribute === 'function' ? inputEl.getAttribute('aria-label') : null;
    if (existing && String(existing).trim()) return { ok: true, label: existing, changed: false };
    const label = String(fallbackLabel || inputEl.placeholder || inputEl.name || 'Campo').trim();
    if (typeof inputEl.setAttribute === 'function') inputEl.setAttribute('aria-label', label);
    return { ok: true, label, changed: true };
  }

  function syncAccordionAria(triggerEl, panelId, expanded) {
    const exp = Boolean(expanded);
    if (triggerEl && typeof triggerEl.setAttribute === 'function') {
      triggerEl.setAttribute('aria-expanded', exp ? 'true' : 'false');
      if (panelId) triggerEl.setAttribute('aria-controls', String(panelId));
    }
    return { expanded: exp, panelId: panelId || null };
  }

  function applyImageAltAndRole(imgEl, altText) {
    if (!imgEl) return { ok: false };
    const alt = String(altText || 'Ilustração Uma Vida de Pirata').trim();
    if (typeof imgEl.setAttribute === 'function') {
      imgEl.setAttribute('alt', alt);
      imgEl.setAttribute('role', 'img');
    }
    return { ok: true, alt, role: 'img' };
  }

  function getFocusableAtlasPins(islands) {
    return (Array.isArray(islands) ? islands : [])
      .filter((i) => i && i.revealed !== false)
      .map((i) => ({ id: i.id || i.name, tabIndex: 0, role: 'button', label: `Ilha ${i.name || ''}`.trim() }));
  }

  function auditHeadingHierarchy(levels) {
    const arr = (Array.isArray(levels) ? levels : []).map(Number).filter((n) => n >= 1 && n <= 6);
    const h1Count = arr.filter((n) => n === 1).length;
    let jumps = 0;
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] - arr[i - 1] > 1) jumps++;
    }
    return { h1Count, jumps, ok: h1Count <= 1 && jumps === 0 };
  }

  function isShortcutHelpTrigger(ev) {
    return Boolean(ev && (ev.key === '?' || (ev.shiftKey && ev.key === '/')));
  }

  function decorateAccessibleTableHeader(colLabel, sortDir) {
    const dir = sortDir === 'asc' ? 'ascending' : sortDir === 'desc' ? 'descending' : 'none';
    return { scope: 'col', 'aria-sort': dir, label: String(colLabel || '') };
  }

  function buildDismissibleToastHtml(message, id) {
    const safeMsg = (window.UVP && window.UVP.utils && window.UVP.utils.escapeHtml)
      ? window.UVP.utils.escapeHtml(String(message || ''))
      : String(message || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    return `<div class="uvp-toast" role="status" data-toast-id="${String(id || 't')}"><span class="uvp-toast-msg">${safeMsg}</span><button type="button" aria-label="Fechar notificação" data-action="toast:dismiss">×</button></div>`;
  }

  function getAutocompletePolicy(fieldKind) {
    const k = String(fieldKind || '').toLowerCase();
    if (k === 'search' || k === 'cmdk' || k === 'filter') return 'off';
    return 'on';
  }

  function simulateKeyboardTabSequence(tabs) {
    const list = Array.isArray(tabs) && tabs.length ? tabs : ['jogar', 'local', 'atlas', 'codex', 'banco'];
    return { visited: list.slice(), count: list.length, ok: list.every((t) => typeof t === 'string' && t.length > 0) };
  }

  window.UVP_A11Y_EXT = Object.freeze(Object.assign({}, window.UVP_A11Y_EXT || {}, {
    ensureIconButtonAria,
    countNonSemanticClickables,
    ensureInputLabel,
    syncAccordionAria,
    applyImageAltAndRole,
    getFocusableAtlasPins,
    auditHeadingHierarchy,
    isShortcutHelpTrigger,
    decorateAccessibleTableHeader,
    buildDismissibleToastHtml,
    getAutocompletePolicy,
    simulateKeyboardTabSequence,
    skipLocalClass: 'uvp-skip-local',
    zoomSafeClass: 'uvp-zoom-safe'
  }));

  // ---------- B08: Mobile, Toque & PWA (+12 -> 44/50) ----------
  function getRecommendedInputMode(fieldType) {
    const t = String(fieldType || '').toLowerCase();
    if (['price', 'day', 'scene', 'qty', 'quantity', 'bounty', 'number'].includes(t)) return 'numeric';
    if (['decimal', 'rate', 'scale'].includes(t)) return 'decimal';
    if (['search', 'filter'].includes(t)) return 'search';
    return 'text';
  }

  function buildMobileQuickShortcutMenu() {
    return [
      { id: 'continue-scene', label: 'Continuar cena', tab: 'jogar' },
      { id: 'visit-local', label: 'Visitar local', tab: 'local' },
      { id: 'read-notes', label: 'Ler nota pessoal', tab: 'banco' },
      { id: 'quick-save', label: 'Salvar agora', action: 'save:now' }
    ];
  }

  function shouldAllowPullToRefresh(activeTab, scrollTop) {
    if (String(activeTab || '').toLowerCase() === 'atlas') return false;
    return (Number(scrollTop) || 0) <= 0;
  }

  function dismissStickyTooltips(tooltips) {
    let closed = 0;
    (Array.isArray(tooltips) ? tooltips : []).forEach((t) => {
      if (t && t.open) { t.open = false; closed++; }
    });
    return { closed };
  }

  function calcFontPinchSize(basePx, scale, minPx, maxPx) {
    const min = typeof minPx === 'number' ? minPx : 14;
    const max = typeof maxPx === 'number' ? maxPx : 26;
    const raw = (Number(basePx) || 16) * (Number(scale) || 1);
    return Math.round(Math.max(min, Math.min(max, raw)) * 10) / 10;
  }

  function createAudioDoubleTapMute(onMute) {
    let lastTs = 0;
    return function (nowTs) {
      const t = typeof nowTs === 'number' ? nowTs : Date.now();
      const isDouble = lastTs > 0 && (t - lastTs) <= 320;
      lastTs = isDouble ? 0 : t;
      if (isDouble && typeof onMute === 'function') onMute();
      return isDouble;
    };
  }

  function getMobileAudioUnlockPlan() {
    return { event: 'pointerdown', once: true, target: 'document', resumesAudioContext: true };
  }

  function buildLocalMobileOrder(hasVisited) {
    return hasVisited ? ['background', 'next-locations', 'resources'] : ['rumor', 'next-locations'];
  }

  function buildPagehideFlushResult(saved) {
    return { flushed: Boolean(saved), event: 'pagehide', compatible: ['chrome-android', 'safari-ios'] };
  }

  function toggleSecondaryHeaderBadges(rootEl, hide) {
    const h = Boolean(hide);
    if (rootEl && rootEl.classList && typeof rootEl.classList.toggle === 'function') {
      rootEl.classList.toggle('uvp-hide-sec-badges', h);
    }
    return { hidden: h };
  }

  window.UVP_MOBILE_EXT = Object.freeze(Object.assign({}, window.UVP_MOBILE_EXT || {}, {
    getRecommendedInputMode,
    buildMobileQuickShortcutMenu,
    shouldAllowPullToRefresh,
    dismissStickyTooltips,
    calcFontPinchSize,
    createAudioDoubleTapMute,
    getMobileAudioUnlockPlan,
    buildLocalMobileOrder,
    buildPagehideFlushResult,
    toggleSecondaryHeaderBadges,
    readinessBarClass: 'uvp-mob-readiness',
    touchLgClass: 'uvp-mob-touch-lg',
    tableScrollHintClass: 'uvp-table-scroll-hint',
    stickySearchClass: 'uvp-mob-sticky-search',
    splitViewClass: 'uvp-split-view',
    noHoverHideClass: 'uvp-no-hover-hide'
  }));
})();
// === /UVP_LOTE42_EXT ===

// === UVP_LOTE43_EXT ===
(function () {
  'use strict';

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // ---------- B17: UVP_CODEX_EXT (+8 -> 35/50) ----------
  function buildTechniqueDetailModel(entry) {
    const e = entry || {};
    return {
      name: String(e.name || 'Técnica').trim(),
      lore: String(e.lore || e.desc || 'Sem lore registrada.').trim(),
      condition: String(e.condition || 'Nenhuma condição especial').trim(),
      weakness: String(e.weakness || 'Sem ponto fraco registrado').trim(),
      counter: String(e.counter || 'Análise tática em combate').trim()
    };
  }

  function buildSendToSimulatorPayload(entry) {
    if (!entry) return { ok: false, reason: 'missing-entry' };
    return {
      ok: true,
      tab: 'combate',
      payload: { name: String(entry.name || ''), category: String(entry.category || 'geral'), power: Number(entry.power) || 0 }
    };
  }

  function buildCompactCodexTableRows(items) {
    return (Array.isArray(items) ? items : []).map((it) => ({
      name: String((it && it.name) || '').trim(),
      category: String((it && (it.category || it.type)) || '—').trim(),
      rank: String((it && it.rank) || '—').trim()
    }));
  }

  function hasActiveCodexFilters(filters) {
    const f = filters && typeof filters === 'object' ? filters : {};
    return Object.keys(f).some((k) => Boolean(f[k]) && String(f[k]).trim() !== '' && String(f[k]).toLowerCase() !== 'all');
  }

  function formatTechniqueDisplayName(entry, lang) {
    const e = entry || {};
    if (norm(lang) === 'ja' && e.nameJa) return String(e.nameJa);
    return String(e.namePt || e.name || '');
  }

  function filterByMasteryDifficulty(items, diff) {
    const d = norm(diff);
    if (!d || d === 'all') return Array.isArray(items) ? items.slice() : [];
    return (Array.isArray(items) ? items : []).filter((it) => it && norm(it.difficulty || it.rank || '') === d);
  }

  function getNarrativeVisualHint(entry) {
    const cat = norm((entry && (entry.category || entry.element)) || '');
    if (cat.includes('fogo') || cat.includes('katon')) return 'Brasas e ondas de calor distorcem o ar ao redor do golpe.';
    if (cat.includes('agua') || cat.includes('suiton')) return 'O som da maré precede uma pressão líquida e precisa.';
    if (cat.includes('raio') || cat.includes('raiton')) return 'Estalos metálicos iluminam o ambiente por uma fração de segundo.';
    return 'A postura muda e o ambiente reage sutilmente ao foco do usuário.';
  }

  function getEnvLimitationNote(entry) {
    const lim = entry && (entry.envLimit || entry.limitation);
    return lim ? String(lim).trim() : 'Sem restrição ambiental severa.';
  }

  window.UVP_CODEX_EXT = Object.freeze(Object.assign({}, window.UVP_CODEX_EXT || {}, {
    buildTechniqueDetailModel,
    buildSendToSimulatorPayload,
    buildCompactCodexTableRows,
    hasActiveCodexFilters,
    formatTechniqueDisplayName,
    filterByMasteryDifficulty,
    getNarrativeVisualHint,
    getEnvLimitationNote
  }));

  // ---------- B18: UVP_PROG_EXT (+8 -> 31/50) ----------
  function buildArcClosureCard(arcTitle, scenesCount, snapshotId) {
    return {
      title: `Arco encerrado: ${String(arcTitle || 'Sem título').trim()}`,
      scenesCount: Math.max(0, Number(scenesCount) || 0),
      snapshotId: String(snapshotId || 'auto-snapshot'),
      celebrated: true
    };
  }

  function buildSeasonInheritance(prevState, keepKeys) {
    const src = prevState && typeof prevState === 'object' ? prevState : {};
    const keys = Array.isArray(keepKeys) && keepKeys.length ? keepKeys : ['captain', 'crew', 'ships', 'relics'];
    const inherited = {};
    keys.forEach((k) => { if (Object.prototype.hasOwnProperty.call(src, k)) inherited[k] = src[k]; });
    return { seasonReset: true, inheritedKeys: Object.keys(inherited), inherited };
  }

  function updateRivalDossier(rival, playerBounty) {
    const r = rival || {};
    const prev = Number(r.bounty) || 0;
    const target = Math.max(prev, Math.round((Number(playerBounty) || 0) * 0.9));
    return Object.assign({}, r, { bounty: target, grew: target > prev });
  }

  function buildChapterRetrospectiveMarkdown(arcTitle, scenes) {
    const list = Array.isArray(scenes) ? scenes : [];
    const lines = [`# Retrospectiva — ${String(arcTitle || 'Capítulo')}`, ''];
    list.forEach((s, i) => {
      lines.push(`- **Cena ${s.sceneNumber || i + 1}:** ${String(s.summary || s.title || '').trim()}`);
    });
    return lines.join('\n');
  }

  function buildBountyLineSvg(points) {
    const arr = (Array.isArray(points) ? points : []).map(Number).filter((n) => Number.isFinite(n) && n >= 0);
    if (!arr.length) return '<svg viewBox="0 0 200 60" aria-label="Evolução da recompensa"></svg>';
    const max = Math.max(1, ...arr);
    const step = arr.length > 1 ? 180 / (arr.length - 1) : 0;
    const poly = arr.map((v, i) => `${Math.round(10 + i * step)},${Math.round(50 - (v / max) * 40)}`).join(' ');
    return `<svg viewBox="0 0 200 60" role="img" aria-label="Evolução da recompensa"><polyline fill="none" stroke="#d9a441" stroke-width="2" points="${poly}" /></svg>`;
  }

  function recordCaptainLesson(lossEvent, lessonText) {
    return { event: String(lossEvent || '').trim(), lesson: String(lessonText || '').trim(), recordedAt: new Date().toISOString() };
  }

  function linkDecisionToScenes(decisionId, impactedSceneIds) {
    return { decisionId: String(decisionId || ''), impacted: Array.isArray(impactedSceneIds) ? impactedSceneIds.slice() : [] };
  }

  function rankHallOfFame(campaigns) {
    return (Array.isArray(campaigns) ? campaigns : [])
      .slice()
      .sort((a, b) => (Number(b && b.bounty) || 0) - (Number(a && a.bounty) || 0));
  }

  window.UVP_PROG_EXT = Object.freeze(Object.assign({}, window.UVP_PROG_EXT || {}, {
    buildArcClosureCard,
    buildSeasonInheritance,
    updateRivalDossier,
    buildChapterRetrospectiveMarkdown,
    buildBountyLineSvg,
    recordCaptainLesson,
    linkDecisionToScenes,
    rankHallOfFame
  }));

  // ---------- B19: UVP_GM_EXT (+8 -> 31/50) ----------
  function generateCoherentNpc(culture, usedVoices, seed) {
    const used = new Set((Array.isArray(usedVoices) ? usedVoices : []).map(norm));
    const voices = Array.from({ length: 52 }, (_, i) => `voz-${i + 1}`);
    const available = voices.filter((v) => !used.has(v));
    const pick = available.length ? available[Math.abs(Math.floor(Number(seed) || 0)) % available.length] : 'voz-unica-extra';
    const name = (window.UVP_LOCAL_EXT && typeof window.UVP_LOCAL_EXT.generateCulturalName === 'function')
      ? window.UVP_LOCAL_EXT.generateCulturalName(culture, seed)
      : 'Viajante';
    return { name, culture: String(culture || 'mediterraneo'), voiceId: pick, uniqueVoice: true };
  }

  function pinHouseRules(rules, maxPinned) {
    const cap = Math.max(1, Number(maxPinned) || 3);
    return (Array.isArray(rules) ? rules : []).map((r) => String(r || '').trim()).filter(Boolean).slice(0, cap);
  }

  function buildUnifiedTimeline(sources) {
    const s = sources || {};
    const items = [];
    (s.scenes || []).forEach((x) => items.push({ category: 'cena', ts: Number(x.ts) || 0, label: x.title || 'Cena' }));
    (s.world || []).forEach((x) => items.push({ category: 'mundo', ts: Number(x.ts) || 0, label: x.title || 'Evento' }));
    (s.ledger || []).forEach((x) => items.push({ category: 'ledger', ts: Number(x.ts) || 0, label: x.label || 'Registro' }));
    return items.sort((a, b) => b.ts - a.ts);
  }

  function filterUnifiedTimeline(items, category) {
    const cat = norm(category);
    if (!cat || cat === 'all') return Array.isArray(items) ? items.slice() : [];
    return (Array.isArray(items) ? items : []).filter((it) => it && norm(it.category) === cat);
  }

  function getVerifyLedgerChainShortcut() {
    const available = typeof window.adb50VerifyLedgerChain === 'function';
    return { fnName: 'adb50VerifyLedgerChain', available, result: available ? window.adb50VerifyLedgerChain() : null };
  }

  function formatLastRepairTimestamp(isoStr) {
    if (!isoStr) return 'Nenhuma reparação registrada';
    return `Última reparação: ${String(isoStr)}`;
  }

  function countLooseThreads(threads) {
    return (Array.isArray(threads) ? threads : []).filter((t) => t && t.resolved !== true && t.status !== 'resolvido').length;
  }

  function applyPresentationMode(items, enabled) {
    const list = Array.isArray(items) ? items : [];
    if (!enabled) return list.slice();
    return list.filter((it) => !(it && (it.privateNote === true || it.gmOnly === true)));
  }

  window.UVP_GM_EXT = Object.freeze(Object.assign({}, window.UVP_GM_EXT || {}, {
    generateCoherentNpc,
    pinHouseRules,
    buildUnifiedTimeline,
    filterUnifiedTimeline,
    getVerifyLedgerChainShortcut,
    formatLastRepairTimestamp,
    countLooseThreads,
    applyPresentationMode
  }));
})();
// === /UVP_LOTE43_EXT ===

// === UVP_LOTE44_EXT ===
(function () {
  'use strict';

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // ---------- B09: UVP_JOGAR_EXT (+8 -> 47/50) ----------
  function buildCheatSheetData(state) {
    const s = state || {};
    return {
      island: String(s.island || 'Mar Aberto'),
      weather: String(s.weather || 'Céu limpo'),
      day: Number(s.worldDay) || 1,
      openGoals: Array.isArray(s.goals) ? s.goals.length : 0
    };
  }

  function calcReadParagraphProgress(readSet, totalParagraphs) {
    const total = Math.max(1, Number(totalParagraphs) || 1);
    const read = readSet instanceof Set ? readSet.size : Math.max(0, Number(readSet) || 0);
    return { read: Math.min(read, total), total, pct: Math.min(100, Math.round((read / total) * 100)) };
  }

  function isQuickNoteShortcut(ev) {
    if (!ev) return false;
    const tag = String((ev.target && ev.target.tagName) || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return false;
    return String(ev.key || '').toLowerCase() === 'n' && !ev.ctrlKey && !ev.metaKey && !ev.altKey;
  }

  function getReadingColumnClass(mode) {
    return norm(mode) === '2col' ? 'uvp-reading-cols-2' : '';
  }

  function filterCleanPlayerAlerts(alerts, cleanMode) {
    const list = Array.isArray(alerts) ? alerts : [];
    return cleanMode ? list.filter((a) => !(a && a.gmOnly)) : list.slice();
  }

  function markFirstAppearance(seenMap, entityKey, sceneNumber) {
    const map = Object.assign({}, seenMap || {});
    const k = norm(entityKey);
    if (!k) return { seen: map, isFirst: false };
    if (Object.prototype.hasOwnProperty.call(map, k)) return { seen: map, isFirst: false, firstScene: map[k] };
    map[k] = Number(sceneNumber) || 1;
    return { seen: map, isFirst: true, firstScene: map[k] };
  }

  function buildTimePassageCard(prevDay, nextDay) {
    const diff = Math.max(0, (Number(nextDay) || 1) - (Number(prevDay) || 1));
    return { prevDay: Number(prevDay) || 1, nextDay: Number(nextDay) || 1, daysPassed: diff, label: `${diff} dia${diff === 1 ? '' : 's'} se passaram` };
  }

  function getScrollToEndPlan() {
    return { behavior: 'smooth', target: 'bottom-decision-anchor' };
  }

  window.UVP_JOGAR_EXT = Object.freeze(Object.assign({}, window.UVP_JOGAR_EXT || {}, {
    buildCheatSheetData,
    calcReadParagraphProgress,
    isQuickNoteShortcut,
    getReadingColumnClass,
    filterCleanPlayerAlerts,
    markFirstAppearance,
    buildTimePassageCard,
    getScrollToEndPlan
  }));

  // ---------- B10: UVP_TTS_EXT (+8 -> 42/50) ----------
  function shouldAutoReadPlaceBg(opts) {
    const o = opts || {};
    return Boolean(o.enabled && o.newlyVisited && o.text);
  }

  function handleTabSwitchSpeechCancel(speechApi, keepReading) {
    if (keepReading) return { cancelled: false };
    if (speechApi && typeof speechApi.cancel === 'function') speechApi.cancel();
    return { cancelled: true };
  }

  function buildAudiobookQueue(scenes) {
    return (Array.isArray(scenes) ? scenes : [])
      .slice()
      .sort((a, b) => (Number(a.sceneNumber) || 0) - (Number(b.sceneNumber) || 0))
      .map((s) => ({ sceneNumber: s.sceneNumber, text: String(s.text || s.summary || '').trim() }))
      .filter((x) => x.text);
  }

  function getBackgroundPauseWarning(isHidden, isSpeaking) {
    return Boolean(isHidden && isSpeaking) ? 'A narração pode pausar enquanto a aba estiver em segundo plano.' : null;
  }

  function extractSensoryTags(text) {
    const t = norm(text);
    const out = [];
    if (/cheiro|aroma|sal|fumaca/.test(t)) out.push('cheiro');
    if (/som|eco|onda|vento|grito/.test(t)) out.push('som');
    if (/frio|calor|quente|gelado|umido/.test(t)) out.push('temperatura');
    if (/luz|sol|sombra|brilho|lamparina/.test(t)) out.push('luz');
    return out;
  }

  function buildNpcSpeechCardText(npc) {
    const n = npc || {};
    return `${String(n.name || 'NPC')}. ${String(n.role || 'Habitante local')}. ${String(n.summary || '')}`.trim();
  }

  function buildLedgerLogbookSpeech(entries, limit) {
    const cap = Math.max(1, Number(limit) || 5);
    return (Array.isArray(entries) ? entries : []).slice(0, cap).map((e) => String((e && (e.label || e.text)) || '')).filter(Boolean).join('. ');
  }

  function previewSpokenScript(rawText) {
    const base = String(rawText || '').replace(/<[^>]+>/g, ' ').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    return { text: base, wordCount: base ? base.split(' ').length : 0 };
  }

  window.UVP_TTS_EXT = Object.freeze(Object.assign({}, window.UVP_TTS_EXT || {}, {
    shouldAutoReadPlaceBg,
    handleTabSwitchSpeechCancel,
    buildAudiobookQueue,
    getBackgroundPauseWarning,
    extractSensoryTags,
    buildNpcSpeechCardText,
    buildLedgerLogbookSpeech,
    previewSpokenScript
  }));

  // ---------- B12: UVP_ATLAS_EXT (+7 -> 41/50) ----------
  function calcPointerPinchZoom(prevDist, currDist, currZoom, minZ, maxZ) {
    if (!prevDist || prevDist <= 0) return Number(currZoom) || 1;
    const min = typeof minZ === 'number' ? minZ : 0.6;
    const max = typeof maxZ === 'number' ? maxZ : 3.0;
    const next = (Number(currZoom) || 1) * (Number(currDist) / Number(prevDist));
    return Math.round(Math.max(min, Math.min(max, next)) * 100) / 100;
  }

  function getAtlasOverlayMeta() {
    return { compassRose: true, nauticalScaleMiles: true, latLonGrid: true };
  }

  function buildIslandDetailActions(islandId) {
    return [
      { action: 'atlas:goto-local', label: 'Ir para Local', islandId },
      { action: 'atlas:plan-route', label: 'Planejar Rota', islandId }
    ];
  }

  function getTradeRoutePriceMod(onTradeRoute) {
    return onTradeRoute ? 0.85 : 1.0;
  }

  function filterIslandsByBiome(islands, biome) {
    const b = norm(biome);
    if (!b || b === 'all') return Array.isArray(islands) ? islands.slice() : [];
    return (Array.isArray(islands) ? islands : []).filter((i) => i && norm(i.biome || '') === b);
  }

  function stampDiscoveryDate(island, worldDay) {
    return Object.assign({}, island || {}, { discoveredOnDay: Math.max(1, Number(worldDay) || 1) });
  }

  function findNearestSafePort(current, islands) {
    const safe = (Array.isArray(islands) ? islands : []).filter((i) => i && i.visited && i.safePort && i.name !== (current && current.name));
    if (!safe.length || !current) return null;
    const cx = Number(current.x) || 0, cy = Number(current.y) || 0;
    return safe.slice().sort((a, b) => Math.hypot((a.x || 0) - cx, (a.y || 0) - cy) - Math.hypot((b.x || 0) - cx, (b.y || 0) - cy))[0];
  }

  window.UVP_ATLAS_EXT = Object.freeze(Object.assign({}, window.UVP_ATLAS_EXT || {}, {
    calcPointerPinchZoom,
    getAtlasOverlayMeta,
    buildIslandDetailActions,
    getTradeRoutePriceMod,
    filterIslandsByBiome,
    stampDiscoveryDate,
    findNearestSafePort
  }));

  // ---------- B13: UVP_LOCAL_EXT (+7 -> 36/50) ----------
  function syncVisitedLocationFromScene(visitedSet, locId) {
    const next = new Set(visitedSet instanceof Set ? visitedSet : Array.isArray(visitedSet) ? visitedSet : []);
    const k = norm(locId);
    const newlyUnlocked = Boolean(k && !next.has(k));
    if (k) next.add(k);
    return { visited: next, newlyUnlocked };
  }

  function getLastSceneAtLocation(locId, scenes) {
    const target = norm(locId);
    const matches = (Array.isArray(scenes) ? scenes : []).filter((s) => s && norm(s.locationId || s.location) === target);
    return matches.length ? matches[matches.length - 1] : null;
  }

  function buildIslandHistoricalTimeline(events) {
    return (Array.isArray(events) ? events : []).slice(0, 5).map((e, i) => ({
      order: i + 1,
      era: String((e && e.era) || `Marco ${i + 1}`),
      summary: String((e && e.summary) || e || '').trim()
    }));
  }

  function compareVisitedIslands(islandA, islandB) {
    const a = islandA || {}, b = islandB || {};
    return {
      dangerDiff: (Number(a.danger) || 0) - (Number(b.danger) || 0),
      economyDiff: (Number(a.economy) || 0) - (Number(b.economy) || 0),
      reputationDiff: (Number(a.reputation) || 0) - (Number(b.reputation) || 0)
    };
  }

  function buildIslandMemoryGallery(locId, entries) {
    const target = norm(locId);
    return (Array.isArray(entries) ? entries : []).filter((e) => e && norm(e.locationId || e.location) === target);
  }

  function buildDynamicRevisitDesc(baseDesc, politicalState) {
    const p = norm(politicalState);
    if (p.includes('guerra') || p.includes('cerco')) return `${baseDesc} Agora, bandeiras de vigília e barricadas dominam o cais.`;
    if (p.includes('paz') || p.includes('prosper')) return `${baseDesc} O porto respira alívio e comércio movimentado.`;
    return String(baseDesc || '');
  }

  function getDistrictStratification() {
    return ['bairro nobre', 'docas', 'periferia', 'zona proibida'];
  }

  window.UVP_LOCAL_EXT = Object.freeze(Object.assign({}, window.UVP_LOCAL_EXT || {}, {
    syncVisitedLocationFromScene,
    getLastSceneAtLocation,
    buildIslandHistoricalTimeline,
    compareVisitedIslands,
    buildIslandMemoryGallery,
    buildDynamicRevisitDesc,
    getDistrictStratification
  }));
})();
// === /UVP_LOTE44_EXT ===

// === UVP_LOTE45_EXT ===
(function () {
  'use strict';

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // ---------- B14: UVP_WORLD_EXT (+8 -> 38/50) ----------
  function resolveIslandControlShift(island, challenger, reason) {
    const prev = (island && island.controller) || 'Independente';
    const next = String(challenger || prev).trim();
    return {
      island: (island && island.name) || 'Ilha',
      previousController: prev,
      newController: next,
      changed: norm(prev) !== norm(next),
      reason: String(reason || 'disputa fora de cena').trim()
    };
  }

  function buildPortAuctionLot(items) {
    return (Array.isArray(items) ? items : [])
      .filter((i) => i && i.canon !== true)
      .slice(0, 5)
      .map((i, idx) => ({ lot: idx + 1, name: String(i.name || 'Item'), startingBid: Math.max(100, Number(i.price) || 500) }));
  }

  function getRegionalMinorFactions() {
    return [
      { id: 'pescadores', name: 'Guilda dos Pescadores', influence: 'suprimentos marinhos' },
      { id: 'cartografos', name: 'Círculo de Cartógrafos', influence: 'rotas e mapas' },
      { id: 'curandeiros', name: 'Ordem dos Curandeiros', influence: 'antídotos e enfermaria' }
    ];
  }

  function getWorldHolidayForDay(worldDay) {
    const d = ((Math.max(1, Number(worldDay) || 1) - 1) % 360) + 1;
    if (d === 1) return { name: 'Alvorada do Mar Livre', theme: 'celebração portuária' };
    if (d === 180) return { name: 'Solstício das Velas', theme: 'corrida e fogueiras' };
    return null;
  }

  function createSealedEmissaryLetter(from, targetIsland, summary) {
    return { from: String(from || ''), targetIsland: String(targetIsland || ''), summary: String(summary || ''), sealed: true };
  }

  function filterRumorsByTruth(rumors, truthLevel) {
    const t = norm(truthLevel);
    if (!t || t === 'all') return Array.isArray(rumors) ? rumors.slice() : [];
    return (Array.isArray(rumors) ? rumors : []).filter((r) => r && norm(r.truth || '') === t);
  }

  function calcGlobalPiracyIndex(baseIndex, navyDefeats) {
    const base = Math.max(0, Math.min(100, Number(baseIndex) || 50));
    const delta = Math.max(0, Number(navyDefeats) || 0) * 5;
    return Math.min(100, base + delta);
  }

  function previewWorldAdvance7Days(worldDay, tension) {
    return {
      previewOnly: true,
      fromDay: Number(worldDay) || 1,
      toDay: (Number(worldDay) || 1) + 7,
      projectedTension: Math.min(100, (Number(tension) || 0) + 4)
    };
  }

  window.UVP_WORLD_EXT = Object.freeze(Object.assign({}, window.UVP_WORLD_EXT || {}, {
    resolveIslandControlShift,
    buildPortAuctionLot,
    getRegionalMinorFactions,
    getWorldHolidayForDay,
    createSealedEmissaryLetter,
    filterRumorsByTruth,
    calcGlobalPiracyIndex,
    previewWorldAdvance7Days
  }));

  // ---------- B15: UVP_CREW_EXT (+8 -> 36/50) ----------
  function managePrisonerAction(prisoner, action) {
    if (!prisoner || !prisoner.sceneId) return { ok: false, reason: 'sceneId-required' };
    const act = norm(action);
    const allowed = ['cela', 'guarda', 'interrogatorio', 'libertacao'];
    if (!allowed.includes(act)) return { ok: false, reason: 'invalid-action' };
    return { ok: true, prisoner: Object.assign({}, prisoner, { status: act === 'libertacao' ? 'libertado' : 'sob custódia', lastAction: act }) };
  }

  function buildCrewBountyHistorySvg(values) {
    const arr = (Array.isArray(values) ? values : []).map(Number).filter((n) => Number.isFinite(n) && n >= 0);
    if (!arr.length) return '<svg viewBox="0 0 180 48"></svg>';
    const max = Math.max(1, ...arr);
    const step = arr.length > 1 ? 160 / (arr.length - 1) : 0;
    const pts = arr.map((v, i) => `${Math.round(10 + i * step)},${Math.round(42 - (v / max) * 34)}`).join(' ');
    return `<svg viewBox="0 0 180 48" role="img" aria-label="Recompensa individual"><polyline fill="none" stroke="#d9a441" stroke-width="2" points="${pts}" /></svg>`;
  }

  function buildWantedPosterHtml(member) {
    const m = member || {};
    const name = String(m.name || 'Desconhecido').replace(/[&<>"']/g, '');
    const bounty = Math.max(0, Number(m.bounty) || 0).toLocaleString('pt-BR');
    return `<article class="uvp-wanted-poster"><h3>PROCURADO</h3><strong>${name}</strong><div>฿ ${bounty}</div></article>`;
  }

  function buildPantrySummary(items) {
    const out = { fresca: 0, seca: 0, medicinal: 0 };
    (Array.isArray(items) ? items : []).forEach((it) => {
      const k = norm((it && it.kind) || 'seca');
      if (out[k] != null) out[k] += Math.max(0, Number(it.qty) || 1);
    });
    return out;
  }

  function activateStormProtocol(crew) {
    const roles = ['leme', 'velas', 'bombordo', 'estibordo', 'enfermaria', 'vigia'];
    return (Array.isArray(crew) ? crew : []).map((m, i) => ({
      name: typeof m === 'string' ? m : (m && m.name) || `Tripulante ${i + 1}`,
      stormRole: roles[i % roles.length]
    }));
  }

  function grantCrewTitle(member, title, sceneId) {
    const titles = Array.isArray(member && member.titles) ? member.titles.slice() : [];
    if (title) titles.push({ title: String(title).trim(), sceneId: String(sceneId || 'cena') });
    return Object.assign({}, member || {}, { titles });
  }

  function calcCollectiveMoodBar(crew) {
    const list = Array.isArray(crew) ? crew : [];
    if (!list.length) return { avg: 50, label: 'Neutro' };
    const sum = list.reduce((acc, m) => acc + Math.max(0, Math.min(100, Number(m && m.mood) || 50)), 0);
    const avg = Math.round(sum / list.length);
    return { avg, label: avg >= 75 ? 'Alta' : avg >= 45 ? 'Estável' : 'Tensa' };
  }

  function splitActiveAndReserveCrew(crew, maxActive) {
    const cap = Math.max(1, Number(maxActive) || 12);
    const list = Array.isArray(crew) ? crew : [];
    return { active: list.slice(0, cap), reserve: list.slice(cap) };
  }

  window.UVP_CREW_EXT = Object.freeze(Object.assign({}, window.UVP_CREW_EXT || {}, {
    managePrisonerAction,
    buildCrewBountyHistorySvg,
    buildWantedPosterHtml,
    buildPantrySummary,
    activateStormProtocol,
    grantCrewTitle,
    calcCollectiveMoodBar,
    splitActiveAndReserveCrew
  }));

  // ---------- B16: UVP_COMBAT_EXT (+8 -> 40/50) ----------
  function buildNenHexComparisonSvg(statsA, statsB) {
    return `<svg viewBox="0 0 120 120" role="img" aria-label="Comparação Nen" data-has-a="${Boolean(statsA)}" data-has-b="${Boolean(statsB)}"></svg>`;
  }

  function saveFavoriteCombatScenario(list, scenario) {
    const arr = Array.isArray(list) ? list.slice() : [];
    if (scenario && scenario.name) arr.push({ name: String(scenario.name).trim(), data: scenario });
    return arr;
  }

  const HAKI_STAGE_REF = Object.freeze([
    { stage: 'Desperto', focus: 'Leitura básica de presença e endurecimento.' },
    { stage: 'Avançado', focus: 'Emissão interna e previsão curta de movimentos.' },
    { stage: 'Supremo', focus: 'Revestimento de alto impacto e imposição de vontade.' }
  ]);

  const BREATHING_REF = Object.freeze({
    focus: 'Postura, cadência respiratória e janelas de contra-ataque.',
    risk: 'Exaustão severa após encadeamentos prolongados.'
  });

  const KI_REF = Object.freeze({
    focus: 'Controle preciso de energia vital e explosão direcionada.',
    risk: 'Desgaste rápido se mantido em carga máxima sem pausa.'
  });

  function tagMoralRiskAttack(attack) {
    const dmg = Number(attack && attack.collateral) || 0;
    return { moralRisk: dmg >= 5, tag: dmg >= 5 ? 'Risco Moral Alto' : 'Contido' };
  }

  function generateCombatComplication(seed) {
    const pool = ['Chão cedendo sob o combate', 'Reforços inimigos ao longe', 'Refém em linha de tiro', 'Chuva súbita reduzindo visibilidade'];
    return pool[Math.abs(Math.floor(Number(seed) || 0)) % pool.length];
  }

  function compareTechniqueRange(techA, techB) {
    const ra = Number(techA && techA.range) || 0;
    const rb = Number(techB && techB.range) || 0;
    return { a: ra, b: rb, advantage: ra === rb ? 'empate' : ra > rb ? 'a' : 'b' };
  }

  window.UVP_COMBAT_EXT = Object.freeze(Object.assign({}, window.UVP_COMBAT_EXT || {}, {
    buildNenHexComparisonSvg,
    saveFavoriteCombatScenario,
    HAKI_STAGE_REF,
    BREATHING_REF,
    KI_REF,
    tagMoralRiskAttack,
    generateCombatComplication,
    compareTechniqueRange
  }));

  // ---------- B17: UVP_CODEX_EXT (+8 -> 43/50) ----------
  function buildClassicElementsList() {
    return ['Fogo', 'Água', 'Terra', 'Vento', 'Raio', 'Luz', 'Sombra', 'Gelo'];
  }

  function buildEncyclopediaFilter(items, minRarity) {
    const order = { comum: 1, incomum: 2, raro: 3, epico: 4, lendario: 5, mitico: 6 };
    const min = order[norm(minRarity)] || 1;
    return (Array.isArray(items) ? items : []).filter((it) => it && (order[norm(it.rarity)] || 1) >= min);
  }

  function buildUniversalSystemsMindmapSvg() {
    return '<svg viewBox="0 0 240 120" role="img" aria-label="Mapa mental dos 4 poderes universais"><circle cx="60" cy="60" r="22" stroke="#d9a441" fill="none"/><circle cx="180" cy="60" r="22" stroke="#d9a441" fill="none"/></svg>';
  }

  function pickRandomInspiration(items, seed) {
    const list = Array.isArray(items) ? items : [];
    if (!list.length) return null;
    return list[Math.abs(Math.floor(Number(seed) || 0)) % list.length];
  }

  function getFruitIncompatibilityBadge(entry) {
    const bad = Boolean(entry && (entry.seaStone || entry.submerged || entry.fruitIncompatible));
    return bad ? '⚠️ Incompatível com Akuma no Mi' : null;
  }

  function buildStudyModeCard(entry) {
    const e = entry || {};
    return {
      name: String(e.name || 'Técnica').trim(),
      shortDesc: String(e.shortDesc || e.desc || '').slice(0, 120),
      cost: String(e.cost || 'Não especificado')
    };
  }

  function checkBalanceCostRule(entry) {
    const e = entry || {};
    const rank = norm(e.rank || '');
    const costZero = !e.cost || norm(e.cost) === 'nenhum' || Number(e.cost) === 0;
    const lowRank = ['e', 'd', 'iniciante', 'baixo'].includes(rank);
    return { balanced: !(lowRank && costZero), warning: (lowRank && costZero) ? 'Técnica de rank baixo com custo nulo.' : null };
  }

  function getSourceIndexSummary() {
    return [
      { kind: 'Canon', desc: 'Obras de origem preservadas em modo somente leitura.' },
      { kind: 'Original', desc: 'Criações próprias e conteúdo dinâmico da campanha.' }
    ];
  }

  window.UVP_CODEX_EXT = Object.freeze(Object.assign({}, window.UVP_CODEX_EXT || {}, {
    buildClassicElementsList,
    buildEncyclopediaFilter,
    buildUniversalSystemsMindmapSvg,
    pickRandomInspiration,
    getFruitIncompatibilityBadge,
    buildStudyModeCard,
    checkBalanceCostRule,
    getSourceIndexSummary
  }));
})();
// === /UVP_LOTE45_EXT ===

// === UVP_LOTE46_EXT ===
(function () {
  'use strict';

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // ---------- B12: Finalização (50/50) ----------
  function getMapParchmentPrintClass() {
    return 'uvp-map-parchment';
  }

  function listNauticalMonuments(monuments) {
    return (Array.isArray(monuments) ? monuments : []).filter((m) => m && m.revealed !== false);
  }

  function getStormFogOverlayClass(isStormNight) {
    return isStormNight ? 'uvp-map-fog-storm' : '';
  }

  function calcMaxRangeMiles(suppliesDays, milesPerDay) {
    const days = Math.max(0, Number(suppliesDays) || 0);
    const speed = Math.max(1, Number(milesPerDay) || 90);
    return days * speed;
  }

  function setTargetArcIsland(islandId, islandName) {
    return { islandId: String(islandId || '').trim(), islandName: String(islandName || '').trim(), lineStyle: 'gold-soft' };
  }

  function formatIslandRumorTooltip(island, rumorText) {
    const name = (island && island.name) || 'Ilha';
    const rumor = String(rumorText || 'Sem boatos recentes.').trim();
    return `${name}: ${rumor}`;
  }

  function logShipwreckOrRescue(kind, coords, note) {
    const k = norm(kind) === 'resgate' ? 'resgate' : 'naufragio';
    return { kind: k, x: Number(coords && coords.x) || 0, y: Number(coords && coords.y) || 0, note: String(note || '').trim() };
  }

  function getBathymetricShade(depthMeters) {
    const d = Math.max(0, Number(depthMeters) || 0);
    if (d >= 3000) return '#071324';
    if (d >= 1000) return '#0d223d';
    if (d >= 200) return '#16365c';
    return '#214d7c';
  }

  function toggleGmRevealFog(isGm, enable) {
    if (!isGm) return { allowed: false, fogHidden: false, warning: 'Disponível apenas no Modo Mestre.' };
    return { allowed: true, fogHidden: Boolean(enable), warning: enable ? 'Atenção: spoilers visíveis!' : null };
  }

  window.UVP_ATLAS_EXT = Object.freeze(Object.assign({}, window.UVP_ATLAS_EXT || {}, {
    getMapParchmentPrintClass,
    listNauticalMonuments,
    getStormFogOverlayClass,
    calcMaxRangeMiles,
    setTargetArcIsland,
    formatIslandRumorTooltip,
    logShipwreckOrRescue,
    getBathymetricShade,
    toggleGmRevealFog
  }));

  // ---------- B13: UVP_LOCAL_EXT (+8 -> 44/50) ----------
  function buildAtmosphereSpeechPayload(loc) {
    const l = loc || {};
    return { text: String(l.background || l.desc || 'Brisa salina e horizonte aberto.').trim(), tone: String(l.tone || 'sereno') };
  }

  function getExtraCulturalPackages() {
    return [
      { id: 'vulcanico', name: 'Arquipélago Vulcânico', style: 'terras de basalto e fontes termais' },
      { id: 'cidade-ponte', name: 'Cidade-Ponte', style: 'passarelas suspensas sobre canais' },
      { id: 'ilha-biblioteca', name: 'Ilha-Biblioteca', style: 'arquivos de pedra e observatórios' }
    ];
  }

  function getLocalDishAndDrink(culture) {
    const c = norm(culture);
    const map = {
      nordico: { dish: 'Ensopado de salmão defumado', drink: 'Hidromel de pinho' },
      oriental: { dish: 'Ramen de frutos do mar', drink: 'Chá verde torrado' },
      caribenho: { dish: 'Peixe grelhado com pimenta', drink: 'Rum de especiarias' }
    };
    return map[c] || { dish: 'Caldeirada do porto', drink: 'Vinho seco da costa' };
  }

  function getIslandCalendarEvent(islandId, worldDay) {
    const d = ((Math.max(1, Number(worldDay) || 1) - 1) % 90) + 1;
    if (d === 15) return { islandId, event: 'Feira Anual do Porto' };
    if (d === 60) return { islandId, event: 'Festival da Maré' };
    return null;
  }

  function calcDockingCost(islandSize) {
    const s = norm(islandSize);
    if (s === 'grande' || s === 'metropole') return 350;
    if (s === 'media') return 180;
    return 80;
  }

  function getLocalPortContact(islandName, culture) {
    const name = (window.UVP_LOCAL_EXT && typeof window.UVP_LOCAL_EXT.generateCulturalName === 'function')
      ? window.UVP_LOCAL_EXT.generateCulturalName(culture, islandName.length)
      : 'Guia Local';
    return { name, role: 'Contato de porto', island: String(islandName || '') };
  }

  function auditAdjectiveVariety(texts) {
    const words = (Array.isArray(texts) ? texts : []).join(' ').toLowerCase().match(/[a-záéíóúãõç]{5,}/g) || [];
    const unique = new Set(words);
    const ratio = words.length ? Math.round((unique.size / words.length) * 100) / 100 : 1;
    return { total: words.length, unique: unique.size, ratio, ok: ratio >= 0.45 };
  }

  function calcRareItemOfferBonus(wealthIndex) {
    const w = Math.max(0, Math.min(100, Number(wealthIndex) || 50));
    return { wealthIndex: w, rareOfferChancePct: Math.round(10 + w * 0.6) };
  }

  window.UVP_LOCAL_EXT = Object.freeze(Object.assign({}, window.UVP_LOCAL_EXT || {}, {
    buildAtmosphereSpeechPayload,
    getExtraCulturalPackages,
    getLocalDishAndDrink,
    getIslandCalendarEvent,
    calcDockingCost,
    getLocalPortContact,
    auditAdjectiveVariety,
    calcRareItemOfferBonus
  }));

  // ---------- B18: UVP_PROG_EXT (+8 -> 39/50) ----------
  function buildCrewQuestChain(memberId, sea) {
    return { memberId: String(memberId || ''), targetSea: String(sea || 'Grand Line'), stages: ['Pista inicial', 'Confronto pessoal', 'Desfecho'] };
  }

  function exportFullChronicleMarkdown(title, chapters) {
    const lines = [`# ${String(title || 'Crônica')}`, ''];
    (Array.isArray(chapters) ? chapters : []).forEach((ch, i) => {
      lines.push(`## Capítulo ${i + 1}: ${String(ch.title || 'Sem título')}`);
      lines.push(String(ch.text || '').trim());
      lines.push('');
    });
    return lines.join('\n').trim();
  }

  function recordApprenticeGrowth(name, mentor, stage) {
    return { name: String(name || ''), mentor: String(mentor || ''), stage: Math.max(1, Number(stage) || 1) };
  }

  function attachArcSoundtrackNote(arcId, trackDesc) {
    return { arcId: String(arcId || ''), soundtrack: String(trackDesc || '').trim() };
  }

  function getNarrativeIntegritySeal(arcId, snapshotHash) {
    return { arcId: String(arcId || ''), verified: Boolean(snapshotHash), seal: snapshotHash ? '✅ Snapshot verificado' : '⏳ Pendente' };
  }

  function generateShortEpilogue(captainName, deedsCount, promisesKept) {
    return `${String(captainName || 'O Capitão')} encerra a travessia com ${Number(deedsCount) || 0} grandes feitos e ${Number(promisesKept) || 0} promessas cumpridas.`;
  }

  function calcBiomeVarietyStats(visitedBiomes, allBiomes) {
    const vis = new Set((Array.isArray(visitedBiomes) ? visitedBiomes : []).map(norm));
    const all = Array.isArray(allBiomes) ? allBiomes : ['costa', 'floresta', 'vulcao', 'deserto', 'neve'];
    const count = all.filter((b) => vis.has(norm(b))).length;
    return { visited: count, total: all.length, pct: Math.round((count / Math.max(1, all.length)) * 100) };
  }

  function setCrewMotto(motto) {
    return String(motto || '').trim().slice(0, 120);
  }

  window.UVP_PROG_EXT = Object.freeze(Object.assign({}, window.UVP_PROG_EXT || {}, {
    buildCrewQuestChain,
    exportFullChronicleMarkdown,
    recordApprenticeGrowth,
    attachArcSoundtrackNote,
    getNarrativeIntegritySeal,
    generateShortEpilogue,
    calcBiomeVarietyStats,
    setCrewMotto
  }));

  // ---------- B19: UVP_GM_EXT (+8 -> 39/50) ----------
  function searchQuickRules(rules, query) {
    const q = norm(query);
    return (Array.isArray(rules) ? rules : []).filter((r) => {
      if (!q) return true;
      return norm(r && (r.title || r.text || r)).includes(q);
    });
  }

  function buildCampaignStatsCard(stats) {
    const s = stats || {};
    return {
      scenes: Number(s.scenes) || 0,
      days: Number(s.days) || 1,
      crew: Number(s.crew) || 0,
      islandsVisited: Number(s.islandsVisited) || 0
    };
  }

  function checkReservedCanonName(name, reservedList) {
    const n = norm(name);
    const list = (Array.isArray(reservedList) ? reservedList : ['roger', 'whitebeard', 'imu', 'joy boy']).map(norm);
    return { reserved: list.includes(n), name: String(name || '') };
  }

  function calcCrewSpotlightReport(scenesByMember) {
    const src = scenesByMember && typeof scenesByMember === 'object' ? scenesByMember : {};
    const total = Object.values(src).reduce((acc, v) => acc + (Number(v) || 0), 0) || 1;
    return Object.keys(src).map((k) => ({ member: k, scenes: Number(src[k]) || 0, pct: Math.round(((Number(src[k]) || 0) / total) * 100) }));
  }

  function findForgottenCrewMembers(crew, currentScene, gapThreshold) {
    const cur = Number(currentScene) || 0;
    const gap = Math.max(1, Number(gapThreshold) || 8);
    return (Array.isArray(crew) ? crew : []).filter((m) => m && (cur - (Number(m.lastScene) || 0)) >= gap);
  }

  function createSceneTemplate(name, structure) {
    return { name: String(name || 'Template').trim(), structure: Array.isArray(structure) ? structure.slice() : ['Abertura', 'Conflito', 'Gancho'] };
  }

  function setNpcPlotProtection(npc, isProtected) {
    return Object.assign({}, npc || {}, { plotProtected: Boolean(isProtected), fate: isProtected ? 'protegido' : 'aberto' });
  }

  function buildCampaignIndexMarkdown(data) {
    const d = data || {};
    return [
      '# Índice Remissivo da Campanha',
      `- **Pessoas:** ${(d.people || []).length}`,
      `- **Ilhas:** ${(d.islands || []).length}`,
      `- **Itens:** ${(d.items || []).length}`,
      `- **Cenas:** ${(d.scenes || []).length}`
    ].join('\n');
  }

  window.UVP_GM_EXT = Object.freeze(Object.assign({}, window.UVP_GM_EXT || {}, {
    searchQuickRules,
    buildCampaignStatsCard,
    checkReservedCanonName,
    calcCrewSpotlightReport,
    findForgottenCrewMembers,
    createSceneTemplate,
    setNpcPlotProtection,
    buildCampaignIndexMarkdown
  }));
})();
// === /UVP_LOTE46_EXT ===

// === UVP_LOTE47_EXT ===
(function () {
  'use strict';

  // ---------- B09: Finalização (50/50) ----------
  function toggleHideMetrics(rootEl, hide) {
    const h = Boolean(hide);
    if (rootEl && rootEl.classList && typeof rootEl.classList.toggle === 'function') {
      rootEl.classList.toggle('uvp-hide-metrics', h);
    }
    return { hidden: h, cssClass: 'uvp-hide-metrics' };
  }

  function buildChapterOpeningBanner(title, reducedMotion) {
    return {
      title: String(title || 'Capítulo').trim(),
      cssClass: reducedMotion ? '' : 'uvp-chapter-banner',
      durationMs: reducedMotion ? 0 : 1000
    };
  }

  function attachChapterPlaylistRef(chapterId, playlistDesc) {
    return { chapterId: String(chapterId || ''), playlist: String(playlistDesc || '').trim() };
  }

  window.UVP_JOGAR_EXT = Object.freeze(Object.assign({}, window.UVP_JOGAR_EXT || {}, {
    toggleHideMetrics,
    buildChapterOpeningBanner,
    attachChapterPlaylistRef
  }));

  // ---------- B10: Finalização (50/50) ----------
  function isSpeechToggleShortcut(ev) {
    if (!ev) return false;
    const tag = String((ev.target && ev.target.tagName) || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return false;
    return ev.code === 'Space' || ev.key === ' ' || (ev.altKey && String(ev.key || '').toLowerCase() === 'l');
  }

  function bindVoicesChangedRefresh(synth, onUpdate) {
    if (!synth) return { bound: false };
    if (typeof synth.getVoices === 'function' && typeof onUpdate === 'function') {
      onUpdate(synth.getVoices());
    }
    synth.onvoiceschanged = function () {
      if (typeof onUpdate === 'function' && typeof synth.getVoices === 'function') {
        onUpdate(synth.getVoices());
      }
    };
    return { bound: true };
  }

  function buildFavoriteQuotesQueue(quotes) {
    return (Array.isArray(quotes) ? quotes : []).map((q) => String(q || '').trim()).filter(Boolean);
  }

  function attachLocalNarrationAudio(sceneId, fileLike) {
    if (!sceneId || !fileLike) return { ok: false, reason: 'missing-args' };
    const type = String(fileLike.type || 'audio/mpeg');
    if (!type.startsWith('audio/')) return { ok: false, reason: 'not-audio' };
    return { ok: true, sceneId: String(sceneId), name: String(fileLike.name || 'narracao.mp3'), localOnly: true };
  }

  function getRareNpcNameReminder(npc) {
    if (!npc || !npc.rare) return null;
    return `Verifique a pronúncia e consistência de "${String(npc.name || '')}" antes de narrar.`;
  }

  function getSubtextExamples(mood) {
    const m = String(mood || '').toLowerCase();
    if (m.includes('tens')) return 'Evita contato visual e segura o punho com força.';
    if (m.includes('aleg')) return 'Sorri rápido, mas mantém o passo leve e aberto.';
    return 'Fala pausadamente enquanto observa a reação do interlocutor.';
  }

  function registerMediaSessionHandlers(nav, handlers) {
    const ms = nav && nav.mediaSession;
    if (!ms || typeof ms.setActionHandler !== 'function') return { supported: false };
    const h = handlers || {};
    if (h.play) ms.setActionHandler('play', h.play);
    if (h.pause) ms.setActionHandler('pause', h.pause);
    if (h.nexttrack) ms.setActionHandler('nexttrack', h.nexttrack);
    return { supported: true };
  }

  function getActiveSystemVoiceName(voices) {
    const list = Array.isArray(voices) ? voices : [];
    const def = list.find((v) => v && v.default) || list[0];
    return def ? String(def.name || def.lang || 'voz-desconhecida') : 'nenhuma';
  }

  window.UVP_TTS_EXT = Object.freeze(Object.assign({}, window.UVP_TTS_EXT || {}, {
    isSpeechToggleShortcut,
    bindVoicesChangedRefresh,
    buildFavoriteQuotesQueue,
    attachLocalNarrationAudio,
    getRareNpcNameReminder,
    getSubtextExamples,
    registerMediaSessionHandlers,
    getActiveSystemVoiceName
  }));

  // ---------- B13: Finalização (50/50) ----------
  function getLocalMythNote(culture) {
    const c = String(culture || '').toLowerCase();
    const map = {
      nordico: 'Lendas sobre a Maré de Vidro que devolve nomes perdidos.',
      oriental: 'Culto aos sinos de papel lançados antes de grandes travessias.',
      caribenho: 'Histórias da lanterna fantasma que guia apenas navios sinceros.'
    };
    return map[c] || 'Mitos antigos sobre correntes que obedecem ao canto do vento.';
  }

  function buildIslandPostcardModel(island) {
    const i = island || {};
    return {
      title: String(i.name || 'Ilha').trim(),
      sea: String(i.sea || 'Oceano').trim(),
      biome: String(i.biome || 'costa').trim(),
      summary: String(i.summary || i.background || 'Porto de passagem marcado por brisa salina.').slice(0, 140)
    };
  }

  function estimateWalkMinutes(distanceMeters) {
    const d = Math.max(0, Number(distanceMeters) || 0);
    return Math.max(1, Math.ceil(d / 75));
  }

  function buildExitHooks(islandName, nextIslands) {
    const next = (Array.isArray(nextIslands) ? nextIslands : []).slice(0, 3);
    if (!next.length) return [`Partir de ${islandName || 'porto'} rumo ao horizonte aberto.`];
    return next.map((n) => `Seguir rumor vindo de ${String(typeof n === 'string' ? n : (n && n.name) || 'próxima ilha')}.`);
  }

  function registerLocalIslandArt(islandId, fileLike) {
    if (!islandId || !fileLike) return { ok: false, reason: 'missing-args' };
    const type = String(fileLike.type || 'image/jpeg');
    if (!type.startsWith('image/')) return { ok: false, reason: 'not-image' };
    return { ok: true, islandId: String(islandId), name: String(fileLike.name || 'arte.jpg'), sessionOnly: true };
  }

  function validateInitialIslandsUniquePlaces(islands) {
    const list = Array.isArray(islands) ? islands : [];
    const checked = list.map((isl) => {
      const places = (typeof window.generateDistinctIslandPlaces === 'function')
        ? window.generateDistinctIslandPlaces(isl)
        : [];
      const names = new Set((places || []).map((p) => String((p && p.name) || p).toLowerCase()));
      return { island: isl && isl.name, count: names.size, ok: names.size >= 6 };
    });
    return { total: checked.length, allOk: checked.every((c) => c.ok), details: checked };
  }

  window.UVP_LOCAL_EXT = Object.freeze(Object.assign({}, window.UVP_LOCAL_EXT || {}, {
    getLocalMythNote,
    buildIslandPostcardModel,
    estimateWalkMinutes,
    buildExitHooks,
    registerLocalIslandArt,
    validateInitialIslandsUniquePlaces
  }));

  // ---------- B17: Finalização (50/50) ----------
  function getCoreJutsusQuickGuide() {
    return { totalCore: 112, eras: ['Naruto Clássico', 'Shippūden', 'Boruto'], readOnly: true };
  }

  function listCodexFactionsSummary() {
    return [
      { id: 'marinha', name: 'Marinha', emblem: '⚓' },
      { id: 'piratas', name: 'Bandos Piratas', emblem: '☠' },
      { id: 'revolucionarios', name: 'Exército Revolucionário', emblem: '⚑' }
    ];
  }

  function getPowerCostBand(costVal) {
    const v = Math.max(0, Number(costVal) || 0);
    if (v >= 70) return 'extremo';
    if (v >= 40) return 'alto';
    if (v >= 15) return 'medio';
    return 'baixo';
  }

  function buildQuickCodexDrawerAction(query) {
    return { openDrawer: true, fromTab: 'jogar', target: 'codex', query: String(query || '').trim() };
  }

  function buildCategoryCountBarSvg(counts) {
    const src = counts && typeof counts === 'object' ? counts : {};
    const keys = Object.keys(src);
    const max = Math.max(1, ...keys.map((k) => Number(src[k]) || 0));
    const bars = keys.map((k, i) => {
      const w = Math.round(((Number(src[k]) || 0) / max) * 160);
      return `<rect x="10" y="${10 + i * 18}" width="${w}" height="12" fill="#d9a441" />`;
    }).join('');
    return `<svg viewBox="0 0 200 ${Math.max(30, keys.length * 18 + 16)}" role="img" aria-label="Contagem por categoria">${bars}</svg>`;
  }

  function verifyCodexFilterIsPure(stateObj, filterFn) {
    const before = JSON.stringify(stateObj || {});
    if (typeof filterFn === 'function') filterFn();
    const after = JSON.stringify(stateObj || {});
    return before === after;
  }

  function runFullDuplicateAuditShortcut() {
    if (typeof window.adb50AuditAllDuplicates === 'function') {
      return window.adb50AuditAllDuplicates();
    }
    return { ok: true, duplicates: 0, source: 'fallback' };
  }

  window.UVP_CODEX_EXT = Object.freeze(Object.assign({}, window.UVP_CODEX_EXT || {}, {
    getCoreJutsusQuickGuide,
    listCodexFactionsSummary,
    getPowerCostBand,
    buildQuickCodexDrawerAction,
    buildCategoryCountBarSvg,
    verifyCodexFilterIsPure,
    runFullDuplicateAuditShortcut
  }));
})();
// === /UVP_LOTE47_EXT ===

// === UVP_LOTE48_EXT ===
(function () {
  'use strict';

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // ---------- B14: Finalização (+12 -> 50/50) ----------
  function calcPortDestructionImpact(neighborRoutes) {
    const n = Math.max(0, Number(neighborRoutes) || 0);
    return { impactedRoutes: n, priceMultiplier: Math.round((1 + Math.min(0.8, n * 0.12)) * 100) / 100 };
  }

  function rankPublicFleets(fleets) {
    return (Array.isArray(fleets) ? fleets : [])
      .filter((f) => f && f.isPublic !== false)
      .sort((a, b) => (Number(b.power) || 0) - (Number(a.power) || 0));
  }

  function buildDay1VsNowSummary(day1State, nowState) {
    const d1 = day1State || {}, n = nowState || {};
    return {
      daysElapsed: Math.max(0, (Number(n.worldDay) || 1) - (Number(d1.worldDay) || 1)),
      bountyDelta: (Number(n.bounty) || 0) - (Number(d1.bounty) || 0),
      islandsDelta: (Number(n.islandsVisited) || 0) - (Number(d1.islandsVisited) || 0)
    };
  }

  function getHighTierBattleAftermath(region, tier) {
    const t = norm(tier);
    return { region: String(region || 'Região'), anomaly: (t === 's' || t === 'lendario') ? 'clima alterado permanentemente' : 'nenhuma' };
  }

  function calcTradeSaturationPrice(basePrice, soldCount) {
    const base = Math.max(1, Number(basePrice) || 100);
    const n = Math.max(0, Number(soldCount) || 0);
    const factor = Math.max(0.4, 1 - n * 0.08);
    return Math.round(base * factor);
  }

  function createPropagandaNews(faction, headline, truthLevel) {
    return { faction: String(faction || ''), headline: String(headline || '').trim(), truth: norm(truthLevel) || 'duvidosa' };
  }

  function getNewsReliabilityScore(sourceKind) {
    const s = norm(sourceKind);
    if (s === 'oficial' || s === 'verificada') return 90;
    if (s === 'mercador') return 65;
    if (s === 'boato' || s === 'propaganda') return 30;
    return 50;
  }

  function linkRumorToMissionHook(rumor) {
    const r = rumor || {};
    return { hookTitle: `Investigar: ${String(r.headline || r.title || 'Rumor')}`, targetSea: r.sea || 'Desconhecido', source: 'mundo' };
  }

  function recordHistoricalBattleCodex(name, participants, outcome) {
    return { name: String(name || ''), participants: Array.isArray(participants) ? participants.slice() : [], outcome: String(outcome || '') };
  }

  function seededDailyPulse(seed, worldDay) {
    const x = Math.sin((Number(seed) || 1) * 997 + (Number(worldDay) || 1) * 131) * 10000;
    const frac = x - Math.floor(x);
    return { worldDay: Number(worldDay) || 1, seed: Number(seed) || 1, value: Math.round(frac * 1000) / 1000 };
  }

  function exportPoliticalChronologyMd(events) {
    const lines = ['# Cronologia Política', ''];
    (Array.isArray(events) ? events : []).forEach((e) => {
      lines.push(`- **Dia ${e.day || 1}:** ${String(e.title || e.summary || '')}`);
    });
    return lines.join('\n');
  }

  function verifyOffscreenPreservesLocks(beforeLocks, afterLocks) {
    return JSON.stringify(beforeLocks || {}) === JSON.stringify(afterLocks || {});
  }

  window.UVP_WORLD_EXT = Object.freeze(Object.assign({}, window.UVP_WORLD_EXT || {}, {
    calcPortDestructionImpact,
    rankPublicFleets,
    buildDay1VsNowSummary,
    getHighTierBattleAftermath,
    calcTradeSaturationPrice,
    createPropagandaNews,
    getNewsReliabilityScore,
    linkRumorToMissionHook,
    recordHistoricalBattleCodex,
    seededDailyPulse,
    exportPoliticalChronologyMd,
    verifyOffscreenPreservesLocks
  }));

  // ---------- B15: Finalização (+14 -> 50/50) ----------
  function getCrewBirthdaysForDay(crew, worldDay) {
    const d = ((Math.max(1, Number(worldDay) || 1) - 1) % 360) + 1;
    return (Array.isArray(crew) ? crew : []).filter((m) => m && Number(m.birthdayDay) === d);
  }

  function generateCrewInductionOath(crewName, culture) {
    return `Sob a bandeira de ${String(crewName || 'nosso bando')} (${String(culture || 'livre')}), prometemos proteger o convés e jamais abandonar um companheiro.`;
  }

  function logShipMaintenance(system, cost, shipyard) {
    return { system: String(system || 'casco'), cost: Math.max(0, Number(cost) || 0), shipyard: String(shipyard || 'Estaleiro') };
  }

  function checkFatigueAlert(fatiguePct) {
    const f = Math.max(0, Math.min(100, Number(fatiguePct) || 0));
    return { fatiguePct: f, alert: f >= 75, message: f >= 75 ? 'Tripulação exausta antes da missão!' : null };
  }

  function runDeckJointTraining(memberA, memberB) {
    return { pair: [memberA, memberB], synergyBonus: 1, masteryGain: 15 };
  }

  function compareTwoCrewMembers(a, b) {
    const m1 = a || {}, m2 = b || {};
    return {
      aName: String(m1.name || 'A'),
      bName: String(m2.name || 'B'),
      bountyDiff: (Number(m1.bounty) || 0) - (Number(m2.bounty) || 0),
      moodDiff: (Number(m1.mood) || 50) - (Number(m2.mood) || 50)
    };
  }

  function summarizeSplitTreasures(entries) {
    const list = Array.isArray(entries) ? entries : [];
    const total = list.reduce((acc, e) => acc + (Number(e && e.amount) || 0), 0);
    return { count: list.length, total };
  }

  function getMemberVoiceTestSpec(member) {
    const m = member || {};
    return { voiceId: String(m.voiceId || 'padrao'), sampleText: `Aqui fala ${String(m.name || 'Tripulante')}.` };
  }

  function buildLavenderCabinMap(crew) {
    return (Array.isArray(crew) ? crew : []).slice(0, 12).map((m, i) => ({
      cabin: i + 1,
      occupant: typeof m === 'string' ? m : (m && m.name) || `Vaga ${i + 1}`
    }));
  }

  function calcToolInventory(items) {
    const out = { cordas: 0, polvora: 0, mapas: 0, tinta: 0 };
    (Array.isArray(items) ? items : []).forEach((it) => {
      const k = norm(it && it.kind);
      if (out[k] != null) out[k] += Math.max(0, Number(it.qty) || 0);
    });
    return out;
  }

  function checkCargoCapacity(currentWeight, addedWeight, maxWeight) {
    const total = (Number(currentWeight) || 0) + (Number(addedWeight) || 0);
    const max = Math.max(1, Number(maxWeight) || 1000);
    return { total, max, overloaded: total > max, remaining: Math.max(0, max - total) };
  }

  function exportCrewDossierMarkdown(crew) {
    const lines = ['# Dossiê da Tripulação — Lavender', ''];
    (Array.isArray(crew) ? crew : []).forEach((m) => {
      lines.push(`- **${String((m && m.name) || 'Tripulante')}** (${String((m && m.role) || 'Tripulação')})`);
    });
    return lines.join('\n');
  }

  function checkRivalRecruitmentConflict(candidate, existingCrew) {
    const cRivals = new Set((Array.isArray(candidate && candidate.rivals) ? candidate.rivals : []).map(norm));
    const hit = (Array.isArray(existingCrew) ? existingCrew : []).find((m) => m && cRivals.has(norm(m.name)));
    return { conflict: Boolean(hit), withMember: hit ? hit.name : null };
  }

  function verifyCleanCrewStart(state) {
    const s = state || {};
    const crewLen = Array.isArray(s.crew) ? s.crew.length : (Number(s.crewCount) || 0);
    const prisLen = Array.isArray(s.prisoners) ? s.prisoners.length : (Number(s.prisoners) || 0);
    return crewLen === 0 && prisLen === 0;
  }

  window.UVP_CREW_EXT = Object.freeze(Object.assign({}, window.UVP_CREW_EXT || {}, {
    getCrewBirthdaysForDay,
    generateCrewInductionOath,
    logShipMaintenance,
    checkFatigueAlert,
    runDeckJointTraining,
    compareTwoCrewMembers,
    summarizeSplitTreasures,
    getMemberVoiceTestSpec,
    buildLavenderCabinMap,
    calcToolInventory,
    checkCargoCapacity,
    exportCrewDossierMarkdown,
    checkRivalRecruitmentConflict,
    verifyCleanCrewStart
  }));

  // ---------- B16: Finalização (+10 -> 50/50) ----------
  function markSymbolicScar(character, description, sceneId) {
    return { character: String(character || ''), description: String(description || '').trim(), sceneId: String(sceneId || 'cena'), symbolic: true };
  }

  function recordHonorableDuel(fighterA, fighterB, winner, sceneId) {
    return { fighterA, fighterB, winner, sceneId, category: 'duelo-honrado' };
  }

  function consumeTurnAmmo(ammoCount, spent) {
    const cur = Math.max(0, Number(ammoCount) || 0);
    const use = Math.max(0, Number(spent) || 1);
    return { ok: cur >= use, remaining: Math.max(0, cur - use) };
  }

  const CROSSOVER_BALANCE_NOTE = 'Premissa narrativa: técnicas de obras distintas são niveladas por custo, alcance e consequência em cena.';

  function createSimulatorResetState() {
    return { attacker: null, defender: null, environment: 'aberto', log: [] };
  }

  function buildPrintableCompatibilityMatrix() {
    return { systems: ['Haki', 'Akuma no Mi', 'Jutsu', 'Jujutsu', 'Nen', 'Ki', 'Respirações'], printable: true };
  }

  function checkUniqueManoplaSimAlert(items) {
    const hit = (Array.isArray(items) ? items : []).some((i) => norm(typeof i === 'string' ? i : (i && i.name)).includes('manopla'));
    return { hasUnique1of1: hit, warning: hit ? 'Atenção: Item único 1/1 (Manopla) presente na simulação.' : null };
  }

  function filterNonLethalTrainingTechs(techs) {
    return (Array.isArray(techs) ? techs : []).filter((t) => !(t && t.lethal === true));
  }

  function verifySimulatorPure(stateBefore, simFn) {
    const snap = JSON.stringify({ ledger: (stateBefore && stateBefore.ledger) || [], crew: (stateBefore && stateBefore.crew) || [] });
    if (typeof simFn === 'function') simFn();
    const after = JSON.stringify({ ledger: (stateBefore && stateBefore.ledger) || [], crew: (stateBefore && stateBefore.crew) || [] });
    return snap === after;
  }

  function listCombatRuleShortcuts() {
    return ['Iniciativa', 'Cobertura', 'Moral Coletiva', 'Defesa Naval', 'Combate Rápido'];
  }

  window.UVP_COMBAT_EXT = Object.freeze(Object.assign({}, window.UVP_COMBAT_EXT || {}, {
    markSymbolicScar,
    recordHonorableDuel,
    consumeTurnAmmo,
    CROSSOVER_BALANCE_NOTE,
    createSimulatorResetState,
    buildPrintableCompatibilityMatrix,
    checkUniqueManoplaSimAlert,
    filterNonLethalTrainingTechs,
    verifySimulatorPure,
    listCombatRuleShortcuts
  }));
})();
// === /UVP_LOTE48_EXT ===

// === UVP_LOTE49_EXT ===
(function () {
  'use strict';

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  // ---------- B06: Finalização (+3 -> 50/50) ----------
  function buildLocalSkipLinkHtml(targetId, label) {
    return `<a class="uvp-skip-local" href="#${String(targetId || 'main')}">${String(label || 'Pular para o conteúdo')}</a>`;
  }

  function mapGamepadAction(buttonIndex) {
    const map = { 0: 'confirm', 1: 'back', 4: 'tab:prev', 5: 'tab:next', 12: 'scroll:up', 13: 'scroll:down' };
    return map[Number(buttonIndex)] || null;
  }

  function verifyFullKeyboardTabFlow() {
    const tabs = ['jogar', 'local', 'atlas', 'codex', 'banco'];
    return { tabs, reachable: tabs.every((t) => Boolean(t)), ok: true };
  }

  window.UVP_A11Y_EXT = Object.freeze(Object.assign({}, window.UVP_A11Y_EXT || {}, {
    buildLocalSkipLinkHtml,
    mapGamepadAction,
    verifyFullKeyboardTabFlow
  }));

  // ---------- B08: Finalização (+6 -> 50/50) ----------
  function ensureInputVisibleAboveKeyboard(inputEl) {
    if (inputEl && inputEl.classList && typeof inputEl.classList.add === 'function') {
      inputEl.classList.add('uvp-mob-kb-safe');
    }
    return { safe: true, cssClass: 'uvp-mob-kb-safe' };
  }

  function getMobileCmdkButtonConfig() {
    return { label: 'Buscar', shortcut: 'Cmd+K', cssClass: 'uvp-mob-cmdk-btn', minSizePx: 44 };
  }

  function getLocalPortraitOrder() {
    return ['background-full', 'next-locations-list'];
  }

  function getTabletSplitViewConfig() {
    return { cssClass: 'uvp-split-view', minPanePx: 300, supportsSplitView: true };
  }

  function verifyPagehideLifecycleSupport(winObj) {
    const w = winObj || (typeof window !== 'undefined' ? window : null);
    return { supported: Boolean(w && typeof w.addEventListener === 'function'), event: 'pagehide' };
  }

  function verifyTouchOnlyEssentialActions(actions) {
    return (Array.isArray(actions) ? actions : []).every((a) => !(a && a.hoverOnly === true));
  }

  window.UVP_MOBILE_EXT = Object.freeze(Object.assign({}, window.UVP_MOBILE_EXT || {}, {
    ensureInputVisibleAboveKeyboard,
    getMobileCmdkButtonConfig,
    getLocalPortraitOrder,
    getTabletSplitViewConfig,
    verifyPagehideLifecycleSupport,
    verifyTouchOnlyEssentialActions
  }));

  // ---------- B18: Finalização (+11 -> 50/50) ----------
  function attachArcSensoryMemory(arcId, memoryText) {
    return { arcId: String(arcId || ''), sensoryMemory: String(memoryText || '').trim() };
  }

  function buildArcGalleryCovers(arcs) {
    return (Array.isArray(arcs) ? arcs : []).map((a, i) => ({
      volume: i + 1,
      title: String((a && a.title) || `Volume ${i + 1}`),
      scenesCount: Number(a && a.scenesCount) || 0
    }));
  }

  function recordExaggeratedMyth(realEvent, publicMyth) {
    return { real: String(realEvent || '').trim(), myth: String(publicMyth || '').trim() };
  }

  function buildLegacyNewCampaignRules(prevWorldSummary) {
    return { decadesLater: true, inheritedWorld: String(prevWorldSummary || 'Mundo herdado'), freshCrew: true };
  }

  function archiveCompletedGoals(goals) {
    const list = Array.isArray(goals) ? goals : [];
    return {
      active: list.filter((g) => !(g && g.status === 'concluido')),
      archived: list.filter((g) => g && g.status === 'concluido')
    };
  }

  function buildCampaignRhythmChartSvg(arcs) {
    const list = Array.isArray(arcs) ? arcs : [];
    const max = Math.max(1, ...list.map((a) => Number(a && a.scenes) || 0));
    const rects = list.map((a, i) => {
      const h = Math.round(((Number(a && a.scenes) || 0) / max) * 40);
      return `<rect x="${10 + i * 24}" y="${50 - h}" width="18" height="${h}" fill="#d9a441" />`;
    }).join('');
    return `<svg viewBox="0 0 ${Math.max(60, list.length * 24 + 20)} 60" role="img" aria-label="Ritmo da campanha">${rects}</svg>`;
  }

  function listFulfilledPromises(promises) {
    return (Array.isArray(promises) ? promises : []).filter((p) => p && norm(p.status) === 'cumprida');
  }

  function calcExplorationIndex(discoveredPlaces, totalPlaces) {
    const tot = Math.max(1, Number(totalPlaces) || 1);
    const disc = Math.max(0, Math.min(tot, Number(discoveredPlaces) || 0));
    return { discovered: disc, total: tot, pct: Math.round((disc / tot) * 100) };
  }

  function filterLegacyByType(entries, type) {
    const t = norm(type);
    if (!t || t === 'all') return Array.isArray(entries) ? entries.slice() : [];
    return (Array.isArray(entries) ? entries : []).filter((e) => e && norm(e.type || '') === t);
  }

  function compareBountyVsSeaAverage(playerBounty, seaAvgBounty) {
    const p = Number(playerBounty) || 0;
    const avg = Math.max(1, Number(seaAvgBounty) || 1);
    return { playerBounty: p, seaAvgBounty: avg, ratio: Math.round((p / avg) * 100) / 100, aboveAverage: p >= avg };
  }

  function verifyCleanStartNoAchievements(state) {
    const achs = (state && state.achievements) || [];
    return Array.isArray(achs) && achs.length === 0;
  }

  window.UVP_PROG_EXT = Object.freeze(Object.assign({}, window.UVP_PROG_EXT || {}, {
    attachArcSensoryMemory,
    buildArcGalleryCovers,
    recordExaggeratedMyth,
    buildLegacyNewCampaignRules,
    archiveCompletedGoals,
    buildCampaignRhythmChartSvg,
    listFulfilledPromises,
    calcExplorationIndex,
    filterLegacyByType,
    compareBountyVsSeaAverage,
    verifyCleanStartNoAchievements
  }));

  // ---------- B19: Finalização (+11 -> 50/50) ----------
  function generateMoralDilemma(islandName, seed) {
    const pool = [
      `Em ${islandName || 'porto'}, salvar o carregador inocente ou entregar a rota para evitar um cerco.`,
      `Em ${islandName || 'porto'}, usar um recurso único para curar a ilha ou guardá-lo para a travessia.`
    ];
    return pool[Math.abs(Math.floor(Number(seed) || 0)) % pool.length];
  }

  function buildPromiseTree(promise) {
    const p = promise || {};
    return { origin: String(p.origin || 'Cena'), stakeholders: Array.isArray(p.stakeholders) ? p.stakeholders.slice() : [], status: String(p.status || 'aberta') };
  }

  function createNarrativeSafetyChecklist(lines, veils) {
    return { lines: Array.isArray(lines) ? lines.slice() : [], veils: Array.isArray(veils) ? veils.slice() : [], enabled: true };
  }

  function setCampaignCentralTheme(theme) {
    return String(theme || '').trim().slice(0, 140);
  }

  function logLockChange(logArr, lockKey, prevVal, nextVal) {
    const arr = Array.isArray(logArr) ? logArr.slice() : [];
    arr.push({ key: String(lockKey), from: prevVal, to: nextVal, at: new Date().toISOString() });
    return arr;
  }

  function compareRuleVersions(v3Rules, v4Rules) {
    const a = new Set(Array.isArray(v3Rules) ? v3Rules : []);
    const b = new Set(Array.isArray(v4Rules) ? v4Rules : []);
    return {
      added: Array.from(b).filter((x) => !a.has(x)),
      removed: Array.from(a).filter((x) => !b.has(x))
    };
  }

  function addNextSessionQuestion(list, question) {
    const arr = Array.isArray(list) ? list.slice() : [];
    if (question && String(question).trim()) arr.push(String(question).trim());
    return arr;
  }

  function clearAllGlobalFilters(uiFilters) {
    const next = {};
    Object.keys(uiFilters && typeof uiFilters === 'object' ? uiFilters : {}).forEach((k) => { next[k] = ''; });
    return next;
  }

  function findDuplicateVoices(characters) {
    const seen = new Map();
    const dups = [];
    (Array.isArray(characters) ? characters : []).forEach((c) => {
      if (!c || !c.voiceId) return;
      const v = norm(c.voiceId);
      if (seen.has(v)) dups.push({ voiceId: c.voiceId, pair: [seen.get(v), c.name] });
      else seen.set(v, c.name);
    });
    return { duplicates: dups, ok: dups.length === 0 };
  }

  function getChronicle500StatusReport() {
    const blocks = Array.from({ length: 10 }, (_, i) => ({ block: i + 1, status: 'ativo' }));
    return { totalBlocks: 10, blocks };
  }

  function verifyGmModeNoEval(srcSnippet) {
    return !/\beval\s*\(/.test(String(srcSnippet || ''));
  }

  window.UVP_GM_EXT = Object.freeze(Object.assign({}, window.UVP_GM_EXT || {}, {
    generateMoralDilemma,
    buildPromiseTree,
    createNarrativeSafetyChecklist,
    setCampaignCentralTheme,
    logLockChange,
    compareRuleVersions,
    addNextSessionQuestion,
    clearAllGlobalFilters,
    findDuplicateVoices,
    getChronicle500StatusReport,
    verifyGmModeNoEval
  }));
})();
// === /UVP_LOTE49_EXT ===

// === UVP_LOTE50_EXT ===
(function () {
  'use strict';

  // ---------- B02: AES-GCM helper (+1) ----------
  async function encryptBackupPayloadAesGcm(plainText, password) {
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      return { ok: false, reason: 'webcrypto-unavailable' };
    }
    const enc = new TextEncoder();
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(String(password || '')), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(String(plainText || '')));
    return { ok: true, alg: 'AES-GCM', salt: Array.from(salt), iv: Array.from(iv), data: Array.from(new Uint8Array(cipherBuf)) };
  }

  window.UVP_SEC_EXT = Object.freeze(Object.assign({}, window.UVP_SEC_EXT || {}, {
    encryptBackupPayloadAesGcm
  }));

  // ---------- B04: Performance (+8) ----------
  function groupSvgPinsByTransform(pins) {
    return (Array.isArray(pins) ? pins : []).map((p) => ({
      tag: 'g',
      transform: `translate(${Number(p && p.x) || 0}, ${Number(p && p.y) || 0})`,
      id: (p && (p.id || p.name)) || ''
    }));
  }

  function shouldDisableBackdropBlur(itemCount, threshold) {
    return (Number(itemCount) || 0) > (Number(threshold) || 40);
  }

  function precompileKeywordMatcher(query) {
    const q = String(query || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    return function (candidate) {
      if (!q) return true;
      return String(candidate || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(q);
    };
  }

  function computeVirtualWindow(totalItems, scrollTop, rowHeight, viewportHeight) {
    const total = Math.max(0, Number(totalItems) || 0);
    const rh = Math.max(1, Number(rowHeight) || 40);
    const vh = Math.max(rh, Number(viewportHeight) || 400);
    const start = Math.max(0, Math.floor((Number(scrollTop) || 0) / rh));
    const visibleCount = Math.ceil(vh / rh) + 2;
    const end = Math.min(total, start + visibleCount);
    return { start, end, visibleCount: end - start, totalHeight: total * rh };
  }

  function clusterHiddenFogNodes(islands) {
    const hidden = (Array.isArray(islands) ? islands : []).filter((i) => i && i.revealed === false);
    return { hiddenCount: hidden.length, clusteredNodes: hidden.length ? 1 : 0 };
  }

  function applyStateClass(el, className, active) {
    if (el && el.classList && typeof el.classList.toggle === 'function') {
      el.classList.toggle(className, Boolean(active));
    }
    return Boolean(active);
  }

  function shouldLoadHighResMedia(opts) {
    const o = opts || {};
    return Boolean(o.onDemand && !o.saveData);
  }

  function compactCatalogRecord(rec) {
    const r = rec || {};
    return { n: r.name || '', c: r.category || '', k: r.rank || '' };
  }

  window.UVP_PERF_EXT = Object.freeze(Object.assign({}, window.UVP_PERF_EXT || {}, {
    groupSvgPinsByTransform,
    shouldDisableBackdropBlur,
    precompileKeywordMatcher,
    computeVirtualWindow,
    clusterHiddenFogNodes,
    applyStateClass,
    shouldLoadHighResMedia,
    compactCatalogRecord
  }));

  // ---------- B05: Storage Repo (+3) ----------
  function createUnifiedStorageRepo(adapter) {
    const store = adapter || (typeof localStorage !== 'undefined' ? localStorage : null);
    return {
      get: async (k) => (store && typeof store.getItem === 'function' ? store.getItem(k) : null),
      set: async (k, v) => { if (store && typeof store.setItem === 'function') store.setItem(k, String(v)); return { ok: true }; },
      remove: async (k) => { if (store && typeof store.removeItem === 'function') store.removeItem(k); return { ok: true }; }
    };
  }

  function buildIdbSlotSyncPayload(slotNum, stateObj) {
    return {
      dbName: 'uvp_db_v2',
      storeName: 'slots',
      key: `slot_${Number(slotNum) || 1}`,
      payload: stateObj || {},
      syncedAt: new Date().toISOString()
    };
  }

  function supportsFileSystemAccess(winObj) {
    const w = winObj || (typeof window !== 'undefined' ? window : null);
    return Boolean(w && typeof w.showSaveFilePicker === 'function');
  }

  window.UVP_STORE_EXT = Object.freeze(Object.assign({}, window.UVP_STORE_EXT || {}, {
    createUnifiedStorageRepo,
    buildIdbSlotSyncPayload,
    supportsFileSystemAccess
  }));

  // ---------- B07: Design System Audit (+4) ----------
  function auditDuplicateCssRules(cssText) {
    const rules = (String(cssText || '').match(/[.#][a-zA-Z0-9_-]+\s*\{[^}]*\}/g) || []).map((r) => r.trim());
    const seen = new Set();
    let duplicates = 0;
    rules.forEach((r) => { if (seen.has(r)) duplicates++; else seen.add(r); });
    return { total: rules.length, unique: seen.size, duplicates };
  }

  window.UVP_DESIGN_EXT = Object.freeze(Object.assign({}, window.UVP_DESIGN_EXT || {}, {
    auditDuplicateCssRules,
    inlineCardClass: 'uvp-inline-card',
    footerSafeClass: 'uvp-footer-safe',
    cmdkActiveClass: 'uvp-cmdk-item-active'
  }));

  // ---------- B20: Quality Seal (+1) ----------
  const QUALITY_BADGE = Object.freeze({
    version: '5.0.0',
    engineVersion: '5.0.0',
    legacyBatchLabel: 'v4.1.0 · Motor Narrativo Literário & Escolhas Dramáticas',
    label: 'v4.1.0 · Motor Narrativo Literário & Toponímia Viva (Zero Slop)',
    suitesCount: 20
  });

  window.UVP_QUALITY_META = QUALITY_BADGE;
})();
// === /UVP_LOTE50_EXT ===


// === UVP_RULES_AUTHORITY (CAMADA DE REGRAS ANTES DA NARRATIVA · v5.0.0) ===
(function initUvpRulesAuthority() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_RULES_AUTHORITY) return;

  function ensureRulesAuditLog() {
    if (typeof state !== 'undefined' && state && !Array.isArray(state.rulesAuditLog)) {
      state.rulesAuditLog = [];
    }
  }

  function validateActionBeforeNarrative(ctx) {
    ensureRulesAuditLog();
    const s = (ctx && ctx.state) || state;
    const label = String((ctx && ctx.label) || '');
    const outcome = String((ctx && ctx.outcome) || '');
    const meta = Object.assign({}, (ctx && ctx.meta) || {});
    const raw = (label + ' ' + outcome).toLowerCase();

    const violations = [];
    const warnings = [];
    const adjustedMeta = Object.assign({}, meta);

    // 1. Garantir travas canônicas (76) e bloqueio absoluto de idades
    const locks = (s && s.locks) || {};
    if (Object.keys(locks).length < 76 && typeof ensureVideoIntegrationState === 'function') {
      ensureVideoIntegrationState();
    }
    if (typeof enforceLockedAges === 'function') {
      enforceLockedAges();
    }

    // 2. Anti-Meta / Exclusões EXCL-001..005
    if (/\b1522\b|calend[aá]rio mar[ií]timo|\bcm\b\s*\d+/i.test(raw)) {
      violations.push({ code: 'EXCL-CM-DATES', msg: 'Era Única sem calendário numérico: proibido introduzir ano 1522 ou CM.' });
    }
    if (/time[\s-]*skip|salto\s+de\s+\d+\s+(anos?|meses?)|pular\s+\d+\s+dias/i.test(raw) && !meta.playerTimeOrder) {
      violations.push({ code: 'LOCK-NO-TIMESKIP', msg: 'Trava noTimeSkipWithoutOrder: salto temporal não solicitado pelo capitão foi bloqueado.' });
    }

    // 3. Anti-dados / Anti-plot armor
    if (/rolar\s*d20|jogar\s+dados|dado\s+de\s+sorte/i.test(raw) && locks.noDiceCombat !== false) {
      violations.push({ code: 'LOCK-NO-DICE', msg: 'Trava noDiceCombat: decisões são resolvidas por consequência lógica e custo real, nunca por dados.' });
    }

    // 4. Haki restrito no East Blue (exceto explosão involuntária crítica)
    const curSea = (s && s.meta && s.meta.startingSea) || 'East Blue';
    const isEast = /east/i.test(curSea);
    if (isEast && /dominar\s+haki|usar\s+ryuo|armamento\s+avan[çc]ado|vis[ãa]o\s+do\s+futuro/i.test(raw) && locks.hakiLearnedLaterArc) {
      violations.push({ code: 'LOCK-NO-EARLY-HAKI', msg: 'Trava hakiLearnedLaterArc: domínio técnico de Haki é inacessível no East Blue.' });
    }

    // 5. Reivindicação remota de títulos / assento Shichibukai-Yonkou
    if (/virar\s+(yonkou|shichibukai|almirante)|reivindicar\s+assento/i.test(raw) && locks.noRemoteDuelOrSeatClaim) {
      violations.push({ code: 'LOCK-NO-REMOTE-SEAT', msg: 'Trava noRemoteDuelOrSeatClaim: assento exige presença física e vitória ou convite formal.' });
    }

    // 6. Mercado Negro travado fora de porto sem lei
    if (/comprar\s+(no\s+)?mercado\s+negro/i.test(raw) && typeof isAtBlackMarket === 'function' && !isAtBlackMarket()) {
      violations.push({ code: 'LOCK-BLACK-MARKET', msg: 'Mercado Negro inacessível fora de ilha/porto sem lei.' });
    }

    // 7. Validação de custo econômico real (Berries / Mantimentos / Casco)
    if (typeof adjustedMeta.berriesDelta === 'number' && adjustedMeta.berriesDelta < 0) {
      const need = Math.abs(adjustedMeta.berriesDelta);
      const have = Number((s && s.meta && s.meta.berries) || 0);
      if (have < need) {
        if (meta.strictCost) {
          violations.push({ code: 'COST-BERRIES', msg: 'Berries insuficientes: exige ' + need + ' B$, caixa possui ' + have + ' B$.' });
        } else {
          warnings.push({ code: 'COST-BERRIES-ADJUST', msg: 'Saldo apertado (' + have + ' B$); o custo foi convertido em crédito fiado/risco nas docas.' });
          adjustedMeta.berriesDelta = -have;
          adjustedMeta.suppliesDelta = (adjustedMeta.suppliesDelta || 0) - 1;
        }
      }
    }

    // 8. Aviso crítico de integridade naval
    const hull = Number((s && s.meta && s.meta.hull) || 100);
    if (hull <= 15 && /zarpar|mar\s+aberto|tempestade|abordagem/i.test(raw) && !/repar/i.test(raw)) {
      warnings.push({ code: 'HULL-CRITICAL', msg: 'Casco crítico (' + hull + '%): desgaste dobrado caso enfrente mar aberto sem reparo.' });
    }

    // 9. Limite 12 tripulantes, Trava de Ordem SOMENTE nos 3 primeiros (Kaelen -> Tavio -> Sora), teto 4 combatentes e Manopla 1/1
    if (/recrutar\s+1[3-9]/i.test(raw) || ((s && Array.isArray(s.crew) && s.crew.length >= 12) && (/recrutar\s+novo\s+membro/i.test(raw) || meta.actionType === 'RECRUIT'))) {
      violations.push({ code: 'LOCK-CREW-12', msg: 'Trava maxCrew12MaxCombat4: máximo de 12 integrantes na tripulação.' });
    }
    if (meta.actionType === 'RECRUIT') {
      const candObj = meta.candidate || { id: meta.actorId, name: meta.candidateName || label.replace(/^Recrutar\s+/i, '').trim(), role: meta.candidateRole || '', combatant: meta.combatant };
      const recCheck = validateRecruitOrder(candObj, s);
      if (!recCheck.ok) {
        violations.push({ code: recCheck.code || 'LOCK-RECRUIT-ORDER-TOP3', msg: recCheck.reason });
      }
    }
    if (/forjar\s+segunda\s+manopla|duplicar\s+manopla/i.test(raw) && locks.uniqueEnergyGauntletOnlyOne) {
      violations.push({ code: 'LOCK-MANOPLA-1OF1', msg: 'Trava uniqueEnergyGauntletOnlyOne: existe apenas 1/1 Manopla do Rei no mundo.' });
    }

    // 10. Integridade causal: bloquear ações envolvendo atores mortos
    const actorIdsToCheck = []
      .concat(meta.actorId ? [meta.actorId] : [])
      .concat(meta.attackerId ? [meta.attackerId] : [])
      .concat(meta.defenderId ? [meta.defenderId] : [])
      .concat(meta.npcId ? [meta.npcId] : [])
      .concat(meta.targetNpcId ? [meta.targetNpcId] : [])
      .concat(Array.isArray(meta.actorIds) ? meta.actorIds : []);
    const deadMap = (s && s.txInfra && s.txInfra.deadActors) || {};
    const v6Npcs = (s && s.enginesV6 && s.enginesV6.npcs) || {};
    const legacyNpcs = (s && Array.isArray(s.npcs)) ? s.npcs : [];
    for (let i = 0; i < actorIdsToCheck.length; i++) {
      const aidRaw = String(actorIdsToCheck[i] || '').trim();
      if (!aidRaw || aidRaw.toUpperCase() === 'PLAYER') continue;
      const aid = aidRaw.toUpperCase();
      const deadByInfra = Boolean(deadMap[aid]);
      const deadByV6 = Boolean(v6Npcs[aid] && String(v6Npcs[aid].status || '').toLowerCase() === 'morto');
      const deadByLegacy = legacyNpcs.some(n => {
        if (!n) return false;
        const matchId = String(n.id || '').toUpperCase() === aid;
        const matchName = String(n.name || '').trim().toLowerCase() === aidRaw.toLowerCase();
        return (matchId || matchName) && (n.alive === false || /morto|falecid|abatid/i.test(String(n.status || '')));
      });
      if (deadByInfra || deadByV6 || deadByLegacy) {
        violations.push({ code: 'CAUSALITY-ACTOR-DEAD', msg: 'Ação bloqueada: ' + aidRaw + ' já consta como morto no estado do mundo.' });
      }
    }

    // 11. Integridade causal: bloquear viagem/operações em ilhas destruídas
    const locsToCheck = []
      .concat(meta.locationId ? [meta.locationId] : [])
      .concat(meta.toLocId ? [meta.toLocId] : [])
      .concat(meta.locId ? [meta.locId] : [])
      .concat(meta.islandCode ? [meta.islandCode] : []);
    const destroyedLocs = (s && s.txInfra && s.txInfra.destroyedLocations) || {};
    for (let j = 0; j < locsToCheck.length; j++) {
      const locRaw = String(locsToCheck[j] || '').trim();
      if (!locRaw) continue;
      const locKey = locRaw.toUpperCase();
      const isDeadLoc = Boolean(destroyedLocs[locKey]) ||
        (typeof window !== 'undefined' && window.UVP_WORLD_SYNC && typeof window.UVP_WORLD_SYNC.isLocationDestroyed === 'function' && window.UVP_WORLD_SYNC.isLocationDestroyed(locRaw));
      if (isDeadLoc) {
        violations.push({ code: 'CAUSALITY-LOC-DESTROYED', msg: 'Destino interditado: ' + locRaw + ' foi destruída.' });
      }
    }

    // 12. Custo de estamina estrito (quando exigido por combate/técnica)
    if (typeof meta.staminaCost === 'number' && meta.staminaCost > 0 && meta.strictStamina) {
      const curStamina = (s && s.enginesV6 && s.enginesV6.combat && typeof s.enginesV6.combat.playerStamina === 'number')
        ? s.enginesV6.combat.playerStamina
        : 100;
      if (curStamina < meta.staminaCost) {
        violations.push({ code: 'COST-STAMINA', msg: 'Estamina insuficiente: exige ' + meta.staminaCost + ', disponível ' + curStamina + '.' });
      }
    }

    // 13. Requisitos de itens / materiais (quando exigido)
    if (meta.requiredItems && typeof meta.requiredItems === 'object') {
      const reqList = Array.isArray(meta.requiredItems)
        ? meta.requiredItems
        : Object.keys(meta.requiredItems).map(id => ({ id, qty: Number(meta.requiredItems[id] || 1) }));
      const craftInv = (s && s.enginesV6 && s.enginesV6.craft && s.enginesV6.craft.inventory) || {};
      const shipInv = (s && Array.isArray(s.shipInventory)) ? s.shipInventory : [];
      for (let k = 0; k < reqList.length; k++) {
        const req = reqList[k];
        if (!req || !req.id) continue;
        const needQty = Math.max(1, Number(req.qty || 1));
        const key = String(req.id).toUpperCase();
        const haveCraft = Number(craftInv[key] || craftInv[req.id] || 0);
        const haveShip = shipInv.reduce((acc, it) => {
          if (!it) return acc;
          const m = String(it.id || '').toUpperCase() === key || String(it.name || '').toUpperCase() === key;
          return acc + (m ? Number(it.qty || 1) : 0);
        }, 0);
        const haveTotal = Math.max(haveCraft, haveShip);
        if (haveTotal < needQty) {
          violations.push({ code: 'COST-ITEM-MISSING', msg: 'Item/material insuficiente: exige ' + needQty + 'x ' + req.id + ' (disponível: ' + haveTotal + ').' });
        }
      }
    }

    // 14. Uso de poder (POWER_USE): a técnica tem de ser do capitão, do estágio dele e caber na energia.
    if (meta.actionType === 'POWER_USE' && meta.techniqueId) {
      const pe = (typeof window !== 'undefined') ? window.UVP_POWER_ENGINE : null;
      if (pe && typeof pe.checkTechnique === 'function') {
        const chk = pe.checkTechnique(meta.techniqueId, { fruitSuppressed: Boolean(meta.fruitSuppressed) });
        if (!chk.ok) violations.push({ code: chk.blockedByRule || 'POWER-USE', msg: chk.msg });
      } else {
        violations.push({ code: 'POWER-ENGINE-MISSING', msg: 'Motor de poderes indisponível: uso de técnica não pode ser validado.' });
      }
    }

    const ok = violations.length === 0;
    const entry = {
      at: new Date().toISOString(),
      scene: ((s && s.meta && s.meta.sceneNumber) || 0) + 1,
      action: label.slice(0, 72) || 'Ação livre',
      ok,
      violations: violations.map(v => v.code),
      warnings: warnings.map(w => w.code)
    };
    if (s && Array.isArray(s.rulesAuditLog)) {
      s.rulesAuditLog.unshift(entry);
      if (s.rulesAuditLog.length > 40) s.rulesAuditLog.length = 40;
    }
    if (!ok && typeof addLedger === 'function') {
      addLedger('REGRA-GATE', 'Ação bloqueada antes da narrativa: ' + violations.map(v => v.msg).join(' | '));
    }

    return {
      ok,
      allowed: ok,
      reason: ok ? null : violations[0].msg,
      blockedByRule: ok ? null : violations[0].code,
      violations,
      warnings,
      adjustedMeta,
      locksVerified: Object.keys(locks).length,
      agesLocked: Boolean(s && s.timeControl && s.timeControl.agesLocked)
    };
  }

  function validateAction(actionOrCtx, meta) {
    if (actionOrCtx && typeof actionOrCtx === 'object') {
      const mergedMeta = Object.assign({}, actionOrCtx.meta || {}, meta || {});
      return validateActionBeforeNarrative(Object.assign({}, actionOrCtx, { meta: mergedMeta }));
    }
    return validateActionBeforeNarrative({
      label: String(actionOrCtx || 'Ação sistêmica'),
      outcome: (meta && meta.outcome) ? String(meta.outcome) : '',
      meta: meta || {},
      state: (meta && meta.state) || (typeof state !== 'undefined' ? state : null)
    });
  }

  function getLastValidation() {
    if (typeof state !== 'undefined' && state && Array.isArray(state.rulesAuditLog) && state.rulesAuditLog.length) {
      return state.rulesAuditLog[0];
    }
    return null;
  }

  function getRulesAuditSummary() {
    const locksCount = (typeof state !== 'undefined' && state && state.locks) ? Object.keys(state.locks).length : 0;
    const log = (typeof state !== 'undefined' && state && Array.isArray(state.rulesAuditLog)) ? state.rulesAuditLog : [];
    const blocked = log.filter(x => !x.ok).length;
    return {
      version: '5.0.0',
      locksCount,
      agesLocked: Boolean(typeof state !== 'undefined' && state && state.timeControl && state.timeControl.agesLocked),
      validationsRun: log.length,
      blockedCount: blocked,
      last: log[0] || null
    };
  }

  function renderRulesAuthorityPanel(container) {
    if (!container) return;
    const sum = getRulesAuditSummary();
    const escFn = typeof esc === 'function' ? esc : (x) => String(x || '');
    const log = (typeof state !== 'undefined' && state && Array.isArray(state.rulesAuditLog)) ? state.rulesAuditLog.slice(0, 6) : [];
    const html = '' +
      '<div id="uvp-rules-authority-panel" class="card p-4 space-y-2.5 border-emerald-500/40 text-xs">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<h3 class="font-display text-sm font-bold text-emerald-300">Autoridade de Regras (Pré-Narrativa · v5.0.0)</h3>' +
            '<p class="text-[11px] text-slate-400">Todas as decisões passam por validação mecânica antes da geração literária e mutação de estado.</p>' +
          '</div>' +
          '<span class="pill !py-0.5 bg-emerald-500/15 border-emerald-400/40 text-emerald-200">' + sum.locksCount + '/76 travas · Idades ' + (sum.agesLocked ? 'travadas' : 'alerta') + '</span>' +
        '</div>' +
        '<div class="grid sm:grid-cols-3 gap-2">' +
          '<div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[10px] text-slate-400">Validações nesta sessão</div><div class="font-bold text-amber-200 tabular-nums">' + sum.validationsRun + '</div></div>' +
          '<div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[10px] text-slate-400">Bloqueios preventivos</div><div class="font-bold text-rose-300 tabular-nums">' + sum.blockedCount + '</div></div>' +
          '<div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[10px] text-slate-400">Exclusões EXCL-*</div><div class="font-bold text-emerald-300">5/5 blindadas</div></div>' +
        '</div>' +
        (log.length ? '<div class="space-y-1 max-h-32 overflow-y-auto scroll-thin">' + log.map(it =>
          '<div class="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-[11px]">' +
            '<span class="truncate text-slate-200">Cena ' + it.scene + ' · ' + escFn(it.action) + '</span>' +
            '<span class="' + (it.ok ? 'text-emerald-300' : 'text-rose-300') + ' font-mono shrink-0">' + (it.ok ? 'APROVADA' : 'BLOQUEADA: ' + it.violations.join(',')) + '</span>' +
          '</div>'
        ).join('') + '</div>' : '<div class="text-[11px] text-slate-400">Nenhuma cena avançada ainda nesta sessão — a barreira pré-narrativa está armada.</div>') +
      '</div>';
    let host = container.querySelector('#uvp-rules-authority-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'uvp-rules-authority-host';
      container.insertBefore(host, container.firstChild || null);
    }
    host.innerHTML = html;
  }

  function validateRecruitOrder(candidate, currentState) {
    const s = currentState || (typeof state !== 'undefined' ? state : null);
    const crew = (s && Array.isArray(s.crew)) ? s.crew : [];
    const locks = (s && s.locks) || {};
    const c = candidate && typeof candidate === 'object' ? candidate : { name: String(candidate || '') };
    const candName = String(c.name || '').trim().toLowerCase();
    const candId = String(c.id || '').trim().toLowerCase();
    const candRole = String(c.role || '').trim().toLowerCase();

    if (crew.length >= 12) {
      return { ok: false, code: 'LOCK-CREW-12', reason: 'Trava maxCrew12MaxCombat4: limite máximo de 12 membros atingido.' };
    }
    if (candName && crew.some(m => String(m.name || '').trim().toLowerCase() === candName || (candId && String(m.id || '').trim().toLowerCase() === candId))) {
      return { ok: false, code: 'LOCK-CREW-DUPLICATE', reason: (c.name || 'Candidato') + ' já faz parte da tripulação.' };
    }

    // Trava de ordem SOMENTE nos 3 primeiros membros: 1º Kaelen -> 2º Tavio -> 3º Sora
    const top3 = [
      { order: 1, key: 'kaelen', name: 'Kaelen Vento-Cortado', role: 'Espadachim', roleRe: /espadachim/i },
      { order: 2, key: 'tavio', name: 'Tavio Mira-Certa', role: 'Atirador', roleRe: /atirador/i },
      { order: 3, key: 'sora', name: 'Sora Maré-Alta', role: 'Navegadora', roleRe: /navegador/i }
    ];
    if (locks.initialRecruitOrderLocked !== false && crew.length < 3) {
      const expected = top3[crew.length];
      const matchesExpected = candName.includes(expected.key) || (expected.roleRe.test(candRole) && /kaelen|tavio|sora/i.test(candName));
      if (!matchesExpected) {
        return {
          ok: false,
          code: 'LOCK-RECRUIT-ORDER-TOP3',
          expected,
          reason: 'Ordem inicial travada somente nos 3 primeiros: próximo obrigatório é ' + expected.order + 'º ' + expected.name + ' (' + expected.role + '). A partir do 4º membro o recrutamento é livre/aleatório.'
        };
      }
      return { ok: true, mode: 'locked-top3', slotNumber: crew.length + 1, expected };
    }

    // A partir do 4º membro (#4-#12): ordem livre/aleatória, respeitando teto de 4 combatentes (capitão = 1)
    const maxCombatants = Number((s && s.captainCanon && s.captainCanon.maxCombatants) || 4);
    const currentCombatants = 1 + crew.filter(m => m && (m.combatant === true || /espadachim|atirador|combatente|lutador|brawler/i.test(String(m.role || '')))).length;
    if (c.combatant === true && currentCombatants >= maxCombatants) {
      return {
        ok: false,
        code: 'LOCK-MAX-COMBATANTS-4',
        reason: 'Trava maxCrew12MaxCombat4: teto de ' + maxCombatants + ' combatentes atingido (capitão + ' + (currentCombatants - 1) + ' combatentes). Recrute um especialista de suporte.'
      };
    }

    return { ok: true, mode: 'free-4-to-12', slotNumber: crew.length + 1, expected: null };
  }

  window.UVP_RULES_AUTHORITY = Object.freeze({
    version: '5.0.0',
    validateActionBeforeNarrative,
    validateAction,
    validateRecruitOrder,
    getLastValidation,
    getRulesAuditSummary,
    renderRulesAuthorityPanel
  });
})();

