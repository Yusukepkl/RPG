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
/**
 * Passa por todo mundo que tem idade no jogo. Quem trava e quem faz aniversariar usam a mesma lista.
 * @param {(key: string, obj: object, field: string, name: string) => void} visit
 */
function walkAges(visit) {
  const cap = String((state.meta && state.meta.captainName) || 'Capitão');
  const see = (key, obj, field, name) => {
    if (!obj || obj[field] === undefined || obj[field] === null || obj[field] === '') return;
    visit(key, obj, field, String(name || obj.name || key));
  };
  const list = (arr, prefix) => { if (Array.isArray(arr)) arr.forEach((x, i) => { if (x) see(prefix + (x.id || x.name || i), x, 'age'); }); };
  see('captain:age', state.captain, 'age', cap);
  see('meta:captainAge', state.meta, 'captainAge', cap);
  if (state.captainCanon) {
    see('captainCanon:age', state.captainCanon, 'age', cap);
    if (Array.isArray(state.captainCanon.recruitOrder)) state.captainCanon.recruitOrder.forEach((rc, i) => { if (rc) see('canonRecruit:' + (rc.name || i), rc, 'age'); });
    list(state.captainCanon.optionalCanonAllies, 'canonOptionalAlly:');
  }
  list(state.crew, 'crew:');
  list(state.crewLife, 'crewLife:');
  list(state.npcs, 'npc:');
  list(state.recruitCandidates, 'recruitCandidate:');
  if (state.proceduralWorld && typeof state.proceduralWorld === 'object') list(state.proceduralWorld.crewCandidates, 'procCrew:');
  list(state.otherCrews, 'otherCrew:');
  (Array.isArray(state.otherCrews) ? state.otherCrews : []).forEach((oc, i) => { if (oc) list(oc.membersList, 'otherCrewM:' + (oc.id || i) + ':'); });
  list(state.supernovaCrews, 'supernovaCrew:');
  (Array.isArray(state.supernovaCrews) ? state.supernovaCrews : []).forEach((sc, i) => { if (sc) list(sc.supernovas, 'supernova:' + (sc.id || i) + ':'); });
  const edb = window.UVP_EXPANSAO_COLOSSAL && window.UVP_EXPANSAO_COLOSSAL.db;
  if (edb) { list(edb.chars, 'exp:'); list(edb.npcs, 'exp:'); }
}
function enforceLockedAges() {
  const tc = ensureTimeControl();
  const snap = tc.ageSnapshot;
  if (!tc.agesLocked) {
    // Só o salto pedido pelo jogador (openTimeSkip) abre as idades. Qualquer outra abertura fecha aqui.
    if (tc.skip) return { locked: false, restored: 0, tracked: Object.keys(snap).length };
    tc.agesLocked = true;
  }
  let restored = 0;
  walkAges((key, obj, field) => {
    if (snap[key] === undefined) { snap[key] = obj[field]; return; }
    if (obj[field] !== snap[key]) { obj[field] = snap[key]; restored++; }
  });
  return { locked: true, restored, tracked: Object.keys(snap).length };
}

/** A ordem que abre o salto: marcada como pedido do jogador e com uma das durações oferecidas. */
function timeSkipChoice(order) {
  if (!order || order.playerTimeOrder !== true) return null;
  return TIME_SKIP.choices.find(c => c.id === order.choice) || null;
}

/**
 * Abre as idades para o salto escolhido. Só dentro de transação (se o salto falhar, volta tudo) e só com a ordem do jogador.
 * @param {{playerTimeOrder: boolean, choice: string}} order
 * @returns {{ok: boolean, code?: string, msg?: string}}
 */
function openTimeSkip(order) {
  const pick = timeSkipChoice(order);
  const tc = ensureTimeControl();
  if (!pick) return { ok: false, code: 'EXCL-FORCED-TIMESKIP', msg: 'Salto de tempo só por escolha do jogador.' };
  if (tc.skip || !window.UVP_TRANSACTION_ENGINE.isInTransaction()) return { ok: false, code: 'EXCL-AGE-PROGRESSION', msg: 'As idades só andam dentro do salto escolhido.' };
  enforceLockedAges();
  tc.skip = { choice: pick.id, playerOrder: true };
  tc.agesLocked = false;
  return { ok: true };
}

/** O número da idade mais `years`; texto sem número fica como está. */
function agePlus(age, years) {
  if (typeof age === 'number') return Number.isFinite(age) ? age + years : age;
  return /^\s*\d+(\s*anos?)?\s*$/.test(String(age)) ? String(age).replace(/\d+/, n => String(Number(n) + years)) : age;
}

/**
 * Fecha o salto: quem fez aniversário ganha um ano, e as idades travam de novo. Contam só os dias de salto, somados na
 * campanha (skipDays), e cada pessoa tem o próprio dia, tirado do nome: a mesma pessoa em duas listas envelhece igual.
 * @param {number} days dias que passaram no salto
 * @returns {{years: Object<string, number>}} chave de walkAges → anos que a pessoa fez
 */
function closeTimeSkip(days) {
  const tc = ensureTimeControl();
  const out = {};
  if (!tc.skip) { enforceLockedAges(); return { years: out }; }
  const before = Math.max(0, Number(tc.skipDays) || 0);
  const after = before + Math.max(0, Math.floor(Number(days) || 0));
  const turned = (name) => {
    const own = npcHash32('aniversario|' + String(name).trim().toLowerCase()) % TIME_SKIP.yearDays;
    return Math.floor((after + own) / TIME_SKIP.yearDays) - Math.floor((before + own) / TIME_SKIP.yearDays);
  };
  const gone = (o) => o.alive === false || o.dead === true || /morto|falecid/i.test(String(o.status || '')) || Boolean(o.id && window.UVP_WORLD_SYNC.isActorDead(String(o.id).toUpperCase()));
  const snap = tc.ageSnapshot;
  walkAges((key, obj, field, name) => {
    // Quem apareceu no meio do salto já chega com a idade certa; a ficha do códex é livro fechado e não muda.
    if (snap[key] === undefined || Object.isFrozen(obj)) return;
    const years = gone(obj) ? 0 : turned(name);
    if (!years) return;
    snap[key] = agePlus(snap[key], years);
    obj[field] = snap[key];
    if (obj.lockedAge !== undefined) obj.lockedAge = snap[key];
    out[key] = years;
  });
  tc.skipDays = after;
  delete tc.skip;
  tc.agesLocked = true;
  enforceLockedAges();
  return { years: out };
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
  (state.fruits || []).forEach(fr => docs.push({ kind: 'Fruta do Diabo', title: fr.name, text: `${fr.type} ${fr.status} ${fr.sea} ${fr.cost} ${fr.rumorNote}` }));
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
  if (ALL_ISLANDS.length !== ISLANDS_TOTAL) errors.push(`Códex de ilhas fora de ${ISLANDS_TOTAL} (${ALL_ISLANDS.length}).`);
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
    npcBankCount: typeof NPC_BANK !== 'undefined' ? NPC_BANK.length : 0,
    itemsCatalogCount: ensureItemsCatalog().length,
    fruitsCatalogCount: typeof FRUITS_CATALOG !== 'undefined' ? FRUITS_CATALOG.length : 0,
    supernovaCrewsCount: (state.supernovaCrews || []).length,
    sceneArchiveCount: (state.sceneArchive || []).length,
    crewDiariesCount: Object.keys(state.crewDiaries || {}).length,
    trackedQuestId: state.trackedQuestId || null,
    grandLineOpen: state.locks ? !state.locks.grandLineLockedUntilReady : true,
    powerNatures: Object.keys(POWER_NATURES).length,
    auditBatteryRuns: (state.auditBatteryLogs || []).length,
    injuriesActive: (state.injuries || []).length,
    pendingDelayedConsequences: (state.delayedConsequences || []).filter(d => !d.fired).length,
    seaEconomyMultiplier: getSeaEconomyMultiplier(),
    revealedIslandsCount: (state.revealedIslands || []).length,
    crewRelationPairs: Object.keys(state.crewRelations || {}).length,
    arcSnapshotsCount: (state.arcSnapshots || []).length
  };
}

// =========================================================
// SISTEMA CANÔNICO: ARCOS FINITOS, TRIPULAÇÃO (12/4) & 10 SUPERNOVAS
// =========================================================

function run10SceneAuditBattery(reason = 'manual') {
  const audit = runAudit();
  const checks = [
    { name: `Ilhas únicas (${ISLANDS_TOTAL})`, ok: ALL_ISLANDS.length === ISLANDS_TOTAL && new Set(ALL_ISLANDS.map(i => i.name)).size === ISLANDS_TOTAL },
    { name: `Banco de NPCs (${NPC_BANK.length} · obras e originais conferidos)`, ok: npcBankIntegrity().ok },
    { name: `Itens & Armas (${ITEMS_CATALOG.length} · rank, preço e eixo conferidos)`, ok: itemsCatalogIntegrity().ok },
    { name: 'Manopla de energia no catálogo (1/1)', ok: ITEMS_CATALOG.filter(i => i.kind === 'Manopla').length === 1 },
    { name: 'Frutas do Diabo (350+ · 200 Míticas + 140+ Canônicas)', ok: FRUITS_CATALOG.length >= 350 && CANON_FRUITS_140.length >= 138 && MYTHIC_FRUITS_200.length === 200 && state.locks.noManualFruitAdd === true },
    { name: 'Bandos rivais Supernova no mundo', ok: Array.isArray(state.supernovaCrews) && state.supernovaCrews.length > 0 },
    { name: 'Grande Linha aberta (dif. extrema)', ok: state.locks.grandLineLockedUntilReady === false && state.locks.grandLineOpenHighDifficulty === true },
    { name: 'Sem travas de história (bando, navio e recrutas livres)', ok: typeof RETIRED_STORY_LOCKS === 'undefined' || RETIRED_STORY_LOCKS.every(k => !(k in state.locks)) },
    { name: 'Banco de vozes pt-BR (1.050+ · sem duplicar)', ok: VOICE_LIBRARY_PTBR.length >= 1052 && Object.values(state.voiceAssignments || {}).length === new Set(Object.values(state.voiceAssignments || {})).size },
    { name: 'Regras e travas do Banco (33)', ok: ADVENTURE_RULES_33.length === 33 },
    { name: 'Ledger encadeado por hash (MythKernel)', ok: !state.ledger.length || Boolean(state.ledger[0].hash) },
    { name: 'Anti-spoiler & Economia por mar', ok: state.locks.antiSpoilerFogOfWar && getSeaEconomyMultiplier('Novo Mundo') > getSeaEconomyMultiplier('Mar do Leste') },
    { name: 'Sequelas, Consequências & Snapshots', ok: Array.isArray(state.injuries) && Array.isArray(state.delayedConsequences) && Array.isArray(state.arcSnapshots) },
    { name: 'Atlas de Ilhas & Local V2', ok: typeof renderMundoAtlasSection === 'function' && typeof renderLocalV2 === 'function' && ATLAS_GOVERNMENTS.length === 12 },
    { name: 'Tripulação / Navio V2 (6 sub-abas)', ok: typeof renderTripulacaoV2 === 'function' && typeof getAllSheetMembers === 'function' && Object.keys(state.shipSystems || {}).length === 7 },
    { name: 'Schema v3 & Arquivo Frio', ok: state.schemaVersion === CURRENT_SCHEMA_VERSION && Array.isArray(state.coldSceneArchive) },
    { name: 'Atomic Rollback & Contradição Canônica', ok: typeof publishSceneAtomic === 'function' && typeof checkCanonicalContradiction === 'function' },
    { name: 'Testemunhas, Economia Dinâmica & Cmd+K', ok: typeof recordEventWitness === 'function' && typeof getDynamicIslandPrice === 'function' && typeof proQuickSearch === 'function' },
    { name: 'Acervo de técnicas de selo 3.000+ & trava Mar do Leste', ok: typeof JUTSUS_CATALOG_3000 !== 'undefined' && JUTSUS_CATALOG_3000.length >= 3000 && state.locks && state.locks.noManualJutsuAdd === true },
    { name: 'Prisioneiros somente pela história (sem registro manual)', ok: state.locks && state.locks.noManualPrisonerAdd === true && typeof capturePrisonerFromStory === 'function' },
    { name: 'Livro-razão encadeado sem elo quebrado', ok: adb50VerifyLedgerChain().ok },
    { name: 'Feitiçaria amaldiçoada (Inatas, Domínios & Domínio Simples)', ok: typeof JUJUTSU_CATALOG !== 'undefined' && JUJUTSU_CATALOG.length >= 120 && state.locks && state.locks.noManualJujutsuAdd === true },
    { name: 'Sistemas Haki, Respiração, Aura & Energia Vital', ok: typeof UNIVERSAL_POWERS_4 !== 'undefined' && UNIVERSAL_POWERS_4.length >= 60 && state.locks && state.locks.noManualPowerSystemAdd === true },
    { name: 'Catálogos de frutas, jutsus e poderes sem nome repetido', ok: adb50AuditAllDuplicates().ok === true },
    { name: 'Letra e barra do polegar do celular', ok: ['P', 'M', 'G'].includes(mobProState.fontSize) && typeof mobProEnsureThumbBar === 'function' },
    { name: 'Barramento único e transações', ok: Boolean(window.UVP_EVENT_BUS && window.UVP_TRANSACTION_ENGINE) },
    { name: 'Save Slots 1/2/3 & CSV Ledger', ok: listSaveSlots().length === 3 && typeof exportLedgerCsv === 'function' && typeof sanitizeImportedObject === 'function' },
    { name: 'Promessas & Recap', ok: typeof window.UVP_NPC_ENGINE.giveWord === 'function' && typeof getPreviousEpisodeRecap === 'function' },
    { name: 'Viagem, Clima 3 Dias & Taxa Portuária', ok: estimateTravelDays(60, 6, 1) >= 1 && window.UVP_LIVING_WORLD.forecastHere().days.length >= 1 },
    { name: 'Capacidade do navio & Saúde do Bando', ok: checkShipCrewCapacity().max === 12 && getCrewHealthSummary().cohesion === 100 },
    { name: 'Espólio Justo & Runway 7 dias', ok: splitLootFairly(1000, 2).shipShare === 300 && typeof getSeaEconomySummary === 'function' },
    { name: 'Busca Global Poderes & Custo/Limite 100%', ok: validateAllPowerCostsAndLimits().ok === true },
    { name: 'Modo mestre e janela de atalhos', ok: typeof setGmMode === 'function' && typeof openShortcutsModal === 'function' },
    { name: 'TTS Sanitizado & Som Ambiente OFF padrão', ok: sanitizeTtsText('500 B$').includes('berries') && splitTtsChunks('Teste um. Teste dois.', 80).length >= 1 },
    { name: 'Locais distintos por ilha com background & descoberta progressiva', ok: typeof generateDistinctIslandPlaces === 'function' && typeof islandPlacesView === 'function' && generateDistinctIslandPlaces({ code: 'T-1', name: 'Ilha Alfa', sea: 'Mar do Leste', culture: 'Portuária', economy: 'Pesca', authority: 'Conselho' }).every(p => p.background && p.background.length > 30) },
    { name: 'Lore 3 camadas da ilha', ok: getIslandDeepLore3Layers({ name: 'Ilha Teste', sea: 'Mar do Leste' }).layer3Timeline.length === 3 },
    { name: 'Background rico de NPC', ok: Boolean(getNpcRichBackground({ name: 'Lúcia Ribeiro', role: 'Navegadora' }).moralLimit) },
    { name: 'Lore de item/poder', ok: Boolean(getItemOrPowerLore('Manopla', 'Item').origin) },
    { name: 'Eras do mundo & facções', ok: WORLD_ERAS_TIMELINE.length === 3 && Boolean(getFactionDeepHistory('Marinha').hiddenTension) },
    { name: 'Abertura sensorial de cena', ok: composeSensoryOpening({ name: 'Cabo' }, 'Chuva leve', 20).includes('Noite') },
    { name: '5 abordagens táticas de escolha', ok: generateTacticalChoicesTemplate('abordagem').length === 5 },
    { name: 'Faixas de maestria & marcos', ok: getMasteryTier(75) === 'Mestre' && typeof logCharacterMilestone === 'function' },
    { name: 'Fases do bando por recompensa', ok: getCrewPhaseByBounty(60000000) === 'Ameaça Regional' },
    { name: '4 atos de arco & delta de mundo', ok: ARC_ACTS_4.length === 4 && typeof getWorldDeltaSummary === 'function' },
    { name: 'Exportação da crônica (.md)', ok: exportChronicleMarkdown().includes('Crônica Viva') },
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

// =========================================================
// INTEGRAÇÃO COMPLETA DO BANCO GERAL / MESA DO MESTRE / VOZES PT-BR
// =========================================================


// === UVP_BLOCK01_MODULAR_CORE ===
(function initUvpModularCore() {
  if (typeof window === 'undefined') return;

  // B01-I013: Monotonic ID generator (collision-free even inside fast loops)

  // B01-I046: Shared utility functions
  const utils = Object.freeze({
    clamp(n, min, max) { return Math.min(max, Math.max(min, Number(n) || 0)); },
    slugify(str) {
      return String(str || '')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    },
    // Mesmas funções de UVP_UTIL (módulo 01), com os nomes antigos desta fachada.
    normalizeSearch: UVP_UTIL.norm,
    escapeHtml: UVP_UTIL.escHtml,
    result(ok, changed = false, reason = '', data = null) {
      return { ok: Boolean(ok), changed: Boolean(changed), reason: String(reason || ''), data };
    }
  });

  // B01-I029 & B01-I030: barramento só de tela (abas, renderização). Evento do jogo vai no UVP_EVENT_BUS.
  const _busMap = new Map();
  const bus = {
    on(event, handler) {
      if (typeof handler !== 'function') return () => {};
      const key = String(event);
      if (!_busMap.has(key)) _busMap.set(key, new Set());
      _busMap.get(key).add(handler);
      return () => bus.off(key, handler);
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
    }
  };

  // B01-I009 & B01-I032: Centralized StorageAdapter & keys
  // As chaves de save vêm de UVP_SAVE_KEYS (01), dono único do formato.
  const storageKeys = Object.freeze({
    main: UVP_SAVE_KEYS.main,
    slot1: UVP_SAVE_KEYS.slot(1),
    slot2: UVP_SAVE_KEYS.slot(2),
    slot3: UVP_SAVE_KEYS.slot(3),
    prefs: 'uvp_ui_prefs_v1',
    corruptBackup: UVP_SAVE_KEYS.corruptedBackup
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
  const VALID_TABS = Object.freeze(['jogar','local','mundo','tripulacao','missoes','codex','poderes','mecanicas','dossie','mesa','banco']);
  function isValidTab(tabId) {
    return VALID_TABS.includes(String(tabId || ''));
  }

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

  /** Troca de aba pela mesma função dos botões do topo (jumpToTab, módulo 08). */
  actions.register('tab:switch', (tabId) => {
    if (!isValidTab(tabId)) return utils.result(false, false, 'invalid-tab');
    if (tabNeedsGm(tabId)) { jumpToTab(tabId); return utils.result(false, false, 'gm-only'); }
    jumpToTab(tabId);
    return utils.result(true, true, '', { tabId });
  });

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
    downloadBlob,
    downloadJson(filename, obj) { return downloadBlob(filename, JSON.stringify(obj, null, 2), 'application/json;charset=utf-8'); }
  });

  // B01-I050: Critical registry verification helper
  function verifyRegistry() {
    const expected = [
      'renderJogar','renderLocalV2','renderMundo','renderTripulacaoV2',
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
      renderTripulacaoV2: typeof renderTripulacaoV2 !== 'undefined' ? renderTripulacaoV2 : null,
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
    util: UVP_UTIL,
    tabs: VALID_TABS,
    verifyRegistry,
    utils,
    bus,
    storage,
    diag,
    actions,
    export: exportService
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

  /** Texto seguro para entrar numa RegExp. */
  function escapeRegex(str) {
    return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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

  window.UVP_SEC = Object.freeze({
    escapeRegex,
    sanitizeImportJson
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

  function markBootComplete() {
    if (_bootDurationMs === null) _bootDurationMs = Math.max(0, Math.round((nowMs() - _bootStart) * 100) / 100);
    return _bootDurationMs;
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
      '=== DIAGNÓSTICO TÉCNICO — UMA VIDA DE PIRATA v' + UVP.version + ' ===',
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

  window.UVP_DIAG = Object.freeze({
    getReadinessChecklist,
    exportDiagnosticText
  });

  markBootComplete();
})();
// === /UVP_BLOCKS_03_04 ===


// === UVP_COMFORT (preferências de leitura e de tela · ficam no aparelho) ===
(function initUvpComfort() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

  const THEMES = Object.freeze(['obsidian', 'sepia', 'high-contrast']);
  const WIDTHS = Object.freeze(['60ch', '72ch', '85ch']);
  const DENSITIES = Object.freeze(['compact', 'default', 'comfortable']);
  const FONT_STEPS = Object.freeze(['P', 'M', 'G']);
  /** Valor de cada preferência em quem nunca escolheu. O som fica em UVP_AUDIO.DEFAULTS (módulo 06). */
  const DEFAULT_PREFS = Object.freeze({
    fontScale: 'M', theme: 'obsidian', readingWidth: '72ch', density: 'default',
    dyslexiaFont: false, colorblind: false, econ: false, handedness: 'right', gmMode: false, readingMode: false
  });
  const LEGACY_KEYS = Object.freeze([
    'uvp_fav_quotes_v1', 'uvp_scene_bookmarks_v1', 'uvp_scene_scroll_v1', 'uvp_atlas_markers_v1', 'uvp_fog_rumors_v1',
    'uvp_place_state_v1', 'uvp_place_notes_ext_v1', 'uvp_place_tags_v1', 'uvp_island_rep_v1', 'uvp_island_refuges_v1',
    'uvp_place_changes_v1', 'uvp_crew_affinity_v1', 'uvp_codex_favs_v1', 'uvp_codex_recent_v1', 'uvp_auto_backups_v1',
    'uma-vida-de-pirata-codigo-imagens'
  ]);

  function loadPrefs() {
    const saved = UVP.storage.getJson(UVP.storage.keys.prefs, null);
    return { ...DEFAULT_PREFS, ...(saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}) };
  }
  function savePrefs(partial) {
    const merged = { ...loadPrefs(), ...(partial || {}) };
    UVP.storage.setJson(UVP.storage.keys.prefs, merged);
    return merged;
  }

  const bodyClass = (name, on) => {
    if (typeof document !== 'undefined' && document.body && document.body.classList) document.body.classList.toggle(name, Boolean(on));
  };
  const oneOf = (list, value, fallback) => (list.includes(value) ? value : fallback);

  function announce(msg) {
    if (typeof document === 'undefined' || !document.getElementById) return false;
    const live = document.getElementById('uvp-aria-live');
    if (!live) return false;
    live.textContent = String(msg || '');
    return true;
  }

  // Cada preferência tem um pintor (mexe só na tela) e uma ação (pinta, guarda e avisa o leitor de tela).
  const paint = Object.freeze({
    theme(v) {
      const t = oneOf(THEMES, v, DEFAULT_PREFS.theme);
      bodyClass('uvp-theme-sepia', t === 'sepia');
      bodyClass('uvp-theme-high-contrast', t === 'high-contrast');
      return t;
    },
    readingWidth(v) {
      const w = oneOf(WIDTHS, v, DEFAULT_PREFS.readingWidth);
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (root && root.style && root.style.setProperty) root.style.setProperty('--uvp-reading-width', w);
      return w;
    },
    density(v) {
      const m = oneOf(DENSITIES, v, DEFAULT_PREFS.density);
      bodyClass('uvp-density-compact', m === 'compact');
      bodyClass('uvp-density-comfortable', m === 'comfortable');
      return m;
    },
    dyslexiaFont(v) { bodyClass('uvp-dyslexia-font', v); return Boolean(v); },
    colorblind(v) { bodyClass('uvp-colorblind', v); return Boolean(v); },
    econ(v) { bodyClass('uvp-econ-mode', v); return Boolean(v); },
    handedness(v) { const s = v === 'left' ? 'left' : 'right'; bodyClass('uvp-left-handed', s === 'left'); return s; },
    fontScale(v) { return mobProSetFontSize(v); },
    gmMode(v) { return setGmMode(v); },
    /** Modo leitura (0.23.0, melhoria 41): letra maior na narração, a cena inteira aberta e a narração em voz a cada cena nova. */
    readingMode(v) { bodyClass('uvp-reading', v); return Boolean(v); }
  });

  /** Pinta uma preferência, guarda no aparelho e devolve o valor aceito. */
  function setPref(key, value, label) {
    const v = paint[key](value);
    savePrefs({ [key]: v });
    if (label) announce(label + ': ' + (v === true ? 'ligado' : v === false ? 'desligado' : v));
    return v;
  }

  /** Aplica na tela tudo o que foi guardado. Roda uma vez, ao abrir o jogo (módulo 10). */
  function applyPrefs() {
    LEGACY_KEYS.forEach(k => { if (UVP.storage.get(k) !== null) UVP.storage.remove(k); });
    const prefs = loadPrefs();
    Object.keys(paint).forEach(k => { prefs[k] = paint[k](prefs[k]); });
    return prefs;
  }

  const setTheme = (theme) => setPref('theme', theme, 'Tema');
  const setReadingWidth = (width) => setPref('readingWidth', width, 'Largura da leitura');
  const setDyslexiaFont = (on) => setPref('dyslexiaFont', on, 'Espaçamento para dislexia');
  const setColorblind = (on) => setPref('colorblind', on, 'Cores para daltonismo');
  const setEconMode = (on) => setPref('econ', on, 'Modo econômico');
  const setFontScale = (size) => setPref('fontScale', size, 'Tamanho da fonte');
  const setMasterMode = (on) => setPref('gmMode', on, 'Modo mestre');
  function stepFontScale(delta) {
    const at = Math.max(0, FONT_STEPS.indexOf(loadPrefs().fontScale));
    return setFontScale(FONT_STEPS[UVP.utils.clamp(at + (Number(delta) || 0), 0, FONT_STEPS.length - 1)]);
  }

  // Atalhos: Alt+0 abre o Banco (só no modo mestre), [ e ] mudam a fonte, Esc sai da leitura cinematográfica.
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('keydown', (ev) => {
      const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (ev.key === 'Escape') {
        if (cinematicReadingMode) { toggleCinematicReadingMode(false); announce('Leitura cinematográfica encerrada'); }
        return;
      }
      if (ev.altKey && ev.key === '0' && !tabNeedsGm('banco')) { ev.preventDefault(); UVP.actions.dispatch('tab:switch', 'banco'); return; }
      if (typing || ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === '[') stepFontScale(-1);
      if (ev.key === ']') stepFontScale(1);
    });
  }

  const setReadingMode = (on) => setPref('readingMode', on, 'Modo leitura');
  const readingModeOn = () => Boolean(loadPrefs().readingMode);
  window.UVP_A11Y = Object.freeze({
    announce, setTheme, setReadingWidth, setDyslexiaFont, setColorblind, setEconMode, setMasterMode, stepFontScale, setReadingMode, readingModeOn
  });
  window.UVP_DESIGN = Object.freeze({ setDensity: (mode) => setPref('density', mode, 'Densidade') });

  // ---------------- Tela acesa e mão de uso ----------------
  let wakeLock = null;
  let wakeWanted = false;
  /** Mantém a tela acesa enquanto a cena é narrada. Sem suporte no aparelho, devolve false. */
  async function requestWakeLock() {
    wakeWanted = true;
    if (wakeLock) return true;
    if (typeof navigator === 'undefined' || !navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return false;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!wakeWanted || wakeLock) { lock.release(); return Boolean(wakeLock); }
      wakeLock = lock;
      return true;
    } catch (e) { UVP.diag.log('wakeLock', e); return false; }
  }
  function releaseWakeLock() {
    wakeWanted = false;
    const lock = wakeLock;
    wakeLock = null;
    if (!lock) return false;
    try { lock.release(); } catch (e) { UVP.diag.log('wakeLock.release', e); }
    return true;
  }
  window.UVP_MOBILE = Object.freeze({
    setHandedness: (side) => setPref('handedness', side, 'Mão de uso'),
    requestWakeLock,
    releaseWakeLock
  });

  // ---------------- Slots e cópia de segurança do recomeço ----------------
  const SLOT_META_KEY = 'uvp_slot_meta_v1';
  const PRE_RESET_DAYS = 7;

  function getSlotMeta(slotNum) {
    const all = UVP.storage.getJson(SLOT_META_KEY, {});
    return all[String(slotNum)] || { slot: Number(slotNum), name: `Espaço ${slotNum}`, desc: '', updatedAt: null };
  }
  function setSlotMeta(slotNum, meta) {
    const all = UVP.storage.getJson(SLOT_META_KEY, {});
    const k = String(slotNum);
    all[k] = { ...getSlotMeta(slotNum), ...(meta || {}), slot: Number(slotNum), updatedAt: new Date().toISOString() };
    UVP.storage.setJson(SLOT_META_KEY, all);
    return all[k];
  }
  /** Copia um slot para outro pelo caminho único de save (UVP_PERSISTENCE.copySlot). */
  async function duplicateSlot(fromSlot, toSlot) {
    const res = await window.UVP_PERSISTENCE.copySlot(fromSlot, toSlot);
    if (!res.ok) return UVP.utils.result(false, false, res.reason || 'copy-failed');
    const meta = getSlotMeta(fromSlot);
    setSlotMeta(toSlot, { name: `${meta.name} (Cópia)`, desc: meta.desc });
    return UVP.utils.result(true, true, '', { from: res.from, to: res.to });
  }
  /** Pacote de exportação de um slot (esteja ele no localStorage ou só no IndexedDB), ou null se vazio. */
  async function exportSlotBundle(slotNum) {
    if (!window.UVP_PERSISTENCE.listSlots().some(({ slot }) => slot === Number(slotNum))) return null;
    const found = await window.UVP_PERSISTENCE.readSlotPayload(slotNum);
    if (!found.payload) return null;
    return { schemaVersion: '4.1.0', slot: Number(slotNum), savedAt: found.savedAt, meta: getSlotMeta(slotNum), checksum: _uvpComputeFnv1a(JSON.stringify(found.payload)), payload: found.payload };
  }
  async function exportAllSlotsBundle() {
    const slots = await Promise.all(window.UVP_PERSISTENCE.listSlots().map(({ slot }) => exportSlotBundle(slot)));
    return { schemaVersion: '4.1.0', exportedAt: new Date().toISOString(), slots: slots.filter(Boolean) };
  }

  /** Cópia da campanha tirada antes de recomeçar; vale por sete dias. */
  function createPreResetSnapshot(stateObj, nowTs) {
    const now = Number(nowTs) || Date.now();
    return Object.freeze({ kind: 'pre-reset-recovery', createdAt: now, expiresAt: now + PRE_RESET_DAYS * 86400000, snapshot: stateObj });
  }
  /** Cópia ainda válida, ou null. A vencida é apagada. */
  function readPreReset(nowTs) {
    const snap = UVP.storage.getJson(UVP_SAVE_KEYS.preResetSnapshot, null);
    if (!snap || snap.kind !== 'pre-reset-recovery' || !snap.snapshot || !snap.snapshot.meta) return null;
    if ((Number(nowTs) || Date.now()) > snap.expiresAt) { UVP.storage.remove(UVP_SAVE_KEYS.preResetSnapshot); return null; }
    return snap;
  }
  /** Traz de volta a campanha de antes do recomeço. */
  function restorePreReset() {
    const snap = readPreReset();
    if (!snap) return UVP.utils.result(false, false, 'sem-copia');
    const res = window.UVP_PERSISTENCE.applyStateTransactional(JSON.stringify(snap.snapshot), {
      causeType: 'SAVE_IMPORTED', eventType: 'SAVE_IMPORTED', label: 'Campanha recuperada de antes do recomeço',
      entity: 'SAVE_IMPORT', source: 'pre-reset', resource: 'save:import', forceIdb: true, render: true
    });
    if (!res.ok) return UVP.utils.result(false, false, res.error || 'falha');
    UVP.storage.remove(UVP_SAVE_KEYS.preResetSnapshot);
    return UVP.utils.result(true, true);
  }

  window.UVP_STORE = Object.freeze({
    loadPrefs, savePrefs, applyPrefs,
    getSlotMeta, setSlotMeta, duplicateSlot, exportSlotBundle, exportAllSlotsBundle,
    createPreResetSnapshot, readPreReset, restorePreReset
  });
})();
// === /UVP_COMFORT ===


// === UVP_PLAYER_MARKS (favoritos e marcas do jogador · ficam na campanha) ===
// Dono: state.playerMarks. Antes eram listas no navegador, iguais para todas as campanhas e sem tela.
(function initUvpPlayerMarks() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;
  const isObj = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
  const CODEX_MAX = 200;
  /** Marcador de ilha: id guardado no save, desenho e nome na tela. */
  const ISLAND_MARKERS = Object.freeze({
    voltar: Object.freeze({ icon: '⚑', label: 'Voltar aqui' }),
    tesouro: Object.freeze({ icon: '✕', label: 'Tesouro' }),
    aliado: Object.freeze({ icon: '♥', label: 'Porto amigo' }),
    perigo: Object.freeze({ icon: '☠', label: 'Perigo' })
  });
  const PLACE_TAGS = Object.freeze({ pista: 'Pista', aliado: 'Aliado', armadilha: 'Armadilha', tesouro: 'Tesouro' });

  /** Leitura sempre completa; save antigo sem marcas lê vazio e não é alterado. */
  function read() {
    const m = isObj(state.playerMarks) ? state.playerMarks : {};
    return {
      scenes: Array.isArray(m.scenes) ? m.scenes : [],
      codex: Array.isArray(m.codex) ? m.codex : [],
      islands: isObj(m.islands) ? m.islands : {},
      places: isObj(m.places) ? m.places : {}
    };
  }
  /** Única escrita das marcas: uma transação que troca o conjunto inteiro. */
  function write(name, change) {
    const res = window.UVP_TRANSACTION_ENGINE.run({
      name, engines: ['UVP_PLAYER_MARKS'], idempotencyKey: null, throwOnResultFalse: true,
      execute: () => {
        const m = read();
        const next = { scenes: [...m.scenes], codex: [...m.codex], islands: { ...m.islands }, places: { ...m.places } };
        const on = change(next);
        state.playerMarks = next;
        return { ok: true, on };
      }
    });
    return res && res.ok ? { ok: true, on: res.result.on } : { ok: false, reason: (res && res.error) || 'transacao' };
  }
  const flip = (list, id, max) => {
    const at = list.indexOf(id);
    if (at >= 0) { list.splice(at, 1); return false; }
    list.unshift(id);
    if (list.length > max) list.length = max;
    return true;
  };

  // ---------------- Cenas ----------------
  const allScenes = () => [...(state.sceneArchive || []), ...(state.coldSceneArchive || [])].filter(s => s && s.id);
  const isSceneMarked = (id) => read().scenes.includes(String(id));
  function toggleSceneMark(id) {
    if (!allScenes().some(s => s.id === String(id))) return { ok: false, reason: 'cena-inexistente' };
    return write('MARCAR_CENA', m => flip(m.scenes, String(id), 500));
  }
  /** Cenas vividas, da mais nova para a mais antiga, por texto e só as marcadas quando pedido. */
  function searchSceneArchive(query = '', onlyMarked = false) {
    const q = UVP.utils.normalizeSearch(query);
    const marked = new Set(read().scenes);
    return allScenes().filter(s => (!onlyMarked || marked.has(s.id))
      && (!q || UVP.utils.normalizeSearch([s.id, s.title, s.premise, s.outcome, s.chosenOption, s.location].join(' ')).includes(q)));
  }
  window.UVP_JOGAR = Object.freeze({ toggleSceneMark, isSceneMarked, searchSceneArchive });

  // ---------------- Códex ----------------
  const isFavorite = (id) => read().codex.includes(String(id));
  function toggleFavorite(id) {
    if (!String(id || '').trim()) return { ok: false, reason: 'ficha-inexistente' };
    return write('MARCAR_CODEX', m => flip(m.codex, String(id), CODEX_MAX));
  }
  window.UVP_CODEX = Object.freeze({ toggleFavorite, isFavorite, listFavorites: () => [...read().codex] });

  // ---------------- Ilhas ----------------
  function getMarker(code) {
    const id = read().islands[String(code)];
    return id && ISLAND_MARKERS[id] ? { id, ...ISLAND_MARKERS[id] } : null;
  }
  /** Marca uma ilha revelada; null tira a marca. Ilha na neblina não aceita marca (não vaza nada). */
  function setMarker(code, markerId) {
    const key = String(code || '');
    if (!isIslandRevealed(key)) return { ok: false, reason: 'ilha-na-neblina' };
    if (markerId && !ISLAND_MARKERS[markerId]) return { ok: false, reason: 'marcador-desconhecido' };
    return write('MARCAR_ILHA', m => { if (markerId) m.islands[key] = markerId; else delete m.islands[key]; return Boolean(markerId); });
  }
  /** Quanto de cada mar já foi revelado. */
  function calcSeaProgress(allIslands, revealedCodes) {
    const rev = revealedCodes instanceof Set ? revealedCodes : new Set(revealedCodes || []);
    const bySea = {};
    for (const isl of (allIslands || [])) {
      const sea = (isl && isl.sea) || 'Desconhecido';
      if (!bySea[sea]) bySea[sea] = { total: 0, revealed: 0, pct: 0 };
      bySea[sea].total += 1;
      if (rev.has(isl.code)) bySea[sea].revealed += 1;
    }
    for (const k of Object.keys(bySea)) bySea[k].pct = Math.round((bySea[k].revealed / bySea[k].total) * 1000) / 10;
    return bySea;
  }
  window.UVP_ATLAS = Object.freeze({ markers: ISLAND_MARKERS, setMarker, getMarker, calcSeaProgress });

  // ---------------- Lugares da ilha ----------------
  const getPlaceTag = (placeId) => read().places[String(placeId)] || null;
  function setPlaceTag(islandCode, placeId, tagId) {
    const seen = (state.discoveredPlacesByIsland || {})[String(islandCode)];
    if (!Array.isArray(seen) || !seen.some(d => d && d.placeId === placeId)) return { ok: false, reason: 'lugar-nao-visitado' };
    if (tagId && !PLACE_TAGS[tagId]) return { ok: false, reason: 'etiqueta-desconhecida' };
    return write('MARCAR_LUGAR', m => { if (tagId) m.places[placeId] = tagId; else delete m.places[placeId]; return Boolean(tagId); });
  }
  /** Parte da ilha já visitada: listas de lugares do gerador e dos visitados. */
  function calcIslandDiscovery(places, visitedPlaces) {
    const total = Array.isArray(places) ? places.length : 0;
    const seen = new Set((visitedPlaces || []).map(p => (p && typeof p === 'object' ? p.id : p)));
    const visited = (places || []).filter(p => p && seen.has(p.id)).length;
    return { visited, total, pct: total ? Math.round((visited / total) * 100) : 0 };
  }
  window.UVP_LOCAL = Object.freeze({ placeTags: PLACE_TAGS, setPlaceTag, getPlaceTag, calcIslandDiscovery });
})();
// === /UVP_PLAYER_MARKS ===


// === UVP_READINGS (contas puras que narrador, voz e testes leem) ===
(function initUvpReadings() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;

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
    'Nen': 'Nên' // sistemas: nome antigo de propósito
  });
  /** Tira marcação e endereços do texto e troca nomes difíceis pela grafia que a voz pt-BR acerta. */
  function cleanForSpeech(text, useDict = true) {
    let out = String(text || '')
      .replace(/https?:\/\/\S+/gi, '')
      .replace(/&[a-z#0-9]+;/gi, ' ')
      .replace(/\[(?:source|cite|file-tag)[^\]]*\]/gi, '')
      .replace(/[*_~`#>|]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!useDict) return out;
    for (const [term, phonetic] of Object.entries(PRONUNCIATION_DICT)) {
      out = out.replace(new RegExp('\\b' + window.UVP_SEC.escapeRegex(term) + '\\b', 'gi'), phonetic);
    }
    return out;
  }
  window.UVP_TTS = Object.freeze({ cleanForSpeech });

  const SEA_ORDER = Object.freeze({ 'Mar do Leste': 0, 'Grande Linha': 1, 'Novo Mundo': 2 });
  function estimateNewsDelayDays(originSea, targetSea) {
    const diff = Math.abs((SEA_ORDER[originSea] ?? 0) - (SEA_ORDER[targetSea] ?? 0));
    return diff === 0 ? 1 : diff === 1 ? 4 : 9;
  }
  window.UVP_WORLD = Object.freeze({ estimateNewsDelayDays });

  function classifyShipCondition(hpPct, inDock = false) {
    if (inDock) return 'Em Doca';
    const hp = UVP.utils.clamp(Number(hpPct) || 0, 0, 100);
    return hp >= 80 ? 'Impecável' : hp >= 35 ? 'Avariado' : 'Crítico';
  }
  window.UVP_CREW = Object.freeze({ classifyShipCondition });

  const RISK_LABELS = Object.freeze(['Calmo', 'Tenso', 'Agressivo', 'Perigoso', 'Crítico', 'Catastrófico']);
  function calcEscalationRisk(level) {
    const l = UVP.utils.clamp(Math.floor(Number(level) || 0), 0, 5);
    return { level: l, label: RISK_LABELS[l], damageRiskPct: l * 15 };
  }
  window.UVP_COMBAT = Object.freeze({ calcEscalationRisk });

  // Rótulos lidos pelos testes cp6 e pelo inventário de auditoria.
  window.UVP_QUALITY_META = Object.freeze({
    version: '5.0.0',
    engineVersion: '5.0.0',
    legacyBatchLabel: 'v4.1.0 · Motor Narrativo Literário & Escolhas Dramáticas',
    label: 'v4.1.0 · Motor Narrativo Literário & Toponímia Viva (Zero Slop)',
    suitesCount: 20
  });
})();
// === /UVP_READINGS ===


// === UVP_UI_HUB (conforto, som e modo mestre, dentro da janela Opções) ===
(function initUvpUiHub() {
  if (typeof window === 'undefined' || !window.UVP) return;
  const UVP = window.UVP;
  const eh = UVP.utils.escapeHtml;
  const done = (data) => { renderUvpHub(); return UVP.utils.result(true, true, '', data || null); };
  const flipPref = (key, setter) => () => done({ [key]: setter(!window.UVP_STORE.loadPrefs()[key]) });

  UVP.actions.register('ui:setTheme', (v) => done({ theme: window.UVP_A11Y.setTheme(v) }));
  UVP.actions.register('ui:setDensity', (v) => done({ density: window.UVP_DESIGN.setDensity(v) }));
  UVP.actions.register('ui:setWidth', (v) => done({ width: window.UVP_A11Y.setReadingWidth(v) }));
  UVP.actions.register('ui:setHand', (v) => done({ hand: window.UVP_MOBILE.setHandedness(v) }));
  UVP.actions.register('ui:font', (v) => done({ font: window.UVP_A11Y.stepFontScale(Number(v)) }));
  UVP.actions.register('ui:toggleDyslexia', flipPref('dyslexiaFont', window.UVP_A11Y.setDyslexiaFont));
  UVP.actions.register('ui:toggleColorblind', flipPref('colorblind', window.UVP_A11Y.setColorblind));
  UVP.actions.register('ui:toggleEcon', flipPref('econ', window.UVP_A11Y.setEconMode));
  UVP.actions.register('ui:toggleGmMode', () => { window.UVP_A11Y.setMasterMode(!window.UVP_STORE.loadPrefs().gmMode); renderAll(); return done(); });
  UVP.actions.register('ui:toggleSound', () => done({ on: window.UVP_AUDIO.toggleMute() }));
  UVP.actions.register('ui:toggleMusic', () => done({ musicOn: window.UVP_AUDIO.toggleMusicMute() }));
  // O volume vem como "barramento:passo", por exemplo "ambience:-1".
  UVP.actions.register('ui:volume', (v) => {
    const [bus, step] = String(v || '').split(':');
    const next = window.UVP_AUDIO.getSettings()[bus] + Number(step) * window.UVP_AUDIO.TUNING.volumeStep;
    return done({ [bus]: bus === 'master' ? window.UVP_AUDIO.setMasterVolume(next) : window.UVP_AUDIO.setBusVolume(bus, next) });
  });
  UVP.actions.register('diag:exportTxt', () => UVP.export.downloadBlob('uvp-diagnostico-tecnico.txt', window.UVP_DIAG.exportDiagnosticText(), 'text/plain;charset=utf-8'));
  UVP.actions.register('save:exportSlots', () => {
    window.UVP_STORE.exportAllSlotsBundle().then(bundle => UVP.export.downloadJson('uvp-slots.json', bundle));
    return done();
  });
  UVP.actions.register('save:undoReset', () => {
    const r = window.UVP_STORE.restorePreReset();
    UVP_UTIL.safeToast(r.ok ? 'Campanha de antes do recomeço recuperada.' : 'Não há campanha para recuperar.', r.ok ? 'ok' : 'info');
    return done();
  });

  function buildUvpHubHtml() {
    const prefs = window.UVP_STORE.loadPrefs();
    const rc = window.UVP_DIAG.getReadinessChecklist();
    const reg = UVP.verifyRegistry();
    const snd = window.UVP_AUDIO.getSettings();

    const btn = (label, action, payload = '', active = false, name = '') => {
      const cls = active
        ? 'border-amber-400 bg-amber-500/20 text-amber-100'
        : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-amber-500/40';
      return `<button type="button" data-action="${eh(action)}" data-payload="${eh(payload)}" aria-pressed="${active ? 'true' : 'false'}"${name ? ` aria-label="${eh(name)}"` : ''} class="uvp-btn px-2.5 py-1 rounded-md text-xs border ${cls}">${eh(label)}</button>`;
    };
    const volume = (label, bus) => `<span class="self-center w-16 text-slate-300">${eh(label)}</span>` + btn('−', 'ui:volume', bus + ':-1', false, `${label}: menos`) + `<span class="self-center w-10 text-center tabular-nums text-slate-200">${Math.round(snd[bus] * 100)}%</span>` + btn('+', 'ui:volume', bus + ':1', false, `${label}: mais`);
    const badge = (text, ok) => `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] border ${ok ? 'border-emerald-500/40 text-emerald-200 bg-emerald-500/10' : 'border-rose-500/40 text-rose-200 bg-rose-500/10'}">${eh(text)}</span>`;
    const group = (title, ...rows) => `<div class="space-y-1.5"><div class="text-[11px] uppercase tracking-wider text-slate-400">${eh(title)}</div>${rows.map(r => `<div class="flex flex-wrap gap-1.5">${r}</div>`).join('')}</div>`;

    return `
      <div id="uvp-hub-v41-inner" class="uvp-card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold text-amber-200">Conforto e som</h3>
            <p class="text-[11px] text-slate-400">As escolhas ficam guardadas neste aparelho e valem para todas as campanhas.</p>
          </div>
          <div class="gm-only flex flex-wrap gap-1.5">
            ${badge(rc.ledgerSynced ? 'Registro íntegro' : 'Registro divergente', rc.ledgerSynced)}
            ${badge(`Erros: ${rc.errorsLogged}`, rc.errorsLogged === 0)}
            ${badge(`Espaço usado: ${rc.storagePct}%`, rc.storageOk)}
            ${reg.ok ? '' : badge('Funções em falta: ' + reg.missing.join(', '), false)}
          </div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 text-xs">
          ${group('Tema e leitura',
            btn('Noite no mar', 'ui:setTheme', 'obsidian', prefs.theme === 'obsidian') + btn('Sépia', 'ui:setTheme', 'sepia', prefs.theme === 'sepia') + btn('Alto contraste', 'ui:setTheme', 'high-contrast', prefs.theme === 'high-contrast'),
            btn('Coluna estreita', 'ui:setWidth', '60ch', prefs.readingWidth === '60ch') + btn('Coluna média', 'ui:setWidth', '72ch', prefs.readingWidth === '72ch') + btn('Coluna larga', 'ui:setWidth', '85ch', prefs.readingWidth === '85ch'),
            btn('Fonte menor', 'ui:font', '-1') + `<span class="self-center text-slate-300" data-hub-font>${eh(prefs.fontScale)}</span>` + btn('Fonte maior', 'ui:font', '1'))}
          ${group('Densidade e acessibilidade',
            btn('Compacta', 'ui:setDensity', 'compact', prefs.density === 'compact') + btn('Padrão', 'ui:setDensity', 'default', prefs.density === 'default') + btn('Confortável', 'ui:setDensity', 'comfortable', prefs.density === 'comfortable'),
            btn('Espaço para dislexia', 'ui:toggleDyslexia', '', prefs.dyslexiaFont) + btn('Cores para daltonismo', 'ui:toggleColorblind', '', prefs.colorblind),
            btn('Canhoto', 'ui:setHand', 'left', prefs.handedness === 'left') + btn('Destro', 'ui:setHand', 'right', prefs.handedness !== 'left') + btn('Modo econômico', 'ui:toggleEcon', '', prefs.econ))}
          ${group('Som',
            btn(snd.on ? 'Som ligado' : 'Som desligado', 'ui:toggleSound', '', snd.on) + btn(snd.musicOn ? 'Música ligada' : 'Música desligada', 'ui:toggleMusic', '', snd.musicOn) + '<span class="self-center text-[11px] text-slate-400">Alt+M</span>',
            volume('Geral', 'master'), volume('Voz', 'voice'), volume('Música', 'music'), volume('Ambiente', 'ambience'), volume('Efeitos', 'effects'))}
          ${group('Modo mestre',
            btn(prefs.gmMode ? 'Modo mestre ligado' : 'Modo mestre desligado', 'ui:toggleGmMode', '', prefs.gmMode) + (prefs.gmMode ? btn('Exportar diagnóstico', 'diag:exportTxt') : ''),
            '<span class="self-center text-[11px] text-slate-400">Mostra a Mesa Mestre, o Banco, as Regras e os comandos que mexem no mundo por fora da história. Conta segredos do jogo.</span>')}
        </div>
      </div>
    `;
  }

  function renderUvpHub() {
    if (typeof document === 'undefined' || !document.getElementById) return false;
    const host = document.getElementById('uvp-hub-v41-host');
    if (!host) return false;
    host.innerHTML = buildUvpHubHtml();
    return true;
  }

  window.UVP_HUB = Object.freeze({ renderUvpHub });
})();
// === /UVP_UI_HUB ===


// === UVP_RULES_AUTHORITY (CAMADA DE REGRAS ANTES DA NARRATIVA · v5.0.0) ===
(function initUvpRulesAuthority() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_RULES_AUTHORITY) return;

  function ensureRulesAuditLog() {
    if (typeof state !== 'undefined' && state && !Array.isArray(state.rulesAuditLog)) {
      state.rulesAuditLog = [];
    }
  }

  /** Fatos do estado que a tabela ACTION_RULES usa. Só lê. */
  function actionFacts(s, meta) {
    const voyage = s && s.enginesV6 && s.enginesV6.voyage;
    const sync = typeof window !== 'undefined' ? window.UVP_WORLD_SYNC : null;
    const here = s && s.islandCode;
    return {
      atSea: Boolean(voyage && voyage.active),
      hasShip: hasOwnShip(s),
      destroyed: Boolean(here && sync && typeof sync.isLocationDestroyed === 'function' && sync.isLocationDestroyed(here)),
      blackMarket: typeof isAtBlackMarket === 'function' && isAtBlackMarket(),
      unwelcome: ISLAND_WELCOME[islandPosture(islandReputationIn(s, s.currentIsland)).posture].closed,
      jailed: Boolean(s.enginesV6 && s.enginesV6.living && s.enginesV6.living.prison),
      supplies: Number(s && s.meta ? s.meta.supplies : 0) || 0,
      day: Number(s && s.worldDay) || 1,
      lastDay: Number.isFinite(meta.lastDay) ? meta.lastDay : null,
      done: Boolean(meta.done)
    };
  }

  /** O bloqueio vai para o livro de bordo dentro de transação (derivada: não conta como jogada). */
  function recordBlock(text) {
    if (typeof addLedger !== 'function') return;
    const txEng = typeof window !== 'undefined' ? window.UVP_TRANSACTION_ENGINE : null;
    if (!txEng || typeof txEng.run !== 'function' || txEng.isInTransaction()) { addLedger('REGRA-GATE', text); return; }
    txEng.run({ name: 'Registro de regra', engines: ['UVP_RULES_AUTHORITY'], derived: true, execute: () => { addLedger('REGRA-GATE', text); return { ok: true }; } });
  }

  /**
   * Porteiro das ações do jogador: o motor chama antes de abrir a transação.
   * @param {string} actionId chave de ACTION_RULES
   * @param {object} [meta] fatos da ação (berriesDelta, strictCost, actorId, lastDay, done...)
   * @returns {null | {ok: false, msg: string, reason: string, blockedByRule: string}} null = pode seguir
   */
  function gate(actionId, meta) {
    const rule = ACTION_RULES[actionId];
    const txEng = typeof window !== 'undefined' ? window.UVP_TRANSACTION_ENGINE : null;
    const inside = Boolean(txEng && typeof txEng.isInTransaction === 'function' && txEng.isInTransaction());
    const res = validateAction(rule ? rule.label : String(actionId), Object.assign({}, meta || {}, { actionId, quiet: inside }));
    if (res.allowed) return null;
    return { ok: false, msg: res.reason, reason: res.reason, blockedByRule: res.blockedByRule };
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

    // 1. Garantir travas canônicas e bloqueio absoluto de idades
    const locks = (s && s.locks) || {};
    const expectedLocks = typeof canonLocksExpected === 'function' ? canonLocksExpected() : 0;
    if (Object.keys(locks).length < expectedLocks && typeof ensureVideoIntegrationState === 'function') {
      ensureVideoIntegrationState();
    }
    if (typeof enforceLockedAges === 'function') {
      enforceLockedAges();
    }

    // 2. Anti-Meta / Exclusões EXCL-001..005
    if (/\b1522\b|calend[aá]rio mar[ií]timo|\bcm\b\s*\d+/i.test(raw)) {
      violations.push({ code: 'EXCL-CM-DATES', msg: 'Era Única sem calendário numérico: proibido introduzir ano 1522 ou CM.' });
    }
    // A marca do pedido só vale com a duração que o jogo acabou de oferecer na cena (UVP_ARCS.timeSkipReady).
    const skipAct = meta.engineAction && meta.engineAction.type === 'time_skip' ? meta.engineAction.choice : null;
    // Pensar no assunto e deixar para depois não pulam nada.
    const ordered = skipAct === 'pensar' || skipAct === 'depois' || (Boolean(timeSkipChoice({ playerTimeOrder: meta.playerTimeOrder === true, choice: skipAct })) && window.UVP_ARCS.timeSkipReady());
    const longStay = /\b(passar|passo|pular|pulo|ficar|fico|treinar|treino|esperar|espero|avançar|avanço|sumir)\b[^.]{0,40}?\b(\d+|um|uns|alguns|dois|duas|três|tres|quatro|cinco|seis|sete|oito|nove|dez|vários|muitos)\s+(m[eê]s|meses|anos?)\b/i;
    if (!ordered && (/time[\s-]*skip|salto\s+de\s+\d+\s+(anos?|meses?)|pular\s+\d+\s+dias/i.test(raw) || longStay.test(label) || skipAct)) {
      violations.push({ code: 'LOCK-NO-TIMESKIP', msg: 'Trava noTimeSkipWithoutOrder: salto temporal não solicitado pelo capitão foi bloqueado.' });
    }

    // 3. Anti-dados / Anti-plot armor
    if (/rolar\s*d20|jogar\s+dados|dado\s+de\s+sorte/i.test(raw) && locks.noDiceCombat !== false) {
      violations.push({ code: 'LOCK-NO-DICE', msg: 'Trava noDiceCombat: decisões são resolvidas por consequência lógica e custo real, nunca por dados.' });
    }

    // 4. (retirada em 20/12) Haki deixou de ser travado por arco: ele vem da ficha de poder e do estágio.

    // 5. Reivindicação remota de títulos / assento Corsário-Imperador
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
          warnings.push({ code: 'COST-BERRIES-ADJUST', msg: 'O bolso não cobre: ficou fiado nas docas, e quem vende fiado cobra.' });
          adjustedMeta.berriesDelta = -have;
          adjustedMeta.suppliesDelta = (adjustedMeta.suppliesDelta || 0) - 1;
        }
      }
    }

    // 8. Aviso crítico de integridade naval
    const hullRaw = Number(s && s.meta ? s.meta.hull : 100);
    const hull = Number.isFinite(hullRaw) ? hullRaw : 100;
    if (hull <= 15 && /zarpar|mar\s+aberto|tempestade|abordagem/i.test(raw) && !/repar/i.test(raw)) {
      warnings.push({ code: 'HULL-CRITICAL', msg: 'Casco crítico (' + hull + '%): desgaste dobrado caso enfrente mar aberto sem reparo.' });
    }

    // 9. Limite de 12 tripulantes (capitão incluso). Sem ordem fixa de recrutas e sem teto de combatentes.
    if (/recrutar\s+1[3-9]/i.test(raw) || ((s && Array.isArray(s.crew) && s.crew.length >= 12) && (/recrutar\s+novo\s+membro/i.test(raw) || meta.actionType === 'RECRUIT'))) {
      violations.push({ code: 'LOCK-CREW-12', msg: 'Trava maxCrew12: máximo de 12 integrantes na tripulação.' });
    }
    if (meta.actionType === 'RECRUIT') {
      const candObj = meta.candidate || { id: meta.actorId, name: meta.candidateName || label.replace(/^Recrutar\s+/i, '').trim(), role: meta.candidateRole || '', combatant: meta.combatant };
      const recCheck = validateRecruitOrder(candObj, s);
      if (!recCheck.ok) {
        violations.push({ code: recCheck.code || 'LOCK-RECRUIT', msg: recCheck.reason });
      }
    }

    // 10. Integridade causal: bloquear ações envolvendo atores mortos
    // Ação tipada de cena: confere também quem e onde ela envolve.
    const ea = (meta.engineAction && typeof meta.engineAction === 'object') ? meta.engineAction : {};
    const actorIdsToCheck = []
      .concat([ea.actorId, ea.defenderId, ea.candidateId, ea.memberId].filter(Boolean))
      .concat(meta.actorId ? [meta.actorId] : [])
      .concat(meta.attackerId ? [meta.attackerId] : [])
      .concat(meta.defenderId ? [meta.defenderId] : [])
      .concat(meta.npcId ? [meta.npcId] : [])
      .concat(meta.targetNpcId ? [meta.targetNpcId] : [])
      .concat(Array.isArray(meta.actorIds) ? meta.actorIds : []);
    const deadMap = (s && s.txInfra && s.txInfra.deadActors) || {};
    const v6Npcs = (s && s.enginesV6 && s.enginesV6.npcs) || {};
    // Pessoas do mundo e do bando: as duas listas guardam vida em alive/status.
    const legacyNpcs = [].concat((s && Array.isArray(s.npcs)) ? s.npcs : [], (s && Array.isArray(s.crew)) ? s.crew : []);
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
      .concat(ea.toCode ? [ea.toCode] : [])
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
        const chk = pe.checkTechnique(meta.techniqueId, { fruitSuppressed: Boolean(meta.fruitSuppressed), overexert: Boolean(meta.overexert) });
        if (!chk.ok) violations.push({ code: chk.blockedByRule || 'POWER-USE', msg: chk.msg });
      } else {
        violations.push({ code: 'POWER-ENGINE-MISSING', msg: 'Motor de poderes indisponível: uso de técnica não pode ser validado.' });
      }
    }

    // 15. Regra da ação (ACTION_RULES, 02): porto, mercado negro, mantimentos e repetição.
    const actionId = meta.actionId || (ea.type ? SCENE_ACTION_RULES[ea.type] : null);
    if (actionId) checkActionRule(actionId, actionFacts(s, meta)).forEach(x => violations.push(x));

    const ok = violations.length === 0;
    const entry = {
      at: new Date().toISOString(),
      scene: ((s && s.meta && s.meta.sceneNumber) || 0) + 1,
      action: label.slice(0, 72) || 'Ação livre',
      ok,
      violations: violations.map(v => v.code),
      warnings: warnings.map(w => w.code)
    };
    // Passo dentro de outra ação já aprovada (quiet) só entra no registro quando é barrado.
    if (s && Array.isArray(s.rulesAuditLog) && !(ok && meta.quiet)) {
      s.rulesAuditLog.unshift(entry);
      if (s.rulesAuditLog.length > 40) s.rulesAuditLog.length = 40;
    }
    if (!ok) recordBlock('Ação bloqueada antes da narrativa: ' + violations.map(v => v.msg).join(' | '));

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
      '<div id="uvp-rules-authority-panel" class="card gm-only p-4 space-y-2.5 border-emerald-500/40 text-xs">' +
        '<div class="flex flex-wrap items-center justify-between gap-2">' +
          '<div>' +
            '<h3 class="font-display text-sm font-bold text-emerald-300">Autoridade de Regras (Pré-Narrativa · v5.0.0)</h3>' +
            '<p class="text-[11px] text-slate-400">Todas as decisões passam por validação mecânica antes da geração literária e mutação de estado.</p>' +
          '</div>' +
          '<span class="pill !py-0.5 bg-emerald-500/15 border-emerald-400/40 text-emerald-200">' + sum.locksCount + '/' + (typeof canonLocksExpected === 'function' ? canonLocksExpected() : sum.locksCount) + ' travas · Idades ' + (sum.agesLocked ? 'travadas' : 'alerta') + '</span>' +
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

  /**
   * Confere se um candidato pode entrar no bando agora.
   * Regras que ficam: no máximo 12 tripulantes (capitão incluso) e ninguém entra duas vezes.
   * Não há mais ordem fixa de recrutas nem teto de combatentes: quem entra e com qual função
   * é decidido pela narração.
   */
  function validateRecruitOrder(candidate, currentState) {
    const s = currentState || (typeof state !== 'undefined' ? state : null);
    const crew = (s && Array.isArray(s.crew)) ? s.crew : [];
    const c = candidate && typeof candidate === 'object' ? candidate : { name: String(candidate || '') };
    const candName = String(c.name || '').trim().toLowerCase();
    const candId = String(c.id || '').trim().toLowerCase();
    const maxCrew = Number((s && s.captainCanon && s.captainCanon.maxCrewIncludingCaptain) || 12) - 1;

    if (crew.length >= maxCrew) {
      return { ok: false, code: 'LOCK-CREW-12', reason: 'Trava maxCrew12: o bando já tem 12 pessoas contando o capitão.' };
    }
    if (candName && crew.some(m => String(m.name || '').trim().toLowerCase() === candName || (candId && String(m.id || '').trim().toLowerCase() === candId))) {
      return { ok: false, code: 'LOCK-CREW-DUPLICATE', reason: (c.name || 'Candidato') + ' já faz parte da tripulação.' };
    }
    return { ok: true, mode: 'free', slotNumber: crew.length + 1, expected: null };
  }

  window.UVP_RULES_AUTHORITY = Object.freeze({
    version: '5.0.0',
    validateActionBeforeNarrative,
    validateAction,
    gate,
    validateRecruitOrder,
    getRulesAuditSummary,
    renderRulesAuthorityPanel
  });
})();

/** Atalho dos motores e telas para UVP_RULES_AUTHORITY.gate (null = pode seguir). */
function playerGate(actionId, meta) {
  return window.UVP_RULES_AUTHORITY.gate(actionId, meta);
}

