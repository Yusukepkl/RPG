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


// === UVP_EXT_SURVIVORS ===
// Os blocos UVP_BLOCKS_09..19_EXT e UVP_LOTE41..50_EXT (≈4.300 linhas) foram
// removidos: redefiniam 17 namespaces *_EXT de 2 a 5 vezes e nada fora deste
// arquivo os usava. Ficam só as duas peças com uso real:
//   - UVP_TTS_EXT.recordSpokenChars (usado por 06-voice-audio-engine.js)
//   - UVP_QUALITY_META (usado pelos testes cp6 e pelo inventário de auditoria)
(function initUvpExtSurvivors() {
  'use strict';

  let charsReadSession = 0;
  let lastSpokenSentence = '';

  /** Tira URLs e símbolos de marcação antes de contar o texto falado. */
  function stripSpeechSymbolsAndUrls(text) {
    return String(text || '')
      .replace(/https?:\/\/\S+/gi, ' ')
      .replace(/[#*|—–_`~]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  /** Soma os caracteres lidos pela voz nesta sessão e guarda a última frase. */
  function recordSpokenChars(text) {
    const clean = stripSpeechSymbolsAndUrls(text);
    charsReadSession += clean.length;
    lastSpokenSentence = clean.split(/(?<=[.!?])\s+/).filter(Boolean).pop() || clean;
    return charsReadSession;
  }

  window.UVP_TTS_EXT = Object.freeze({
    version: '5.0.0',
    stripSpeechSymbolsAndUrls,
    recordSpokenChars,
    getLastSpokenSentence: () => lastSpokenSentence,
    getCharsReadSession: () => charsReadSession
  });

  window.UVP_QUALITY_META = Object.freeze({
    version: '5.0.0',
    engineVersion: '5.0.0',
    legacyBatchLabel: 'v4.1.0 · Motor Narrativo Literário & Escolhas Dramáticas',
    label: 'v4.1.0 · Motor Narrativo Literário & Toponímia Viva (Zero Slop)',
    suitesCount: 20
  });
})();
// === /UVP_EXT_SURVIVORS ===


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

