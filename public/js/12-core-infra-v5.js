// === UVP MODULE 12: INFRAESTRUTURA P0 — EVENT BUS, TRANSAÇÕES ATÔMICAS, GRAFO CAUSAL & UVP_WORLD_CODEX ===
(function initUvpCoreInfraV5() {
  'use strict';
  if (typeof window === 'undefined' || window.UVP_TRANSACTION_ENGINE) return;

  const MAX_TX_HISTORY = 120;
  const MAX_EVENT_HISTORY = 200;
  const MAX_CAUSAL_NODES = 250;
  const MAX_BUS_DEPTH = 8;

  // Utilidades comuns: UVP_UTIL (módulo 01).
  const escHtml = UVP_UTIL.escHtml;

  function safeClone(obj) {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (err) {
      recordDiagError('CLONE_FAIL', String((err && err.message) || err));
      return null;
    }
  }

  function safeStringify(obj) {
    try {
      return JSON.stringify(obj) || null;
    } catch (err) {
      recordDiagError('CLONE_FAIL', String((err && err.message) || err));
      return null;
    }
  }

  function applySnapshotInPlace(target, snapshot) {
    if (!target || typeof target !== 'object' || !snapshot || typeof snapshot !== 'object') return false;
    // Remove keys not present in snapshot (except protected runtime meta if needed)
    Object.keys(target).forEach(k => {
      if (!(k in snapshot)) delete target[k];
    });
    Object.keys(snapshot).forEach(k => {
      target[k] = snapshot[k];
    });
    // O snapshot é JSON puro: os espelhos das fatias voltam a apontar para o dono.
    if (typeof UVP_SLICES !== 'undefined') UVP_SLICES.install(target);
    return true;
  }

  function currentDay() {
    if (typeof state !== 'undefined' && state) {
      if (state.enginesV6 && state.enginesV6.worldSim && typeof state.enginesV6.worldSim.day === 'number') {
        return state.enginesV6.worldSim.day;
      }
      if (typeof state.worldDay === 'number') return state.worldDay;
    }
    return 1;
  }

  function ensureInfraState() {
    if (typeof state === 'undefined' || !state) return null;
    if (typeof state._uvpTxVersion !== 'number') state._uvpTxVersion = 1;
    if (!state.txInfra || typeof state.txInfra !== 'object') {
      state.txInfra = {
        seqTx: 0,
        seqEvt: 0,
        seqNode: 0,
        transactions: [],
        idempotencyMap: {},
        causalityGraph: {
          nodes: {},
          order: [],
          pending: [],
          failed: []
        },
        eventLog: [],
        diagErrors: [],
        deadActors: {},
        destroyedLocations: {},
        destroyedVessels: {}
      };
    }
    const ti = state.txInfra;
    if (!Array.isArray(ti.transactions)) ti.transactions = [];
    if (!ti.idempotencyMap || typeof ti.idempotencyMap !== 'object') ti.idempotencyMap = {};
    delete ti.snapshots; // saves antigos: cópias que nenhuma tela restaurava
    if (!ti.causalityGraph || typeof ti.causalityGraph !== 'object') {
      ti.causalityGraph = { nodes: {}, order: [], pending: [], failed: [] };
    }
    if (!ti.causalityGraph.nodes) ti.causalityGraph.nodes = {};
    if (!Array.isArray(ti.causalityGraph.order)) ti.causalityGraph.order = [];
    if (!Array.isArray(ti.causalityGraph.pending)) ti.causalityGraph.pending = [];
    if (!Array.isArray(ti.causalityGraph.failed)) ti.causalityGraph.failed = [];
    if (!Array.isArray(ti.eventLog)) ti.eventLog = [];
    if (!Array.isArray(ti.diagErrors)) ti.diagErrors = [];
    if (!ti.deadActors) ti.deadActors = {};
    if (!ti.destroyedLocations) ti.destroyedLocations = {};
    if (!ti.destroyedVessels) ti.destroyedVessels = {};
    return ti;
  }

  function recordDiagError(code, message, detail) {
    const ti = ensureInfraState();
    const rec = {
      at: new Date().toISOString(),
      day: currentDay(),
      code: String(code || 'ERR'),
      message: String(message || 'Erro desconhecido'),
      detail: detail || null
    };
    if (ti) {
      ti.diagErrors.unshift(rec);
      if (ti.diagErrors.length > 60) ti.diagErrors.length = 60;
    }
    return rec;
  }

  function safePersistStrict() {
    if (typeof saveState !== 'function') return { ok: true, skipped: true };
    try {
      const res = saveState();
      if (res === false) return { ok: false, error: 'saveState retornou false' };
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  }

  const safeToast = UVP_UTIL.safeToast;

  // ---------------------------------------------------------------------------
  // 1. UVP_EVENT_BUS — Barramento Tipado, Idempotente e Protegido Contra Ciclos
  // ---------------------------------------------------------------------------
  const listeners = new Map();
  const processedEventIds = new Set();
  const busQueue = [];
  let busDepth = 0;
  let busDeduped = 0;
  let busErrors = 0;
  let busProcessed = 0;

  // ---------------------------------------------------------------------------
  // CATÁLOGO DE EVENTOS (UVP_EVENT_TYPES, Pacote D)
  // ---------------------------------------------------------------------------
  // Todo tipo que passa pelo barramento: quem emite, o que vem no payload e quem ouve.
  // Ouvinte vazio = evento informativo (fica no histórico do barramento e no diagnóstico).
  // Emitir ou ouvir tipo fora daqui gera aviso em UVP.diag (uma vez por tipo).
  // test-pacote-d confere que os ouvintes daqui são os registrados de verdade.
  const ev = (producer, payload, listeners, label) => Object.freeze({ producer, payload: Object.freeze(payload), listeners: Object.freeze(listeners), label });
  const UVP_EVENT_TYPES = Object.freeze({
    CAMPAIGN_STARTED: ev('UVP_NARRATOR', ['captain', 'age', 'classId', 'subclass', 'affinity', 'pendingFruit', 'location'], [], 'Capitão criado; a campanha começou.'),
    SAVE_RESTORED: ev('UVP_PERSISTENCE', ['source', 'day', 'sceneNumber'], [], 'Save carregado (IndexedDB, recuperação automática).'),
    SAVE_IMPORTED: ev('UVP_PERSISTENCE', ['source', 'day', 'sceneNumber'], [], 'Save importado de arquivo JSON.'),
    SCENE_ADVANCED: ev('UVP_NARRATOR', ['sceneNumber', 'day', 'label'], ['UVP_WORLD_STEP_V3', 'UVP_VECTOR_MEMORY'], 'Uma cena terminou.'),
    WORLD_DAY_STARTED: ev('UVP_WORLD_SIM', ['day', 'source'], ['UVP_WORLD_STEP_V3'], 'Começou um dia do mundo (um por dia, dentro de advanceDays).'),
    WORLD_PULSE_COMPLETED: ev('UVP_WORLD_SIM', ['day', 'source'], [], 'O pulso do dia terminou (facções, rivais, assentos).'),
    WORLD_DAYS_ADVANCED: ev('UVP_WORLD_SIM', ['days', 'day', 'eventsCount', 'reason'], ['UVP_INJURIES', 'UVP_POWER_ENGINE', 'UVP_WORLD_SYNC', 'UVP_VECTOR_MEMORY'], 'Lote de dias passou (advanceDays).'),
    WORLD_EVENT_FIRED: ev('UVP_WORLD_SIM', ['evtId', 'day', 'locRef', 'offScreen'], ['UVP_VECTOR_MEMORY'], 'Evento do banco de lore aconteceu.'),
    WORLD_EVENT_PROPAGATED: ev('UVP_WORLD_STEP_V3', ['day', 'kind', 'island', 'title', 'event'], ['UVP_WORLD_STEP_V3', 'UVP_WORLD_SYNC'], 'Evento do mundo vivo espalhou consequências.'),
    LIVING_EVENT_FIRED: ev('UVP_WORLD_SIM', ['kind', 'title', 'result'], [], 'Evento do mundo vivo (pulso).'),
    TITLE_SEAT_CHANGED: ev('UVP_WORLD_SIM', ['kind', 'name'], [], 'Assento de título mudou de dono.'),
    CREW_CLASH_RESOLVED: ev('UVP_WORLD_SIM', ['winner', 'loser'], [], 'Duas tripulações rivais se enfrentaram.'),
    WEATHER_FRONT_CHANGED: ev('UVP_LIVING_WORLD', ['region', 'kind', 'label', 'sinceDay', 'untilDay'], [], 'Uma frente de tempo nova chegou à região do navio.'),
    NATURAL_DISASTER: ev('UVP_LIVING_WORLD', ['region', 'kind', 'name', 'day', 'untilDay'], [], 'Frente extrema (ciclone) fechou os portos de uma região.'),
    FACTION_MOVE_DONE: ev('UVP_LIVING_WORLD', ['actor', 'tipo', 'regiao', 'code', 'publico', 'day'], [], 'Uma facção ou um bando concluiu um passo da agenda (seção 14.3 de faccoes-e-bandos).'),
    FACTION_STEP_INTERVENED: ev('UVP_LIVING_WORLD', ['actor', 'choice', 'tipo', 'code', 'day'], [], 'O bando ajudou, atrapalhou ou lucrou com um passo de facção na ilha (seção 14.5 de faccoes-e-bandos).'),
    PRISONER_DELIVERED: ev('UVP_LIVING_WORLD', ['prId', 'name', 'reward', 'code', 'day'], [], 'O bando entregou um preso à Marinha e recebeu o cartaz dele.'),
    STRAW_HAT_MILESTONE: ev('UVP_LIVING_WORLD', ['n', 'title', 'region', 'code', 'day'], [], 'Um marco do Chapéu de Palha aconteceu no relógio do mundo.'),
    CULTURE_MILESTONE: ev('UVP_CULTURE_ENGINE', ['key', 'culture', 'title', 'region', 'code', 'result', 'day'], [], 'Um marco de uma das culturas se resolveu no relógio do mundo.'),
    CULTURE_BOND_CHANGED: ev('UVP_CULTURE_ENGINE', ['culture', 'before', 'after', 'reason', 'day'], [], 'O laço do bando com uma cultura mudou.'),
    NEWS_EDITION_DELIVERED: ev('UVP_LIVING_WORLD', ['edition', 'day', 'region', 'items', 'leadId'], [], 'Uma edição do jornal chegou ao navio (até 6 notícias, metade do mundo).'),
    DEED_RECORDED: ev('UVP_LIVING_WORLD', ['id', 'kind', 'code', 'region', 'witnessed', 'day'], [], 'Ato do bando do jogador registrado (só vira consequência quando alguém viu).'),
    BOUNTY_PURSUIT_ARRIVED: ev('UVP_LIVING_WORLD', ['npcId', 'facId', 'rank', 'total', 'day'], [], 'Um caçador de recompensa ou a Marinha alcançou o capitão por causa do cartaz.'),
    BOUNTY_ISSUED: ev('UVP_LIVING_WORLD', ['posterId', 'alvo', 'valor', 'valorAntigo', 'day'], [], 'Cartaz BNT emitido ou valor novo de cartaz do bando do jogador.'),
    ISLAND_CHANGED: ev('UVP_NARRATOR', ['code', 'locId', 'name', 'sea'], ['UVP_VECTOR_MEMORY'], 'O navio chegou a outra ilha do atlas.'),
    ISLAND_DESTROYED: ev('UVP_CAUSALITY_ENGINE', ['locId', 'day'], ['UVP_WORLD_SYNC', 'UVP_LOCATION_PRESENCE_ENGINE', 'UVP_PROCEDURAL_ENGINE', 'UVP_VECTOR_MEMORY'], 'Ilha destruída (destino interditado).'),
    VOYAGE_DEPARTED: ev('UVP_VOYAGE_ENGINE', ['fromLocId', 'toLocId', 'fromCode', 'toCode', 'days'], ['UVP_VECTOR_MEMORY'], 'O navio zarpou.'),
    VOYAGE_DAY_PASSED: ev('UVP_VOYAGE_ENGINE', ['fromLocId', 'toLocId', 'toCode', 'arrived', 'diverted', 'incident'], [], 'Um dia de mar passou na viagem.'),
    VOYAGE_ARRIVED: ev('UVP_VOYAGE_ENGINE', ['fromLocId', 'toLocId', 'toCode', 'arrived', 'diverted', 'incident'], ['UVP_VECTOR_MEMORY'], 'O navio chegou ao destino.'),
    NPC_DIED: ev('UVP_CAUSALITY_ENGINE', ['npcId', 'killerId', 'locId', 'day'], ['UVP_WORLD_SYNC', 'UVP_LOCATION_PRESENCE_ENGINE', 'UVP_PROCEDURAL_ENGINE', 'UVP_VECTOR_MEMORY', 'UVP_LIVING_WORLD'], 'Morte de NPC (irreversível). ACTOR_DIED é apelido.'),
    NPC_MET: ev('UVP_NPC_ENGINE', ['npcId', 'islandCode', 'isNew'], [], 'O capitão conheceu um NPC.'),
    NPC_RELATION_CHANGED: ev('UVP_NPC_ENGINE', ['npcId', 'from', 'to', 'score'], [], 'Relação com um NPC mudou de faixa.'),
    NPC_BECAME_COMBATANT: ev('UVP_NPC_ENGINE', ['npcId', 'classId', 'rank'], [], 'NPC civil virou combatente.'),
    NPC_GOAL_ENDED: ev('UVP_NPC_ENGINE', ['npcId', 'goal', 'outcome', 'effect', 'day'], [], 'A meta de vida de uma pessoa conhecida terminou (concluída ou desistida).'),
    RARE_APPEARANCE: ev('UVP_NPC_ENGINE', ['eventId', 'arc', 'day', 'region', 'figures'], [], 'Figura das obras apareceu fora da região (evento raro).'),
    STRAW_HAT_RELATION_CHANGED: ev('UVP_NPC_ENGINE', ['from', 'to', 'motive'], [], 'Relação com o Bando do Chapéu de Palha mudou.'),
    PRESENCE_REGISTERED: ev('UVP_LOCATION_PRESENCE_ENGINE', ['actorId', 'name', 'locationKey'], [], 'Personagem registrado no local.'),
    PRESENCE_REMOVED: ev('UVP_LOCATION_PRESENCE_ENGINE', ['actorId', 'locationKey', 'removed'], [], 'Personagem saiu do local.'),
    PROCEDURAL_ENTITY_CREATED: ev('UVP_PROCEDURAL_ENGINE', ['id', 'kind', 'name', 'title', 'islandCode', 'mode', 'civil', 'fromBank'], ['UVP_VECTOR_MEMORY'], 'Motor procedural criou NPC, item ou encontro.'),
    CREW_RECRUITED: ev('UVP_CREW_ENGINE', ['id', 'name', 'role', 'classId', 'subclass', 'cost'], ['UVP_VECTOR_MEMORY'], 'Alguém entrou para o bando.'),
    CREW_CLASS_CHANGED: ev('UVP_CREW_ENGINE', ['id', 'from', 'to'], [], 'Tripulante trocou de Classe/Subclasse.'),
    CREW_ACTED_ALONE: ev('UVP_CREW_ENGINE', ['memberId', 'actId', 'scene', 'defies'], [], 'Tripulante agiu por conta própria (custo e efeito reais).'),
    CREW_MEMBER_GREW: ev('UVP_CREW_ENGINE', ['memberId', 'kind', 'day'], [], 'Um tripulante subiu de rank ou de estágio, ganhou um caminho, uma fruta ou um Haki.'),
    CREW_ROMANCE_STEP: ev('UVP_CREW_ENGINE', ['pair', 'step', 'day'], [], 'Duas pessoas do bando mudaram de etapa no romance (0 = acabou).'),
    CREW_BRAWL: ev('UVP_CREW_ENGINE', ['a', 'b', 'loser', 'day'], [], 'Dois do bando brigaram entre si.'),
    CREW_MUTINY: ev('UVP_CREW_ENGINE', ['stage', 'ids', 'day'], [], 'Um motim começou ou terminou.'),
    CREW_MEMBER_LEFT: ev('UVP_CREW_ENGINE', ['memberId', 'name', 'how', 'why', 'day'], [], 'Alguém saiu do bando.'),
    CREW_MEMBER_RETURNED: ev('UVP_CREW_ENGINE', ['memberId', 'name', 'day'], [], 'Alguém que saiu em paz voltou ao bando.'),
    CREW_SHIFT_SET: ev('UVP_CREW_ENGINE', ['post', 'memberId', 'day'], [], 'O capitão mudou a escala de bordo.'),
    // Navio, forja, mercado, feras e taverna (ADR 0025).
    SHIP_WORK_STARTED: ev('UVP_CRAFT_ENGINE', ['part', 'level', 'cost', 'days', 'code'], [], 'O navio entrou em obra.'),
    SHIP_UPGRADED: ev('UVP_CRAFT_ENGINE', ['part', 'level', 'ship'], [], 'Uma parte do navio subiu de nível.'),
    SHIP_OFFERED: ev('UVP_CRAFT_ENGINE', ['kind', 'classId', 'name', 'day'], [], 'Um navio maior ficou ao alcance do bando.'),
    SHIP_REPLACED: ev('UVP_CRAFT_ENGINE', ['from', 'to', 'classId', 'how', 'day'], [], 'O bando trocou de navio.'),
    FORGE_ORDERED: ev('UVP_CRAFT_ENGINE', ['recipeId', 'cost', 'code', 'readyDay'], [], 'Uma peça foi encomendada na forja.'),
    FORGE_DELIVERED: ev('UVP_CRAFT_ENGINE', ['recipeId', 'instId', 'itemId'], [], 'A encomenda da forja foi buscada.'),
    BEAST_STUDIED: ev('UVP_CRAFT_ENGINE', ['beastId', 'study', 'day'], [], 'O bando observou uma criatura.'),
    BEAST_HUNTED: ev('UVP_CRAFT_ENGINE', ['beastId', 'how', 'day'], [], 'O bando caçou uma criatura.'),
    BEAST_STRUCK: ev('UVP_CRAFT_ENGINE', ['beastId', 'target', 'atSea', 'day'], [], 'Uma criatura feriu alguém do bando.'),
    GEAR_NAMED: ev('UVP_EQUIPMENT_ENGINE', ['instId', 'name', 'day'], [], 'Uma arma do capitão ganhou nome.'),
    GOODS_TRADED: ev('UVP_ECON_ENGINE', ['side', 'good', 'units', 'total', 'code'], [], 'O bando comprou ou vendeu carga.'),
    HOLD_LOST: ev('UVP_ECON_ENGINE', ['units', 'why'], [], 'Parte da carga do porão se perdeu.'),
    TABLE_PLAYED: ev('UVP_ECON_ENGINE', ['game', 'gain', 'code', 'day'], [], 'O capitão jogou numa taverna.'),
    DEAL_TAKEN: ev('UVP_PROCEDURAL_ENGINE', ['id', 'kind', 'toCode', 'dueDay', 'pay'], [], 'O bando aceitou um trato na cena.'),
    DEAL_CLOSED: ev('UVP_PROCEDURAL_ENGINE', ['id', 'how', 'pay'], [], 'Um trato foi cumprido, vencido ou perdido.'),
    CAPTAIN_SPOKE: ev('UVP_CREW_ENGINE', ['kind', 'id', 'day'], [], 'O capitão contou ao bando o sonho ou o passado.'),
    CREW_LESSON_GIVEN: ev('UVP_CREW_ENGINE', ['teacherId', 'pupilId', 'systemId', 'day'], [], 'Um tripulante ensinou outro.'),
    CREW_FRUIT_FOUND: ev('UVP_CREW_ENGINE', ['fruit', 'rank', 'how', 'day'], [], 'O bando achou uma Fruta do Diabo na história.'),
    CREW_FRUIT_LEFT: ev('UVP_CREW_ENGINE', ['fruit', 'how', 'day'], [], 'O bando abriu mão de uma Fruta do Diabo.'),
    CREW_SCHOOL_STARTED: ev('UVP_CREW_ENGINE', ['memberId', 'systemId', 'code', 'day'], [], 'Um mestre aceitou ensinar um tripulante.'),
    CREW_TRIAL_ASKED: ev('UVP_CREW_ENGINE', ['candidateId', 'kind', 'day'], [], 'Alguém pediu uma prova para entrar no bando, ou recusou.'),
    CREW_ACTIVITY_DONE: ev('UVP_SYSTEMIC_ENGINES', ['memberId', 'activityId'], [], 'Tripulante fez uma atividade de bordo.'),
    COMBAT_TURN_RESOLVED: ev('UVP_COMBAT_RESOLVER', ['turn', 'attackerId', 'defenderId', 'physicalDamageApplied', 'defenderHpAfter', 'defenderDefeated', 'sourceCancelled'], [], 'Um turno de combate foi resolvido.'),
    COMBAT_ROUND_RESOLVED: ev('UVP_COMBAT_RESOLVER', ['foeId', 'act', 'round', 'ended'], [], 'Uma rodada de luta acabou: capitão, bando e inimigo agiram juntos.'),
    STREET_DUEL_SETTLED: ev('UVP_COMBAT_RESOLVER', ['npcId', 'how', 'day'], [], 'Um duelo de rua foi aceito, recusado, honrado ou quebrado.'),
    CHIEF_MOVED: ev('UVP_COMBAT_RESOLVER', ['npcId', 'code', 'how', 'day'], [], 'Um chefão chegou, virou boato, foi encarado, venceu, caiu ou foi embora.'),
    FIGHT_WITNESSED: ev('UVP_COMBAT_RESOLVER', ['foeId', 'crowd', 'seen', 'called', 'witnessId', 'day'], [], 'Uma luta acabou e alguém viu: o que se conta, se chamaram a Marinha e quem vai lembrar.'),
    RIVAL_MOVED: ev('UVP_COMBAT_RESOLVER', ['npcId', 'how', 'code', 'day'], [], 'Quem perdeu para o capitão voltou, foi encarado, acertou as contas ou foi embora.'),
    CHIEF_LESSON: ev('UVP_COMBAT_RESOLVER', ['kind', 'step', 'done', 'day'], [], 'O capitão tirou uma lição de um chefão ou avançou nela.'),
    FOE_FATE_DECIDED: ev('UVP_COMBAT_RESOLVER', ['npcId', 'how', 'day'], [], 'O capitão decidiu o que fazer com quem caiu.'),
    SPOILS_SHARED: ev('UVP_COMBAT_RESOLVER', ['pick', 'share', 'day'], [], 'O saque de um navio foi escolhido e dividido.'),
    SHIP_HAILED: ev('UVP_VOYAGE_ENGINE', ['kind', 'how', 'day'], [], 'Alguém barrou o navio no caminho, e o capitão respondeu.'),
    CAPTAIN_FLED: ev('UVP_COMBAT_RESOLVER', ['foeId', 'kind', 'berriesLost', 'memberTaken', 'gearLost', 'bounty'], [], 'O capitão fugiu de uma luta e deixou algo para trás.'),
    CAPTAIN_DEFEATED: ev('UVP_COMBAT_RESOLVER', ['foeId', 'berriesLost', 'hpAfter', 'gearLost', 'memberTaken', 'bounty'], [], 'O capitão caiu numa luta e pagou o preço.'),
    SHIP_GAINED: ev('UVP_VOYAGE_ENGINE', ['name', 'how', 'hull'], [], 'O capitão passou a ter navio próprio.'),
    PLAYER_RESTED: ev('UVP_COMBAT_RESOLVER', ['fatigue', 'stamina'], ['UVP_POWER_ENGINE'], 'O capitão descansou.'),
    NAVAL_ATTACK_RESOLVED: ev('UVP_CAUSALITY_ENGINE', ['orgId', 'day', 'physicalDamage'], [], 'Ataque naval contra uma organização.'),
    NAVAL_ACTION_EXECUTED: ev('UVP_SYSTEMIC_ENGINES', ['kind', 'hull'], [], 'Ação naval (reparo, manobra) feita.'),
    POWER_SHEET_CREATED: ev('UVP_POWER_ENGINE', ['affinityId', 'fruitType'], [], 'Ficha de poder do capitão criada.'),
    POWER_TRAINED: ev('UVP_POWER_ENGINE', ['systemId', 'stage'], [], 'Treino de um sistema de poder.'),
    POWER_STAGE_UP: ev('UVP_POWER_ENGINE', ['systemId', 'stage', 'label'], [], 'Subiu de estágio num sistema de poder.'),
    POWER_BREAKTHROUGH: ev('UVP_POWER_ENGINE', ['systemId', 'stage', 'feat'], [], 'O capitão passou por uma virada do próprio poder.'),
    POWER_BIRTHRIGHT_AWAKENED: ev('UVP_POWER_ENGINE', ['systemId', 'pathId'], [], 'O dom de nascença do capitão despertou.'),
    POWER_SECOND_PATH: ev('UVP_POWER_ENGINE', ['systemId', 'pathId'], [], 'O capitão começou uma segunda via.'),
    POWER_PACT_SEALED: ev('UVP_POWER_ENGINE', ['systemId', 'pactId'], [], 'O capitão selou um pacto por poder.'),
    POWER_TECHNIQUE_USED: ev('UVP_POWER_ENGINE', ['systemId', 'techniqueId', 'stage', 'cost'], [], 'Técnica usada (custo de energia).'),
    FRUIT_EATEN: ev('UVP_POWER_ENGINE', ['fruit', 'type', 'reason'], [], 'O capitão comeu uma Fruta do Diabo.'),
    GEAR_ACQUIRED: ev('UVP_EQUIPMENT_ENGINE', ['instId', 'rank', 'source'], [], 'Peça de equipamento ganha.'),
    GEAR_STOLEN: ev('UVP_EQUIPMENT_ENGINE', ['instId', 'foeId'], [], 'Quem derrubou o capitão levou uma peça dele.'),
    GEAR_BOUGHT: ev('UVP_EQUIPMENT_ENGINE', ['itemId', 'locId', 'price'], [], 'Peça comprada na loja do porto.'),
    GEAR_SOLD: ev('UVP_EQUIPMENT_ENGINE', ['instId', 'value'], [], 'Peça vendida.'),
    GEAR_EQUIPPED: ev('UVP_EQUIPMENT_ENGINE', ['instId', 'slot', 'previous'], [], 'Peça equipada.'),
    GEAR_UNEQUIPPED: ev('UVP_EQUIPMENT_ENGINE', ['instId'], [], 'Peça tirada.'),
    GEAR_REPAIRED: ev('UVP_EQUIPMENT_ENGINE', ['instId', 'cost'], [], 'Peça reparada.'),
    GEAR_FORGED: ev('UVP_EQUIPMENT_ENGINE', ['instId', 'to', 'rank', 'cost', 'locId'], [], 'Peça forjada no grau seguinte.'),
    GEAR_CONSUMED: ev('UVP_EQUIPMENT_ENGINE', ['instId', 'restores', 'restored'], [], 'Consumível usado.'),
    CRAFT_RECIPE_DONE: ev('UVP_CRAFT_ENGINE', ['itemId'], ['UVP_VECTOR_MEMORY'], 'Receita da forja concluída.'),
    CRAFT_REPAIRED: ev('UVP_CRAFT_ENGINE', ['part', 'cost', 'value'], [], 'Parte do navio reparada.'),
    MATERIAL_COLLECTED: ev('UVP_CRAFT_ENGINE', ['matId'], [], 'Material de forja coletado.'),
    GAUNTLET_EVOLVED: ev('UVP_CRAFT_ENGINE', ['stage', 'uniqueCount'], [], 'A manopla 1/1 evoluiu.'),
    ECON_INSURANCE_BOUGHT: ev('UVP_ECON_ENGINE', ['policyId', 'locId', 'premium'], [], 'Seguro marítimo ORG-001 contratado.'),
    ECON_INSPECTION_RUN: ev('UVP_ECON_ENGINE', ['day', 'locId', 'manifestDeclared', 'riskPct', 'caught', 'fine'], [], 'Inspeção naval no porto.'),
    ITEM_AUTHENTICATED: ev('UVP_ECON_ENGINE', ['day', 'itemId', 'isFake', 'detected', 'msg'], [], 'Item conferido contra falsificação.'),
    PORT_TRADE_EXECUTED: ev('UVP_SYSTEMIC_ENGINES', ['kind', 'priceIndex'], ['UVP_VECTOR_MEMORY'], 'Compra de água ou víveres no porto.'),
    PORT_RESUPPLY_DONE: ev('UVP_ECON_ENGINE', ['cost'], [], 'Reabastecimento pago no porto.'),
    BLACK_MARKET_PURCHASE: ev('UVP_ECON_ENGINE', ['lotId', 'item', 'price'], [], 'Compra no mercado negro.'),
    CLANDESTINE_LOAN_TAKEN: ev('UVP_ECON_ENGINE', ['amount'], [], 'Empréstimo clandestino feito.'),
    DEBT_PAID: ev('UVP_ECON_ENGINE', ['debtId', 'paid', 'left'], [], 'O capitão pagou parte ou toda uma dívida.'),
    DEBT_CLOSED: ev('UVP_ECON_ENGINE', ['debtId', 'how', 'day'], [], 'Uma dívida acabou.'),
    COLLECTOR_ARRIVED: ev('UVP_LIVING_WORLD', ['npcId', 'kind', 'owner', 'day'], [], 'Alguém veio cobrar uma dívida ou uma palavra quebrada.'),
    SEAT_CHALLENGED: ev('UVP_LIVING_WORLD', ['kind', 'seat', 'npcId', 'day'], [], 'O capitão desafiou o dono de um assento.'),
    MERCHANT_RAIDED: ev('UVP_LIVING_WORLD', ['ship', 'home', 'guardId', 'day'], [], 'O bando abordou um navio mercante.'),
    MERCHANT_LOOTED: ev('UVP_LIVING_WORLD', ['ship', 'berries', 'home'], [], 'O bando levou a carga de um mercante.'),
    CARGO_LOOTED: ev('UVP_COMBAT_RESOLVER', ['foeId', 'supplies', 'berries', 'day'], [], 'Quem venceu o capitão levou a carga do bando.'),
    SHIP_LOST: ev('UVP_VOYAGE_ENGINE', ['name', 'foeId', 'how', 'atSea'], [], 'O bando perdeu o navio depois de uma derrota.'),
    CAPTAIN_JAILED: ev('UVP_LIVING_WORLD', ['foeId', 'code', 'fine', 'day'], [], 'O capitão foi preso depois de uma derrota.'),
    CAPTAIN_FREED: ev('UVP_LIVING_WORLD', ['how', 'code', 'days'], [], 'O capitão saiu da cela.'),
    CREW_MEMBER_DIED: ev('UVP_CREW_ENGINE', ['memberId', 'name', 'foeId', 'day'], [], 'Um tripulante morreu numa luta.'),
    CREW_FUNERAL_HELD: ev('UVP_CREW_ENGINE', ['memberId', 'name', 'day'], [], 'O bando enterrou um dos seus.'),
    MARINE_HEAT_CHANGED: ev('UVP_SYSTEMIC_ENGINES', ['level', 'method'], [], 'Atenção da Marinha mudou.'),
    FACTION_TRUCE_NEGOTIATED: ev('UVP_SYSTEMIC_ENGINES', ['faction', 'activeTreaties'], [], 'Trégua com facção negociada.'),
    SOCIAL_EVENT_LOGGED: ev('UVP_SOCIAL_MEMORY', ['id', 'kind', 'witnessed'], [], 'Favor, dívida, traição ou promessa registrado.'),
    RUMOR_PROPAGATED: ev('UVP_SOCIAL_MEMORY', ['id', 'sea', 'globalRep'], [], 'Boato se espalhou pelo mar.'),
    PRISONER_ACTION_DONE: ev('UVP_SOCIAL_MEMORY', ['prId', 'name'], [], 'Ação com prisioneiro.'),
    CLUE_COLLECTED: ev('UVP_MYSTERY_ENGINE', ['mysId'], [], 'Indício de mistério coletado.'),
    MYSTERY_CROSSED: ev('UVP_MYSTERY_ENGINE', ['mysId'], [], 'Dois mistérios se cruzaram.'),
    SECRET_CLUE_FOUND: ev('UVP_CAUSALITY_ENGINE', ['mysId', 'day'], ['UVP_VECTOR_MEMORY'], 'Pista de segredo encontrada.'),
    ARC1_STARTED: ev('UVP_ARC1', ['rivalCrewId', 'villainyId'], [], 'Arco 1 começou.'),
    ARC1_MILESTONE: ev('UVP_ARC1', ['id'], [], 'Marco do arco 1 cumprido.'),
    ARC1_ANTAGONIST: ev('UVP_ARC1', ['npcId', 'villainyId'], [], 'Antagonista do arco 1 apresentado.'),
    ARC1_COMPLETED: ev('UVP_ARC1', ['day'], [], 'Arco 1 terminou (o bando zarpou).'),
    RIVAL_RELATION_CHANGED: ev('UVP_ARC1', ['crewId', 'act', 'from', 'to', 'score'], [], 'Relação com a tripulação rival mudou.'),
    CODEX_ENTRY_WRITTEN: ev('UVP_WORLD_CODEX', ['id', 'kind', 'created', 'day'], [], 'Entrada do códex criada ou atualizada pela partida (camada dinâmica).'),
    MYSTERY_CONFIRMED: ev('UVP_MYSTERY_ENGINE', ['mysId', 'day'], [], 'O bando provou a verdade de um mistério da partida.'),
    ARC_STARTED: ev('UVP_ARCS', ['arcId', 'day', 'late'], [], 'Um arco (2 a 5) abriu.'),
    ARC_SEED_PLANTED: ev('UVP_ARCS', ['seed', 'arcId', 'day'], [], 'O diretor plantou uma semente do arco 5.'),
    ARC_COMPLETED: ev('UVP_ARCS', ['arcId', 'day'], [], 'Um arco (2 a 5) fechou.'),
    ARC5_MILESTONE: ev('UVP_ARCS', ['id', 'day'], [], 'Marco do arco 5 cumprido (C1 a C8).'),
    SAGA_STARTED: ev('UVP_ARCS', ['n', 'moldId', 'code', 'day'], [], 'Uma saga nova começou depois do arco 5 (gancho numa ilha do mesmo mar).'),
    SAGA_ENDED: ev('UVP_ARCS', ['n', 'moldId', 'code', 'ending', 'day'], [], 'Uma saga chegou ao desfecho, com o bando ou sem ele.'),
    CATASTROPHE_TRIGGERED: ev('UVP_ARCS', ['type', 'code', 'region', 'day', 'saved', 'lost'], [], 'A catástrofe do arco 5 aconteceu.'),
    SUPERNOVA_DECLARED: ev('UVP_ARCS', ['crewId', 'members', 'nickname', 'day'], [], 'O bando do jogador entrou na Pior Geração.'),
    CREW_MEMBER_CAPTURED: ev('UVP_ARCS', ['memberId', 'name', 'code', 'day'], [], 'Um tripulante foi levado pela Marinha na fuga.'),
    CREW_MEMBER_RESCUED: ev('UVP_ARCS', ['memberId', 'name', 'code', 'day'], [], 'O bando resgatou um tripulante preso.')
  });
  /** Nomes antigos que ainda chegam ao barramento: viram o tipo do catálogo. */
  const UVP_EVENT_ALIASES = Object.freeze({ ACTOR_DIED: 'NPC_DIED' });
  const warnedUnknownTypes = new Set();

  /** Tipo canônico (resolve apelido); avisa uma vez em UVP.diag se o tipo não está no catálogo. */
  function canonicalEventType(eventType, where) {
    const raw = String(eventType || 'generic');
    const type = UVP_EVENT_ALIASES[raw] || raw;
    if (type !== '*' && !UVP_EVENT_TYPES[type] && !warnedUnknownTypes.has(type)) {
      warnedUnknownTypes.add(type);
      const msg = 'Tipo de evento fora do catálogo (' + where + '): ' + type;
      if (window.UVP && window.UVP.diag) window.UVP.diag.log('bus:tipo-desconhecido', new Error(msg));
      recordDiagError('BUS_UNKNOWN_TYPE', msg, { type, where });
    }
    return type;
  }

  function on(eventType, handler, opts) {
    if (!eventType || typeof handler !== 'function') return () => {};
    eventType = canonicalEventType(eventType, 'on');
    const options = opts || {};
    const list = listeners.get(eventType) || [];
    const entry = {
      handler,
      priority: Number(options.priority || 0),
      engine: String(options.engine || 'unknown'),
      maxRetries: Math.max(0, Math.min(2, Number(options.maxRetries || 0)))
    };
    list.push(entry);
    list.sort((a, b) => b.priority - a.priority);
    listeners.set(eventType, list);
    return () => off(eventType, handler);
  }

  function off(eventType, handler) {
    eventType = UVP_EVENT_ALIASES[eventType] || eventType;
    const list = listeners.get(eventType);
    if (!list) return;
    listeners.set(eventType, list.filter(e => e.handler !== handler));
  }

  function emit(eventType, payload, opts) {
    eventType = canonicalEventType(eventType, 'emit');
    const ti = ensureInfraState();
    const options = opts || {};
    const evtId = options.id || ('EVT-BUS-' + (ti ? ++ti.seqEvt : (busProcessed + 1)));

    // Idempotency / deduplication guard
    if (processedEventIds.has(evtId)) {
      busDeduped += 1;
      return { ok: true, id: evtId, duplicate: true, handled: 0 };
    }
    // Recursion / infinite loop guard
    if (busDepth >= MAX_BUS_DEPTH) {
      const errRec = recordDiagError('BUS_RECURSION', 'Profundidade máxima excedida em ' + eventType, { id: evtId, depth: busDepth });
      busErrors += 1;
      return { ok: false, id: evtId, error: 'RECURSION_LIMIT', diag: errRec };
    }

    const envelope = {
      id: evtId,
      type: String(eventType || 'generic'),
      payload: payload || {},
      sourceEngine: String(options.sourceEngine || 'CORE'),
      causeId: options.causeId || null,
      worldDay: typeof options.worldDay === 'number' ? options.worldDay : currentDay(),
      emittedAt: new Date().toISOString()
    };

    processedEventIds.add(evtId);
    if (processedEventIds.size > 1000) {
      const firstKey = processedEventIds.values().next().value;
      processedEventIds.delete(firstKey);
    }

    busQueue.push(envelope);
    const results = [];
    const errors = [];
    busDepth += 1;
    try {
      while (busQueue.length > 0) {
        const cur = busQueue.shift();
        const handlers = (listeners.get(cur.type) || []).concat(listeners.get('*') || []);
        for (let i = 0; i < handlers.length; i++) {
          const entry = handlers[i];
          let attempt = 0;
          let done = false;
          while (!done && attempt <= entry.maxRetries) {
            try {
              const out = entry.handler(cur);
              results.push({ engine: entry.engine, ok: true, output: out });
              done = true;
            } catch (err) {
              attempt += 1;
              if (attempt > entry.maxRetries) {
                busErrors += 1;
                const msg = String((err && err.message) || err);
                errors.push({ engine: entry.engine, error: msg });
                recordDiagError('BUS_HANDLER_ERR', 'Falha em ' + cur.type + ' (' + entry.engine + '): ' + msg, { id: cur.id });
              }
            }
          }
        }
        busProcessed += 1;
        if (ti) {
          ti.eventLog.unshift({
            id: cur.id,
            type: cur.type,
            sourceEngine: cur.sourceEngine,
            causeId: cur.causeId,
            worldDay: cur.worldDay,
            handlersRun: handlers.length,
            errorsCount: errors.length
          });
          if (ti.eventLog.length > MAX_EVENT_HISTORY) ti.eventLog.length = MAX_EVENT_HISTORY;
        }
      }
    } finally {
      busDepth -= 1;
    }

    return {
      ok: errors.length === 0,
      id: evtId,
      duplicate: false,
      handled: results.length,
      results,
      errors
    };
  }

  function getBusStats() {
    const ti = ensureInfraState();
    return {
      registeredTypes: Array.from(listeners.keys()),
      processed: busProcessed,
      deduped: busDeduped,
      errors: busErrors,
      unknownTypes: Array.from(warnedUnknownTypes),
      depth: busDepth,
      recentLogSize: ti ? ti.eventLog.length : 0
    };
  }

  window.UVP_EVENT_TYPES = UVP_EVENT_TYPES;
  window.UVP_EVENT_BUS = Object.freeze({
    version: '5.1.0',
    on,
    off,
    emit,
    types: UVP_EVENT_TYPES,
    aliases: UVP_EVENT_ALIASES,
    getHistory: () => { const ti = ensureInfraState(); return ti ? ti.eventLog.slice() : []; },
    getStats: getBusStats
  });

  // Barramento único de domínio. Scripts carregados antes deste (01..09) não podem
  // chamar UVP_EVENT_BUS.on na carga; eles deixam uma função em
  // window.UVP_BUS_PENDING_SUBSCRIPTIONS, que é executada aqui uma vez.
  (function drainPendingBusSubscriptions() {
    const pending = Array.isArray(window.UVP_BUS_PENDING_SUBSCRIPTIONS) ? window.UVP_BUS_PENDING_SUBSCRIPTIONS : [];
    window.UVP_BUS_PENDING_SUBSCRIPTIONS = { push: (fn) => { if (typeof fn === 'function') fn(window.UVP_EVENT_BUS); return 0; } };
    pending.forEach(fn => {
      try { if (typeof fn === 'function') fn(window.UVP_EVENT_BUS); } catch (err) { recordDiagError('BUS_SUBSCRIBE_ERR', String((err && err.message) || err), {}); }
    });
  })();

  // ---------------------------------------------------------------------------
  // 2. UVP_TRANSACTION_ENGINE — Transações Atômicas, Rollback & Versionamento
  // ---------------------------------------------------------------------------
  const activeTxKeys = new Set();
  const activeTxLockResources = new Set();
  const activeTxStack = [];
  let nestedJoinCount = 0;

  let derivedTxCount = 0;
  function runTransaction(spec) {
    const ti = ensureInfraState();
    if (!ti || typeof state === 'undefined' || !state) {
      return { ok: false, status: 'FAILED', error: 'STATE_UNAVAILABLE' };
    }
    const cfg = spec || {};
    const name = String(cfg.name || 'Operação sem nome');
    const idemKey = cfg.idempotencyKey ? String(cfg.idempotencyKey) : null;
    const resources = Array.isArray(cfg.resources) ? cfg.resources.map(String) : [];
    const engines = Array.isArray(cfg.engines) ? cfg.engines.map(String) : [];
    const expectedVersion = typeof cfg.expectedVersion === 'number' ? cfg.expectedVersion : null;
    const txDay = typeof cfg.worldDay === 'number' ? cfg.worldDay : currentDay();
    const correlationId = cfg.correlationId ? String(cfg.correlationId) : null;
    // derived: escrita de estado derivado (espelhos sincronizados). Tem snapshot e
    // rollback como qualquer transação, mas não muda a versão nem entra no histórico,
    // porque refazer a mesma sincronização ao recarregar não é mudança do jogador.
    const derived = cfg.derived === true;

    // Nested transaction join: child engine operations participate in parent atomic scope
    if (activeTxStack.length > 0 && cfg.forceRoot !== true) {
      const parent = activeTxStack[activeTxStack.length - 1];
      nestedJoinCount += 1;
      engines.forEach(eng => { if (!parent.engines.includes(eng)) parent.engines.push(eng); });
      if (typeof cfg.validate === 'function') {
        const vNested = cfg.validate(state);
        if (vNested && (vNested.ok === false || vNested.allowed === false)) {
          throw new Error(vNested.error || vNested.reason || vNested.msg || 'Pré-validação recusada');
        }
      }
      const nestedCtx = {
        txId: parent.txId,
        correlationId: parent.correlationId,
        worldDay: txDay,
        nested: true,
        queueEvent: (type, payload, opts) => parent.pendingEvents.push({ type, payload, opts: Object.assign({ correlationId: parent.correlationId }, opts || {}) })
      };
      const nestedRes = typeof cfg.execute === 'function' ? cfg.execute(nestedCtx) : null;
      if (nestedRes && nestedRes.ok === false && cfg.throwOnResultFalse !== false) {
        throw new Error(nestedRes.error || nestedRes.msg || 'Etapa aninhada retornou falha');
      }
      return { ok: true, nested: true, status: 'JOINED_PARENT', txId: parent.txId, correlationId: parent.correlationId, version: state._uvpTxVersion, result: nestedRes };
    }

    // 1. Idempotency check
    if (idemKey && ti.idempotencyMap[idemKey]) {
      return {
        ok: true,
        duplicate: true,
        skipped: true,
        status: 'DUPLICATE_SKIPPED',
        txId: ti.idempotencyMap[idemKey].txId,
        result: ti.idempotencyMap[idemKey].result
      };
    }

    // 2. Concurrency lock guard
    if (idemKey && activeTxKeys.has(idemKey)) {
      return { ok: false, status: 'CONCURRENCY_CONFLICT', error: 'Transação com mesma chave já está em execução.' };
    }
    const lockedHit = resources.find(r => activeTxLockResources.has(r));
    if (lockedHit) {
      return { ok: false, status: 'CONCURRENCY_CONFLICT', error: 'Recurso bloqueado por outra transação: ' + lockedHit };
    }

    // 3. Optimistic version check
    if (expectedVersion !== null && state._uvpTxVersion !== expectedVersion) {
      return {
        ok: false,
        status: 'VERSION_CONFLICT',
        error: 'Versão esperada ' + expectedVersion + ' diverge da versão atual ' + state._uvpTxVersion
      };
    }

    const txId = derived ? ('TXD-' + (++derivedTxCount)) : ('TX-' + (++ti.seqTx));
    const beforeVersion = state._uvpTxVersion;
    // A foto de antes fica em texto; só vira objeto de novo se a transação precisar voltar atrás.
    const beforeJson = safeStringify(state);
    if (!beforeJson) {
      return { ok: false, status: 'FAILED', txId, error: 'SNAPSHOT_CLONE_FAILED' };
    }

    const txCorrId = correlationId || ('CORR-' + txId);
    const txLog = {
      id: txId,
      correlationId: txCorrId,
      name,
      idempotencyKey: idemKey,
      engines,
      resources,
      worldDay: txDay,
      beforeVersion,
      afterVersion: beforeVersion,
      status: 'PENDING',
      lifecycle: 'RECEBIDA',
      error: null,
      compensated: false,
      startedAt: new Date().toISOString(),
      finishedAt: null
    };

    if (idemKey) activeTxKeys.add(idemKey);
    resources.forEach(r => activeTxLockResources.add(r));

    const keptTransactions = ti.transactions.slice();
    const pendingEvents = [];
    const stackFrame = { txId, correlationId: txCorrId, engines, pendingEvents };
    activeTxStack.push(stackFrame);

    try {
      // 4. Pre-validation
      txLog.lifecycle = 'VALIDANDO';
      if (typeof cfg.validate === 'function') {
        const vRes = cfg.validate(state);
        if (vRes && (vRes.ok === false || vRes.allowed === false)) {
          txLog.lifecycle = 'REJEITADA';
          throw new Error(vRes.error || vRes.reason || vRes.msg || 'Pré-validação recusada');
        }
      }

      // 5. Execute mutating steps across engines
      txLog.lifecycle = 'EXECUTANDO';
      const ctx = {
        txId,
        correlationId: txCorrId,
        worldDay: txDay,
        nested: false,
        queueEvent: (type, payload, opts) => pendingEvents.push({ type, payload, opts: Object.assign({ correlationId: txCorrId }, opts || {}) })
      };
      const execResult = typeof cfg.execute === 'function' ? cfg.execute(ctx) : null;
      if (execResult && execResult.ok === false && cfg.throwOnResultFalse !== false) {
        txLog.lifecycle = 'REJEITADA';
        throw new Error(execResult.error || execResult.msg || 'Etapa de execução retornou falha');
      }

      // 6. Post-condition validation
      txLog.lifecycle = 'PREPARADA';
      if (typeof cfg.postCheck === 'function') {
        const pc = cfg.postCheck(state, execResult);
        if (pc && pc.ok === false) {
          throw new Error(pc.error || 'Pós-condição violada');
        }
      }

      // 7. Commit version + persistence check
      if (!derived) state._uvpTxVersion = beforeVersion + 1;
      txLog.afterVersion = state._uvpTxVersion;
      txLog.status = 'COMMITTED';
      txLog.lifecycle = 'CONFIRMADA';
      txLog.finishedAt = new Date().toISOString();

      const tiNow = ensureInfraState();
      if (!derived) tiNow.transactions.unshift(txLog);
      if (tiNow.transactions.length > MAX_TX_HISTORY) tiNow.transactions.length = MAX_TX_HISTORY;
      if (idemKey) {
        tiNow.idempotencyMap[idemKey] = { txId, result: execResult, at: txLog.finishedAt };
      }

      if (cfg.persist !== false) {
        const pRes = safePersistStrict();
        if (!pRes.ok && cfg.strictPersist) {
          throw new Error('PERSISTENCE_FAILED: ' + pRes.error);
        }
      }

      // 8. Dispatch queued domain events AFTER commit (exit stack first so listeners can trigger new root txs safely)
      activeTxStack.pop();
      pendingEvents.forEach(ev => {
        window.UVP_EVENT_BUS.emit(ev.type, ev.payload, Object.assign({ causeId: txId, correlationId: txCorrId, worldDay: txDay }, ev.opts));
      });
      txLog.lifecycle = 'TOTALMENTE_PROCESSADA';

      return { ok: true, status: 'COMMITTED', lifecycle: txLog.lifecycle, txId, correlationId: txCorrId, version: state._uvpTxVersion, result: execResult };
    } catch (err) {
      const errMsg = String((err && err.message) || err);
      // ATOMIC ROLLBACK
      applySnapshotInPlace(state, JSON.parse(beforeJson));
      const tiAfter = ensureInfraState();
      tiAfter.transactions = keptTransactions;

      let compensated = false;
      if (typeof cfg.compensate === 'function') {
        try {
          cfg.compensate(err);
          compensated = true;
        } catch (compErr) {
          recordDiagError('TX_COMPENSATE_FAIL', String((compErr && compErr.message) || compErr), { txId });
        }
      }

      txLog.status = 'ROLLED_BACK';
      txLog.lifecycle = compensated ? 'COMPENSADA' : 'REJEITADA';
      txLog.error = errMsg;
      txLog.compensated = compensated;
      txLog.finishedAt = new Date().toISOString();
      tiAfter.transactions.unshift(txLog);
      if (tiAfter.transactions.length > MAX_TX_HISTORY) tiAfter.transactions.length = MAX_TX_HISTORY;
      recordDiagError('TX_ROLLBACK', name + ' revertida: ' + errMsg, { txId, correlationId: txCorrId, engines });

      return {
        ok: false,
        status: 'ROLLED_BACK',
        lifecycle: txLog.lifecycle,
        rolledBack: true,
        compensated,
        txId,
        correlationId: txCorrId,
        version: state._uvpTxVersion,
        error: errMsg
      };
    } finally {
      if (activeTxStack[activeTxStack.length - 1] === stackFrame) activeTxStack.pop();
      if (idemKey) activeTxKeys.delete(idemKey);
      resources.forEach(r => activeTxLockResources.delete(r));
    }
  }

  function getTxStats() {
    const ti = ensureInfraState();
    const txs = ti ? ti.transactions : [];
    return {
      txVersion: (typeof state !== 'undefined' && state) ? state._uvpTxVersion : 0,
      total: txs.length,
      committed: txs.filter(t => t.status === 'COMMITTED').length,
      rolledBack: txs.filter(t => t.status === 'ROLLED_BACK').length,
      nestedJoins: nestedJoinCount,
      activeDepth: activeTxStack.length
    };
  }

  window.UVP_TRANSACTION_ENGINE = Object.freeze({
    version: '5.0.0',
    run: runTransaction,
    isInTransaction: () => activeTxStack.length > 0,
    getHistory: () => { const ti = ensureInfraState(); return ti ? ti.transactions.slice() : []; },
    getStats: getTxStats
  });

  // ---------------------------------------------------------------------------
  // 3. UVP_CAUSALITY_ENGINE — Grafo Causal, Consistência Temporal & Fluxos Multi-Motor
  // ---------------------------------------------------------------------------
  function wouldCreateCycle(graph, childId, parentId) {
    if (!parentId || !childId) return false;
    if (childId === parentId) return true;
    const visited = new Set();
    let cur = parentId;
    while (cur) {
      if (cur === childId) return true;
      if (visited.has(cur)) return true;
      visited.add(cur);
      const node = graph.nodes[cur];
      cur = node ? node.parentId : null;
    }
    return false;
  }

  function recordCause(input) {
    const ti = ensureInfraState();
    if (!ti) return { ok: false, error: 'STATE_UNAVAILABLE' };
    const g = ti.causalityGraph;
    const p = input || {};
    const nodeId = String(p.id || ('CAU-' + (++ti.seqNode)));
    const parentId = p.parentId ? String(p.parentId) : null;
    const worldDay = typeof p.worldDay === 'number' ? p.worldDay : currentDay();

    // Prevent cycles
    if (parentId && wouldCreateCycle(g, nodeId, parentId)) {
      recordDiagError('CIRCULAR_DEPENDENCY', 'Ciclo causal bloqueado entre ' + nodeId + ' e ' + parentId);
      return { ok: false, error: 'CIRCULAR_DEPENDENCY' };
    }

    // Temporal consistency guard: child event cannot happen BEFORE parent event!
    if (parentId && g.nodes[parentId] && worldDay < g.nodes[parentId].worldDay) {
      recordDiagError('TEMPORAL_CONTRADICTION', 'Efeito ' + nodeId + ' (Dia ' + worldDay + ') anterior à causa ' + parentId + ' (Dia ' + g.nodes[parentId].worldDay + ')');
      return { ok: false, error: 'TEMPORAL_CONTRADICTION' };
    }

    const node = {
      id: nodeId,
      causeId: p.causeId || parentId || nodeId,
      parentId,
      derivedIds: [],
      type: String(p.type || 'EVENT'),
      label: String(p.label || 'Evento registrado'),
      worldDay,
      priority: Number(p.priority || 1),
      entities: Array.isArray(p.entities) ? p.entities.map(String) : [],
      engines: Array.isArray(p.engines) ? p.engines.map(String) : [],
      beforeState: p.beforeState || null,
      changes: p.changes || null,
      afterState: p.afterState || null,
      conditions: p.conditions || null,
      status: String(p.status || 'CONFIRMED'),
      recordedAt: new Date().toISOString()
    };

    g.nodes[nodeId] = node;
    if (!g.order.includes(nodeId)) g.order.unshift(nodeId);
    if (parentId && g.nodes[parentId] && !g.nodes[parentId].derivedIds.includes(nodeId)) {
      g.nodes[parentId].derivedIds.push(nodeId);
    }

    // Bound memory cleanly without dropping root links
    if (g.order.length > MAX_CAUSAL_NODES) {
      const oldest = g.order.pop();
      delete g.nodes[oldest];
    }

    return { ok: true, node };
  }

  function getChain(nodeId) {
    const ti = ensureInfraState();
    if (!ti || !ti.causalityGraph.nodes[nodeId]) return null;
    const g = ti.causalityGraph;
    const ancestors = [];
    let cur = g.nodes[nodeId].parentId;
    const guard = new Set([nodeId]);
    while (cur && g.nodes[cur] && !guard.has(cur)) {
      guard.add(cur);
      ancestors.unshift(g.nodes[cur]);
      cur = g.nodes[cur].parentId;
    }
    const collectDescendants = (id, acc, seen) => {
      const n = g.nodes[id];
      if (!n || !Array.isArray(n.derivedIds)) return;
      n.derivedIds.forEach(did => {
        if (seen.has(did) || !g.nodes[did]) return;
        seen.add(did);
        acc.push(g.nodes[did]);
        collectDescendants(did, acc, seen);
      });
    };
    const descendants = [];
    collectDescendants(nodeId, descendants, new Set([nodeId]));
    return { node: g.nodes[nodeId], ancestors, descendants };
  }

  function verifyIntegrity() {
    const ti = ensureInfraState();
    if (!ti) return { ok: false, issues: ['STATE_UNAVAILABLE'] };
    const g = ti.causalityGraph;
    const issues = [];
    Object.keys(g.nodes).forEach(id => {
      const n = g.nodes[id];
      if (n.parentId && g.nodes[n.parentId]) {
        if (n.worldDay < g.nodes[n.parentId].worldDay) {
          issues.push('TEMPORAL_INVERSION:' + id + '<' + n.parentId);
        }
        if (wouldCreateCycle(g, id, n.parentId)) {
          issues.push('CYCLE:' + id);
        }
      }
    });
    return {
      ok: issues.length === 0,
      nodeCount: Object.keys(g.nodes).length,
      pendingCount: g.pending.length,
      failedCount: g.failed.length,
      issues
    };
  }

  // --- Multi-Engine Atomic Causal Operations (Example A, B, C & Naval Attack) ---
  function executeNpcDeath(input) {
    const p = input || {};
    const npcId = String(p.npcId || '').toUpperCase();
    const killerId = String(p.killerId || 'PLAYER').toUpperCase();
    const causeText = String(p.causeText || 'Baixa registrada em confronto');
    const day = typeof p.worldDay === 'number' ? p.worldDay : currentDay();

    return runTransaction({
      name: 'Morte de NPC (' + npcId + ')',
      idempotencyKey: p.idempotencyKey || ('death-' + npcId),
      engines: ['UVP_COMBAT_RESOLVER', 'UVP_NPC_BRAIN', 'UVP_SOCIAL_MEMORY', 'UVP_WORLD_SIM', 'UVP_DIRECTOR_ENGINE', 'UVP_CAUSALITY_ENGINE'],
      resources: ['actor:' + npcId],
      worldDay: day,
      validate: () => {
        const ti = ensureInfraState();
        if (!npcId) return { ok: false, error: 'npcId obrigatório' };
        if (ti.deadActors[npcId]) return { ok: false, error: npcId + ' já está morto' };
        return { ok: true };
      },
      execute: (tx) => {
        const ti = ensureInfraState();
        const v6 = window.UVP_ENGINES_V6 ? window.UVP_ENGINES_V6.ensureState() : null;
        const actor = v6 && v6.npcs ? v6.npcs[npcId] : null;
        // Gente do próprio bando morre onde o bando está, e ninguém chama isso de traição.
        const locId = p.ownCrew ? String(state.islandCode || 'LOC-001') : actor ? actor.locationId : 'LOC-001';

        ti.deadActors[npcId] = { npcId, killerId, locId, day, causeText };
        if (actor) {
          actor.status = 'morto';
          actor.travelDaysLeft = 0;
          actor.destinationId = null;
          actor.lastAction = 'Falecido no Dia ' + day + ': ' + causeText;
        }
        syncActorDeath(npcId, { killerId, locId, day, causeText, actorName: p.ownCrew || (actor && actor.name) });
        if (window.UVP_SOCIAL_MEMORY && !p.ownCrew) {
          window.UVP_SOCIAL_MEMORY.logSocialEvent({ kind: 'traicao', actorId: npcId, locationId: locId, witnessed: true, weight: -20, note: 'Morte registrada: ' + causeText });
        }
        if (window.UVP_WORLD_SIM) {
          const lw = window.UVP_LIVING_WORLD;
          const who = p.ownCrew ? String(p.ownCrew) : lw ? lw.newsNameOf(npcId) : npcId;
          const where = lw ? lw.newsNameOf(locId) : locId;
          window.UVP_WORLD_SIM.pushHeadline(day, locId, 'Folha do porto', who + ' morre em ' + where + '.', { tipo: 'crime-comum', island: where, verdade: who + ' caiu em ' + where + ' (' + causeText + ').', severity: 3 });
        }
        if (window.UVP_DIRECTOR_ENGINE) {
          window.UVP_DIRECTOR_ENGINE.recordBeat('politica', 16);
        }
        const root = recordCause({ type: 'NPC_DEATH', label: 'Morte de ' + npcId, worldDay: day, entities: [npcId, killerId, locId], engines: ['UVP_COMBAT_RESOLVER', 'UVP_NPC_BRAIN'], changes: { status: 'morto' } });
        recordCause({ parentId: root.node.id, causeId: root.node.id, type: 'SOCIAL_RIPPLE', label: 'Repercussão social da queda de ' + npcId, worldDay: day, entities: [npcId, locId], engines: ['UVP_SOCIAL_MEMORY', 'UVP_WORLD_SIM'] });
        recordCause({ parentId: root.node.id, causeId: root.node.id, type: 'DIRECTOR_SHIFT', label: 'Diretor ajustou tensão após baixa de ' + npcId, worldDay: day, entities: [npcId], engines: ['UVP_DIRECTOR_ENGINE'] });
        tx.queueEvent('NPC_DIED', { npcId, killerId, locId, day }, { sourceEngine: 'UVP_CAUSALITY_ENGINE' });
        return { ok: true, npcId, locId, causeNodeId: root.node.id };
      }
    });
  }

  function executeIslandDestruction(input) {
    const p = input || {};
    const locId = String(p.locId || '').toUpperCase();
    const causeText = String(p.causeText || 'Catástrofe registrada');
    const day = typeof p.worldDay === 'number' ? p.worldDay : currentDay();

    return runTransaction({
      name: 'Destruição de Ilha (' + locId + ')',
      idempotencyKey: p.idempotencyKey || ('destroy-loc-' + locId),
      engines: ['UVP_WORLD_SIM', 'UVP_NPC_BRAIN', 'UVP_ECON_ENGINE', 'UVP_VOYAGE_ENGINE', 'UVP_DIRECTOR_ENGINE', 'UVP_CAUSALITY_ENGINE'],
      resources: ['loc:' + locId],
      worldDay: day,
      validate: () => {
        const ti = ensureInfraState();
        if (!locId) return { ok: false, error: 'locId obrigatório' };
        if (ti.destroyedLocations[locId]) return { ok: false, error: locId + ' já consta como destruída' };
        return { ok: true };
      },
      execute: (tx) => {
        const ti = ensureInfraState();
        const v6 = window.UVP_ENGINES_V6 ? window.UVP_ENGINES_V6.ensureState() : null;
        ti.destroyedLocations[locId] = { locId, day, causeText };
        // Refúgio: o porto seguro do mesmo mar.
        const isl = atlasIsland(locId);
        const harbor = isl ? safeHarborIn(isl.sea, placeKeys(locId)) : null;
        const refuge = harbor ? String(harbor.locId || harbor.code) : 'LOC-002';
        let relocated = 0;
        if (v6) {
          // Porto fechado, estoque zerado e o mar em volta mais caro (economia viva, Pacote V).
          if (window.UVP_ECON_ENGINE) window.UVP_ECON_ENGINE.destroyPort(locId);
          Object.values(v6.npcs).forEach(a => {
            if (a.status === 'morto') return;
            if (a.locationId === locId || a.destinationId === locId) {
              a.locationId = refuge;
              a.destinationId = null;
              a.travelDaysLeft = 0;
              a.status = 'em campo';
              a.lastAction = 'Evacuado de ' + locId + ' após destruição no Dia ' + day + '.';
              relocated += 1;
            }
          });
          if (v6.voyage.active && v6.voyage.active.toLocId === locId) {
            v6.voyage.active.toLocId = refuge;
            if (harbor) { v6.voyage.active.toCode = harbor.code; v6.voyage.active.toName = harbor.name; }
            v6.voyage.active.incidents.push({ day, text: 'Rota desviada: ' + locId + ' destruída.' });
          }
        }
        if (isl && harbor && window.UVP_NPC_ENGINE) relocated += window.UVP_NPC_ENGINE.evacuate(isl.code, harbor.code);
        syncIslandDestruction(locId, { day, causeText });
        // headline: false quando quem chamou já publicou a notícia (arco 5).
        if (window.UVP_WORLD_SIM && p.headline !== false) {
          const where = window.UVP_LIVING_WORLD ? window.UVP_LIVING_WORLD.newsNameOf(locId) : locId;
          window.UVP_WORLD_SIM.pushHeadline(day, locId, 'Governo Mundial', 'Tragédia em ' + where + ': ilha devastada, sobreviventes evacuados', { tipo: 'catastrofe-culpa', island: where, verdade: where + ' devastada (' + causeText + ').', severity: 8 });
        }
        if (window.UVP_DIRECTOR_ENGINE) window.UVP_DIRECTOR_ENGINE.recordBeat('respiro', 24);
        const root = recordCause({ type: 'ISLAND_DESTROYED', label: 'Destruição de ' + locId, worldDay: day, entities: [locId], engines: ['UVP_WORLD_SIM', 'UVP_ECON_ENGINE', 'UVP_NPC_BRAIN', 'UVP_VOYAGE_ENGINE'], changes: { relocated, closed: true } });
        recordCause({ parentId: root.node.id, causeId: root.node.id, type: 'ECON_SHOCK', label: 'Colapso comercial e bloqueio de rota para ' + locId, worldDay: day, entities: [locId], engines: ['UVP_ECON_ENGINE', 'UVP_VOYAGE_ENGINE'] });
        tx.queueEvent('ISLAND_DESTROYED', { locId, relocated, day }, { sourceEngine: 'UVP_CAUSALITY_ENGINE' });
        return { ok: true, locId, relocated, causeNodeId: root.node.id };
      }
    });
  }

  function executeSecretDiscovery(input) {
    const p = input || {};
    const mysId = String(p.mysId || 'MYS-001').toUpperCase();
    const clueText = String(p.clueText || 'Evidência documental descoberta');
    const source = String(p.source || 'Investigação');
    const day = typeof p.worldDay === 'number' ? p.worldDay : currentDay();

    return runTransaction({
      name: 'Descoberta de Segredo (' + mysId + ')',
      idempotencyKey: p.idempotencyKey || null,
      engines: ['UVP_MYSTERY_ENGINE', 'UVP_DIRECTOR_ENGINE', 'UVP_CAUSALITY_ENGINE'],
      resources: ['mys:' + mysId],
      worldDay: day,
      execute: (tx) => {
        const res = window.UVP_MYSTERY_ENGINE ? window.UVP_MYSTERY_ENGINE.collectClue(mysId, clueText, source) : { ok: false, msg: 'Mystery Engine ausente' };
        if (!res.ok) return res;
        const pubView = window.UVP_MYSTERY_ENGINE.getPublicMysteryView(mysId);
        if (window.UVP_DIRECTOR_ENGINE) window.UVP_DIRECTOR_ENGINE.recordBeat('exploracao', 6);
        const root = recordCause({ type: 'SECRET_CLUE', label: 'Pista segura adicionada em ' + mysId, worldDay: day, entities: [mysId], engines: ['UVP_MYSTERY_ENGINE', 'UVP_DIRECTOR_ENGINE'], changes: { cluesCount: res.cluesCount, antiSpoiler: true } });
        tx.queueEvent('SECRET_CLUE_FOUND', { mysId, cluesCount: res.cluesCount, day }, { sourceEngine: 'UVP_CAUSALITY_ENGINE' });
        return { ok: true, mysId, cluesCount: res.cluesCount, publicView: pubView, causeNodeId: root.node.id };
      }
    });
  }

  function executeNavalAttack(input) {
    const p = input || {};
    const orgId = String(p.orgId || 'ORG-001').toUpperCase();
    const locId = String(p.locId || 'LOC-002').toUpperCase();
    const day = typeof p.worldDay === 'number' ? p.worldDay : currentDay();

    const blocked = playerGate('naval_attack', { defenderId: p.defenderId || 'NPC-004' });
    if (blocked) return blocked;
    return runTransaction({
      name: 'Ataque Naval contra ' + orgId,
      idempotencyKey: p.idempotencyKey || null,
      engines: ['UVP_COMBAT_RESOLVER', 'UVP_CRAFT_ENGINE', 'UVP_SOCIAL_MEMORY', 'UVP_ECON_ENGINE', 'UVP_WORLD_SIM', 'UVP_DIRECTOR_ENGINE', 'UVP_CAUSALITY_ENGINE'],
      resources: ['org:' + orgId, 'loc:' + locId],
      worldDay: day,
      execute: (tx) => {
        const cbt = window.UVP_COMBAT_RESOLVER.resolveTurn({
          attackerId: 'PLAYER',
          defenderId: p.defenderId || 'NPC-004',
          techniqueId: p.techniqueId || 'TEC-001',
          attackerSystem: p.attackerSystem || 'SYS-008',
          defenderSystem: p.defenderSystem || 'SYS-001',
          defenderNullifier: p.defenderNullifier || null,
          naval: true
        });
        window.UVP_CRAFT_ENGINE.applyWear('hull', 6);
        const soc = window.UVP_SOCIAL_MEMORY.logSocialEvent({ kind: 'traicao', actorId: p.defenderId || 'NPC-004', locationId: locId, witnessed: true, weight: -14, note: 'Hostilidade naval contra ' + orgId });
        const v6 = window.UVP_ENGINES_V6.ensureState();
        v6.econ.contrabandHeat = Math.min(100, v6.econ.contrabandHeat + 12);
        const port = window.UVP_ECON_ENGINE.ensureIslandRecord(locId);
        if (port) port.inspectionRiskPct = Math.min(95, port.inspectionRiskPct + 15);
        // A vitória vira ato do bando no resolvedor (afundar navio da Marinha); o ataque em si faz o posto reforçar a patrulha.
        const lwN = window.UVP_LIVING_WORLD;
        const whereN = lwN ? lwN.newsNameOf(locId) : locId;
        window.UVP_WORLD_SIM.pushHeadline(day, locId, 'QG da Marinha', 'Marinha reforça patrulhas em ' + whereN + ' depois de ataque a navio', { tipo: 'marinha-comando', island: whereN, aboutPlayer: true, verdade: 'O bando atacou uma embarcação ligada a ' + (lwN ? lwN.newsNameOf(orgId) : orgId) + ' perto de ' + whereN + '.', severity: 4 });
        const root = recordCause({ type: 'NAVAL_ATTACK', label: 'Ataque naval contra ' + orgId, worldDay: day, entities: [orgId, locId], engines: ['UVP_COMBAT_RESOLVER', 'UVP_CRAFT_ENGINE'], changes: { physicalDamage: cbt.result.physicalDamageApplied } });
        recordCause({ parentId: root.node.id, causeId: root.node.id, type: 'SOCIAL_AND_ECON', label: 'Rep. local e fiscalização naval alteradas em ' + locId, worldDay: day, entities: [orgId, locId], engines: ['UVP_SOCIAL_MEMORY', 'UVP_ECON_ENGINE', 'UVP_WORLD_SIM'] });
        tx.queueEvent('NAVAL_ATTACK_RESOLVED', { orgId, locId, physicalDamage: cbt.result.physicalDamageApplied, day }, { sourceEngine: 'UVP_CAUSALITY_ENGINE' });
        return { ok: true, combat: cbt.result, social: soc.record, causeNodeId: root.node.id };
      }
    });
  }

  window.UVP_CAUSALITY_ENGINE = Object.freeze({
    version: '5.0.0',
    recordCause,
    getChain,
    verifyIntegrity,
    executeNpcDeath,
    executeIslandDestruction,
    executeSecretDiscovery,
    executeNavalAttack,
  });

  // ---------------------------------------------------------------------------
  // 4. UVP_WORLD_CODEX — Fonte Única Unificada, Grafo Navegável & Anti-Spoiler
  // ---------------------------------------------------------------------------
  let _codexIndexCache = null;
  let _codexIndexDbRef = null;
  let _codexIndexDynSig = '';
  let _codexIndexBuildCount = 0;

  // Camada dinâmica (Pacote A5; docs/lore/codex/mundo/arcos-2-a-5-e-a-catastrofe.md, seção 7): o que nasce na
  // partida (arcos, conspirador, catástrofe, mistério) fica em state.codexDynamic, no formato do índice.
  // Os cartazes BNT são lidos do dono deles (enginesV6.living.posters), sem cópia.
  const CODEX_DYNAMIC_KINDS = Object.freeze(['ARC', 'NPC', 'EVT', 'MYS', 'ORG', 'PROP']);
  const CODEX_REF_RX = /\b(?:(?:LOC|NPC|CHAR|SYS|SKL|TEC|ITEM|ORG|EVT|MYS)-\d{3}|(?:NPC|EVT|MYS|ORG|PROP)-D\d{3}|(?:ARC|BNT)-\d{3})\b/g;

  /** Entradas gravadas na partida (lista viva; vazia em save sem a camada). */
  function dynamicRecords() {
    const d = (typeof state !== 'undefined' && state) ? state.codexDynamic : null;
    return d && Array.isArray(d.entries) ? d.entries : [];
  }

  /** Cartazes do bando como entradas do códex, lidos de quem emite. */
  function posterRecords() {
    const L = (typeof state !== 'undefined' && state && state.enginesV6 && state.enginesV6.living) || null;
    const posters = L && L.posters ? Object.values(L.posters).filter(Boolean) : [];
    return posters.map(p => ({
      id: p.id, kind: 'BNT', name: 'Cartaz de ' + p.nomeImpresso + (p.alcunha ? ', "' + p.alcunha + '"' : ''), sea: p.mar,
      summary: 'Procurado por ' + Number(p.valor).toLocaleString('pt-BR') + ' B$.' + (p.crime ? ' ' + p.crime : '') + (p.retrato ? ' ' + p.retrato : ''),
      links: [], createdDay: p.diaEmissao
    }));
  }

  /**
   * Cria ou atualiza uma entrada da camada dinâmica (sempre em transação, com evento).
   * @param {{id?: string, kind: string, name?: string, sea?: string, summary?: string, links?: string[],
   *   authorTruth?: string, ref?: string}} input `ref` é o id do dono do dado (ex.: o NPC em state.npcs)
   * @param {{discover?: 'rumor'|'confirmed', source?: string}} [opts]
   * @returns {{ok: boolean, id?: string, created?: boolean, error?: string}}
   */
  function writeDynamicEntry(input, opts) {
    const p = input || {};
    const o = opts || {};
    const kind = String(p.kind || '').toUpperCase();
    if (!CODEX_DYNAMIC_KINDS.includes(kind)) return { ok: false, error: 'Tipo de entrada desconhecido: ' + p.kind };
    if (kind === 'ARC' && !/^ARC-\d{3}$/.test(String(p.id || ''))) return { ok: false, error: 'Arco precisa de id próprio (ARC-002...).' };
    const known = p.id ? dynamicRecords().find(e => e.id === p.id) : null;
    if (p.id && !known && kind !== 'ARC') return { ok: false, error: 'Entrada não encontrada: ' + p.id };
    if (!known && !String(p.name || '').trim()) return { ok: false, error: 'Entrada nova precisa de nome.' };
    const res = runTransaction({
      name: 'Códex: ' + (p.id || kind + ' novo'),
      engines: ['UVP_WORLD_CODEX'],
      execute: (tx) => {
        if (!state.codexDynamic || typeof state.codexDynamic !== 'object') state.codexDynamic = { version: 1, seq: {}, entries: [] };
        const d = state.codexDynamic;
        if (!d.seq || typeof d.seq !== 'object') d.seq = {};
        if (!Array.isArray(d.entries)) d.entries = [];
        const day = currentDay();
        let entry = p.id ? d.entries.find(e => e.id === p.id) : null;
        const created = !entry;
        if (!entry) {
          let id = p.id;
          if (!id) { d.seq[kind] = (Number(d.seq[kind]) || 0) + 1; id = kind + '-D' + String(d.seq[kind]).padStart(3, '0'); }
          entry = { id, kind, name: '', sea: 'Oceano Único', summary: '', links: [], createdDay: day };
          d.entries.push(entry);
        }
        ['name', 'sea', 'summary', 'authorTruth', 'ref'].forEach(k => { if (p[k] !== undefined) entry[k] = String(p[k]); });
        if (Array.isArray(p.links)) entry.links = Array.from(new Set(p.links.map(String).filter(x => x && x !== entry.id)));
        entry.updatedDay = day;
        const exp = window.UVP_EXPANSAO_COLOSSAL;
        if (o.discover && exp && typeof exp.discoverEntity === 'function') exp.discoverEntity(entry.id, o.discover, o.source || 'História do bando');
        tx.queueEvent('CODEX_ENTRY_WRITTEN', { id: entry.id, kind, created, day }, { sourceEngine: 'UVP_WORLD_CODEX' });
        return { ok: true, id: entry.id, created };
      }
    });
    return res.ok ? res.result : { ok: false, error: res.error };
  }

  /** Registro completo de uma entrada dinâmica, com a verdade: só para motores e Mesa do Mestre. */
  function getDynamicRecord(id) {
    const hit = dynamicRecords().find(e => e.id === String(id || '').toUpperCase());
    return hit ? safeClone(hit) : null;
  }

  function buildCodexIndex(forceRebuild) {
    const exp = window.UVP_EXPANSAO_COLOSSAL;
    if (!exp || !exp.db) return { entries: [], byId: new Map(), reverse: new Map(), brokenRefs: [] };
    const db = exp.db;
    const dynamics = dynamicRecords().concat(posterRecords());
    // Assinatura pelo conteúdo: uma transação revertida ou um save carregado nunca deixa índice velho.
    const dynSig = dynamics.length ? JSON.stringify(dynamics) : '';
    if (!forceRebuild && _codexIndexCache && _codexIndexDbRef === db && _codexIndexDynSig === dynSig) {
      return _codexIndexCache;
    }
    const rawGroups = [
      { kind: 'LOC', list: db.locations },
      { kind: 'NPC', list: db.npcs },
      { kind: 'CHAR', list: db.chars },
      { kind: 'SYS', list: db.powerSystems },
      { kind: 'SKL', list: db.passives },
      { kind: 'TEC', list: db.techniques },
      { kind: 'ITEM', list: db.items },
      { kind: 'ORG', list: db.organizations },
      { kind: 'EVT', list: db.events },
      { kind: 'MYS', list: db.mysteries }
    ];
    const entries = [];
    const byId = new Map();
    const reverse = new Map();

    rawGroups.forEach(g => {
      (g.list || []).forEach(raw => {
        const id = String(raw.id || '').toUpperCase();
        const textBlob = JSON.stringify(Object.assign({}, raw, { authorTruth: undefined }));
        const refs = Array.from(new Set((textBlob.match(/\b(LOC|NPC|CHAR|SYS|SKL|TEC|ITEM|ORG|EVT|MYS)-\d{3}\b/g) || []).filter(r => r !== id)));
        const entry = {
          id,
          name: raw.name || raw.title || raw.question || id,
          kind: g.kind,
          sea: raw.sea || 'Oceano Único',
          summary: raw.summary || raw.description || raw.publicKnowledge || raw.effect || raw.consequences || '',
          links: refs,
          reverseLinks: []
        };
        entries.push(entry);
        byId.set(id, entry);
        reverse.set(id, []);
      });
    });

    dynamics.forEach(raw => {
      const refs = Array.from(new Set((raw.links || []).concat(String(raw.summary || '').match(CODEX_REF_RX) || []))).filter(r => r !== raw.id);
      const entry = { id: raw.id, name: raw.name, kind: raw.kind, sea: raw.sea || 'Oceano Único', summary: raw.summary || '', links: refs, reverseLinks: [], dynamic: true, createdDay: raw.createdDay };
      entries.push(entry);
      byId.set(raw.id, entry);
      reverse.set(raw.id, []);
    });

    const brokenRefs = [];
    entries.forEach(e => {
      e.links.forEach(target => {
        if (byId.has(target)) {
          reverse.get(target).push(e.id);
        } else {
          brokenRefs.push({ from: e.id, to: target });
        }
      });
    });
    entries.forEach(e => { e.reverseLinks = reverse.get(e.id) || []; });
    _codexIndexBuildCount += 1;
    _codexIndexDbRef = db;
    _codexIndexDynSig = dynSig;
    _codexIndexCache = { entries, byId, reverse, brokenRefs, dynamicTotal: dynamics.length, buildCount: _codexIndexBuildCount };
    return _codexIndexCache;
  }

  function getCodexEntry(id, ctx) {
    const idx = buildCodexIndex();
    const key = String(id || '').toUpperCase();
    const base = idx.byId.get(key);
    if (!base) return null;
    const exp = window.UVP_EXPANSAO_COLOSSAL;
    const isGm = ctx === 'MESA_MESTRE' && exp && exp.isTruthRevealed();
    // Cartaz é papel público: quem o tem na lista já o viu.
    const status = base.kind === 'BNT' ? 'confirmed' : (exp && typeof exp.getEntityStatus === 'function') ? exp.getEntityStatus(key) : 'rumor';
    const out = Object.assign({}, base, { discoveryStatus: status, hasAuthorTruth: false });
    if (key.startsWith('MYS-') && isGm && window.UVP_MYSTERY_ENGINE) {
      const gm = window.UVP_MYSTERY_ENGINE.getGmMysteryView(key, 'MESA_MESTRE');
      if (gm && !gm.gmLocked) {
        out.authorTruth = gm.authorTruth;
        out.hasAuthorTruth = true;
      }
    } else if (base.dynamic && isGm) {
      const rec = getDynamicRecord(key);
      if (rec && rec.authorTruth) { out.authorTruth = rec.authorTruth; out.hasAuthorTruth = true; }
    }
    // Mistério da partida já provado: a verdade passa a ser pública.
    if (base.dynamic && base.kind === 'MYS' && status === 'confirmed') {
      const rec = getDynamicRecord(key);
      if (rec && rec.authorTruth) out.revealedTruth = rec.authorTruth;
    }
    return out;
  }

  function searchCodex(opts) {
    const p = opts || {};
    const q = String(p.q || '').trim().toLowerCase();
    const kind = p.kind ? String(p.kind).toUpperCase() : '';
    const sea = p.sea ? String(p.sea).toLowerCase() : '';
    const idx = buildCodexIndex();
    return idx.entries.filter(e => {
      if (kind && e.kind !== kind) return false;
      if (sea && !String(e.sea || '').toLowerCase().includes(sea)) return false;
      if (q && !(e.id.toLowerCase().includes(q) || String(e.name).toLowerCase().includes(q) || String(e.summary).toLowerCase().includes(q))) return false;
      return true;
    });
  }

  function getCodexAudit() {
    const idx = buildCodexIndex();
    const uniqueCount = idx.byId.size;
    const dupes = idx.entries.length - uniqueCount;
    const spoilerLeaks = idx.entries.filter(e => 'authorTruth' in e).map(e => e.id);
    // Camada dinâmica: o texto público de nenhuma entrada pode trazer a verdade escondida de outra.
    const publicText = idx.entries.filter(e => e.dynamic).map(e => ({ id: e.id, text: (e.name + ' ' + e.summary).toLowerCase() }));
    dynamicRecords().forEach(r => {
      const secret = String(r.authorTruth || '').trim().toLowerCase().slice(0, 28);
      if (secret.length < 16) return;
      publicText.forEach(t => { if (t.text.includes(secret)) spoilerLeaks.push(t.id + ':' + r.id); });
    });
    const staticTotal = (window.UVP_EXPANSAO_COLOSSAL && window.UVP_EXPANSAO_COLOSSAL.entityTotal) || 0;
    return {
      ok: dupes === 0 && spoilerLeaks.length === 0 && idx.entries.length === staticTotal + (idx.dynamicTotal || 0),
      totalEntries: idx.entries.length,
      dynamicEntries: idx.dynamicTotal || 0,
      uniqueIds: uniqueCount,
      duplicates: dupes,
      brokenRefsCount: idx.brokenRefs.length,
      brokenRefs: idx.brokenRefs,
      spoilerLeaks,
      linkedCatalogs: {
        islands: typeof ALL_ISLANDS !== 'undefined' && Array.isArray(ALL_ISLANDS) ? ALL_ISLANDS.length : 0,
        itemsCatalog: typeof ensureItemsCatalog === 'function' ? ensureItemsCatalog().length : 0,
        eras: typeof WORLD_ERAS_TIMELINE !== 'undefined' && Array.isArray(WORLD_ERAS_TIMELINE) ? WORLD_ERAS_TIMELINE.length : 0
      }
    };
  }

  function getSystemHealthReport() {
    const names = [
      'UVP_EVENT_BUS', 'UVP_TRANSACTION_ENGINE', 'UVP_CAUSALITY_ENGINE', 'UVP_WORLD_CODEX',
      'UVP_WORLD_SIM', 'UVP_COMBAT_RESOLVER', 'UVP_MYSTERY_ENGINE', 'UVP_NPC_BRAIN',
      'UVP_SOCIAL_MEMORY', 'UVP_ECON_ENGINE', 'UVP_CRAFT_ENGINE', 'UVP_VOYAGE_ENGINE', 'UVP_DIRECTOR_ENGINE'
    ];
    const hasV6 = Boolean(window.UVP_ENGINES_V6 && typeof state !== 'undefined' && state && state.enginesV6);
    const engines = names.map(name => {
      const obj = window[name];
      const loaded = Boolean(obj);
      const initialized = loaded && Boolean(ensureInfraState()) && (!name.startsWith('UVP_WORLD_SIM') || hasV6);
      const functional = loaded && Object.keys(obj).length >= 3;
      return {
        name,
        loaded,
        initialized,
        functional,
        integrated: initialized && functional,
        status: loaded && initialized && functional ? 'INTEGRADO' : loaded ? 'CARREGADO' : 'AUSENTE'
      };
    });
    const extNames = ['UVP_LOCATION_PRESENCE_ENGINE', 'UVP_BACKGROUND_ENGINE', 'UVP_PROCEDURAL_ENGINE', 'UVP_VECTOR_MEMORY'];
    const extendedEngines = extNames
      .filter(name => Boolean(window[name]))
      .map(name => ({
        name,
        loaded: true,
        initialized: true,
        functional: Object.keys(window[name]).length >= 3,
        integrated: Object.keys(window[name]).length >= 3,
        status: Object.keys(window[name]).length >= 3 ? 'INTEGRADO' : 'CARREGADO'
      }));
    return {
      ok: engines.every(e => e.integrated),
      txStats: getTxStats(),
      busStats: getBusStats(),
      causality: verifyIntegrity(),
      codex: getCodexAudit(),
      worldSync: getWorldSyncReport(),
      engines,
      extendedEngines
    };
  }

  window.UVP_WORLD_CODEX = Object.freeze({
    version: '5.0.0',
    getEntry: getCodexEntry,
    getRelated: (id) => {
      const e = getCodexEntry(id);
      if (!e) return { forward: [], reverse: [] };
      return { forward: e.links.slice(), reverse: e.reverseLinks.slice() };
    },
    search: searchCodex,
    writeDynamic: writeDynamicEntry,
    getDynamicRecord,
    /** Entradas da partida como o jogador as vê (sem a verdade), as mais novas primeiro. */
    listDynamic: () => buildCodexIndex().entries.filter(e => e.dynamic).map(e => getCodexEntry(e.id)).sort((a, b) => (Number(b.createdDay) || 0) - (Number(a.createdDay) || 0)),
    auditReferences: getCodexAudit,
    getSystemHealthReport,
    getCacheStats: () => ({
      cached: Boolean(_codexIndexCache),
      buildCount: _codexIndexBuildCount,
      entries: _codexIndexCache ? _codexIndexCache.entries.length : 0
    }),
    invalidateCache: () => {
      _codexIndexCache = null;
      _codexIndexDbRef = null;
      _codexIndexDynSig = '';
      return true;
    }
  });

  // ---------------------------------------------------------------------------
  // 4B. UVP_WORLD_SYNC — Ponte Única de Verdade do Mundo & Event Bus Vivo
  // ---------------------------------------------------------------------------
  let syncGuardDepth = 0;
  let busWired = false;
  let syncOpsCount = 0;

  /**
   * Executa uma sincronização de espelhos com guarda de recursão. Toda escrita
   * passa por transação: dentro de outra, entra nela; solta (ouvinte chamado
   * depois do commit), abre uma própria sem salvar, para ter rollback.
   */
  function withSyncGuard(fn) {
    if (syncGuardDepth >= 3) return false;
    syncGuardDepth += 1;
    try {
      syncOpsCount += 1;
      const txEng = window.UVP_TRANSACTION_ENGINE;
      if (!txEng || txEng.isInTransaction() || typeof state === 'undefined' || !state) return fn();
      let out = false;
      const res = txEng.run({
        name: 'Sincronização de espelhos',
        engines: ['UVP_WORLD_SYNC'],
        derived: true,
        persist: false,
        throwOnResultFalse: false,
        execute: () => { out = fn(); return out; }
      });
      return res && res.ok ? out : false;
    } finally {
      syncGuardDepth -= 1;
    }
  }

  function getV6Safe() {
    if (typeof state === 'undefined' || !state) return null;
    if (state.enginesV6) return state.enginesV6;
    if (window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.ensureState === 'function') {
      return window.UVP_ENGINES_V6.ensureState();
    }
    return null;
  }

  function getSys5Safe() {
    if (typeof state === 'undefined' || !state) return null;
    if (state.sys5Engines) return state.sys5Engines;
    if (window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.ensureState === 'function') {
      return window.UVP_SYSTEMIC_ENGINES.ensureState();
    }
    return null;
  }

  function getColossalLocations() {
    const db = window.UVP_EXPANSAO_COLOSSAL && window.UVP_EXPANSAO_COLOSSAL.db;
    return (db && Array.isArray(db.locations)) ? db.locations : [];
  }

  /** Ilha do atlas por código, local LOC-xxx, nome ou objeto (mapa único, UVP_SLICES). */
  function atlasIsland(ref) {
    return (typeof window !== 'undefined' && window.UVP_SLICES) ? window.UVP_SLICES.findIsland(ref) : null;
  }

  /**
   * Ficha de lore (banco colossal) do local da campanha ligado a uma ilha do atlas.
   * Só ilhas de marco têm ficha; as demais devolvem null.
   * @param {string|object} locOrIsland LOC-xxx, código, nome ou ilha
   * @returns {object|null}
   */
  function resolveLocMeta(locOrIsland) {
    if (!locOrIsland) return null;
    const isl = atlasIsland(locOrIsland);
    const raw = typeof locOrIsland === 'string' ? locOrIsland : String(locOrIsland.locId || locOrIsland.id || '');
    const m = String((isl && isl.locId) || raw).toUpperCase().match(/LOC-\d{3}/);
    if (!m) return null;
    return getColossalLocations().find(l => String(l.id || '').toUpperCase() === m[0]) || null;
  }

  /** Chaves pelas quais um lugar pode estar marcado como destruído (código e LOC). */
  function placeKeys(locOrIsland) {
    const raw = typeof locOrIsland === 'string'
      ? locOrIsland.trim()
      : String((locOrIsland && (locOrIsland.locId || locOrIsland.id || locOrIsland.code || locOrIsland.name)) || '').trim();
    const keys = new Set();
    if (raw) keys.add(raw.toUpperCase());
    const isl = atlasIsland(locOrIsland);
    if (isl) {
      keys.add(String(isl.code).toUpperCase());
      if (isl.locId) keys.add(String(isl.locId).toUpperCase());
    }
    return keys;
  }

  function isLocationDestroyed(locOrIsland) {
    const ti = ensureInfraState();
    if (!ti || !ti.destroyedLocations) return false;
    for (const k of placeKeys(locOrIsland)) if (ti.destroyedLocations[k]) return true;
    return false;
  }

  function isActorDead(actorIdOrName) {
    const ti = ensureInfraState();
    const raw = String(actorIdOrName || '').trim();
    if (!raw || raw.toUpperCase() === 'PLAYER') return false;
    const key = raw.toUpperCase();
    if (ti && ti.deadActors && ti.deadActors[key]) return true;
    const v6 = getV6Safe();
    if (v6 && v6.npcs && v6.npcs[key] && String(v6.npcs[key].status || '').toLowerCase() === 'morto') return true;
    if (typeof state !== 'undefined' && state && Array.isArray(state.npcs)) {
      const hit = state.npcs.find(n => n && (String(n.id || '').toUpperCase() === key || String(n.name || '').trim().toLowerCase() === raw.toLowerCase()));
      if (hit && (hit.alive === false || /morto|falecid|abatid/i.test(String(hit.status || '')))) return true;
    }
    return false;
  }

  function syncActorDeath(npcId, info) {
    return withSyncGuard(() => {
      if (typeof state === 'undefined' || !state) return false;
      const key = String(npcId || '').toUpperCase();
      if (!key) return false;
      const ti = ensureInfraState();
      const v6 = getV6Safe();
      const detail = info || (ti && ti.deadActors && ti.deadActors[key]) || {};
      const actorName = String(detail.actorName || (v6 && v6.npcs && v6.npcs[key] && v6.npcs[key].name) || '').trim();

      // 1. V6 NPC Brain & Combat Vitals
      if (v6 && v6.npcs && v6.npcs[key]) {
        v6.npcs[key].status = 'morto';
        v6.npcs[key].travelDaysLeft = 0;
        v6.npcs[key].destinationId = null;
      }
      if (v6 && v6.combat) {
        if (!v6.combat.actorVitals || typeof v6.combat.actorVitals !== 'object') v6.combat.actorVitals = {};
        const prev = v6.combat.actorVitals[key] || { maxHp: 100 };
        v6.combat.actorVitals[key] = {
          hp: 0,
          maxHp: prev.maxHp || 100,
          status: 'morto',
          diedDay: detail.day || currentDay()
        };
      }

      // 2. Legacy state.npcs
      if (Array.isArray(state.npcs)) {
        state.npcs.forEach(n => {
          if (!n) return;
          const matchId = String(n.id || '').toUpperCase() === key;
          const matchName = actorName && String(n.name || '').trim().toLowerCase() === actorName.toLowerCase();
          if (matchId || matchName) {
            n.status = 'Morto';
            n.alive = false;
            n.note = (n.note ? n.note + ' | ' : '') + 'Falecido no Dia ' + (detail.day || currentDay()) + '.';
          }
        });
      }

      // 3. Remove dead NPCs from recruitCandidates so dead characters cannot be recruited
      if (Array.isArray(state.recruitCandidates) && state.recruitCandidates.length) {
        state.recruitCandidates = state.recruitCandidates.filter(rc => {
          if (!rc) return false;
          const matchId = String(rc.id || '').toUpperCase() === key;
          const matchName = actorName && String(rc.name || '').trim().toLowerCase() === actorName.toLowerCase();
          return !(matchId || matchName);
        });
      }

      // 4. Mark dead in crew if applicable
      if (Array.isArray(state.crew)) {
        state.crew.forEach(m => {
          if (!m) return;
          const matchId = String(m.id || '').toUpperCase() === key;
          const matchName = actorName && String(m.name || '').trim().toLowerCase() === actorName.toLowerCase();
          if (matchId || matchName) {
            m.status = 'Morto';
            m.alive = false;
          }
        });
      }

      // 5. Systemic diplomacy tension ripple
      const sys5 = getSys5Safe();
      if (sys5 && sys5.diplomacy) {
        sys5.diplomacy.lastEnvoyNote = 'Repercussão da morte de ' + (actorName || key) + ' no Dia ' + (detail.day || currentDay());
      }
      return true;
    });
  }

  /**
   * Porto seguro para evacuar quem estava numa ilha destruída: a primeira ilha do mesmo mar,
   * neutra ou aliada, que não foi destruída (ilhas de marco primeiro).
   */
  function safeHarborIn(sea, avoid) {
    if (typeof ALL_ISLANDS === 'undefined' || !Array.isArray(ALL_ISLANDS)) return null;
    const ok = (isl) => isl.sea === sea && !avoid.has(String(isl.code).toUpperCase()) && !isLocationDestroyed(isl)
      && (isl.islandType === 'neutra' || isl.islandType === 'aliada');
    return ALL_ISLANDS.find(isl => isl.locId && ok(isl)) || ALL_ISLANDS.find(ok) || null;
  }

  function syncIslandDestruction(locId, info) {
    return withSyncGuard(() => {
      if (typeof state === 'undefined' || !state) return false;
      const key = String(locId || '').toUpperCase();
      if (!key) return false;
      const keys = placeKeys(key);
      const isl = atlasIsland(key);
      const locMeta = resolveLocMeta(key);
      const locName = isl ? isl.name : locMeta ? locMeta.name : key;

      if (Array.isArray(state.visitedIslands)) {
        state.visitedIslands.forEach(vi => {
          if (!vi) return;
          const match = keys.has(String(vi.code || '').toUpperCase()) || String(vi.name || '').toLowerCase() === String(locName).toLowerCase();
          if (match) {
            vi.destroyed = true;
            vi.stance = 'destruída';
            vi.note = 'Destruída no Dia ' + ((info && info.day) || currentDay()) + '.';
          }
        });
      }

      // Quem estava ancorado na ilha destruída é levado ao porto seguro mais próximo do mesmo mar.
      const here = atlasIsland(state.islandCode);
      if (here && (keys.has(String(here.code).toUpperCase()) || (here.locId && keys.has(String(here.locId).toUpperCase())))) {
        const harbor = safeHarborIn(here.sea, keys);
        if (harbor) state.islandCode = harbor.code;
      }

      // O preço já subiu pelo choque de refugiados (UVP_ECON_ENGINE.destroyPort); aqui só o contrabando esquenta.
      const v6 = window.UVP_ENGINES_V6 ? window.UVP_ENGINES_V6.ensureState() : null;
      if (v6 && v6.econ) v6.econ.contrabandHeat = Math.min(100, (Number(v6.econ.contrabandHeat) || 0) + 8);
      return true;
    });
  }

  function recoverLivingActorsOnNewDay(daysPassed) {
    return withSyncGuard(() => {
      const v6 = getV6Safe();
      if (!v6 || !v6.combat || !v6.combat.actorVitals) return 0;
      const ti = ensureInfraState();
      const deadMap = (ti && ti.deadActors) || {};
      const days = Math.max(1, Number(daysPassed || 1));
      // Ferida nova não cura na mesma passagem de dia em que foi notada: como toda
      // cena avança 1 dia, sem isso o dano de um combate sumiria na própria cena.
      const seen = ti ? (ti.woundsSeen && typeof ti.woundsSeen === 'object' ? ti.woundsSeen : (ti.woundsSeen = {})) : {};
      let healedCount = 0;
      Object.keys(v6.combat.actorVitals).forEach(aid => {
        if (deadMap[aid]) return;
        const vit = v6.combat.actorVitals[aid];
        if (!vit || vit.status === 'morto') return;
        if (vit.hp < vit.maxHp) {
          const healDays = seen[aid] ? days : days - 1;
          seen[aid] = true;
          if (healDays <= 0) return;
          vit.hp = Math.min(vit.maxHp, vit.hp + Math.max(10, healDays * 25));
          if (vit.hp > 0 && vit.status === 'derrotado') vit.status = 'ativo';
          if (vit.hp >= vit.maxHp) delete seen[aid];
          healedCount += 1;
        } else if (seen[aid]) {
          delete seen[aid];
        }
      });
      return healedCount;
    });
  }

  function reconcileAll() {
    if (typeof state === 'undefined' || !state) return { ok: false };
    const ti = ensureInfraState();
    if (ti && ti.deadActors) {
      Object.keys(ti.deadActors).forEach(aid => syncActorDeath(aid, ti.deadActors[aid]));
    }
    // Casco, fadiga, reputação, ferimentos e inventário não se sincronizam mais: são espelhos do
    // dono (UVP_SLICES). Reinstalar garante os espelhos depois de qualquer carga.
    if (typeof UVP_SLICES !== 'undefined') UVP_SLICES.install(state);
    return { ok: true, syncOpsCount };
  }

  function wireEngineBusSubscriptions() {
    if (busWired) return false;
    busWired = true;

    // Morte e destruição são irreversíveis e se espalham por vários registros (pessoas,
    // tripulação, candidatos, mapa): aqui só a propagação. Fatias que antes eram copiadas
    // (casco, fadiga, reputação, ferimentos, inventário) têm dono único (UVP_SLICES).
    on('NPC_DIED', (evt) => {
      const p = (evt && evt.payload) || {};
      if (p.npcId) syncActorDeath(p.npcId, p);
    }, { engine: 'UVP_WORLD_SYNC', priority: 100 });

    on('ISLAND_DESTROYED', (evt) => {
      const p = (evt && evt.payload) || {};
      if (p.locId) syncIslandDestruction(p.locId, p);
    }, { engine: 'UVP_WORLD_SYNC', priority: 100 });

    on('WORLD_DAYS_ADVANCED', (evt) => {
      // O dia já está no relógio único (UVP_CLOCK); os motores sistêmicos já rodaram
      // dia a dia dentro de advanceDays. Aqui só o que depende do lote inteiro.
      const p = (evt && evt.payload) || {};
      recoverLivingActorsOnNewDay(p.days || 1);
    }, { engine: 'UVP_WORLD_SYNC', priority: 85 });

    on('WORLD_EVENT_PROPAGATED', (evt) => {
      const p = (evt && evt.payload) || {};
      if (window.UVP_SOCIAL_MEMORY && typeof window.UVP_SOCIAL_MEMORY.logSocialEvent === 'function' && p.title) {
        const v6 = getV6Safe();
        const locId = (v6 && v6.voyage && v6.voyage.currentLocId) || 'LOC-001';
        window.UVP_SOCIAL_MEMORY.logSocialEvent({
          kind: 'evento',
          actorId: 'WORLD',
          locationId: locId,
          witnessed: true,
          weight: 2,
          note: String(p.title).slice(0, 90)
        });
      }
    }, { engine: 'UVP_WORLD_SYNC', priority: 70 });

    return true;
  }

  function getWorldSyncReport() {
    const bus = getBusStats();
    return {
      version: '5.1.0',
      busWired,
      subscribedEventTypes: bus.registeredTypes.length,
      syncOpsCount
    };
  }

  wireEngineBusSubscriptions();

  window.UVP_WORLD_SYNC = Object.freeze({
    version: '5.1.0',
    isLocationDestroyed,
    isActorDead,
    reconcileAll,
  });

  // ---------------------------------------------------------------------------
  // 4C. UVP_LOCATION_PRESENCE_ENGINE — Fonte Única da Verdade de Presença Viva
  // ---------------------------------------------------------------------------
  function ensurePresenceState(st) {
    const s = st || (typeof state !== 'undefined' ? state : null);
    if (!s) return null;
    if (!s.locationPresence || typeof s.locationPresence !== 'object') {
      s.locationPresence = { byLocation: {}, seaEncounters: [], lastUpdatedDay: Number(s.worldDay || 1) };
    }
    if (!s.locationPresence.byLocation || typeof s.locationPresence.byLocation !== 'object') {
      s.locationPresence.byLocation = {};
    }
    if (!Array.isArray(s.locationPresence.seaEncounters)) {
      s.locationPresence.seaEncounters = [];
    }
    return s.locationPresence;
  }

  function normLocStr(v) {
    return String(v || '').trim().toLowerCase();
  }

  function isGenericLocationLabel(v) {
    const k = normLocStr(v);
    return !k || k === 'geral' || k === 'todos' || k === 'desconhecido' || k === 'global' || k === 'mar aberto' || k === 'nenhuma' || k === 'none' || k === 'n/a';
  }

  function isRumorOrAbsentNpc(npc) {
    if (!npc || typeof npc !== 'object') return true;
    const status = normLocStr(npc.status);
    const name = normLocStr(npc.name);
    if (npc.alive === false) return true;
    if (isActorDead(npc.id) || (npc.name && isActorDead(npc.name))) return true;
    if (/morto|falecid|abatid|em viagem|viajando|ausente|desaparecid/.test(status)) return true;
    if (status === 'rumor' || /\(rumor\)/i.test(name)) return true;
    if (Number(npc.travelDaysLeft || 0) > 0) return true;
    return false;
  }

  function resolveCurrentLocationContext(st, overrideIsland) {
    const s = st || (typeof state !== 'undefined' ? state : null);
    const v6 = s && s.enginesV6 ? s.enginesV6 : getV6Safe();
    const voyage = v6 && v6.voyage ? v6.voyage : null;
    const activeVoyage = Boolean(voyage && voyage.active && typeof voyage.active === 'object');
    const isAtSea = activeVoyage;

    const fallbackIsl = (typeof ALL_ISLANDS !== 'undefined' && Array.isArray(ALL_ISLANDS) && ALL_ISLANDS[0])
      ? ALL_ISLANDS[0]
      : { code: 'EB-001', name: 'Ilha Inicial', sea: 'Mar do Leste', culture: 'Corsários (One Piece)' };
    const rawIsl = overrideIsland || (s && s.currentIsland) || fallbackIsl;
    const islandCode = String(rawIsl.code || '').toUpperCase();
    const islandName = String(rawIsl.name || (s && s.meta && s.meta.location) || fallbackIsl.name).trim();
    const sea = String(rawIsl.sea || (s && s.meta && s.meta.startingSea) || 'Mar do Leste').trim();

    // Mapa único: só ilha de marco do atlas tem local da campanha (LOC-xxx).
    const atlasHit = atlasIsland(rawIsl);
    const anchorLocId = atlasHit && atlasHit.locId ? String(atlasHit.locId).toUpperCase() : null;

    const locationKey = isAtSea
      ? ('SEA:' + sea.toUpperCase())
      : (anchorLocId || islandCode || islandName.toUpperCase());

    return {
      isAtSea,
      mode: isAtSea ? 'sea' : 'docked',
      activeVoyage: activeVoyage ? voyage.active : null,
      island: rawIsl,
      islandCode,
      islandName,
      sea,
      anchorLocId,
      locationKey,
      isDestroyed: !isAtSea && Boolean(isLocationDestroyed(anchorLocId || rawIsl))
    };
  }

  function deterministicSlot(seed, count) {
    if (!count || count <= 1) return 0;
    const str = String(seed || '0');
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h >>> 0) % count;
  }

  function matchesIslandStrict(npc, ctx) {
    if (!npc || !ctx || ctx.isAtSea) return false;
    const npcLocId = String(npc.locationId || npc.locId || '').trim().toUpperCase();
    const npcIslandCode = String(npc.islandCode || '').trim().toUpperCase();
    const npcIsland = String(npc.island || '').trim();

    if (npcLocId && ctx.anchorLocId && npcLocId === ctx.anchorLocId) return true;
    if (npcIslandCode && ctx.islandCode && npcIslandCode === ctx.islandCode) return true;
    if (!isGenericLocationLabel(npcIsland)) {
      const nLow = normLocStr(npcIsland);
      if (nLow === normLocStr(ctx.islandName)) return true;
      if (ctx.islandCode && nLow === normLocStr(ctx.islandCode)) return true;
      if (ctx.anchorLocId) {
        const meta = resolveLocMeta(ctx.anchorLocId);
        if (meta && meta.name && nLow === normLocStr(meta.name)) return true;
      }
    }
    return false;
  }

  function sanitizePublicActor(actor, forGm) {
    const out = {
      id: String(actor.id || actor.name || 'npc'),
      name: String(actor.name || actor.id || 'Desconhecido'),
      role: String(actor.role || actor.faction || 'Habitante'),
      faction: String(actor.faction || ''),
      status: String(actor.status || 'em campo'),
      source: String(actor.source || 'local'),
      locationId: String(actor.locationId || ''),
      subPlaceId: actor.subPlaceId || null,
      subPlaceName: actor.subPlaceName || null,
      goal: String(actor.goal || ''),
      relation: String(actor.relation || 'neutro'),
      culture: String(actor.culture || '')
    };
    if (forGm && actor.secretAgenda) out.secretAgenda = actor.secretAgenda;
    return out;
  }

  function getPresenceSnapshot(opts) {
    const o = opts || {};
    const s = o.state || (typeof state !== 'undefined' ? state : null);
    const ctx = resolveCurrentLocationContext(s, o.island || null);
    const exp = window.UVP_EXPANSAO_COLOSSAL;
    const gmOn = Boolean(o.forGm && exp && exp.isTruthRevealed());
    const antiSpoiler = !(s && s.locks && s.locks.antiSpoilerFogOfWar === false);

    const crewHere = (s && Array.isArray(s.crew) ? s.crew : [])
      .filter(c => c && c.alive !== false && !isActorDead(c.id) && !isActorDead(c.name))
      .map(c => ({
        id: String(c.id || c.name),
        name: String(c.name || 'Tripulante'),
        role: String(c.role || 'Tripulante'),
        age: c.age || null,
        status: String(c.status || 'a bordo'),
        source: 'crew'
      }));

    const prisonersAboard = (s && Array.isArray(s.prisonersList) ? s.prisonersList : [])
      .filter(p => p && p.alive !== false && !isActorDead(p.id || p.name))
      .map(p => ({
        id: String(p.id || p.name),
        name: String(p.name || 'Prisioneiro'),
        role: String(p.role || 'Prisioneiro a bordo'),
        status: String(p.status || 'detido'),
        source: 'prisoner'
      }));

    const seaRumors = [];
    const seenRumorKeys = new Set();
    const pushRumor = (entry) => {
      const rk = String(entry.id || entry.name).toUpperCase();
      if (seenRumorKeys.has(rk)) return;
      seenRumorKeys.add(rk);
      seaRumors.push(entry);
    };

    // Coleciona rumores/agentes distantes ou em viagem SEM misturar com presença física
    if (s && Array.isArray(s.npcs)) {
      s.npcs.forEach(n => {
        if (!n || n.alive === false || isActorDead(n.id) || isActorDead(n.name)) return;
        const isRumor = normLocStr(n.status) === 'rumor' || /\(rumor\)/i.test(String(n.name || '')) || isGenericLocationLabel(n.island);
        if (isRumor) {
          pushRumor({
            id: String(n.id || n.name),
            name: String(n.name),
            role: String(n.role || 'Figura comentada'),
            status: 'rumor',
            where: isGenericLocationLabel(n.island) ? ('Rumores em ' + ctx.sea) : String(n.island),
            note: String(n.memoryNote || n.summary || 'Apenas rumor distante — não está fisicamente aqui.'),
            source: 'rumor'
          });
        }
      });
    }

    const v6 = s && s.enginesV6 ? s.enginesV6 : getV6Safe();
    if (v6 && v6.npcs) {
      Object.values(v6.npcs).forEach(a => {
        if (!a || a.status === 'morto' || isActorDead(a.id) || isActorDead(a.name)) return;
        if (a.status === 'em viagem' || Number(a.travelDaysLeft || 0) > 0) {
          pushRumor({
            id: String(a.id),
            name: String(a.name || a.id),
            role: String(a.faction || 'Agente em viagem'),
            status: 'em viagem',
            where: 'Em rota para ' + String(a.destinationId || 'outro porto') + ' (' + Number(a.travelDaysLeft || 1) + 'd)',
            note: String(a.lastAction || 'Em deslocamento marítimo.'),
            source: 'v6_transit'
          });
        }
      });
    }

    // Modo EM MAR ABERTO / VIAGEM ATIVA: zero moradores de ilha!
    if (ctx.isAtSea || ctx.isDestroyed) {
      const presState = ensurePresenceState(s);
      const seaEncounters = (presState ? presState.seaEncounters : [])
        .filter(e => e && e.alive !== false && !isActorDead(e.id || e.name))
        .map(e => sanitizePublicActor(Object.assign({}, e, { source: 'sea_encounter' }), gmOn));
      if (s && s.currentScene && s.currentScene.combatState && s.currentScene.combatState.active && s.currentScene.combatState.enemy) {
        const enemyName = String(s.currentScene.combatState.enemy);
        if (!seaEncounters.some(e => normLocStr(e.name) === normLocStr(enemyName))) {
          seaEncounters.push(sanitizePublicActor({
            id: 'combat-enemy',
            name: enemyName,
            role: 'Encontro naval ativo',
            status: 'em combate',
            source: 'sea_encounter'
          }, gmOn));
        }
      }
      return {
        context: ctx,
        crewHere,
        prisonersAboard,
        presentInSubPlace: [],
        presentElsewhereOnIsland: [],
        presentOnIsland: [],
        seaEncounters,
        seaRumors: o.includeRumors === false ? [] : seaRumors,
        counts: {
          crew: crewHere.length,
          prisoners: prisonersAboard.length,
          inSubPlace: 0,
          elsewhereOnIsland: 0,
          totalPhysicalNpcs: seaEncounters.length,
          rumors: seaRumors.length
        }
      };
    }

    // Modo ATRACADO NA ILHA: cruza somente presenças físicas reais e verificadas
    const presentMap = new Map();
    const subPlacesList = Array.isArray(o.subPlaces) ? o.subPlaces : [];
    const activeSubId = o.subPlaceId ? String(o.subPlaceId) : null;
    const activeSubName = o.subPlaceName ? String(o.subPlaceName) : null;

    const addPhysical = (raw) => {
      if (!raw) return;
      const idKey = String(raw.id || raw.name || '').toUpperCase();
      const nameKey = normLocStr(raw.name);
      if (!idKey || isActorDead(idKey) || (nameKey && isActorDead(raw.name))) return;
      if (antiSpoiler && !gmOn && raw.visibility === 'gm_only') return;
      if (presentMap.has(idKey)) return;
      for (const existing of presentMap.values()) {
        if (nameKey && normLocStr(existing.name) === nameKey) return;
      }

      let assignedSubId = raw.subPlaceId || null;
      let assignedSubName = raw.subPlaceName || null;
      // Quem a rotina põe em casa ou no campo está na ilha, mas fora dos lugares de cena.
      if (!assignedSubId && !raw.awayLabel && subPlacesList.length > 0) {
        const idx = deterministicSlot(idKey + '|' + ctx.locationKey, subPlacesList.length);
        const picked = subPlacesList[idx];
        if (picked) {
          assignedSubId = String(picked.id || idx);
          assignedSubName = String(picked.name || 'Porto');
        }
      }
      presentMap.set(idKey, sanitizePublicActor(Object.assign({}, raw, {
        subPlaceId: assignedSubId,
        subPlaceName: assignedSubName
      }), gmOn));
    };

    // Rotina por hora e maré (UVP_NPC_ENGINE.placeNow, Pacote V): onde cada pessoa está agora. Quem está
    // no mar (pescador com a maré) não está na ilha; quem está em casa fica fora dos lugares de cena.
    const awayNow = [];
    const npcEngine = window.UVP_NPC_ENGINE && typeof window.UVP_NPC_ENGINE.placeNow === 'function' ? window.UVP_NPC_ENGINE : null;
    const routinePlace = (rec) => {
      if (!npcEngine) return null;
      const where = npcEngine.placeNow(rec, { places: subPlacesList, islandCode: ctx.islandCode });
      if (where && where.offIsland) {
        awayNow.push({ id: String(rec.id || rec.name), name: String(rec.name || rec.id), role: String(rec.role || ''), where: where.label, source: 'rotina' });
        return { skip: true };
      }
      if (!where) return null;
      return where.away
        ? { subPlaceId: null, subPlaceName: where.label, awayLabel: where.label, routine: where.routine }
        : { subPlaceId: where.placeId, subPlaceName: where.placeName, routine: where.routine };
    };

    // Fonte 1: UVP_NPC_BRAIN (agentes autônomos estacionados no anchorLocId real da ilha)
    if (ctx.anchorLocId && window.UVP_NPC_BRAIN && typeof window.UVP_NPC_BRAIN.getAgentsAtLocation === 'function') {
      const agents = window.UVP_NPC_BRAIN.getAgentsAtLocation(ctx.anchorLocId);
      agents.forEach(a => {
        if (!a || isRumorOrAbsentNpc(a)) return;
        const bankId = (typeof npcBankById === 'function' && npcBankById(a.id)) ? a.id : null;
        const where = routinePlace(Object.assign({ bankId }, a));
        if (where && where.skip) return;
        addPhysical(Object.assign({
          id: a.id,
          name: a.name || a.id,
          role: a.role || a.faction || 'Agente local',
          faction: a.faction || '',
          status: a.status || 'em campo',
          locationId: a.locationId,
          subPlaceId: a.subPlaceId || null,
          subPlaceName: a.subPlaceName || null,
          goal: a.goal || '',
          source: 'npc_brain',
          secretAgenda: a.secretAgenda || ''
        }, where || {}));
      });
    }

    // Fonte 2: state.npcs explicitamente nesta ilha (rejeita 'Geral', vazio, rumores, mortos e outras ilhas)
    if (s && Array.isArray(s.npcs)) {
      s.npcs.forEach(n => {
        if (!n || isRumorOrAbsentNpc(n)) return;
        if (!matchesIslandStrict(n, ctx)) return;
        const where = routinePlace(n);
        if (where && where.skip) return;
        addPhysical(Object.assign({
          id: n.id || n.name,
          name: n.name,
          role: n.role || 'Morador local',
          faction: n.faction || n.culture || '',
          status: n.status || 'ativo',
          locationId: n.locationId || ctx.anchorLocId || ctx.islandCode,
          subPlaceId: n.subPlaceId || null,
          subPlaceName: n.subPlaceName || null,
          relation: n.relation || 'neutro',
          culture: n.culture || '',
          goal: n.goal && n.goal.label ? n.goal.label : '',
          source: 'state_npc',
          visibility: n.visibility || 'public'
        }, where || {}));
      });
    }

    // Fonte 3: Presenças procedurais/persistidas vinculadas estritamente a esta ilha
    const presState = s && s.locationPresence;
    if (presState && presState.byLocation) {
      const candidateKeys = Array.from(new Set([ctx.locationKey, ctx.anchorLocId, ctx.islandCode].filter(Boolean)));
      candidateKeys.forEach(k => {
        const list = presState.byLocation[k];
        if (!Array.isArray(list)) return;
        list.forEach(p => {
          if (!p || isRumorOrAbsentNpc(p)) return;
          addPhysical(Object.assign({}, p, { source: p.source || 'procedural_local' }));
        });
      });
    }

    const presentOnIsland = Array.from(presentMap.values());
    const presentInSubPlace = [];
    const presentElsewhereOnIsland = [];

    presentOnIsland.forEach(actor => {
      if (!activeSubId && !activeSubName) {
        presentInSubPlace.push(actor);
        return;
      }
      const sameSub = (activeSubId && actor.subPlaceId && String(actor.subPlaceId) === activeSubId)
        || (activeSubName && actor.subPlaceName && normLocStr(actor.subPlaceName) === normLocStr(activeSubName))
        || (!actor.subPlaceId && !subPlacesList.length);
      if (sameSub) {
        presentInSubPlace.push(actor);
      } else {
        presentElsewhereOnIsland.push(actor);
      }
    });

    // Movimento de cada lugar pela hora e pela maré (porto cheio de manhã, taberna à noite).
    const bustle = {};
    if (typeof placeBustleAt === 'function' && typeof UVP_CLOCK !== 'undefined') {
      const minute = UVP_CLOCK.getMinute();
      const tide = window.UVP_WORLD_SIM && typeof window.UVP_WORLD_SIM.currentTide === 'function' ? window.UVP_WORLD_SIM.currentTide() : null;
      subPlacesList.forEach(p => {
        const k = PLACE_TEMPLATES_BY_ROLE.findIndex(t => t.role === p.role);
        if (k >= 0) bustle[String(p.id)] = placeBustleAt(PLACE_ROLE_IDS[k], minute, tide);
      });
    }

    return {
      context: ctx,
      crewHere,
      prisonersAboard,
      presentInSubPlace,
      presentElsewhereOnIsland,
      presentOnIsland,
      awayNow,
      bustle,
      seaEncounters: [],
      seaRumors: o.includeRumors === false ? [] : seaRumors,
      counts: {
        crew: crewHere.length,
        prisoners: prisonersAboard.length,
        inSubPlace: presentInSubPlace.length,
        elsewhereOnIsland: presentElsewhereOnIsland.length,
        totalPhysicalNpcs: presentOnIsland.length,
        awayNow: awayNow.length,
        rumors: seaRumors.length
      }
    };
  }

  function registerLocalPresence(locationKey, actorObj, opts) {
    const key = String(locationKey || '').trim().toUpperCase();
    if (!key || !actorObj || !actorObj.name) return { ok: false, msg: 'Local ou ator inválido.' };
    if (isLocationDestroyed(key)) return { ok: false, msg: 'Local destruído não aceita presença.' };
    if (isActorDead(actorObj.id) || isActorDead(actorObj.name)) return { ok: false, msg: 'Ator morto não pode ser registrado como presente.' };

    const record = {
      id: String(actorObj.id || ('locp-' + Date.now() + '-' + Math.floor(Math.random() * 999))),
      name: String(actorObj.name),
      role: String(actorObj.role || 'Habitante local'),
      faction: String(actorObj.faction || ''),
      culture: String(actorObj.culture || ''),
      status: String(actorObj.status || 'em campo'),
      relation: String(actorObj.relation || 'neutro'),
      locationId: key,
      subPlaceId: actorObj.subPlaceId || null,
      subPlaceName: actorObj.subPlaceName || null,
      goal: String(actorObj.goal || ''),
      visibility: actorObj.visibility === 'gm_only' ? 'gm_only' : 'public',
      source: String((opts && opts.source) || actorObj.source || 'procedural_local'),
      addedDay: currentDay()
    };

    const exec = (tx) => {
      const ps = ensurePresenceState();
      if (!ps) return { ok: false, msg: 'Estado indisponível.' };
      if (!Array.isArray(ps.byLocation[key])) ps.byLocation[key] = [];
      const idx = ps.byLocation[key].findIndex(x => String(x.id).toUpperCase() === record.id.toUpperCase());
      if (idx >= 0) ps.byLocation[key][idx] = record;
      else ps.byLocation[key].push(record);
      ps.lastUpdatedDay = currentDay();
      if (tx) tx.queueEvent('PRESENCE_REGISTERED', { locationKey: key, actorId: record.id, name: record.name }, { sourceEngine: 'UVP_LOCATION_PRESENCE_ENGINE' });
      return { ok: true, actor: record };
    };

    if (window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
      const txRes = window.UVP_TRANSACTION_ENGINE.run({
        name: 'Registrar presença local (' + record.name + ' em ' + key + ')',
        engines: ['UVP_LOCATION_PRESENCE_ENGINE', 'UVP_WORLD_SYNC'],
        resources: ['presence:' + key],
        execute: exec
      });
      return txRes.ok ? txRes.result : { ok: false, msg: txRes.error };
    }
    return exec(null);
  }

  function pruneInvalidPresences() {
    const ps = ensurePresenceState();
    if (!ps) return { pruned: 0 };
    let pruned = 0;
    Object.keys(ps.byLocation).forEach(locKey => {
      if (isLocationDestroyed(locKey)) {
        pruned += (ps.byLocation[locKey] || []).length;
        ps.byLocation[locKey] = [];
        return;
      }
      if (!Array.isArray(ps.byLocation[locKey])) return;
      const before = ps.byLocation[locKey].length;
      ps.byLocation[locKey] = ps.byLocation[locKey].filter(a => a && !isRumorOrAbsentNpc(a));
      pruned += (before - ps.byLocation[locKey].length);
    });
    const seaBefore = ps.seaEncounters.length;
    ps.seaEncounters = ps.seaEncounters.filter(a => a && a.alive !== false && !isActorDead(a.id || a.name));
    pruned += (seaBefore - ps.seaEncounters.length);
    return { pruned };
  }

  function auditPresenceConsistency(opts) {
    const snap = getPresenceSnapshot(opts || {});
    const issues = [];
    snap.presentOnIsland.forEach(a => {
      if (isActorDead(a.id) || isActorDead(a.name)) issues.push('Morto presente: ' + a.id);
      if (normLocStr(a.status) === 'rumor' || /\(rumor\)/i.test(a.name)) issues.push('Rumor listado como presente: ' + a.name);
      if (normLocStr(a.status) === 'em viagem') issues.push('Viajante listado como presente: ' + a.id);
    });
    if (snap.context.isAtSea && snap.presentOnIsland.length > 0) {
      issues.push('Moradores de ilha listados em mar aberto');
    }
    if (snap.context.isDestroyed && snap.presentOnIsland.length > 0) {
      issues.push('Presenças em ilha destruída');
    }
    return {
      ok: issues.length === 0,
      issues,
      mode: snap.context.mode,
      locationKey: snap.context.locationKey,
      counts: snap.counts
    };
  }

  function registerSeaEncounter(encounter) {
    const ps = ensurePresenceState();
    if (!ps || !encounter || !encounter.name) return { ok: false, reason: 'Encontro naval inválido.' };
    const id = String(encounter.id || ('sea-enc-' + Date.now())).trim();
    if (isActorDead(id) || isActorDead(encounter.name)) {
      return { ok: false, reason: 'Ator morto não pode entrar em encontro naval.' };
    }
    const clean = sanitizePublicActor({
      id,
      name: String(encounter.name).trim(),
      role: String(encounter.role || 'Contato naval'),
      status: String(encounter.threat ? ('Ameaça: ' + encounter.threat) : 'em mar aberto'),
      alive: true,
      source: 'procedural',
      layer: 'sea'
    });
    ps.seaEncounters = ps.seaEncounters.filter(x => String(x.id || '').toUpperCase() !== id.toUpperCase());
    ps.seaEncounters.unshift(clean);
    if (ps.seaEncounters.length > 20) ps.seaEncounters.length = 20;
    ps.lastUpdatedDay = Number((typeof state !== 'undefined' && state && state.worldDay) || 1);
    return { ok: true, encounter: clean };
  }

  // Inscreve limpeza automática de presença no Event Bus vivo
  if (window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.on === 'function') {
    const onPresenceActorDied = (ev) => {
      const p = (ev && ev.payload) || {};
      if (p.npcId || p.actorId || p.id) uvpRunListenerTx('Presença: morte de ator', ['UVP_LOCATION_PRESENCE_ENGINE'], pruneInvalidPresences);
    };
    // ACTOR_DIED é apelido de NPC_DIED no barramento (UVP_EVENT_ALIASES): um ouvinte basta.
    window.UVP_EVENT_BUS.on('NPC_DIED', onPresenceActorDied, { engine: 'UVP_LOCATION_PRESENCE_ENGINE' });
    window.UVP_EVENT_BUS.on('ISLAND_DESTROYED', () => {
      uvpRunListenerTx('Presença: ilha destruída', ['UVP_LOCATION_PRESENCE_ENGINE'], pruneInvalidPresences);
    }, { engine: 'UVP_LOCATION_PRESENCE_ENGINE' });
  }

  window.UVP_LOCATION_PRESENCE_ENGINE = Object.freeze({
    version: '7.0.0',
    ensureState: ensurePresenceState,
    getPresenceSnapshot,
    registerLocalPresence,
    registerSeaEncounter,
    auditPresenceConsistency
  });

  // ---------------------------------------------------------------------------
  // 4D. UVP_BACKGROUND_ENGINE — Background Vivo Multiculturas (Animes & HQs)
  //     Preserva 100% da lore existente · Único Oceano (sem multiverso) · Anti-Spoiler
  // ---------------------------------------------------------------------------
  const POP_ARCHETYPES_12 = Object.freeze([
    Object.freeze({
      id: 'pirata_grand_sea',
      label: 'Corsários dos Mares Indomáveis (Espírito One Piece)',
      cultureMatch: /one piece|cl[aá]ssica|pirata|marinha|porto|Mar do Leste|Grande Linha/i,
      origin: 'Tradição náutica da Era Única forjada em rotas de sal, bandeiras livres e pactos de cais.',
      trait: 'Estética de velame remendado, cicatrizes de tempestade e promessas gravadas no convés.',
      hook: 'Um mapa de correntes alterado em segredo conecta este ponto a uma disputa por território marítimo.',
      accent: '#f59e0b',
      motif: 'Bússola e Velas Negras'
    }),
    Object.freeze({
      id: 'shinobi_selos',
      label: 'Clãs de Selos & Névoa Costeira (Tradição Shinobi / Naruto)',
      cultureMatch: /shinobi|naruto|selo|chakra|ninja|folha|n[eé]voa/i,
      origin: 'Linhagem de arquipélagos de névoa onde mestres gravam selos em tinta vulcânica e aço fino.',
      trait: 'Pergaminhos selados a cera escura, passo silencioso sobre telhados úmidos e disciplina de chakra real.',
      hook: 'Um mensageiro de clã desapareceu deixando um selo partido que aponta para arquivos apagados.',
      accent: '#38bdf8',
      motif: 'Selo Espiral na Névoa'
    }),
    Object.freeze({
      id: 'feiticaria_maldicoes',
      label: 'Conventos de Barreiras & Votos (Tradição Jujutsu)',
      cultureMatch: /jujutsu|maldi[cç]|feiti[cç]|barreira|voto|energia amaldi/i,
      origin: 'Ordem costeira nascida para conter resíduos emocionais e relíquias seladas sob portos antigos.',
      trait: 'Talismãs de papel queimado, correntes de ferro negro e votos restritivos com custo físico real.',
      hook: 'Uma barreira antiga enfraqueceu durante a maré baixa e atraiu coletores do submundo.',
      accent: '#a855f7',
      motif: 'Talismã de Contenção'
    }),
    Object.freeze({
      id: 'grimorio_arcano',
      label: 'Reinos de Grimórios & Torres (Tradição Black Clover)',
      cultureMatch: /grim[oó]rio|black clover|magia|trevo|arcano|anti-magia/i,
      origin: 'Arquipélagos de torres de pedra onde grimórios se vinculam à ilha de origem de seus portadores.',
      trait: 'Encadernações gastas de couro marinho, selos elementais e aço raro capaz de dissipar fluxo.',
      hook: 'Páginas arrancadas de um grimório antigo surgiram em um leilão portuário sem manifesto.',
      accent: '#10b981',
      motif: 'Grimório de Trevo Salgado'
    }),
    Object.freeze({
      id: 'laminas_almas',
      label: 'Dojôs da Lâmina Espiritual (Tradição Bleach / Espadachins)',
      cultureMatch: /espadachim|katana|l[aâ]mina|samurai|dojo|bleach|meit/i,
      origin: 'Escolas isoladas de esgrima onde cada lâmina carrega linhagem de forja e honra severa.',
      trait: 'Guardas trabalhadas em bronze enegrecido, cortes precisos sem desperdício e silêncio antes do golpe.',
      hook: 'Um duelo inacabado entre duas escolas de lâmina deixou uma dívida de honra em aberto no porto.',
      accent: '#e2e8f0',
      motif: 'Fio de Aço Lunar'
    }),
    Object.freeze({
      id: 'cacadores_nen',
      label: 'Guildas de Caçadores & Contratos (Tradição Hunter x Hunter)',
      cultureMatch: /ca[cç]ador|nen|aura|recompensa|contrato|leil[aã]o|guilda/i,
      origin: 'Associações pragmáticas de rastreadores que negociam acesso a ilhas raras e alvos de alto risco.',
      trait: 'Credenciais metálicas, juramentos de restrição e leitura tática fria antes de cada emboscada.',
      hook: 'Um contrato fechado em envelope lacrado oferece coordenadas raras em troca de silêncio absoluto.',
      accent: '#22c55e',
      motif: 'Emblema da Licença'
    }),
    Object.freeze({
      id: 'respiracao_forja',
      label: 'Serras da Respiração & Forja Solar (Tradição Demon Slayer)',
      cultureMatch: /respira[cç][aã]o|forja|ferreiro|sol|vulc|serra|demon/i,
      origin: 'Vilarejos de montanha costeira dedicados ao controle de fôlego extremo e minério de escarpa.',
      trait: 'Lâminas temperadas com brilho mineral distinto, postura firme e ritmo respiratório disciplinado.',
      hook: 'Uma remessa de minério raro foi interceptada antes de chegar às forjas locais.',
      accent: '#fb7185',
      motif: 'Chama da Forja Alta'
    }),
    Object.freeze({
      id: 'artes_marciais_ki',
      label: 'Ilhas-Templo de Disciplina & Energia Vital (Tradição Dragon Ball)',
      cultureMatch: /ki|arte marcial|brawler|punho|torneio|templo|ermit/i,
      origin: 'Escolas marciais de cais e penhascos que rejeitam atalhos e treinam impacto físico puro.',
      trait: 'Faixas surradas de linho, treino sob maré pesada e leitura instintiva de intenção em combate.',
      hook: 'Um torneio clandestino de punhos limpos atrai lutadores sem bandeira de três mares.',
      accent: '#f97316',
      motif: 'Faixa do Penhasco'
    }),
    Object.freeze({
      id: 'ferro_cicatriz',
      label: 'Fortalezas do Ferro Negro & Sobrevivência (Tradição Berserk)',
      cultureMatch: /ferro negro|mercenario|cicatriz|guerra|inferno|gl-013|brutal/i,
      origin: 'Bastiões de mercenários e sobreviventes de cercos que confiam apenas em aço pesado e resistência.',
      trait: 'Armaduras remendadas por batalhas reais, espadas largas de liga escura e moral forjada na dor.',
      hook: 'Sobreviventes de um cerco antigo guardam provas de uma traição militar ainda impune.',
      accent: '#ef4444',
      motif: 'Aço Marcado'
    }),
    Object.freeze({
      id: 'alquimia_troca',
      label: 'Oficinas da Troca Equivalente (Tradição Fullmetal Alchemist)',
      cultureMatch: /alquimia|invent|manopla|oficina|engenharia|mec[aâ]nic|liga|crista/i,
      origin: 'Centros técnicos onde artesãos combinam metalurgia naval, cristais e regras estritas de custo material.',
      trait: 'Círculos gravados em latão, próteses mecânicas de precisão e respeito absoluto ao preço da matéria.',
      hook: 'Uma liga metálica incompatível com os registros da Marinha circula discretamente nas docas.',
      accent: '#eab308',
      motif: 'Engrenagem Alquímica'
    }),
    Object.freeze({
      id: 'linhagem_mutante',
      label: 'Atóis dos Despertos & Linhagem Rara (Tradição X-Men / Marvel)',
      cultureMatch: /mutante|x-men|marvel|desperto|heredit|wolverine|logan/i,
      origin: 'Comunidades insulares de portadores de traços biológicos incomuns que vivem sob vigilância constante.',
      trait: 'Refúgios camuflados em recifes, solidariedade discreta e resistência contra perseguição institucional.',
      hook: 'Navios sem bandeira sondam o atol à procura de jovens com traços raros fora do registro oficial.',
      accent: '#3b82f6',
      motif: 'Escudo do Atol Oculto'
    }),
    Object.freeze({
      id: 'vigilantes_sombras',
      label: 'Portos de Detetives & Cartéis Sombrios (Tradição DC / Vertigo)',
      cultureMatch: /dc|vertigo|detetive|submundo|cartel|anel zero|contrabando|sindicato|espi/i,
      origin: 'Metrópoles portuárias de névoa onde sindicatos, auditores e investigadores travam guerras silenciosas.',
      trait: 'Sobretudos gastos pela chuva salina, dossiês codificados e preparo meticuloso sem poderes mágicos.',
      hook: 'Um livro-caixa codificado liga autoridades portuárias a leilões clandestinos sob o cais.',
      accent: '#94a3b8',
      motif: 'Lanterna na Chuva'
    })
  ]);

  const _bgCache = new Map();
  const BG_CACHE_MAX = 2000;

  function sanitizeBgStr(str) {
    if (!str || typeof str !== 'string') return '';
    return str
      .replace(/<[^>]*>/g, '')
      .replace(/authorTruth/gi, '')
      .replace(/trueVersion/gi, '')
      .replace(/\bEXCL-\d+\b/gi, '')
      .replace(/\b1522\b/g, 'antigamente')
      .replace(/\bCM\b/g, '')
      .replace(/timeskip/gi, 'passagem natural')
      .replace(/multiverso/gi, 'oceano único')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function hashBgKey(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || 'uvp');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function pickArchetype(entityType, entity) {
    const e = entity || {};
    // Tradição declarada vence a busca por palavras: CULTURES e POP_ARCHETYPES_12 seguem a mesma ordem
    // dos 12 universos, e e.tradition pode ser o rótulo da cultura ou o id do sistema de poder.
    if (typeof CULTURES !== 'undefined') {
      const label = [e.tradition, e.culture].find(x => typeof x === 'string' && CULTURES.includes(x));
      if (label && POP_ARCHETYPES_12[CULTURES.indexOf(label)]) return POP_ARCHETYPES_12[CULTURES.indexOf(label)];
    }
    if (e.tradition && typeof POWER_SYSTEMS_12 !== 'undefined') {
      const sys = POWER_SYSTEMS_12.find(s => s.id === e.tradition);
      const arch = sys ? POP_ARCHETYPES_12.find(a => a.id === sys.tradition) : null;
      if (arch) return arch;
    }
    const probe = [
      e.culture, e.origin, e.originType, e.kind, e.role, e.faction, e.name, e.item, e.title, e.sea, e.method, e.summary, e.background
    ].filter(Boolean).join(' ');
    for (let i = 0; i < POP_ARCHETYPES_12.length; i++) {
      if (POP_ARCHETYPES_12[i].cultureMatch.test(probe)) {
        return POP_ARCHETYPES_12[i];
      }
    }
    const idx = hashBgKey(entityType + '|' + (e.id || e.code || e.name || e.item || e.title || '0')) % POP_ARCHETYPES_12.length;
    return POP_ARCHETYPES_12[idx];
  }

  function buildStructuredBackground(entityType, entity, opts) {
    const type = String(entityType || 'entity').toLowerCase();
    const e = entity && typeof entity === 'object' ? entity : { name: String(entity || 'Registro') };
    const o = opts || {};
    const exp = window.UVP_EXPANSAO_COLOSSAL;
    const gmAllowed = Boolean(o.forGm && exp && exp.isTruthRevealed());

    const keyName = String(e.id || e.code || e.name || e.item || e.title || 'generic').trim();
    const cacheKey = type + '|' + keyName + '|' + String(e.sea || '') + '|' + String(e.culture || '') + '|' + (gmAllowed ? 'gm' : 'pub');
    if (!o.noCache && _bgCache.has(cacheKey)) {
      return _bgCache.get(cacheKey);
    }

    const arch = pickArchetype(type, e);
    const displayName = sanitizeBgStr(String(e.name || e.item || e.title || keyName));
    const sea = sanitizeBgStr(String(e.sea || (typeof state !== 'undefined' && state && state.meta && state.meta.startingSea) || 'Mar do Leste'));
    const existingRaw = sanitizeBgStr(
      e.loreSummary || e.background || e.summary || e.description || e.bio || e.desc || e.note || e.rumorNote || ''
    );
    const isManopla = /manopla\s+arcana|item-001/i.test(displayName + ' ' + keyName);
    const isFruit = type === 'fruit' || /akuma no mi|paramecia|logia|zoan/i.test(String(e.type || '') + ' ' + displayName);

    let origin = arch.origin;
    let signatureTrait = arch.trait;
    let hook = arch.hook;
    let loreSummary = existingRaw;

    if (type === 'island' || type === 'location') {
      const gov = sanitizeBgStr(e.gov || e.authority || 'autoridade costeira');
      origin = `Na Era Única, ${displayName} (${sea}) consolidou-se sob ${gov} seguindo a tradição de ${arch.label}.`;
      signatureTrait = e.atmosphere ? sanitizeBgStr(e.atmosphere) : arch.trait;
      hook = sanitizeBgStr(e.rumorHook || e.currentConflict || arch.hook);
      loreSummary = existingRaw
        ? `${existingRaw} Sua identidade local mescla rotas do ${sea} com a estética de ${arch.label}, sempre dentro do mesmo oceano contínuo.`
        : `${displayName} ergue-se no ${sea} como porto vivo influenciado por ${arch.label}. ${arch.origin}`;
    } else if (type === 'subplace') {
      origin = `Setor tradicional erguido na Era Única sob o ritmo local de ${arch.label}.`;
      signatureTrait = `${sanitizeBgStr(e.role || 'Ponto local')} · ${arch.trait}`;
      hook = arch.hook;
      loreSummary = existingRaw
        ? `${existingRaw} Costumes inspirados em ${arch.label} moldam quem frequenta este ponto.`
        : `${displayName} concentra encontros, negócios e histórias de ${arch.label}.`;
    } else if (type === 'weapon' || type === 'item') {
      const kind = sanitizeBgStr(e.kind || 'Equipamento');
      const tier = sanitizeBgStr(e.tier || 'comum');
      const owner = sanitizeBgStr(e.owner || 'origem artesanal');
      origin = isManopla
        ? 'Projeto único 1/1 da Inventora (não pronta no Dia 1): engenharia arcana com liga rara e cristais.'
        : `${kind} (Tier ${tier}) moldado na tradição de ${arch.label} · procedência ligada a ${owner}.`;
      signatureTrait = isManopla
        ? 'Peça 1/1 irreplicável; exige receita multicultural completa e manutenção real.'
        : `Sem personalidade própria; acabamento de ${arch.motif} com desgaste e manutenção reais em campo.`;
      hook = isManopla
        ? 'Os componentes raros (ITEM-007 e ITEM-008) dependem de rotas reais e crises econômicas ativas.'
        : `Rastros de sua forja em ${arch.label} despertam interesse de colecionadores e oficinas locais.`;
      loreSummary = existingRaw
        ? `${existingRaw} Carrega traços técnicos de ${arch.label} adaptados às leis físicas do oceano único.`
        : `${displayName} é um(a) ${kind.toLowerCase()} de linhagem ${arch.label}, valorizado(a) pelo desempenho real sem atalhos.`;
    } else if (type === 'fruit') {
      origin = `Fruta raríssima da Era Única em circulação restrita (${sea}); no Mercado Negro atinge 260M–5B B$.`;
      signatureTrait = 'Concede habilidade única ao preço permanente de perder a natação e fraqueza absoluta à Pedra do Mar.';
      hook = 'Qualquer boato confirmado atrai facções rivais, caçadores e atenção imediata da Marinha.';
      loreSummary = existingRaw
        ? `${existingRaw} Relatos de navegadores associam seu efeito a lendas de ${arch.label}.`
        : `${displayName} é uma Fruta do Diabo raríssima cercada de meias-verdades nos portos do ${sea}.`;
    } else if (type === 'npc' || type === 'crew' || type === 'faction') {
      const role = sanitizeBgStr(e.role || e.faction || 'Figura do oceano');
      origin = `${displayName} (${role}) forjou sua trajetória na Era Única sob a influência cultural de ${arch.label}.`;
      signatureTrait = sanitizeBgStr(e.traits || e.personality || arch.trait);
      hook = sanitizeBgStr(e.goal || e.memoryNote || arch.hook);
      loreSummary = existingRaw
        ? `${existingRaw} Sua escola de conduta e combate reflete ${arch.label} dentro do único oceano.`
        : `${displayName} atua como ${role.toLowerCase()} guiado por código próprio, cicatrizes reais e ambições ligadas a ${arch.label}.`;
    } else {
      loreSummary = existingRaw || `${displayName} integra o tecido histórico da Era Única sob influência de ${arch.label}.`;
    }

    const result = {
      entityType: type,
      entityKey: keyName,
      archetypeId: arch.id,
      origin: sanitizeBgStr(origin),
      popInspiration: sanitizeBgStr(arch.label),
      loreSummary: sanitizeBgStr(loreSummary),
      signatureTrait: sanitizeBgStr(signatureTrait),
      hook: sanitizeBgStr(hook),
      atmospherePalette: {
        accent: arch.accent,
        motif: arch.motif
      }
    };

    if (gmAllowed) {
      result.secretLayer = sanitizeBgStr(
        e.secretLayer || e.authorTruth || `Camada Mestre (${arch.motif}): tensão oculta conectando ${displayName} às cadeias causais da Era Única sem quebrar o único oceano.`
      );
    }

    // Antes de o texto do mundo chegar, a ficha sai incompleta: não fica guardada.
    if (!o.noCache && UVP_PACOTES.pronto('mundo')) {
      if (_bgCache.size >= BG_CACHE_MAX) {
        const firstKey = _bgCache.keys().next().value;
        if (firstKey !== undefined) _bgCache.delete(firstKey);
      }
      _bgCache.set(cacheKey, result);
    }
    return result;
  }

  function getWorldOverviewBackground(opts) {
    const o = opts || {};
    const s = o.state || (typeof state !== 'undefined' ? state : null);
    const sea = (s && s.currentIsland && s.currentIsland.sea) || (s && s.meta && s.meta.startingSea) || 'Mar do Leste';
    const islName = (s && s.currentIsland && s.currentIsland.name) || (s && s.meta && s.meta.location) || 'Enseada da Bruma Serena';
    const day = Number((s && s.worldDay) || 1);
    const baseOverview = (typeof MASSIVE_WORLD_LORE !== 'undefined' && MASSIVE_WORLD_LORE.overview)
      ? MASSIVE_WORLD_LORE.overview
      : 'Um único oceano contínuo onde piratas, clãs shinobi, feiticeiros de maldições, portadores de grimórios, espadachins, alquimistas e linhagens mutantes coexistem nas mesmas rotas marítimas.';
    const bg = buildStructuredBackground('world', {
      id: 'world-overview-' + sea,
      name: 'Oceano Único — ' + sea,
      sea,
      culture: (s && s.currentIsland && s.currentIsland.culture) || 'Corsários (One Piece)',
      background: baseOverview
    }, o);
    return Object.assign({}, bg, {
      sea: sanitizeBgStr(sea),
      currentIslandName: sanitizeBgStr(islName),
      worldDay: day,
      pillarsCount: (typeof MASSIVE_WORLD_LORE !== 'undefined' && Array.isArray(MASSIVE_WORLD_LORE.pillars)) ? MASSIVE_WORLD_LORE.pillars.length : 4,
      archetypesTotal: POP_ARCHETYPES_12.length
    });
  }

  function auditBackgroundIntegrity() {
    const samples = [];
    if (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS.length) {
      samples.push(buildStructuredBackground('island', ALL_ISLANDS[0], { forGm: false, noCache: true }));
    }
    if (typeof ITEMS_CATALOG !== 'undefined' && ITEMS_CATALOG.length) {
      samples.push(buildStructuredBackground('weapon', ITEMS_CATALOG[0], { forGm: false, noCache: true }));
    }
    if (typeof state !== 'undefined' && state && Array.isArray(state.npcs) && state.npcs.length) {
      samples.push(buildStructuredBackground('npc', state.npcs[0], { forGm: false, noCache: true }));
    }
    if (typeof state !== 'undefined' && state && Array.isArray(state.fruits) && state.fruits.length) {
      samples.push(buildStructuredBackground('fruit', state.fruits[0], { forGm: false, noCache: true }));
    }
    samples.push(getWorldOverviewBackground({ forGm: false, noCache: true }));

    const issues = [];
    const exclRe = /\b1522\b|\bCM\b|timeskip|multiverso|authorTruth|trueVersion/i;
    samples.forEach(s => {
      if (!s.origin || !s.popInspiration || !s.loreSummary || !s.signatureTrait || !s.hook) {
        issues.push('Campos públicos incompletos em ' + s.entityKey);
      }
      if ('secretLayer' in s) {
        issues.push('Vazamento de secretLayer em camada pública: ' + s.entityKey);
      }
      const blob = [s.origin, s.popInspiration, s.loreSummary, s.signatureTrait, s.hook].join(' ');
      if (exclRe.test(blob)) {
        issues.push('Regressão EXCL/spoiler detectada em ' + s.entityKey);
      }
    });

    return {
      ok: issues.length === 0,
      checked: samples.length,
      archetypesCount: POP_ARCHETYPES_12.length,
      cacheSize: _bgCache.size,
      issues
    };
  }

  window.UVP_BACKGROUND_ENGINE = Object.freeze({
    version: '7.0.0',
    getArchetypes: () => POP_ARCHETYPES_12,
    enrichEntity: buildStructuredBackground,
    getWorldOverviewBackground,
    auditBackgroundIntegrity,
  });

  // ---------------------------------------------------------------------------
  // 4E. UVP_PROCEDURAL_ENGINE — Motor de Geração Procedural Vivo & Contextual
  // ---------------------------------------------------------------------------
  function hashProc32(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function makePrng(seed) {
    let a = (seed >>> 0) || 1337;
    return function nextFloat() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pickPrng(rng, arr) {
    if (!Array.isArray(arr) || !arr.length) return null;
    return arr[Math.floor(rng() * arr.length) % arr.length];
  }

  function ensureProceduralState() {
    if (typeof state === 'undefined' || !state) return null;
    if (!state.proceduralWorld || typeof state.proceduralWorld !== 'object') {
      state.proceduralWorld = {
        version: '7.0.0',
        seed: hashProc32((state.meta && state.meta.startingSea || 'Mar do Leste') + '|' + (state.meta && state.meta.location || 'Ilha Inicial')),
        seq: 0,
        crewCandidates: [],
        encounters: [],
        contracts: [],
        items: [],
        islandHooks: [],
        history: []
      };
    }
    const pw = state.proceduralWorld;
    if (!Array.isArray(pw.crewCandidates)) pw.crewCandidates = [];
    if (!Array.isArray(pw.encounters)) pw.encounters = [];
    if (!Array.isArray(pw.contracts)) pw.contracts = [];
    if (!Array.isArray(pw.items)) pw.items = [];
    if (!Array.isArray(pw.islandHooks)) pw.islandHooks = [];
    if (!Array.isArray(pw.history)) pw.history = [];
    if (typeof pw.seq !== 'number') pw.seq = 0;
    return pw;
  }

  const PROC_SEA_ENCOUNTERS = Object.freeze([
    { title: 'Corveta Corsária à Espreita', role: 'Corsários oportunistas', threat: 'Médio', kind: 'naval' },
    { title: 'Patrulha Costeira da Marinha', role: 'Inspeção de manifesto', threat: 'Médio-Alto', kind: 'marinha' },
    { title: 'Cargueiro com Vela Rasgada', role: 'Navio mercante em apuros', threat: 'Baixo', kind: 'socorro' },
    { title: 'Cardume de Reis dos Mares Jovens', role: 'Fauna marinha territorial', threat: 'Alto', kind: 'bestiario' },
    { title: 'Balsa Clandestina do Anel Zero', role: 'Contrabandistas silenciosos', threat: 'Médio', kind: 'contrabando' }
  ]);
  const PROC_DOCK_ENCOUNTERS = Object.freeze([
    { title: 'Disputa de Taxa no Cais', role: 'Cobradores portuários vs estivadores', threat: 'Baixo-Médio', kind: 'social' },
    { title: 'Informante Encapuzado da Taverna', role: 'Pista viva sobre rota ou facção', threat: 'Baixo', kind: 'misterio' },
    { title: 'Emboscada de Caçadores de Recompensa', role: 'Bando local em busca de novatos', threat: 'Médio', kind: 'combate' },
    { title: 'Leilão Relâmpago de Sucata Rara', role: 'Peças e mapas de procedência duvidosa', threat: 'Baixo', kind: 'economia' },
    { title: 'Rixa entre Clãs Visitantes', role: 'Tensão cultural de dois mares', threat: 'Médio-Alto', kind: 'conflito' }
  ]);
  function getProceduralContextSnapshot(opts) {
    const o = opts || {};
    const s = o.state || (typeof state !== 'undefined' ? state : null);
    const isl = (s && s.currentIsland) || (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0]) || { code: 'EB-001', name: 'Enseada da Bruma Serena', sea: 'Mar do Leste', tier: 'E', culture: 'Corsários (One Piece)' };
    const sea = String(o.sea || isl.sea || (s && s.meta && s.meta.startingSea) || 'Mar do Leste');
    const islandCode = String(o.islandCode || isl.code || 'EB-001');
    const islandName = String(o.islandName || isl.name || (s && s.meta && s.meta.location) || 'Ilha Inicial');
    const islandTier = String(isl.tier || 'E');
    const islandCulture = String(isl.culture || 'Corsários (One Piece)');
    const v6 = (s && s.enginesV6) || {};
    const isAtSea = Boolean(v6.voyage && v6.voyage.active);
    const worldDay = Number((s && s.worldDay) || 1);
    const sceneNumber = Number((s && s.meta && s.meta.sceneNumber) || 0);
    const weather = String((s && s.meta && s.meta.weather) || 'Brisa salgada');
    const crew = (s && Array.isArray(s.crew)) ? s.crew : [];
    const filledRoles = crew.map(m => String(m.role || '').toLowerCase());
    const currentCombatants = 1 + crew.filter(m => m && (m.combatant === true || /espadachim|atirador|combatente|lutador|brawler/i.test(String(m.role || '')))).length;
    const maxCombatants = 12; // sem teto de combatentes; só o limite de 12 do bando
    // Sem ordem fixa de recrutas (retirada em 20/12): quem entra vem da narração e do mundo.
    const nextRequiredTop3 = null;
    const recruitPhase = crew.length >= 11 ? 'full' : 'free';

    const seaMult = (typeof SEA_ECONOMY_MULTIPLIERS !== 'undefined' && SEA_ECONOMY_MULTIPLIERS[sea]) ? Number(SEA_ECONOMY_MULTIPLIERS[sea]) : 1;
    const activeEvents = [];
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.getActiveEventIds === 'function') {
      try { activeEvents.push(...window.UVP_EXPANSAO_COLOSSAL.getActiveEventIds()); } catch (e) { /* safe */ }
    }
    const strikeMult = activeEvents.includes('EVT-004') ? 1.25 : 1;
    const econMultiplier = Number((seaMult * strikeMult).toFixed(2));

    let localReputation = 0;
    let globalReputation = Number((s && s.reputation && s.reputation.global) || 0);
    if (window.UVP_SOCIAL_MEMORY && typeof window.UVP_SOCIAL_MEMORY.getReputation === 'function') {
      try {
        const rep = window.UVP_SOCIAL_MEMORY.getReputation(islandCode);
        if (rep && typeof rep.local === 'number') localReputation = rep.local;
        if (rep && typeof rep.global === 'number') globalReputation = rep.global;
      } catch (e) { /* fallback */ }
    }

    const deadCount = Object.keys((s && s.txInfra && s.txInfra.deadActors) || {}).length;
    const presSnap = (window.UVP_LOCATION_PRESENCE_ENGINE && typeof window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot === 'function')
      ? window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({ subPlaceId: o.subPlaceId, subPlaceName: o.subPlaceName })
      : null;

    let vectorHint = '';
    if (window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.search === 'function') {
      try {
        const hits = window.UVP_VECTOR_MEMORY.search(islandName + ' ' + sea + ' ' + islandCulture, { topK: 2, forGm: false });
        if (Array.isArray(hits) && hits.length) {
          vectorHint = hits.map(h => h.title || h.id).filter(Boolean).join(' · ');
        }
      } catch (e) {
        vectorHint = '';
      }
    }

    const pw = ensureProceduralState();
    const seq = pw ? pw.seq : 0;
    const seedStr = [
      sea, islandCode, islandTier, islandCulture, isAtSea ? 'sea' : 'docked',
      worldDay, sceneNumber, crew.length, localReputation, activeEvents.join(','),
      o.kind || 'gen', o.salt || '', seq,
      // Semente da campanha (saves antigos não têm: a string fica igual à de antes).
      ...((typeof state !== 'undefined' && state && state.meta && state.meta.campaignSeed) ? [state.meta.campaignSeed] : [])
    ].join('|');

    return {
      sea,
      islandCode,
      islandName,
      islandTier,
      islandCulture,
      place: isl,
      locId: String((v6.voyage && v6.voyage.currentLocId) || ''),
      subPlaceId: o.subPlaceId || (presSnap && presSnap.context && presSnap.context.subPlaceId) || '',
      subPlaceName: o.subPlaceName || (presSnap && presSnap.context && presSnap.context.subPlaceName) || '',
      mode: isAtSea ? 'sea' : 'docked',
      isAtSea,
      worldDay,
      sceneNumber,
      weather,
      crewCount: crew.length,
      crewNames: crew.map(m => m.name),
      filledRoles,
      currentCombatants,
      maxCombatants,
      recruitPhase,
      nextRequiredTop3,
      econMultiplier,
      localReputation,
      globalReputation,
      activeEvents,
      deadCount,
      activePresenceCount: presSnap ? (Array.isArray(presSnap.presentOnIsland) ? presSnap.presentOnIsland.length : (presSnap.counts ? Number(presSnap.counts.totalPhysicalNpcs || 0) : 0)) : 0,
      vectorHint,
      contextSeed: hashProc32(seedStr)
    };
  }

  function runProcTx(name, idempotencyKey, fn, persist) {
    if (persist === false) return { ok: true, result: fn(null) };
    const txEng = window.UVP_TRANSACTION_ENGINE;
    if (txEng && typeof txEng.run === 'function') {
      const txRes = txEng.run({
        name,
        idempotencyKey,
        engines: ['UVP_PROCEDURAL_ENGINE', 'UVP_BACKGROUND_ENGINE', 'UVP_LOCATION_PRESENCE_ENGINE', 'UVP_WORLD_SYNC'],
        resources: ['procedural:world'],
        throwOnResultFalse: true,
        execute: fn
      });
      return txRes;
    }
    const r = fn(null);
    if (typeof saveState === 'function') saveState();
    return { ok: Boolean(r && r.ok !== false), result: r };
  }

  /**
   * O mundo apresenta alguém capaz que pode entrar no bando. A pessoa é um NPC de verdade
   * (fica em state.npcs pelo UVP_NPC_ENGINE) e só é oferecida numa função que ainda cabe no bando
   * (Classe/Subclasse única, até 2 por classe, capitão incluído). Entrar no bando é outra cena.
   * @param {{salt?: string, classId?: string, free?: boolean, persist?: boolean, preferMina?: boolean}} [opts]
   *   classId: a cena pede essa classe (ex.: o arco 1 precisa de um Navegador); free: não cobra para embarcar
   * @returns {{ok: boolean, candidate?: object, reason?: string}}
   */
  function generateCrewCandidate(opts) {
    const o = opts || {};
    const blocked = playerGate('procedural_place');
    if (blocked) return blocked;
    const ctx = getProceduralContextSnapshot(Object.assign({}, o, { kind: 'crew' }));
    const pw = ensureProceduralState();
    const rng = makePrng(ctx.contextSeed);

    if (ctx.crewCount >= 11) {
      return { ok: false, reason: 'O bando já tem 12 pessoas contando o capitão.' };
    }
    const crewEng = window.UVP_CREW_ENGINE;
    const slots = crewEng && typeof crewEng.openClassSlots === 'function' ? crewEng.openClassSlots() : [];
    if (!slots.length) return { ok: false, reason: 'Não sobra função no bando pela regra de classes.' };
    let slot = null;
    if (o.classId) {
      slot = slots.find(x => x.classId === o.classId) || null;
      if (!slot) return { ok: false, reason: 'O bando não comporta mais essa classe.' };
    }

    const executeGen = (tx) => {
      if (!Array.isArray(state.recruitCandidates)) state.recruitCandidates = [];
      const pendingIds = new Set(state.recruitCandidates.map(c => c.classId + '/' + (c.subclass || '')));
      let candidate = null;

      // Mina Forja-Fina (original do jogo) às vezes cruza o caminho, se a função dela couber.
      const minaKnown = (state.crew || []).some(m => /mina\s+forja/i.test(String(m.name || '')))
        || state.recruitCandidates.some(c => /mina\s+forja/i.test(String(c.name || '')));
      const minaFits = !minaKnown && (!crewEng || crewEng.canJoin('inventor', 'Alquimista').ok);
      const offerMina = !o.classId && minaFits && (o.preferMina === true || (o.preferMina !== false && rng() < 0.28));

      let npc = null;
      if (offerMina) {
        const lore = (typeof knownAllyLoreClass === 'function') ? knownAllyLoreClass('Mina Forja-Fina') : null;
        const met = window.UVP_NPC_ENGINE.meet({
          name: 'Mina Forja-Fina', kind: 'combatente', gender: 'f', age: 19, ageGroup: 'jovem',
          classId: lore ? lore.classId : 'inventor', subclass: lore ? lore.subclass : 'Alquimista',
          crewClass: 'Inventor/' + (lore ? lore.subclass : 'Alquimista'), affinityId: lore ? lore.affinityId : 'alquimia',
          rank: 'D', stage: 1, culture: 'Oficinas da Troca (Fullmetal Alchemist)', region: ctx.sea
        }, { id: 'proc-mina-forja-fina', island: ctx.islandName, islandCode: ctx.islandCode, sea: ctx.sea, subPlaceName: ctx.subPlaceName || 'Cais Principal' });
        if (!met || !met.ok) return { ok: false, reason: (met && met.msg) || 'Mina não pôde ser encontrada.' };
        npc = met.npc;
        npc.origin = 'Original';
      } else {
        // Classe pedida, ou a mais útil: classe que falta a bordo pesa 3, classe repetível pesa 1.
        if (!slot) {
          const have = new Set((crewEng ? crewEng.crewRoster() : []).map(r => r.classId));
          const pool = slots.filter(x => x.subclasses.some(sub => !pendingIds.has(x.classId + '/' + sub)));
          const usable = pool.length ? pool : slots;
          const weights = usable.map(x => (have.has(x.classId) ? 1 : 3));
          let r = rng() * weights.reduce((a, b) => a + b, 0);
          slot = usable[usable.length - 1];
          for (let i = 0; i < usable.length; i++) { r -= weights[i]; if (r < 0) { slot = usable[i]; break; } }
        }
        const subs = slot.subclasses.filter(sub => !pendingIds.has(slot.classId + '/' + sub));
        const gen = generateLocalNpc({
          forceKind: 'combatente', classId: slot.classId, subclassPool: subs.length ? subs : slot.subclasses,
          salt: 'cand-' + (o.salt || pw.seq), allowAtSea: true, subPlaceId: o.subPlaceId, subPlaceName: o.subPlaceName
        });
        if (!gen || !gen.ok) return { ok: false, reason: (gen && gen.reason) || 'Ninguém apareceu.' };
        npc = gen.npc;
      }

      // Garante que não entra ator morto
      if (window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isActorDead(npc.id)) {
        return { ok: false, reason: 'Candidato bloqueado por óbito irreversível.' };
      }
      const cls = (typeof CREW_CLASSES !== 'undefined') ? CREW_CLASSES.find(c => c.id === npc.classId) : null;
      const voice = (typeof nextUniqueVoice === 'function')
        ? nextUniqueVoice({ name: npc.name, role: npc.crewClass, age: npc.age, gender: npc.gender === 'f' ? 'F' : 'M', personality: '' })
        : { actor: '', timbre: '' };
      const bg = window.UVP_BACKGROUND_ENGINE
        ? window.UVP_BACKGROUND_ENGINE.enrichEntity('crew', { id: npc.id, name: npc.name, role: npc.crewClass, sea: ctx.sea, culture: npc.culture || ctx.islandCulture, summary: npc.name + ' vive em ' + ctx.islandName + ' (' + ctx.sea + ') e trabalha como ' + String(npc.crewClass || '').toLowerCase() + '.' }, { forGm: false })
        : null;
      // Quem entra por causa da própria história (marco do arco 1, Mina) não cobra para embarcar.
      const rawCost = (offerMina || o.free === true) ? 0 : Math.round((3500 + Math.floor(rng() * 6500)) * ctx.econMultiplier);
      candidate = {
        id: npc.id,
        npcId: npc.id,
        name: npc.name,
        role: npc.crewClass,
        age: npc.age,
        lockedAge: npc.age,
        combatant: Boolean(cls && cls.combatant),
        orderLocked: false,
        fixedOrder: false,
        hasFruit: Boolean(npc.akumaType),
        classId: npc.classId,
        subclass: npc.subclass,
        affinityId: npc.affinityId,
        rank: npc.rank,
        voiceActor: voice.actor,
        timbre: voice.timbre,
        cost: rawCost,
        culture: npc.culture || ctx.islandCulture,
        islandCode: ctx.islandCode,
        islandName: ctx.islandName,
        source: offerMina ? 'procedural-canon-free' : 'procedural',
        procedural: true,
        popInspiration: bg ? bg.popInspiration : '',
        bgOrigin: bg ? bg.origin : '',
        bgHook: bg ? bg.hook : '',
        loreSummary: bg ? bg.loreSummary : '',
        generatedDay: ctx.worldDay
      };

      pw.seq += 1;
      // A mesma pessoa reencontrada não vira um segundo candidato.
      pw.crewCandidates = pw.crewCandidates.filter(c => !c || c.id !== candidate.id);
      pw.crewCandidates.unshift(candidate);
      if (pw.crewCandidates.length > 40) pw.crewCandidates.length = 40;
      if (!state.recruitCandidates.some(c => c.id === candidate.id || c.name === candidate.name)) {
        state.recruitCandidates.unshift(candidate);
      }
      if (typeof enforceLockedAges === 'function') enforceLockedAges();

      // Registra presença física na ilha atual se atracado (o NPC gerado já foi registrado por generateLocalNpc)
      if (offerMina && !ctx.isAtSea && window.UVP_LOCATION_PRESENCE_ENGINE && typeof window.UVP_LOCATION_PRESENCE_ENGINE.registerLocalPresence === 'function') {
        window.UVP_LOCATION_PRESENCE_ENGINE.registerLocalPresence(ctx.islandCode, {
          id: candidate.id, name: candidate.name, role: candidate.role + ' (Candidato)',
          subPlaceId: ctx.subPlaceId || '', subPlaceName: ctx.subPlaceName || 'Cais Principal', source: 'procedural'
        });
      }

      pw.history.unshift({ atDay: ctx.worldDay, kind: 'crew', id: candidate.id, label: candidate.name + ' (' + candidate.role + ')', islandCode: ctx.islandCode });
      if (pw.history.length > 80) pw.history.length = 80;

      if (window.UVP_CAUSALITY_ENGINE) {
        window.UVP_CAUSALITY_ENGINE.recordCause({
          type: 'PROCEDURAL_CREW_CANDIDATE',
          label: 'Candidato procedural gerado: ' + candidate.name + ' (' + candidate.role + ')',
          worldDay: ctx.worldDay,
          entities: [candidate.id, ctx.islandCode],
          engines: ['UVP_PROCEDURAL_ENGINE', 'UVP_BACKGROUND_ENGINE', 'UVP_LOCATION_PRESENCE_ENGINE']
        });
      }
      if (tx) tx.queueEvent('PROCEDURAL_ENTITY_CREATED', { kind: 'crew', id: candidate.id, name: candidate.name, islandCode: ctx.islandCode }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
      return { ok: true, candidate, recruitPhase: ctx.recruitPhase };
    };

    const r = runProcTx('Geração Procedural de Candidato', 'proc-crew-' + ctx.contextSeed + '-' + (o.salt || pw.seq) + '-' + (o.classId || ''), executeGen, o.persist);
    return r.ok ? (r.result || { ok: true }) : { ok: false, reason: (r.result && r.result.reason) || r.error || 'Falha na geração procedural de candidato.' };
  }

  /**
   * Morador ou visitante de uma ilha pelo modelo híbrido (Pacote N): às vezes a cena puxa alguém
   * do banco que mora na região (NPC_BANK); senão o gerador cria um novo (cerca de 70% civis).
   * Todo NPC gerado é um encontro: entra em state.npcs pelo UVP_NPC_ENGINE e fica salvo.
   * @param {{subPlaceId?: string, subPlaceName?: string, salt?: string, preferBank?: boolean, forceKind?: string, profession?: string, persist?: boolean, allowAtSea?: boolean,
   *   classId?: string, subclass?: string, subclassPool?: string[], rankMin?: string, rankMax?: string}} [opts]
   *   classId/subclass/subclassPool/rankMin/rankMax: a cena pede uma pessoa de certa classe ou faixa (o banco fica de fora)
   * @returns {{ok: boolean, npc?: object, fromBank?: boolean, reason?: string}}
   */
  /**
   * Ofícios que a rotina põe no lugar da cena agora (Pacote V): quem aparece no porto de manhã ou na
   * taberna à noite. Vazio quando a cena não está num lugar ou pede ofício e classe.
   */
  function professionPoolHere(ctx, o) {
    if (o.profession || o.classId || typeof professionsAt !== 'function' || typeof UVP_CLOCK === 'undefined') return [];
    const m = /-P(\d+)$/.exec(String(ctx.subPlaceId || ''));
    if (!m) return [];
    const at = PLACE_ROLE_IDS[(Number(m[1]) - 1) % PLACE_ROLE_IDS.length];
    const tide = window.UVP_WORLD_SIM && typeof window.UVP_WORLD_SIM.currentTide === 'function' ? window.UVP_WORLD_SIM.currentTide() : null;
    return professionsAt(at, UVP_CLOCK.getMinute(), tide);
  }

  function generateLocalNpc(opts) {
    const o = opts || {};
    const blocked = playerGate('procedural_place');
    if (blocked) return blocked;
    const ctx = getProceduralContextSnapshot(Object.assign({}, o, { kind: 'npc' }));
    if (ctx.isAtSea && !o.allowAtSea) {
      return { ok: false, reason: 'Em mar aberto não é possível gerar moradores de ilha — use generateEncounter().' };
    }
    if (typeof rollProceduralNpc !== 'function' || !window.UVP_NPC_ENGINE) {
      return { ok: false, reason: 'Banco e motor de NPCs indisponíveis.' };
    }
    const pw = ensureProceduralState();
    const rng = makePrng(ctx.contextSeed);
    const region = (typeof regionOfPlace === 'function') ? regionOfPlace(ctx.place || ctx.sea) : ctx.sea;

    const executeGen = (tx) => {
      pw.seq += 1;
      const deadIds = Object.keys((state.txInfra && state.txInfra.deadActors) || {});
      const here = (window.UVP_LOCATION_PRESENCE_ENGINE && typeof window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot === 'function')
        ? (window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({}).presentOnIsland || []).map(a => a.id) : [];
      // Pedido de classe ou de faixa de rank (cena do arco 1) não puxa do banco.
      const tryBank = o.preferBank === true || (!o.forceKind && !o.profession && !o.classId && rng() * 100 < NPC_TUNING.bankPullPct);
      const bankPick = tryBank ? pickBankResident(rng, { region, locId: ctx.locId, deadIds, excludeIds: here.concat(NPC_BANK.filter(e => window.UVP_CULTURE_ENGINE.isAway(e.id)).map(e => e.id)) }) : null;
      const at = {
        island: ctx.islandName,
        islandCode: ctx.islandCode,
        sea: ctx.sea,
        subPlaceId: ctx.subPlaceId || '',
        subPlaceName: ctx.subPlaceName || 'Cais Principal'
      };
      // persist:false é só prévia: monta o registro sem gravar encontro nem presença.
      const register = (src, where) => (o.persist === false
        ? { ok: true, npc: npcRecordFrom(src, Object.assign({}, where, { day: ctx.worldDay })) }
        : window.UVP_NPC_ENGINE.meet(src, where));
      const met = bankPick
        ? register(bankPick, at)
        : register(rollProceduralNpc(rng, {
          place: ctx.place || ctx.sea, culture: ctx.islandCulture, forceKind: o.forceKind, profession: o.profession, professionPool: professionPoolHere(ctx, o),
          classId: o.classId, subclass: o.subclass, subclassPool: o.subclassPool, rankMin: o.rankMin, rankMax: o.rankMax, avoidName: state.meta.captainName
        }),
          Object.assign({ id: 'PROC-NPC-' + ctx.islandCode + '-' + pw.seq }, at));
      if (!met || !met.ok) return { ok: false, reason: (met && met.msg) || 'Falha ao registrar o NPC.' };
      const npc = met.npc;
      if (o.persist === false) return { ok: true, npc, fromBank: Boolean(bankPick), preview: true };

      if (window.UVP_LOCATION_PRESENCE_ENGINE && typeof window.UVP_LOCATION_PRESENCE_ENGINE.registerLocalPresence === 'function') {
        window.UVP_LOCATION_PRESENCE_ENGINE.registerLocalPresence(ctx.islandCode, {
          id: npc.id,
          name: npc.name,
          role: npc.role,
          subPlaceId: npc.subPlaceId,
          subPlaceName: npc.subPlaceName,
          source: bankPick ? 'banco' : 'procedural'
        });
      }
      pw.history.unshift({ atDay: ctx.worldDay, kind: 'npc', id: npc.id, label: npc.name + ' (' + npc.role + ')', islandCode: ctx.islandCode });
      if (pw.history.length > 80) pw.history.length = 80;

      if (window.UVP_CAUSALITY_ENGINE) {
        window.UVP_CAUSALITY_ENGINE.recordCause({
          type: 'PROCEDURAL_NPC_CREATED',
          label: (bankPick ? 'Figura do banco encontrada em ' : 'NPC local gerado em ') + ctx.islandName + ': ' + npc.name,
          worldDay: ctx.worldDay,
          entities: [npc.id, ctx.islandCode],
          engines: ['UVP_PROCEDURAL_ENGINE', 'UVP_NPC_ENGINE', 'UVP_LOCATION_PRESENCE_ENGINE']
        });
      }
      if (tx) tx.queueEvent('PROCEDURAL_ENTITY_CREATED', { kind: 'npc', id: npc.id, name: npc.name, islandCode: ctx.islandCode, fromBank: Boolean(bankPick) }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
      return { ok: true, npc, fromBank: Boolean(bankPick) };
    };

    const r = runProcTx('Geração Procedural de NPC Local', 'proc-npc-' + ctx.contextSeed + '-' + (o.salt || pw.seq), executeGen, o.persist);
    return r.ok ? (r.result || { ok: true }) : { ok: false, reason: r.error || 'Falha na geração procedural de NPC.' };
  }

  /** Molde de facção para o encontro, se a pressão do mundo vivo pesar (null = sorteio de sempre). */
  function pressureTemplateFor(ctx, o) {
    const LW = window.UVP_LIVING_WORLD;
    if (o.pressure === false || !LW || typeof LW.encounterPressureHere !== 'function' || typeof encounterPressurePick !== 'function') return null;
    const pr = LW.encounterPressureHere();
    if (!pr.hunt && !Object.keys(pr.heat).length) return null;
    const pick = encounterPressurePick(pr, makePrng(hashProc32(ctx.contextSeed + '|pressao'))());
    if (!pick) return null;
    const sh = typeof FACTION_SHEETS !== 'undefined' ? FACTION_SHEETS.find(x => x.id === pick.facId) : null;
    return pressureEncounterTemplate(pick, sh ? sh.nome : 'Uma facção', pr.region, ctx.isAtSea);
  }

  function generateEncounter(opts) {
    const o = opts || {};
    const blocked = playerGate('procedural_event');
    if (blocked) return blocked;
    const ctx = getProceduralContextSnapshot(Object.assign({}, o, { kind: 'encounter' }));
    const pw = ensureProceduralState();
    const rng = makePrng(ctx.contextSeed);

    const executeGen = (tx) => {
      pw.seq += 1;
      // No mar, parte dos encontros é gente comum: barcos de pesca, carga, correio (Pacote N).
      const civil = ctx.isAtSea && typeof rollCivilVessel === 'function' && window.UVP_NPC_ENGINE
        && (o.civil === true || (o.civil !== false && rng() * 100 < NPC_TUNING.civilVesselAtSeaPct));
      // Pressão do mundo vivo (14.3): caçada ao bando e calor de patrulha podem fazer o encontro ser da
      // facção. Rolagem com semente própria: quem não tem calor nem caçada sorteia igual a antes.
      const pressed = civil ? null : pressureTemplateFor(ctx, o);
      if (civil) return generateCivilVesselEncounter(ctx, rng, pw, tx, o);
      const tpl = pressed || (ctx.isAtSea ? pickPrng(rng, PROC_SEA_ENCOUNTERS) : pickPrng(rng, PROC_DOCK_ENCOUNTERS));
      const id = 'PROC-ENC-' + (ctx.isAtSea ? 'SEA' : ctx.islandCode) + '-' + pw.seq;
      const bg = window.UVP_BACKGROUND_ENGINE
        ? window.UVP_BACKGROUND_ENGINE.enrichEntity(ctx.isAtSea ? 'faction' : 'subplace', {
          id,
          name: tpl.title,
          role: tpl.role,
          sea: ctx.sea,
          culture: ctx.islandCulture,
          summary: `${tpl.title} em ${ctx.isAtSea ? ('mar aberto do ' + ctx.sea) : ctx.islandName}: ${tpl.role}.`
        }, { forGm: false })
        : null;
      const encounter = {
        id,
        title: tpl.title,
        role: tpl.role,
        kind: tpl.kind,
        threat: tpl.threat,
        mode: ctx.mode,
        sea: ctx.sea,
        islandCode: ctx.isAtSea ? null : ctx.islandCode,
        islandName: ctx.isAtSea ? ('Mar aberto — ' + ctx.sea) : ctx.islandName,
        subPlaceName: ctx.isAtSea ? 'Rota marítima' : (ctx.subPlaceName || 'Cais Principal'),
        facId: tpl.facId || null,
        pressure: tpl.pressure || null,
        popInspiration: bg ? bg.popInspiration : '',
        bgHook: bg ? bg.hook : '',
        loreSummary: bg ? bg.loreSummary : '',
        status: 'ativo',
        generatedDay: ctx.worldDay
      };

      pw.encounters.unshift(encounter);
      if (pw.encounters.length > 60) pw.encounters.length = 60;

      if (ctx.isAtSea && window.UVP_LOCATION_PRESENCE_ENGINE && typeof window.UVP_LOCATION_PRESENCE_ENGINE.registerSeaEncounter === 'function') {
        window.UVP_LOCATION_PRESENCE_ENGINE.registerSeaEncounter({
          id: encounter.id,
          name: encounter.title,
          role: encounter.role,
          threat: encounter.threat
        });
      }

      pw.history.unshift({ atDay: ctx.worldDay, kind: 'encounter', id: encounter.id, label: encounter.title, islandCode: ctx.islandCode });
      if (pw.history.length > 80) pw.history.length = 80;
      if (tx) tx.queueEvent('PROCEDURAL_ENTITY_CREATED', { kind: 'encounter', id: encounter.id, title: encounter.title, mode: ctx.mode }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
      return { ok: true, encounter };
    };

    const r = runProcTx('Geração Procedural de Encontro', 'proc-enc-' + ctx.contextSeed + '-' + (o.salt || pw.seq), executeGen, o.persist);
    return r.ok ? (r.result || { ok: true }) : { ok: false, reason: r.error || 'Falha na geração procedural de encontro.' };
  }

  /**
   * Encontro com um barco civil no mar: o mestre do barco vira pessoa conhecida (state.npcs) e o
   * barco entra na lista de encontros. Barco civil não luta; foge, pede ajuda ou negocia.
   */
  function generateCivilVesselEncounter(ctx, rng, pw, tx, o) {
    const region = (typeof regionOfPlace === 'function') ? regionOfPlace(ctx.sea) : ctx.sea;
    const roll = rollCivilVessel(rng, { place: region, culture: ctx.islandCulture });
    const id = 'PROC-ENC-SEA-' + pw.seq;
    const skipperAt = { id: 'PROC-NPC-SEA-' + pw.seq, island: '', islandCode: '', sea: ctx.sea, subPlaceName: roll.vessel.label };
    const met = (o && o.persist === false)
      ? { ok: true, npc: npcRecordFrom(roll.skipper, Object.assign({ day: ctx.worldDay }, skipperAt)) }
      : window.UVP_NPC_ENGINE.meet(roll.skipper, skipperAt);
    if (!met || !met.ok) return { ok: false, reason: (met && met.msg) || 'Falha ao registrar o mestre do barco.' };
    const title = capitalizeFirst(roll.vessel.label) + ' de ' + met.npc.name;
    const encounter = {
      id,
      title,
      role: roll.vessel.note,
      kind: 'civil',
      threat: 'Nenhum',
      vesselId: roll.vessel.id,
      crewCount: roll.crewCount,
      skipperId: met.npc.id,
      mode: ctx.mode,
      sea: ctx.sea,
      islandCode: null,
      islandName: 'Mar aberto — ' + ctx.sea,
      subPlaceName: 'Rota marítima',
      status: 'ativo',
      generatedDay: ctx.worldDay
    };
    pw.encounters.unshift(encounter);
    if (pw.encounters.length > 60) pw.encounters.length = 60;
    if (window.UVP_LOCATION_PRESENCE_ENGINE && typeof window.UVP_LOCATION_PRESENCE_ENGINE.registerSeaEncounter === 'function') {
      window.UVP_LOCATION_PRESENCE_ENGINE.registerSeaEncounter({ id, name: title, role: roll.vessel.label, threat: 'Nenhum' });
    }
    pw.history.unshift({ atDay: ctx.worldDay, kind: 'encounter', id, label: title, islandCode: null });
    if (pw.history.length > 80) pw.history.length = 80;
    if (tx) tx.queueEvent('PROCEDURAL_ENTITY_CREATED', { kind: 'encounter', id, title, mode: ctx.mode, civil: true }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
    return { ok: true, encounter, skipper: met.npc };
  }

  function generateContract(opts) {
    const o = opts || {};
    const blocked = playerGate('procedural_place');
    if (blocked) return blocked;
    const ctx = getProceduralContextSnapshot(Object.assign({}, o, { kind: 'contract' }));
    const pw = ensureProceduralState();
    const rng = makePrng(ctx.contextSeed);

    const executeGen = (tx) => {
      pw.seq += 1;
      const id = 'PROC-QST-' + ctx.islandCode + '-' + pw.seq;
      const targets = ['Escolta de carga selada', 'Rastreamento de contrabandistas', 'Resgate de mapa náutico', 'Mediação de dívida de doca', 'Coleta de minério costeiro'];
      // Trato combinado na cena (o.deal) já vem com título, prazo e pagamento; o do quadro sai do sorteio.
      const deal = o.deal || null;
      const title = deal ? deal.title : pickPrng(rng, targets) + ' em ' + ctx.islandName;
      const payout = deal ? deal.pay : Math.round((6000 + Math.floor(rng() * 14000)) * ctx.econMultiplier);
      const bg = window.UVP_BACKGROUND_ENGINE
        ? window.UVP_BACKGROUND_ENGINE.enrichEntity('island', {
          id,
          name: title,
          sea: ctx.sea,
          culture: ctx.islandCulture,
          summary: `Contrato local emitido em ${ctx.islandName} (${ctx.sea}) com pagamento de ${payout.toLocaleString('pt-BR')} B$.`
        }, { forGm: false })
        : null;
      const contract = {
        id,
        title,
        category: deal ? 'Trato' : 'Contrato Procedural',
        isMain: false,
        status: 'ativa',
        progressPct: 10,
        islandCode: ctx.islandCode,
        island: ctx.islandName,
        sea: ctx.sea,
        payoutBerries: payout,
        econMultiplier: ctx.econMultiplier,
        popInspiration: bg ? bg.popInspiration : '',
        nextStep: deal ? deal.next : bg ? bg.hook : 'Investigar o contratante no cais local.',
        origin: (deal ? deal.who + ', em ' : 'Quadro de contratos de ') + ctx.islandName + ' (Dia ' + ctx.worldDay + ')',
        impact: 'Rende ' + payout.toLocaleString('pt-BR') + ' B$ e altera reputação local.' + (deal ? ' Prazo: dia ' + deal.dueDay + '.' : ''),
        generatedDay: ctx.worldDay,
        procedural: true
      };
      if (deal) Object.assign(contract, { linkedNpc: deal.who, deal: { kind: deal.kind, who: deal.who, fromCode: deal.fromCode, toCode: deal.toCode, units: deal.units, good: deal.good || null, raw: deal.raw || null, ship: deal.ship, dueDay: deal.dueDay } });

      pw.contracts.unshift(contract);
      if (pw.contracts.length > 50) pw.contracts.length = 50;
      if (o.addToQuests !== false && Array.isArray(state.quests) && !state.quests.some(q => q.id === contract.id)) {
        state.quests.push(contract);
      }
      pw.history.unshift({ atDay: ctx.worldDay, kind: 'contract', id: contract.id, label: contract.title, islandCode: ctx.islandCode });
      if (pw.history.length > 80) pw.history.length = 80;
      if (tx) tx.queueEvent('PROCEDURAL_ENTITY_CREATED', { kind: 'contract', id: contract.id, title: contract.title, islandCode: ctx.islandCode }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
      return { ok: true, contract };
    };

    const r = runProcTx('Geração Procedural de Contrato', 'proc-qst-' + ctx.contextSeed + '-' + (o.salt || pw.seq), executeGen, o.persist);
    return r.ok ? (r.result || { ok: true }) : { ok: false, reason: r.error || 'Falha na geração procedural de contrato.' };
  }

  /**
   * Sorteia uma peça do catálogo (ITEMS_CATALOG) para a ilha: primeiro o rank (RANK_RULES, o mais forte
   * é o mais raro), depois a peça, com preferência pela tradição da ilha. Curados nunca saem daqui.
   */
  function drawCatalogItem(rng, tradition, maxRank, minRank) {
    const pool = ensureItemsCatalog().filter(i => !i.curated);
    const lo = rankIndex(minRank || 'E');
    let rank = rollRank(rng, maxRank, minRank);
    let fits = pool.filter(i => i.tier === rank);
    while (!fits.length && rankIndex(rank) > lo) {
      rank = RANK_TIERS[rankIndex(rank) - 1];
      fits = pool.filter(i => i.tier === rank);
    }
    const own = fits.filter(i => i.system === tradition);
    return pickPrng(rng, own.length && rng() < 0.6 ? own : fits) || null;
  }

  /**
   * Um achado da ilha: peça real do catálogo, até 2 ranks acima da ilha. Com toChest, vai para o baú.
   * @param {{salt?: string, persist?: boolean, toChest?: boolean}} [opts]
   */
  function generateProceduralItem(opts) {
    const o = opts || {};
    const blocked = playerGate('procedural_event');
    if (blocked) return blocked;
    const ctx = getProceduralContextSnapshot(Object.assign({}, o, { kind: 'item' }));
    const pw = ensureProceduralState();
    const rng = makePrng(ctx.contextSeed);

    const executeGen = (tx) => {
      const found = drawCatalogItem(rng, state.currentIsland && state.currentIsland.tradition, maxLootRankForIsland(ctx.islandTier));
      if (!found) return { ok: false, reason: 'Nada de valor por aqui.' };
      pw.seq += 1;
      const bg = window.UVP_BACKGROUND_ENGINE
        ? window.UVP_BACKGROUND_ENGINE.enrichEntity('weapon', { id: found.id, name: found.name, kind: found.kind, tier: found.tier, sea: ctx.sea, culture: ctx.islandCulture, background: found.background }, { forGm: false })
        : null;
      const item = {
        id: 'PROC-ITEM-' + ctx.islandCode + '-' + pw.seq,
        itemId: found.id,
        name: found.name,
        kind: found.kind,
        tier: found.tier,
        price: clampPriceToRank('item', found.tier, Math.round(found.price * ctx.econMultiplier)),
        sea: ctx.sea,
        islandCode: ctx.islandCode,
        popInspiration: bg ? bg.popInspiration : '',
        bgOrigin: bg ? bg.origin : '',
        signatureTrait: bg ? bg.signatureTrait : '',
        bgHook: bg ? bg.hook : '',
        loreSummary: bg ? bg.loreSummary : found.background,
        procedural: true,
        generatedDay: ctx.worldDay
      };
      if (o.toChest) {
        const got = window.UVP_EQUIPMENT_ENGINE.acquire(found.id, { source: 'Achado em ' + ctx.islandName });
        if (!got.ok) return { ok: false, reason: got.msg };
        item.instId = got.instId;
      }
      pw.items.unshift(item);
      if (pw.items.length > 60) pw.items.length = 60;
      pw.history.unshift({ atDay: ctx.worldDay, kind: 'item', id: item.id, label: item.name, islandCode: ctx.islandCode });
      if (pw.history.length > 80) pw.history.length = 80;
      if (tx) tx.queueEvent('PROCEDURAL_ENTITY_CREATED', { kind: 'item', id: item.id, name: item.name, islandCode: ctx.islandCode }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
      return { ok: true, item };
    };

    const r = runProcTx('Achado na ilha', 'proc-item-' + ctx.contextSeed + '-' + (o.salt || pw.seq), executeGen, o.persist);
    return r.ok ? (r.result || { ok: true }) : { ok: false, reason: r.error || 'Falha na geração procedural de item.' };
  }

  /**
   * Passo do mundo: o balcão clandestino troca de mercadoria (BLACK_MARKET_RULES). O lote mais velho sai
   * quando não cabe outro. Roda dentro da transação do dia.
   * @returns {object|null} o lote novo
   */
  function restockBlackMarket(day) {
    const R = BLACK_MARKET_RULES;
    if (day % R.everyDays !== 0 || !Array.isArray(state.blackMarketLots)) return null;
    const lots = state.blackMarketLots;
    if (lots.some(l => l.day === day)) return null;
    const rng = makePrng(hashProc32('balcao|' + ((state.meta && state.meta.campaignSeed) || 'uvp') + '|' + day));
    const it = drawCatalogItem(rng, null, R.maxRank, R.minRank);
    if (!it) return null;
    while (lots.length >= R.maxLots) lots.shift();
    const lot = { id: 'bm-dia-' + day, itemId: it.id, item: it.name, price: it.price, kind: it.kind, tier: it.tier, note: it.properties, day };
    lots.push(lot);
    return lot;
  }

  /**
   * Explorar o interior da ilha: sempre volta com uma história do lugar (gancho) e, às vezes, com uma
   * peça para o baú (SCOUT_RULES, no máximo uma por ilha a cada findEveryDays).
   */
  function scoutIsland(opts) {
    const o = opts || {};
    const hook = generateIslandHook({ salt: 'explorar-' + o.salt });
    if (!hook.ok) return hook;
    const pw = ensureProceduralState();
    const code = hook.hook.islandCode;
    const day = Number(state.worldDay) || 1;
    if (!pw.lastFind || typeof pw.lastFind !== 'object') pw.lastFind = {};
    const rested = !pw.lastFind[code] || day - pw.lastFind[code] >= SCOUT_RULES.findEveryDays;
    const lucky = hashProc32('achado|' + ((state.meta && state.meta.campaignSeed) || 'uvp') + '|' + code + '|' + o.salt) % 100 < SCOUT_RULES.findPct;
    const find = rested && lucky ? generateProceduralItem({ salt: 'explorar-' + o.salt, toChest: true }) : null;
    if (find && find.ok) pw.lastFind[code] = day;
    return { ok: true, hook: hook.hook, item: find && find.ok ? find.item : null };
  }

  function generateIslandHook(opts) {
    const o = opts || {};
    const blocked = playerGate('procedural_place');
    if (blocked) return blocked;
    const ctx = getProceduralContextSnapshot(Object.assign({}, o, { kind: 'hook' }));
    const pw = ensureProceduralState();
    const rng = makePrng(ctx.contextSeed);

    const executeGen = (tx) => {
      pw.seq += 1;
      const id = 'PROC-HOOK-' + ctx.islandCode + '-' + pw.seq;
      const patterns = [
        `Metade de um mapa está pregada na parede de uma casa vazia, e alguém de ${ctx.islandName} sabe onde está a outra.`,
        'Um ateliê fechado há anos tem luz acesa e procura quem carregue uma caixa sem perguntar o que tem dentro.',
        'A farinha encareceu desde que um navio sem bandeira encostou de noite e ninguém viu descer a carga.',
        `Nos rochedos de ${ctx.islandName} há marcas de uma luta antiga, fundas demais para lâmina comum.`,
        'Uma trilha recém-aberta sai do mato e termina na água, com pegadas só de ida.',
        'O velho do farol parou de acender a luz numa noite por semana, sempre na mesma, e não explica.'
      ];
      const text = pickPrng(rng, patterns);
      const bg = window.UVP_BACKGROUND_ENGINE
        ? window.UVP_BACKGROUND_ENGINE.enrichEntity('island', { id, name: ctx.islandName, sea: ctx.sea, culture: ctx.islandCulture, summary: text }, { forGm: false })
        : null;
      const hookObj = {
        id,
        islandCode: ctx.islandCode,
        islandName: ctx.islandName,
        sea: ctx.sea,
        text,
        popInspiration: bg ? bg.popInspiration : '',
        bgHook: bg ? bg.hook : '',
        generatedDay: ctx.worldDay,
        procedural: true
      };
      pw.islandHooks.unshift(hookObj);
      if (pw.islandHooks.length > 50) pw.islandHooks.length = 50;
      if (tx) tx.queueEvent('PROCEDURAL_ENTITY_CREATED', { kind: 'hook', id: hookObj.id, islandCode: ctx.islandCode }, { sourceEngine: 'UVP_PROCEDURAL_ENGINE' });
      return { ok: true, hook: hookObj };
    };

    const r = runProcTx('Geração Procedural de Gancho Local', 'proc-hook-' + ctx.contextSeed + '-' + (o.salt || pw.seq), executeGen, o.persist);
    return r.ok ? (r.result || { ok: true }) : { ok: false, reason: r.error || 'Falha na geração procedural de gancho.' };
  }

  function getProceduralSummary() {
    const pw = state.proceduralWorld;
    const ctx = getProceduralContextSnapshot({});
    return {
      version: '7.0.0',
      recruitPhase: ctx.recruitPhase,
      nextRequiredTop3: ctx.nextRequiredTop3 ? ctx.nextRequiredTop3.name : null,
      counts: {
        crewCandidates: pw ? pw.crewCandidates.length : 0,
        localNpcs: (Array.isArray(state.npcs) ? state.npcs : []).filter(n => n && n.procedural).length,
        encounters: pw ? pw.encounters.length : 0,
        contracts: pw ? pw.contracts.length : 0,
        items: pw ? pw.items.length : 0,
        islandHooks: pw ? pw.islandHooks.length : 0
      },
      totalGenerated: pw ? pw.history.length : 0,
      currentIsland: ctx.islandName,
      mode: ctx.mode,
      econMultiplier: ctx.econMultiplier
    };
  }

  function auditProceduralIntegrity() {
    const pw = state.proceduralWorld;
    const issues = [];
    const seenIds = new Set();
    const exclRe = /\b1522\b|\bCM\b|timeskip|multiverso|authorTruth|trueVersion|secretLayer/i;
    // Candidato a tripulante é a mesma pessoa que o NPC conhecido de mesmo id: conta uma vez só.
    const candidateIds = new Set(pw ? pw.crewCandidates.map(c => c && c.id) : []);
    const allBuckets = pw ? [
      ...pw.crewCandidates,
      ...(Array.isArray(state.npcs) ? state.npcs : []).filter(n => n && n.procedural && n.alive !== false && !candidateIds.has(n.id)),
      ...pw.encounters,
      ...pw.contracts,
      ...pw.items,
      ...pw.islandHooks
    ] : [];

    allBuckets.forEach(item => {
      if (!item || !item.id) { issues.push('Entidade procedural sem ID.'); return; }
      if (seenIds.has(item.id)) issues.push('ID procedural duplicado: ' + item.id);
      seenIds.add(item.id);
      if (window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isActorDead(item.id)) {
        issues.push('Ator morto ainda ativo no pool procedural: ' + item.id);
      }
      if (/manopla\s+(arcana|do\s+rei|prot[óo]tipo)/i.test(String(item.name || ''))) {
        issues.push('Violação de unicidade ITEM-001 em item procedural: ' + item.id);
      }
      if (item.isFruit && Number(item.price || 0) < 260000000) {
        issues.push('Fruta do Diabo procedural abaixo do piso canônico 260M B$: ' + item.id);
      }
      if (exclRe.test(JSON.stringify(item))) {
        issues.push('Regressão EXCL/spoiler em entidade procedural: ' + item.id);
      }
    });

    return {
      ok: issues.length === 0,
      checked: allBuckets.length,
      issues
    };
  }

  // Limpeza automática quando um ator morre ou uma ilha é destruída
  if (window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.on === 'function') {
    const onProcActorDied = (ev) => {
      const deadId = String(ev && ev.payload && (ev.payload.npcId || ev.payload.actorId || ev.payload.id) || '').toUpperCase();
      if (!deadId) return;
      const pw = ensureProceduralState();
      if (pw) {
        pw.crewCandidates = pw.crewCandidates.filter(c => String(c.id || '').toUpperCase() !== deadId);
      }
      if (typeof state !== 'undefined' && state && Array.isArray(state.recruitCandidates)) {
        state.recruitCandidates = state.recruitCandidates.filter(c => String(c.id || '').toUpperCase() !== deadId);
      }
    };
    window.UVP_EVENT_BUS.on('NPC_DIED', (ev) => uvpRunListenerTx('Procedural: morte de ator', ['UVP_PROCEDURAL_ENGINE'], () => onProcActorDied(ev)), { engine: 'UVP_PROCEDURAL_ENGINE' });
    const onProcIslandDestroyed = (ev) => {
      const locKey = String(ev && ev.payload && (ev.payload.locId || ev.payload.islandCode) || '').toUpperCase();
      if (!locKey) return;
      const pw = ensureProceduralState();
      if (pw) {
        pw.encounters = pw.encounters.filter(e => String(e.islandCode || '').toUpperCase() !== locKey);
      }
    };
    window.UVP_EVENT_BUS.on('ISLAND_DESTROYED', (ev) => uvpRunListenerTx('Procedural: ilha destruída', ['UVP_PROCEDURAL_ENGINE'], () => onProcIslandDestroyed(ev)), { engine: 'UVP_PROCEDURAL_ENGINE' });
  }

  /**
   * Quem fica no centro de uma saga (0.22.0): um perfil de pessoa da ilha, sem gravar encontro nem presença.
   * Função pura pela semente: a mesma saga sempre traz a mesma figura. O bando só conhece quem encontrar.
   * @param {{seed: string, place: (object|string), culture?: string, kind?: ('civil'|'combatente'), avoidName?: string}} opts
   * @returns {{ok: boolean, name?: string, kind?: string, culture?: string, reason?: string}}
   */
  function generateSagaFigure(opts) {
    const o = opts || {};
    if (typeof rollProceduralNpc !== 'function') return { ok: false, reason: 'Banco de NPCs indisponível.' };
    const npc = rollProceduralNpc(makePrng('saga|' + String(o.seed || '')), { place: o.place || 'Mar do Leste', culture: o.culture, forceKind: o.kind === 'civil' ? 'civil' : 'combatente', ageGroup: 'adulto', avoidName: o.avoidName });
    return npc && npc.name ? { ok: true, name: npc.name, kind: npc.kind, culture: npc.culture } : { ok: false, reason: 'Ninguém foi gerado.' };
  }

  window.UVP_PROCEDURAL_ENGINE = Object.freeze({
    generateSagaFigure,
    version: '7.0.0',
    ensureState: ensureProceduralState,
    getContextSnapshot: getProceduralContextSnapshot,
    generateCrewCandidate,
    generateLocalNpc,
    generateEncounter,
    generateContract,
    generateProceduralItem,
    generateIslandHook,
    scoutIsland,
    restockBlackMarket,
    getProceduralSummary,
    auditProceduralIntegrity
  });

  // ---------------------------------------------------------------------------
  // 4F. UVP_VECTOR_MEMORY — Memória Vetorial Unificada (TF-IDF + 3-grams + BM25 + RRF)
  //     Anti-Spoiler (public vs gm_only) · Decaimento Temporal · Testemunha · Sync Event Bus
  // ---------------------------------------------------------------------------
  const VEC_STOPWORDS = new Set([
    'a', 'o', 'e', 'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas',
    'um', 'uma', 'uns', 'umas', 'com', 'sem', 'por', 'para', 'que', 'se', 'ao', 'aos',
    'as', 'os', 'ou', 'como', 'mais', 'menos', 'muito', 'muita', 'seu', 'sua', 'seus',
    'suas', 'ele', 'ela', 'eles', 'elas', 'isso', 'isto', 'esse', 'essa', 'este', 'esta',
    'foi', 'ser', 'sao', 'ter', 'tem', 'sobre', 'entre', 'apos', 'ate', 'onde', 'quando'
  ]);

  function vecNormText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function vecTokenizeTerms(text) {
    const raw = vecNormText(text).split(/[^a-z0-9_-]+/);
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const tok = raw[i];
      if (!tok || tok.length < 2) continue;
      if (VEC_STOPWORDS.has(tok)) continue;
      out.push(tok);
      // Separa também tokens compostos por hífen/underscore (ex: ITEM-001 -> item, 001; segredo_alfa -> segredo, alfa)
      if (tok.includes('-') || tok.includes('_')) {
        const parts = tok.split(/[-_]+/);
        for (let j = 0; j < parts.length; j++) {
          if (parts[j].length >= 2 && !VEC_STOPWORDS.has(parts[j])) out.push(parts[j]);
        }
      }
    }
    return out;
  }

  function vecExtractFeatures(text) {
    const terms = vecTokenizeTerms(text);
    const tf = Object.create(null);
    for (let i = 0; i < terms.length; i++) {
      const w = terms[i];
      tf[w] = (tf[w] || 0) + 1;
      // Character 3-grams para recall semântico/morfológico
      if (w.length >= 4 && w.length <= 24) {
        for (let c = 0; c <= w.length - 3; c++) {
          const ng = '~' + w.slice(c, c + 3);
          tf[ng] = (tf[ng] || 0) + 0.35;
        }
      }
    }
    return { tf, len: terms.length };
  }

  /**
   * Termos de cada documento do índice, pelo texto. Entre uma cena e outra quase todo o corpus é igual:
   * só o texto novo é lido de novo. Cada remontagem fica só com o que ainda está no índice.
   */
  let _vecFeatureCache = new Map();

  function vecDocFeatures(text, nextCache) {
    let feat = nextCache.get(text) || _vecFeatureCache.get(text);
    if (!feat) {
      const base = vecExtractFeatures(text);
      const keys = Object.keys(base.tf);
      feat = { tf: base.tf, len: base.len, keys, logTf: Float64Array.from(keys, k => Math.log(1 + base.tf[k])) };
    }
    nextCache.set(text, feat);
    return feat;
  }

  const _vecStore = {
    docs: [],
    byId: new Map(),
    df: Object.create(null),
    idf: Object.create(null),
    avgDocLen: 1,
    dirty: true,
    rebuildCount: 0,
    incrementalUpserts: 0,
    lastBuildMs: 0,
    lastSyncReason: 'init',
    lastStateSig: ''
  };

  function computeVecStateSignature() {
    if (typeof state === 'undefined' || !state) return '';
    const m = state.meta || {};
    const pw = state.proceduralWorld || {};
    const ti = state.txInfra || {};
    const v6 = state.enginesV6 || {};
    return [
      state.worldDay || 1,
      m.sceneNumber || 0,
      m.location || '',
      (state.crew || []).length,
      (state.npcs || []).length,
      (state.quests || []).length,
      (state.rumors || []).length,
      (state.rumors && state.rumors[0] ? String(state.rumors[0].spreadVersion || '').slice(0, 18) : ''),
      (state.journal || []).length,
      (state.sceneArchive || []).length,
      (state.shipInventory || []).length,
      (state.fruits || []).length,
      Object.keys(ti.deadActors || {}).length,
      (ti.causalityGraph && ti.causalityGraph.order ? ti.causalityGraph.order.length : 0),
      pw.seq || 0,
      (v6.social && Array.isArray(v6.social.events) ? v6.social.events.length : 0)
    ].join('|');
  }

  function sanitizeVecPublicText(txt) {
    return String(txt || '')
      .replace(/\b1522\b/g, 'tempos antigos')
      .replace(/\bCM\b/g, 'Era Única')
      .replace(/timeskip/gi, 'passagem natural')
      .replace(/multiverso/gi, 'único oceano')
      .replace(/authorTruth|trueVersion|secretLayer/gi, '')
      .trim();
  }

  function buildCorpusDocuments() {
    if (typeof state === 'undefined' || !state) return [];
    const docs = [];
    const curDay = Number(state.worldDay || 1);
    const curSea = String((state.currentIsland && state.currentIsland.sea) || (state.meta && state.meta.startingSea) || 'Mar do Leste');
    const curIslCode = String((state.currentIsland && state.currentIsland.code) || '');

    const addDoc = (d) => {
      if (!d || !d.id) return;
      const visibility = d.visibility === 'gm_only' ? 'gm_only' : 'public';
      const rawTitle = String(d.title || d.id).slice(0, 140);
      const rawText = String(d.text || '').slice(0, 900);
      const title = visibility === 'public' ? sanitizeVecPublicText(rawTitle) : rawTitle;
      const text = visibility === 'public' ? sanitizeVecPublicText(rawText) : rawText;
      if (!title && !text) return;
      docs.push({
        id: String(d.id),
        domain: String(d.domain || 'geral'),
        kind: String(d.kind || 'Registro'),
        layer: String(d.layer || 'memoria'),
        visibility,
        owner: String(d.owner || 'Mundo'),
        witnesses: Array.isArray(d.witnesses) && d.witnesses.length ? d.witnesses.map(String) : [String(d.owner || 'Mundo')],
        locationId: String(d.locationId || ''),
        sea: String(d.sea || ''),
        worldDay: typeof d.worldDay === 'number' ? d.worldDay : curDay,
        importance: Math.max(1, Math.min(5, Number(d.importance || 3))),
        title,
        text
      });
    };

    // 1. Cena atual, arquivo de cenas e diário de campanha
    if (state.currentScene) {
      const scText = [state.currentScene.premise || '']
        .concat((state.currentScene.paragraphs || []).slice(0, 4).map(p => (p && p.text) || ''))
        .join(' ');
      addDoc({
        id: 'scene:current:' + state.currentScene.id,
        domain: 'scenes',
        kind: 'Cena',
        layer: 'curta',
        owner: 'Tripulação',
        locationId: curIslCode,
        sea: curSea,
        worldDay: curDay,
        importance: 5,
        title: 'Cena ' + state.currentScene.id + ': ' + (state.currentScene.title || ''),
        text: scText
      });
    }
    (state.sceneArchive || []).slice(0, 80).forEach((s, i) => {
      addDoc({
        id: 'scene:arc:' + (s.id || i),
        domain: 'scenes',
        kind: 'Cena Arquivada',
        layer: 'media',
        owner: 'Tripulação',
        worldDay: Number(s.day || curDay),
        importance: 4,
        title: (s.id || ('Cena ' + (i + 1))) + ': ' + (s.title || ''),
        text: (s.text || '') + ' ' + (s.choice ? ('Escolha: ' + s.choice) : '')
      });
    });
    (state.journal || []).slice(0, 80).forEach((j, i) => {
      addDoc({
        id: 'journal:' + i + ':' + (j.scene || 0),
        domain: 'scenes',
        kind: 'Diário',
        layer: 'media',
        owner: 'Tripulação',
        worldDay: Number(j.day || curDay),
        importance: 4,
        title: 'Cena ' + (j.scene || 0),
        text: (j.decision || '') + ' ' + (j.consequence || '')
      });
    });

    // 2. Tripulação, ordem canônica e diários individuais
    (state.crew || []).forEach((m, i) => {
      addDoc({
        id: 'crew:' + (m.id || i),
        domain: 'crew',
        kind: 'Tripulante',
        layer: 'memoria',
        owner: m.name || 'Tripulação',
        witnesses: ['Mundo', 'Tripulação', m.name || 'Tripulação'],
        importance: 5,
        title: (m.name || 'Tripulante') + ' (' + (m.role || '') + ')',
        text: [m.role, m.culture, m.popInspiration, m.personality, m.bio, m.voiceActor].filter(Boolean).join(' ')
      });
    });
    (state.recruitCandidates || []).forEach((rc, i) => {
      addDoc({
        id: 'candidate:' + (rc.id || i),
        domain: 'crew',
        kind: 'Candidato',
        layer: 'curta',
        owner: 'Mundo',
        locationId: rc.islandCode || curIslCode,
        importance: 3,
        title: (rc.name || 'Candidato') + ' (' + (rc.role || '') + ')',
        text: [rc.role, rc.culture, rc.popInspiration, rc.loreSummary, rc.bgHook].filter(Boolean).join(' ')
      });
    });
    Object.entries(state.crewDiaries || {}).forEach(([cname, entries]) => {
      (entries || []).slice(0, 15).forEach((e, idx) => {
        addDoc({
          id: 'diary:' + cname + ':' + idx,
          domain: 'crew',
          kind: 'Diário de Bordo',
          layer: 'media',
          owner: cname,
          witnesses: [cname, 'Tripulação'],
          worldDay: Number((e && e.day) || curDay),
          importance: 4,
          title: 'Diário de ' + cname,
          text: typeof e === 'string' ? e : ((e && e.text) || '')
        });
      });
    });

    // 3. NPCs (state.npcs + UVP_ENGINES_V6.npcs + mortes causais)
    (state.npcs || []).forEach((n, i) => {
      const dead = n.alive === false || (window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isActorDead(n.id || n.name));
      addDoc({
        id: 'npc:' + (n.id || i),
        domain: 'npcs',
        kind: 'NPC',
        layer: 'longa',
        owner: 'Mundo',
        witnesses: ['Mundo', n.name || ''],
        locationId: n.island || '',
        importance: dead ? 4 : 3,
        title: n.name || 'NPC',
        text: [n.role, n.culture, n.status, dead ? 'MORTO falecido baixa irreversível' : 'vivo', n.island, n.summary, n.memoryNote].filter(Boolean).join(' ')
      });
    });
    const v6Npcs = (state.enginesV6 && state.enginesV6.npcs) || {};
    Object.values(v6Npcs).forEach(a => {
      if (!a || !a.id) return;
      addDoc({
        id: 'agent:' + a.id,
        domain: 'npcs',
        kind: 'Agente Vivo',
        layer: 'curta',
        owner: 'Mundo',
        witnesses: ['Mundo', a.name || a.id],
        locationId: a.locationId || '',
        importance: a.status === 'morto' ? 5 : 4,
        title: a.id + ' · ' + (a.name || a.id),
        text: [a.faction, a.locationId, a.status, a.goal, a.lastAction].filter(Boolean).join(' ')
      });
    });
    const deadActors = (state.txInfra && state.txInfra.deadActors) || {};
    Object.values(deadActors).forEach(da => {
      if (!da || !da.npcId) return;
      addDoc({
        id: 'death:' + da.npcId,
        domain: 'causality',
        kind: 'Óbito Causal',
        layer: 'longa',
        owner: 'Mundo',
        locationId: da.locId || '',
        worldDay: Number(da.day || curDay),
        importance: 5,
        title: 'Morte irreversível de ' + da.npcId,
        text: [da.npcId, da.locId, da.causeText, 'morto falecido óbito irreversível'].filter(Boolean).join(' ')
      });
    });

    // 4. Story cards, facções, missões, rumores (SEPARAÇÃO ESTRITA public vs gm_only!), notícias Morgans
    (state.storyCards || []).forEach((c, i) => {
      addDoc({
        id: 'card:' + (c.id || i),
        domain: 'lore',
        kind: 'Story Card',
        layer: 'memoria',
        importance: 4,
        title: c.title || 'Card',
        text: (c.keys || '') + ' ' + (c.text || '')
      });
    });
    (state.factions || []).forEach((f, i) => {
      addDoc({
        id: 'fac:' + (f.id || i),
        domain: 'factions',
        kind: 'Facção',
        layer: 'longa',
        sea: f.region || '',
        importance: 3,
        title: f.name || 'Facção',
        text: [f.culture, f.region, f.relation, f.lastAction].filter(Boolean).join(' ')
      });
    });
    (state.quests || []).forEach((q, i) => {
      addDoc({
        id: 'quest:' + (q.id || i),
        domain: 'quests',
        kind: 'Missão',
        layer: 'media',
        owner: q.owner || 'Tripulação',
        locationId: q.islandCode || q.island || '',
        importance: q.isMain ? 5 : 4,
        title: q.title || 'Missão',
        text: [q.category, q.status, q.island, q.nextStep, q.impact, q.linkedNpc, q.linkedItem, q.popInspiration].filter(Boolean).join(' ')
      });
    });
    (state.rumors || []).forEach((r, i) => {
      // Camada pública: APENAS spreadVersion / text público
      const pubTxt = [r.spreadVersion || r.text || '', r.source || ''].filter(Boolean).join(' ');
      if (pubTxt) {
        addDoc({
          id: 'rumor:pub:' + (r.id || i),
          domain: 'social',
          kind: 'Rumor',
          layer: 'media',
          visibility: 'public',
          importance: 3,
          title: r.source || r.title || 'Rumor',
          text: pubTxt
        });
      }
      // Camada GM-only: trueVersion isolado e jamais exposto ao jogador!
      if (r.trueVersion) {
        addDoc({
          id: 'rumor:gm:' + (r.id || i),
          domain: 'social',
          kind: 'Rumor',
          layer: 'memoria',
          visibility: 'gm_only',
          importance: 5,
          title: (r.source || r.title || 'Rumor') + ' (Verdade do Autor)',
          text: String(r.trueVersion)
        });
      }
    });
    (state.morgansNews || []).slice(0, 30).forEach((n, i) => {
      addDoc({
        id: 'news:' + (n.id || i),
        domain: 'social',
        kind: 'Jornal Morgans',
        layer: 'media',
        worldDay: Number(n.day || curDay),
        importance: 4,
        title: n.headline || n.title || 'Notícia',
        text: [n.body || n.text || '', n.scope || ''].filter(Boolean).join(' ')
      });
    });

    // 5. Ilha atual + visitadas + entidades da Expansão Colossal (public vs gm_only!)
    if (state.currentIsland) {
      const ci = state.currentIsland;
      const ibg = window.UVP_BACKGROUND_ENGINE ? window.UVP_BACKGROUND_ENGINE.enrichEntity('island', ci, { forGm: false }) : null;
      addDoc({
        id: 'island:current:' + (ci.code || ci.name),
        domain: 'islands',
        kind: 'Ilha Atual',
        layer: 'curta',
        locationId: ci.code || '',
        sea: ci.sea || curSea,
        importance: 5,
        title: (ci.name || 'Ilha Atual') + ' (' + (ci.sea || curSea) + ')',
        text: [ci.code, ci.sea, ci.culture, ci.islandType, ci.gov, ibg ? (ibg.popInspiration + ' ' + ibg.origin + ' ' + ibg.hook) : ''].filter(Boolean).join(' ')
      });
    }
    if (typeof ALL_ISLANDS !== 'undefined' && Array.isArray(state.visitedIslands) && state.visitedIslands.length) {
      const vSet = new Set(state.visitedIslands.map(v => v && (v.code || v)));
      ALL_ISLANDS.filter(isl => vSet.has(isl.code)).slice(0, 40).forEach(isl => {
        addDoc({
          id: 'island:vis:' + isl.code,
          domain: 'islands',
          kind: 'Ilha Visitada',
          layer: 'longa',
          locationId: isl.code,
          sea: isl.sea || '',
          importance: 4,
          title: isl.name + ' (' + isl.sea + ')',
          text: [isl.code, isl.culture, isl.islandType, isl.tier].filter(Boolean).join(' ')
        });
      });
    }
    if (window.UVP_EXPANSAO_COLOSSAL && window.UVP_EXPANSAO_COLOSSAL.db) {
      const db = window.UVP_EXPANSAO_COLOSSAL.db;
      const groups = [
        ['locations', 'Ilha-Âncora', 'islands'],
        ['organizations', 'Organização', 'factions'],
        ['chars', 'Personagem Original', 'npcs'],
        ['npcs', 'NPC Canônico', 'npcs'],
        ['items', 'Artefato/Item', 'items'],
        ['powerSystems', 'Sistema de Poder', 'powers'],
        ['techniques', 'Técnica', 'powers'],
        ['events', 'Evento Vivo', 'world'],
        ['mysteries', 'Mistério', 'mysteries']
      ];
      groups.forEach(([key, kindLabel, dom]) => {
        const list = Array.isArray(db[key]) ? db[key] : [];
        list.forEach(ent => {
          if (!ent || !ent.id) return;
          const pubSummary = ent.publicKnowledge || ent.publicSummary || ent.summary || ent.ideology || ent.description || ent.consequences || ent.question || '';
          addDoc({
            id: 'exp:pub:' + ent.id,
            domain: dom,
            kind: kindLabel,
            layer: 'memoria',
            visibility: 'public',
            locationId: ent.sea ? ent.id : '',
            sea: ent.sea || '',
            importance: 4,
            title: ent.id + ' · ' + (ent.name || ent.title || ent.question || ent.id),
            text: [ent.id, ent.sea, ent.role, ent.rarity, pubSummary].filter(Boolean).join(' ')
          });
          if (ent.authorTruth || ent.secretLayer) {
            addDoc({
              id: 'exp:gm:' + ent.id,
              domain: dom,
              kind: kindLabel + ' (Verdade GM)',
              layer: 'memoria',
              visibility: 'gm_only',
              importance: 5,
              title: ent.id + ' · Verdade do Autor',
              text: String(ent.authorTruth || ent.secretLayer)
            });
          }
        });
      });
    }

    // 6. Inventário, frutas, mercado negro, lore geral
    (state.shipInventory || []).forEach((it, i) => {
      addDoc({
        id: 'inv:' + (it.id || i),
        domain: 'items',
        kind: 'Inventário',
        layer: 'curta',
        owner: 'Tripulação',
        importance: 3,
        title: it.item || it.name || 'Item',
        text: [it.item, it.name, it.kind, it.owner, it.note].filter(Boolean).join(' ')
      });
    });
    (state.fruits || []).forEach((fr, i) => {
      addDoc({
        id: 'fruit:' + (fr.id || i),
        domain: 'powers',
        kind: 'Fruta do Diabo',
        layer: 'memoria',
        importance: 4,
        title: fr.name || 'Fruta do Diabo',
        text: [fr.type, fr.status, fr.sea, fr.cost, fr.rumorNote, fr.desc].filter(Boolean).join(' ')
      });
    });
    if (typeof MASSIVE_WORLD_LORE !== 'undefined' && MASSIVE_WORLD_LORE.overview) {
      addDoc({
        id: 'lore:world:overview',
        domain: 'lore',
        kind: 'Lore do Mundo',
        layer: 'memoria',
        importance: 4,
        title: 'Era Única — Oceano Único Multiculturas',
        text: MASSIVE_WORLD_LORE.overview + ' ' + (MASSIVE_WORLD_LORE.pillars || []).map(p => p.title + ' ' + p.text).join(' ')
      });
    }

    // 7. Grafo causal + Entidades do Motor Procedural (UVP_PROCEDURAL_ENGINE)
    const cg = state.txInfra && state.txInfra.causalityGraph;
    if (cg && Array.isArray(cg.order)) {
      cg.order.slice(0, 60).forEach(nid => {
        const n = cg.nodes && cg.nodes[nid];
        if (!n) return;
        addDoc({
          id: 'cause:' + n.id,
          domain: 'causality',
          kind: 'Cadeia Causal',
          layer: 'longa',
          worldDay: Number(n.worldDay || curDay),
          importance: 4,
          title: n.type + ' · ' + (n.label || n.id),
          text: [n.type, n.label, (n.entities || []).join(' '), (n.engines || []).join(' ')].filter(Boolean).join(' ')
        });
      });
    }
    const pw = state.proceduralWorld;
    if (pw && typeof pw === 'object') {
      // NPCs gerados moram em state.npcs e já entram na memória pelo bloco de NPCs.
      (pw.encounters || []).forEach(e => addDoc({
        id: 'proc:' + e.id, domain: 'procedural', kind: 'Encontro Procedural', layer: 'curta',
        locationId: e.islandCode || '', sea: e.sea || '', worldDay: e.generatedDay || curDay, importance: 4,
        title: e.title + ' (' + e.mode + ')',
        text: [e.role, e.threat, e.islandName, e.popInspiration, e.loreSummary, e.bgHook].filter(Boolean).join(' ')
      }));
      (pw.contracts || []).forEach(c => addDoc({
        id: 'proc:' + c.id, domain: 'procedural', kind: 'Contrato Procedural', layer: 'media',
        locationId: c.islandCode || '', sea: c.sea || '', worldDay: c.generatedDay || curDay, importance: 4,
        title: c.title,
        text: [c.island, c.nextStep, c.impact, c.popInspiration].filter(Boolean).join(' ')
      }));
      (pw.items || []).forEach(it => addDoc({
        id: 'proc:' + it.id, domain: 'procedural', kind: 'Item Procedural', layer: 'media',
        locationId: it.islandCode || '', sea: it.sea || '', worldDay: it.generatedDay || curDay, importance: 3,
        title: it.name,
        text: [it.kind, it.tier, it.popInspiration, it.bgOrigin, it.loreSummary, it.bgHook].filter(Boolean).join(' ')
      }));
      (pw.islandHooks || []).forEach(h => addDoc({
        id: 'proc:' + h.id, domain: 'procedural', kind: 'Gancho Procedural', layer: 'curta',
        locationId: h.islandCode || '', sea: h.sea || '', worldDay: h.generatedDay || curDay, importance: 3,
        title: 'Gancho em ' + h.islandName,
        text: [h.text, h.popInspiration, h.bgHook].filter(Boolean).join(' ')
      }));
    }

    return docs;
  }

  // O índice é cache refeito a partir do estado: os números dele ficam em _vecStore, nunca no save.
  function finalizeIndexVectors(docs) {
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    const dfCount = new Map();
    const nextCache = new Map();
    let totalLen = 0;

    const feats = [];
    const prepared = docs.map(d => {
      const feat = vecDocFeatures(d.title + ' ' + d.text + ' ' + d.kind + ' ' + d.domain, nextCache);
      feats.push(feat);
      totalLen += feat.len;
      for (let i = 0; i < feat.keys.length; i++) dfCount.set(feat.keys[i], (dfCount.get(feat.keys[i]) || 0) + 1);
      return Object.assign({}, d, { _tf: feat.tf, _len: feat.len, _norm: 1 });
    });
    _vecFeatureCache = nextCache;

    const N = Math.max(1, prepared.length);
    const idfOf = new Map();
    const df = Object.create(null);
    const idf = Object.create(null);
    dfCount.forEach((count, k) => {
      const value = Math.log(1 + (N - count + 0.5) / (count + 0.5));
      df[k] = count;
      idf[k] = value;
      idfOf.set(k, value);
    });

    for (let i = 0; i < prepared.length; i++) {
      const { keys, logTf } = feats[i];
      let sumSq = 0;
      for (let j = 0; j < keys.length; j++) {
        const w = logTf[j] * (idfOf.get(keys[j]) || 0.1);
        sumSq += w * w;
      }
      prepared[i]._norm = Math.sqrt(sumSq) || 1;
    }

    _vecStore.docs = prepared;
    _vecStore.byId = new Map(prepared.map(d => [d.id, d]));
    _vecStore.df = df;
    _vecStore.idf = idf;
    _vecStore.avgDocLen = Math.max(1, totalLen / N);
    _vecStore.dirty = false;
    _vecStore.rebuildCount += 1;
    _vecStore.lastBuildMs = Number((((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0).toFixed(2));
    _vecStore.lastStateSig = computeVecStateSignature();
    return prepared.length;
  }

  function rebuildVectorIndex(reason) {
    _vecStore.lastSyncReason = String(reason || 'manual');
    const docs = buildCorpusDocuments();
    return finalizeIndexVectors(docs);
  }

  function ensureVectorFresh() {
    const sig = computeVecStateSignature();
    if (_vecStore.dirty || !_vecStore.docs.length || sig !== _vecStore.lastStateSig) {
      rebuildVectorIndex(_vecStore.dirty ? _vecStore.lastSyncReason : 'state-changed');
    }
  }

  function upsertVectorDocument(doc) {
    if (!doc || !doc.id) return false;
    ensureVectorFresh();
    const visibility = doc.visibility === 'gm_only' ? 'gm_only' : 'public';
    const title = visibility === 'public' ? sanitizeVecPublicText(doc.title || doc.id) : String(doc.title || doc.id);
    const text = visibility === 'public' ? sanitizeVecPublicText(doc.text || '') : String(doc.text || '');
    const feat = vecExtractFeatures(title + ' ' + text + ' ' + (doc.kind || '') + ' ' + (doc.domain || ''));
    const N = Math.max(1, _vecStore.docs.length + 1);
    let sumSq = 0;
    for (const k in feat.tf) {
      if (!_vecStore.df[k]) {
        _vecStore.df[k] = 1;
        _vecStore.idf[k] = Math.log(1 + (N - 0.5) / 1.5);
      }
      const w = Math.log(1 + feat.tf[k]) * (_vecStore.idf[k] || 0.5);
      sumSq += w * w;
    }
    const entry = {
      id: String(doc.id),
      domain: String(doc.domain || 'dynamic'),
      kind: String(doc.kind || 'Memória'),
      layer: String(doc.layer || 'curta'),
      visibility,
      owner: String(doc.owner || 'Mundo'),
      witnesses: Array.isArray(doc.witnesses) && doc.witnesses.length ? doc.witnesses.map(String) : [String(doc.owner || 'Mundo')],
      locationId: String(doc.locationId || ''),
      sea: String(doc.sea || ''),
      worldDay: typeof doc.worldDay === 'number' ? doc.worldDay : Number((typeof state !== 'undefined' && state && state.worldDay) || 1),
      importance: Math.max(1, Math.min(5, Number(doc.importance || 3))),
      title,
      text,
      _tf: feat.tf,
      _len: feat.len,
      _norm: Math.sqrt(sumSq) || 1
    };
    const existingIdx = _vecStore.docs.findIndex(x => x.id === entry.id);
    if (existingIdx >= 0) _vecStore.docs[existingIdx] = entry;
    else _vecStore.docs.push(entry);
    _vecStore.byId.set(entry.id, entry);
    _vecStore.incrementalUpserts += 1;
    return true;
  }

  function searchVectorMemory(query, opts) {
    const o = opts || {};
    const qStr = String(query || '').trim();
    if (!qStr) return [];
    ensureVectorFresh();

    const qFeat = vecExtractFeatures(qStr);
    const qKeys = Object.keys(qFeat.tf);
    if (!qKeys.length) return [];

    const allowGm = Boolean(o.forGm === true || o.includeHiddenTruth === true);
    const witness = o.witness ? String(o.witness).trim() : '';
    const domainFilter = o.domain ? String(o.domain).trim().toLowerCase() : '';
    const topK = Math.max(1, Math.min(40, Number(o.topK || 10)));
    const curDay = Number((typeof state !== 'undefined' && state && state.worldDay) || 1);
    const boostLoc = String(o.locationId || '').toLowerCase();
    const boostSea = String(o.sea || '').toLowerCase();

    // Vetor TF-IDF da consulta
    let qNormSq = 0;
    const qVec = Object.create(null);
    for (let i = 0; i < qKeys.length; i++) {
      const k = qKeys[i];
      const w = Math.log(1 + qFeat.tf[k]) * (_vecStore.idf[k] || 1.2);
      qVec[k] = w;
      qNormSq += w * w;
    }
    const qNorm = Math.sqrt(qNormSq) || 1;
    const k1 = 1.5;
    const b = 0.75;
    const avgLen = _vecStore.avgDocLen || 1;

    const scored = [];
    for (let i = 0; i < _vecStore.docs.length; i++) {
      const d = _vecStore.docs[i];
      if (!allowGm && d.visibility === 'gm_only') continue;
      if (domainFilter && d.domain.toLowerCase() !== domainFilter) continue;
      if (witness && d.owner !== 'Mundo' && d.owner !== witness && !(d.witnesses || []).includes(witness)) continue;

      let dot = 0;
      let bm25 = 0;
      for (let j = 0; j < qKeys.length; j++) {
        const k = qKeys[j];
        const dtf = d._tf[k];
        if (!dtf) continue;
        const idf = _vecStore.idf[k] || 0.5;
        dot += qVec[k] * (Math.log(1 + dtf) * idf);
        if (k[0] !== '~') {
          bm25 += idf * ((dtf * (k1 + 1)) / (dtf + k1 * (1 - b + b * (d._len / avgLen))));
        }
      }
      const cosine = dot / (qNorm * d._norm);
      if (cosine <= 0.015 && bm25 <= 0.05) continue;

      const dayAge = Math.max(0, curDay - Number(d.worldDay || curDay));
      const temporalDecay = Math.exp(-0.018 * dayAge);
      const locBoost = (boostLoc && d.locationId && d.locationId.toLowerCase() === boostLoc) ? 1.18 : 1;
      const seaBoost = (boostSea && d.sea && d.sea.toLowerCase() === boostSea) ? 1.08 : 1;
      scored.push({ doc: d, cosine, bm25, temporalDecay, contextBoost: locBoost * seaBoost });
    }

    if (!scored.length) return [];

    // Reciprocal Rank Fusion (RRF) entre cosseno vetorial TF-IDF+3grams e BM25 lexical
    const byVec = scored.slice().sort((a, b) => b.cosine - a.cosine);
    const byBm25 = scored.slice().sort((a, b) => b.bm25 - a.bm25);
    const rrfMap = new Map();
    byVec.forEach((x, idx) => rrfMap.set(x.doc.id, (rrfMap.get(x.doc.id) || 0) + 1 / (60 + idx)));
    byBm25.forEach((x, idx) => rrfMap.set(x.doc.id, (rrfMap.get(x.doc.id) || 0) + 1 / (60 + idx)));

    return scored
      .map(x => {
        const rrf = rrfMap.get(x.doc.id) || 0;
        const finalScore = ((rrf * 35) + (x.cosine * 0.85) + Math.min(1, x.bm25 / 12) * 0.45) * (0.78 + 0.22 * x.temporalDecay) * (0.85 + 0.05 * x.doc.importance) * x.contextBoost;
        return {
          id: x.doc.id,
          domain: x.doc.domain,
          kind: x.doc.kind,
          layer: x.doc.layer,
          visibility: x.doc.visibility,
          owner: x.doc.owner,
          locationId: x.doc.locationId,
          sea: x.doc.sea,
          worldDay: x.doc.worldDay,
          title: x.doc.title,
          text: x.doc.text,
          cosine: Number(x.cosine.toFixed(4)),
          bm25: Number(x.bm25.toFixed(4)),
          score: Number(finalScore.toFixed(4))
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  function retrieveContextForScene(opts) {
    const o = opts || {};
    const s = o.state || (typeof state !== 'undefined' ? state : null);
    if (!s) return [];
    const isl = s.currentIsland || {};
    const activeQ = (s.quests || []).find(q => q && q.status === 'ativa');
    const crewStr = (s.crew || []).slice(0, 4).map(c => c.name).join(' ');
    const queryParts = [
      o.query || '',
      isl.name || (s.meta && s.meta.location) || '',
      isl.sea || (s.meta && s.meta.startingSea) || '',
      isl.culture || '',
      activeQ ? activeQ.title : '',
      crewStr
    ].filter(Boolean).join(' ');

    // Camada narrativa é SEMPRE anti-spoiler (forGm: false)
    return searchVectorMemory(queryParts, {
      forGm: false,
      includeHiddenTruth: false,
      locationId: isl.code || '',
      sea: isl.sea || '',
      topK: Number(o.topK || 5)
    });
  }

  function getVectorMemoryStats() {
    ensureVectorFresh();
    return {
      version: '7.0.0',
      docCount: _vecStore.docs.length,
      publicCount: _vecStore.docs.filter(d => d.visibility === 'public').length,
      gmOnlyCount: _vecStore.docs.filter(d => d.visibility === 'gm_only').length,
      vocabSize: Object.keys(_vecStore.df).length,
      rebuildCount: _vecStore.rebuildCount,
      incrementalUpserts: _vecStore.incrementalUpserts,
      lastBuildMs: _vecStore.lastBuildMs,
      lastSyncReason: _vecStore.lastSyncReason
    };
  }

  function auditVectorMemoryIntegrity() {
    ensureVectorFresh();
    const issues = [];
    const pubDocs = _vecStore.docs.filter(d => d.visibility === 'public');
    const exclRe = /\b1522\b|\bCM\b|timeskip|multiverso|authorTruth|trueVersion|secretLayer/i;
    pubDocs.forEach(d => {
      if (exclRe.test(d.title + ' ' + d.text)) {
        issues.push('Vazamento EXCL/spoiler em documento público: ' + d.id);
      }
    });
    // Verifica que busca pública nunca devolve doc gm_only
    const gmProbe = searchVectorMemory('Verdade do Autor', { forGm: false, topK: 10 });
    if (gmProbe.some(h => h.visibility === 'gm_only')) {
      issues.push('Consulta pública retornou documento gm_only!');
    }
    return {
      ok: issues.length === 0,
      docCount: _vecStore.docs.length,
      publicCount: pubDocs.length,
      gmOnlyCount: _vecStore.docs.length - pubDocs.length,
      vocabSize: Object.keys(_vecStore.df).length,
      issues
    };
  }

  // Sincronização incremental em tempo real via UVP_EVENT_BUS
  if (window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.on === 'function') {
    // Só tipos do catálogo (UVP_EVENT_TYPES). Antes a lista tinha 5 nomes que ninguém emitia.
    const syncEvents = [
      'SCENE_ADVANCED', 'ISLAND_CHANGED', 'CREW_RECRUITED', 'NPC_DIED',
      'ISLAND_DESTROYED', 'PROCEDURAL_ENTITY_CREATED', 'SECRET_CLUE_FOUND',
      'VOYAGE_DEPARTED', 'VOYAGE_ARRIVED', 'WORLD_DAYS_ADVANCED', 'CRAFT_RECIPE_DONE', 'PORT_TRADE_EXECUTED',
      'WORLD_EVENT_FIRED'
    ];
    syncEvents.forEach(evName => {
      window.UVP_EVENT_BUS.on(evName, (ev) => {
        _vecStore.dirty = true;
        _vecStore.lastSyncReason = evName;
        const p = (ev && ev.payload) || {};
        if (evName === 'PROCEDURAL_ENTITY_CREATED' && p.id) {
          upsertVectorDocument({
            id: 'proc:' + p.id,
            domain: 'procedural',
            kind: 'Procedural (' + (p.kind || 'entidade') + ')',
            layer: 'curta',
            visibility: 'public',
            locationId: p.islandCode || '',
            importance: 4,
            title: p.name || p.title || p.id,
            text: [p.kind, p.name, p.title, p.islandCode, p.mode].filter(Boolean).join(' ')
          });
        } else if (evName === 'NPC_DIED' && p.npcId) {
          upsertVectorDocument({
            id: 'death:' + p.npcId,
            domain: 'causality',
            kind: 'Óbito Causal',
            layer: 'longa',
            visibility: 'public',
            locationId: p.locId || '',
            importance: 5,
            title: 'Morte irreversível de ' + p.npcId,
            text: p.npcId + ' morreu em ' + (p.locId || 'mar') + ' morto falecido óbito irreversível'
          });
        } else if (evName === 'WORLD_EVENT_FIRED' && p.evtId) {
          // Evento do mundo vira lembrança pública (a memória vetorial alimenta a narração).
          const db = window.UVP_EXPANSAO_COLOSSAL && window.UVP_EXPANSAO_COLOSSAL.db;
          const evt = db && Array.isArray(db.events) ? db.events.find(e => e && e.id === p.evtId) : null;
          upsertVectorDocument({
            id: 'worldevt:' + p.evtId + ':' + (p.day || 0),
            domain: 'world',
            kind: 'Evento do mundo',
            layer: 'media',
            visibility: 'public',
            locationId: p.locRef || '',
            importance: p.offScreen ? 3 : 4,
            title: evt && evt.title ? evt.title : p.evtId,
            text: [evt && evt.title, evt && evt.consequences, p.locRef, p.offScreen ? 'longe do capitão' : 'perto do capitão'].filter(Boolean).join(' ')
          });
        }
      }, { engine: 'UVP_VECTOR_MEMORY' });
    });
  }

  window.UVP_VECTOR_MEMORY = Object.freeze({
    version: '7.0.0',
    rebuildIndex: rebuildVectorIndex,
    upsertDocument: upsertVectorDocument,
    search: searchVectorMemory,
    retrieveContextForScene,
    getStats: getVectorMemoryStats,
    auditIntegrity: auditVectorMemoryIntegrity,
  });

  // ---------------------------------------------------------------------------
  // 5. PAINEL DE AUDITORIA CAUSAL & SAÚDE NA MESA DO MESTRE
})();

// =============================================================================
// CÓDEX ÚNICO (docs/lore/codex → public/js/00-codex-dados.js e public/js/codex/textos.js)
// Toda a lore do jogo num lugar só: ilhas, personagens, itens, poderes, culturas,
// bestiário, mistérios, facções, tripulações e mundo. Os catálogos do jogo (01, 02
// e 09) já leem as coleções deste arquivo; aqui fica a busca por texto, a lista da
// tela do códex e os trechos do narrador. O texto de mestre ([mestre], segredos e
// verdades do autor) nunca chega ao jogador nem ao narrador público.
// =============================================================================
(function () {
  'use strict';
  const STOP = new Set(['que', 'com', 'para', 'por', 'uma', 'dos', 'das', 'nos', 'nas', 'mas', 'sem', 'seu', 'sua', 'ele', 'ela', 'est', 'mais', 'como', 'quem', 'onde', 'tem', 'pelo', 'pela', 'num', 'numa', 'ser', 'foi', 'sao', 'nao', 'ate', 'entre', 'sobre', 'cada', 'este', 'esta', 'isso', 'jogo', 'fonte']);
  /** Campos que são do mestre (mesma regra de scripts/codex/formato.mjs). */
  const CAMPOS_MESTRE = new Set(['authorTruth', 'hiddenTension', 'secretNote', 'secretHook', 'trueVersion', 'secret']);
  const MESTRE_EXTRA = { MYSTERIES_SEED_18: ['confirmedLore'], OATHS_SEED_12: ['confirmedLore'], LEGENDS_MYTHS_30: ['confirmedLore'] };
  const COLECAO_MESTRE = new Set(['SECRETS_SEED_20', 'CULTURE_MILESTONES', 'CULTURE_EVENTS', 'POWER_PACTS']);
  const PROSA_MIN = 40;
  const store = { entradas: null, porId: new Map(), df: null, avgLen: 1, erro: '' };
  /** O que a enciclopédia lê: o índice e também o texto que cada ficha do catálogo recebe depois da abertura. */
  const PACOTES = ['textos', 'mundo', 'jutsus', 'lore'];

  function dados() { return (typeof window !== 'undefined' && window.UVP_CODEX_DADOS) || null; }
  /** A leitura da enciclopédia (public/js/codex/textos.js), se tudo o que ela usa já chegou, na mesma versão do códex. */
  function textos() {
    return PACOTES.every(UVP_PACOTES.juntar) ? window.UVP_CODEX_TEXTOS : null;
  }

  /**
   * Baixa a leitura da enciclopédia, uma vez só. O arquivo pesa mais que o resto do jogo e quase ninguém o abre
   * no primeiro minuto: por isso ele não entra na abertura.
   * @returns {Promise<boolean>} true quando a enciclopédia está pronta para ler
   */
  function carregar() {
    return UVP_PACOTES.pedir(...PACOTES).then(ok => {
      store.erro = ok ? '' : 'falhou';
      return ok;
    });
  }
  function norm(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function tokens(s) { return norm(s).split(/[^a-z0-9]+/).filter(t => t.length > 2 && !STOP.has(t)); }
  function plain(s) { return String(s || '').replace(/\*\*/g, '').replace(/`/g, '').replace(/\s*\n\s*/g, ' ').trim(); }

  /** Frases públicas de um objeto do catálogo: o texto longo de cada campo, sem os campos de mestre. */
  function prosaPublica(obj, col) {
    if (COLECAO_MESTRE.has(col)) return [];
    const extra = new Set(MESTRE_EXTRA[col] || []);
    const out = [];
    const walk = (v, chave, topo) => {
      if (typeof v === 'string') { if (v.length >= PROSA_MIN) out.push(v); return; }
      if (Array.isArray(v)) { v.forEach(x => walk(x, chave, topo)); return; }
      if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v)) {
          const t = topo === null ? k : topo;
          if (CAMPOS_MESTRE.has(k) || extra.has(t) || /segredo|secret/i.test(k)) continue;
          walk(x, k, t);
        }
      }
    };
    walk(obj, '', null);
    return out;
  }

  function indexar(e) {
    const t = tokens(e.nome + ' ' + e.nome + ' ' + e.texto + ' ' + (e.cultura || '') + ' ' + (e.mar || '') + ' ' + e.cat);
    const tf = Object.create(null);
    for (const k of t) tf[k] = (tf[k] || 0) + 1;
    e._tf = tf;
    e._len = t.length || 1;
  }

  /** Monta as entradas (uma vez): objetos dos catálogos, textos do códex e a lore livre de cada ID. */
  function montar() {
    if (store.entradas) return store.entradas;
    const D = dados();
    const T = textos();
    if (!T) return [];
    store.entradas = [];
    try {
      for (const [id, nome, cat, arq, cultura, mar, rank, col, ord] of T.entradas) {
        if (store.porId.has(id)) continue;
        const obj = D.colecoes[col] ? D.colecoes[col][ord] : null;
        const partes = prosaPublica(obj, col);
        if (D.lore && D.lore[id]) partes.push(D.lore[id]);
        const e = { id, nome, cat, arq, cultura: cultura || '', mar: mar || '', rank: rank || '', col, ord, texto: partes.join('\n'), mestre: T.loreMestre[id] || '' };
        indexar(e);
        store.entradas.push(e);
        store.porId.set(id, e);
      }
      for (const t of T.textos) {
        if (!t || !t.id || store.porId.has(t.id)) continue;
        const e = { id: t.id, nome: t.nome, cat: t.cat, arq: t.arq, cultura: t.cultura || '', mar: t.mar || '', rank: t.rank || '', texto: t.mestre ? '' : String(t.texto || ''), mestre: t.mestre ? String(t.texto || '') : '', nota: !!t.nota };
        if (!e.texto && !e.mestre) continue;
        indexar(e);
        store.entradas.push(e);
        store.porId.set(e.id, e);
      }
    } catch (err) { store.erro = String(err && err.message || err); }
    store.df = null;
    return store.entradas;
  }

  function contextoDaCena(s) {
    const st = s || (typeof state !== 'undefined' ? state : null) || {};
    const isl = st.currentIsland || {};
    return {
      cultura: isl.culture || '',
      mar: isl.sea || (st.meta && st.meta.startingSea) || 'Mar do Leste',
      local: isl.name || (st.meta && st.meta.location) || ''
    };
  }

  function prepararDf() {
    if (store.df) return;
    const df = Object.create(null);
    let soma = 0;
    for (const e of store.entradas) { soma += e._len; for (const k in e._tf) df[k] = (df[k] || 0) + 1; }
    store.df = df;
    store.avgLen = store.entradas.length ? soma / store.entradas.length : 1;
  }

  /**
   * Busca em todo o códex (BM25). opções: { cats, cultura, mar, topK, mestre }.
   * Sem mestre: true, o texto de mestre nunca sai daqui.
   */
  function buscar(q, opcoes) {
    const o = opcoes || {};
    const qt = [...new Set(tokens(q))];
    if (!qt.length || !montar().length) return [];
    prepararDf();
    const N = store.entradas.length;
    const k1 = 1.3; const b = 0.72;
    const out = [];
    for (const e of store.entradas) {
      if (o.cats && !o.cats.includes(e.cat)) continue;
      if (!e.texto && !o.mestre) continue;
      let sc = 0;
      for (const k of qt) {
        const tf = e._tf[k];
        if (!tf) continue;
        const idf = Math.log(1 + (N - store.df[k] + 0.5) / (store.df[k] + 0.5));
        sc += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (e._len / store.avgLen))));
      }
      if (sc <= 0) continue;
      if (o.cultura && e.cultura === o.cultura) sc *= 1.25;
      if (o.mar && e.mar === o.mar) sc *= 1.2;
      if (e.nota) sc *= 0.8;
      out.push({ e, sc });
    }
    out.sort((a, c) => c.sc - a.sc);
    return out.slice(0, Number(o.topK || 8)).map(({ e, sc }) => {
      const r = { id: e.id, nome: e.nome, cat: e.cat, cultura: e.cultura, mar: e.mar, rank: e.rank, texto: e.texto, score: Number(sc.toFixed(3)) };
      if (o.mestre && e.mestre) r.mestre = e.mestre;
      return r;
    });
  }

  /** Trechos curtos (até 600 caracteres) para o narrador, ligados à cena atual. Nunca traz texto de mestre. */
  function trechosParaCena(s, topK) {
    const st = s || (typeof state !== 'undefined' ? state : null) || {};
    const ctx = contextoDaCena(st);
    const quest = (st.quests || []).find(x => x && x.status === 'ativa');
    const npcs = (st.npcs || []).slice(0, 4).map(n => n && n.name).filter(Boolean).join(' ');
    const scene = st.currentScene ? [st.currentScene.title, st.currentScene.premise].filter(Boolean).join(' ') : '';
    const q = [ctx.local, ctx.mar, ctx.cultura, quest ? quest.title : '', npcs, scene].filter(Boolean).join(' ');
    return buscar(q, { cultura: ctx.cultura, mar: ctx.mar, topK: Number(topK || 4) })
      .map(h => (h.nome + ': ' + plain(h.texto)).slice(0, 600))
      .filter(t => t.length > 20);
  }

  /** Lista para a tela do códex: { cat, texto, cultura, mar, pagina, porPagina }. */
  function listar(opcoes) {
    const o = opcoes || {};
    const porPagina = Number(o.porPagina || 30);
    const todas = montar();
    let base;
    if (o.texto && o.texto.trim()) {
      base = buscar(o.texto, { cats: o.cat && o.cat !== 'todas' ? [o.cat] : null, cultura: o.cultura, mar: o.mar, topK: 400 })
        .map(h => store.porId.get(h.id));
    } else {
      base = todas.filter(e => e.texto && (!o.cat || o.cat === 'todas' || e.cat === o.cat) && (!o.cultura || e.cultura === o.cultura) && (!o.mar || !e.mar || e.mar === o.mar));
    }
    const total = base.length;
    const pagina = Math.max(1, Number(o.pagina || 1));
    const itens = base.slice((pagina - 1) * porPagina, pagina * porPagina)
      .map(e => ({ id: e.id, nome: e.nome, cat: e.cat, cultura: e.cultura, mar: e.mar, rank: e.rank, texto: e.texto }));
    return { total, pagina, paginas: Math.max(1, Math.ceil(total / porPagina)), itens };
  }

  /** Uma entrada pelo ID, com o objeto do catálogo em dados (sem texto de mestre). */
  function obter(id) {
    montar();
    const e = store.porId.get(id);
    if (!e) return null;
    const D = dados();
    const obj = e.col && D && D.colecoes[e.col] ? D.colecoes[e.col][e.ord] : null;
    return { id: e.id, nome: e.nome, cat: e.cat, cultura: e.cultura, mar: e.mar, rank: e.rank, colecao: e.col || '', dados: obj || {}, texto: e.texto };
  }

  /** Lore livre (vozes, atlas, história) escrita no códex para um ID; vazio se não houver. Pessoa comum: PESSOA-… no jogo, pessoa-… no códex. */
  function loreDe(id) {
    const D = dados();
    return (D && D.lore && id != null && (D.lore[String(id)] || D.lore[String(id).toLowerCase()])) || '';
  }

  function estado() {
    const lista = montar();
    const categorias = {};
    for (const e of lista) if (e.texto) categorias[e.cat] = (categorias[e.cat] || 0) + 1;
    const D = dados();
    return {
      disponivel: !!textos(),
      carregando: PACOTES.some(UVP_PACOTES.pedindo),
      versao: D ? D.versao : 0,
      hash: D ? D.hash : '',
      total: Object.values(categorias).reduce((a, n) => a + n, 0),
      colecoes: D ? Object.keys(D.colecoes).length : 0,
      categorias,
      entradasCarregadas: lista.length,
      erro: store.erro
    };
  }

  /** Para testes e ferramentas: acrescenta entradas no formato { id, nome, cat, texto, cultura, mar }. */
  function carregarDados(_indice, listas) {
    if (!montar().length) return 0;
    for (const l of [].concat(listas || [])) for (const t of (Array.isArray(l) ? l : [])) {
      if (!t || !t.id || store.porId.has(t.id)) continue;
      const e = { id: t.id, nome: t.nome || t.id, cat: t.cat || 'mundo', cultura: t.cultura || '', mar: t.mar || '', rank: t.rank || '', texto: String(t.texto || ''), mestre: String(t.mestre || '') };
      indexar(e);
      store.entradas.push(e);
      store.porId.set(e.id, e);
    }
    store.df = null;
    return store.entradas.length;
  }

  window.UVP_CODEX_UNICO = Object.freeze({
    version: '2.0.0',
    carregar, buscar, trechosParaCena, listar, obter, loreDe, estado, carregarDados
  });
})();
