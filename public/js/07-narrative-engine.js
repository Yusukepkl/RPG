// === UVP MODULE 07: MOTOR NARRATIVO LITERÁRIO v5.0.0 & FLUXO DE CENA ===
function getCurrentIslandInfo() {
  const loc = (state.meta.location || '').trim();
  if (!loc) return null;
  const fromCatalog = ALL_ISLANDS.find(i => i.name.toLowerCase() === loc.toLowerCase() || i.code.toLowerCase() === loc.toLowerCase());
  if (fromCatalog) return fromCatalog;
  const fromVisited = state.visitedIslands.find(v => v.name.toLowerCase() === loc.toLowerCase());
  return {
    code: 'LOCAL',
    name: loc,
    sea: (fromVisited && fromVisited.sea) || state.meta.startingSea || 'Mar do Leste',
    culture: (fromVisited && fromVisited.culture) || 'Corsários',
    danger: (fromVisited && fromVisited.danger) || 1,
    stance: (fromVisited && fromVisited.stance) || 'neutra'
  };
}

/**
 * Chegada a uma ilha do atlas (o mapa é um só). Valida a regra e a destruição, grava o dono do
 * local (state.islandCode, UVP_SLICES) e registra visita, causa e evento numa transação.
 * Viajar de verdade é UVP_VOYAGE_ENGINE.startVoyage; isto é o passo de chegada.
 * @param {object|string} islandRef ilha do atlas, código (EB-001), local (LOC-001) ou nome
 * @returns {{ok:boolean, island?:object, msg?:string, blockedByCausality?:boolean}}
 */
function setCurrentIsland(islandRef) {
  const atlasHit = window.UVP_SLICES ? window.UVP_SLICES.findIsland(islandRef) : null;
  if (!atlasHit) return { ok: false, msg: 'Ilha fora do atlas.' };
  const islandObj = atlasHit;
  const locRef = islandObj.locId || islandObj.code || islandObj.name;
  if (window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.validateAction === 'function') {
    const gate = window.UVP_RULES_AUTHORITY.validateAction('Viajar para ' + (islandObj.name || locRef), {
      locationId: locRef,
      islandCode: islandObj.code || islandObj.locId || ''
    });
    if (gate && gate.allowed === false) {
      if (typeof showToast === 'function') showToast(gate.reason || 'Destino interditado.', 'err');
      return { ok: false, blockedByCausality: gate.blockedByRule === 'CAUSALITY-LOC-DESTROYED', msg: gate.reason };
    }
  }
  if (window.UVP_WORLD_SYNC && window.UVP_WORLD_SYNC.isLocationDestroyed(islandObj)) {
    const msg = `Destino interditado: ${islandObj.name || locRef} foi destruída.`;
    if (typeof showToast === 'function') showToast(msg, 'err');
    return { ok: false, blockedByCausality: true, msg };
  }
  const applyIsland = (tx) => {
    state.islandCode = islandObj.code;
    recordIslandArrival(islandObj);
    if (!state.visitedIslands.some(v => v.name.toLowerCase() === islandObj.name.toLowerCase())) {
      state.visitedIslands.unshift({ code: islandObj.code, name: islandObj.name, sea: islandObj.sea, culture: islandObj.culture, danger: islandObj.danger, stance: islandObj.stance, note: `Visitada no Dia ${state.worldDay}.` });
    }
    state.meta.objective = `Explorar ${islandObj.name} (${islandObj.culture}) com risco ${islandObj.danger}/10.`;
    addLedger('ILHA', `Local atual alterado para ${islandObj.name} (${islandObj.sea} · ${islandObj.culture}).`);
    if (window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
      window.UVP_CAUSALITY_ENGINE.recordCause({
        type: 'ISLAND_CHANGED',
        label: `Deslocamento para ${islandObj.name} (${islandObj.sea})`,
        worldDay: state.worldDay || 1,
        entities: [islandObj.locId || islandObj.code || islandObj.name],
        engines: ['UVP_NARRATOR', 'UVP_VOYAGE_ENGINE', 'UVP_WORLD_SYNC']
      });
    }
    if (tx) {
      tx.queueEvent('ISLAND_CHANGED', { code: islandObj.code, locId: islandObj.locId || null, name: islandObj.name, sea: islandObj.sea }, { sourceEngine: 'UVP_NARRATOR' });
    } else if (typeof saveState === 'function') {
      saveState();
    }
    return { ok: true, island: state.currentIsland };
  };

  let out;
  if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
    const txRes = window.UVP_TRANSACTION_ENGINE.run({
      name: 'Mudança de ilha (' + islandObj.name + ')',
      engines: ['UVP_NARRATOR', 'UVP_VOYAGE_ENGINE', 'UVP_WORLD_SYNC'],
      resources: ['player:location'],
      execute: applyIsland
    });
    if (!txRes.ok) {
      if (typeof showToast === 'function') showToast('Falha ao mudar de ilha: ' + (txRes.error || 'transação revertida'), 'err');
      return { ok: false, error: txRes.error };
    }
    out = txRes.result || { ok: true, island: state.currentIsland };
  } else {
    out = applyIsland(null);
  }
  if (typeof updateHeader === 'function') updateHeader();
  if (typeof renderAll === 'function') renderAll();
  if (typeof showToast === 'function') showToast(`Ilha atual: ${islandObj.name} (${islandObj.sea})`, 'ok');
  return out;
}

const HERO_BANNER_URI = "data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%201280%20420%22%20preserveAspectRatio%3D%22xMidYMid%20slice%22%3E%0A%20%20%3Cdefs%3E%0A%20%20%20%20%3ClinearGradient%20id%3D%22sky%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23050812%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%2242%25%22%20stop-color%3D%22%230f1d33%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%2272%25%22%20stop-color%3D%22%233a2926%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%2290%25%22%20stop-color%3D%22%23b4692c%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23e59e41%22%2F%3E%0A%20%20%20%20%3C%2FlinearGradient%3E%0A%20%20%20%20%3CradialGradient%20id%3D%22sun%22%20cx%3D%2268%25%22%20cy%3D%2268%25%22%20r%3D%2228%25%22%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23fff0b8%22%20stop-opacity%3D%220.95%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%2230%25%22%20stop-color%3D%22%23f59e0b%22%20stop-opacity%3D%220.55%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23b45309%22%20stop-opacity%3D%220%22%2F%3E%0A%20%20%20%20%3C%2FradialGradient%3E%0A%20%20%20%20%3ClinearGradient%20id%3D%22sea%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%220%22%20y2%3D%221%22%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%231e293b%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%2230%25%22%20stop-color%3D%22%230c1a2e%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23040810%22%2F%3E%0A%20%20%20%20%3C%2FlinearGradient%3E%0A%20%20%20%20%3ClinearGradient%20id%3D%22shimmer%22%20x1%3D%220%22%20y1%3D%220%22%20x2%3D%221%22%20y2%3D%220%22%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%220%25%22%20stop-color%3D%22%23f59e0b%22%20stop-opacity%3D%220%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%2250%25%22%20stop-color%3D%22%23fbbf24%22%20stop-opacity%3D%220.45%22%2F%3E%0A%20%20%20%20%20%20%3Cstop%20offset%3D%22100%25%22%20stop-color%3D%22%23f59e0b%22%20stop-opacity%3D%220%22%2F%3E%0A%20%20%20%20%3C%2FlinearGradient%3E%0A%20%20%3C%2Fdefs%3E%0A%20%20%3Crect%20width%3D%221280%22%20height%3D%22305%22%20fill%3D%22url(%23sky)%22%2F%3E%0A%20%20%3Ccircle%20cx%3D%22870%22%20cy%3D%22285%22%20r%3D%22210%22%20fill%3D%22url(%23sun)%22%2F%3E%0A%20%20%3Cg%20fill%3D%22%23f8fafc%22%20opacity%3D%220.55%22%3E%0A%20%20%20%20%3Ccircle%20cx%3D%22110%22%20cy%3D%2248%22%20r%3D%221.4%22%2F%3E%3Ccircle%20cx%3D%22240%22%20cy%3D%2282%22%20r%3D%221.1%22%2F%3E%3Ccircle%20cx%3D%22380%22%20cy%3D%2236%22%20r%3D%221.5%22%2F%3E%0A%20%20%20%20%3Ccircle%20cx%3D%22520%22%20cy%3D%2270%22%20r%3D%221%22%2F%3E%3Ccircle%20cx%3D%22640%22%20cy%3D%2232%22%20r%3D%221.3%22%2F%3E%3Ccircle%20cx%3D%22790%22%20cy%3D%2264%22%20r%3D%221.2%22%2F%3E%0A%20%20%20%20%3Ccircle%20cx%3D%22960%22%20cy%3D%2240%22%20r%3D%221.6%22%2F%3E%3Ccircle%20cx%3D%221140%22%20cy%3D%2274%22%20r%3D%221.2%22%2F%3E%3Ccircle%20cx%3D%221210%22%20cy%3D%2238%22%20r%3D%221%22%2F%3E%0A%20%20%3C%2Fg%3E%0A%20%20%3Cpath%20d%3D%22M0%20245%20Q120%20205%20260%20232%20T540%20220%20T820%20236%20T1100%20218%20L1280%20238%20L1280%20305%20L0%20305Z%22%20fill%3D%22%230d1726%22%20opacity%3D%220.65%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M0%20272%20Q90%20238%20190%20264%20L265%20256%20Q310%20210%20340%20268%20L510%20276%20Q620%20260%20720%20282%20L1000%20272%20Q1120%20228%201190%20264%20L1280%20272%20L1280%20305%20L0%20305Z%22%20fill%3D%22%23070d18%22%2F%3E%0A%20%20%3Crect%20y%3D%22290%22%20width%3D%221280%22%20height%3D%22130%22%20fill%3D%22url(%23sea)%22%2F%3E%0A%20%20%3Cellipse%20cx%3D%22870%22%20cy%3D%22306%22%20rx%3D%22190%22%20ry%3D%2211%22%20fill%3D%22url(%23shimmer)%22%2F%3E%0A%20%20%3Cellipse%20cx%3D%22870%22%20cy%3D%22326%22%20rx%3D%22135%22%20ry%3D%227%22%20fill%3D%22url(%23shimmer)%22%20opacity%3D%220.7%22%2F%3E%0A%20%20%3Cellipse%20cx%3D%22870%22%20cy%3D%22350%22%20rx%3D%2285%22%20ry%3D%225%22%20fill%3D%22url(%23shimmer)%22%20opacity%3D%220.45%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M0%20330%20Q180%20315%20360%20332%20T720%20328%20T1080%20335%20T1280%20324%20L1280%20420%20L0%20420Z%22%20fill%3D%22%2306101f%22%20opacity%3D%220.8%22%2F%3E%0A%20%20%3Cpath%20d%3D%22M0%20368%20Q210%20352%20420%20370%20T840%20365%20T1280%20372%20L1280%20420%20L0%20420Z%22%20fill%3D%22%2303070e%22%2F%3E%0A%20%20%3Cg%20transform%3D%22translate(230%2C220)%22%20fill%3D%22%23050912%22%3E%0A%20%20%20%20%3Cpath%20d%3D%22M0%2068%20L138%2068%20L120%2088%20L22%2088%20Z%22%2F%3E%0A%20%20%20%20%3Cpath%20d%3D%22M120%2068%20L152%2054%20L132%2076%20Z%22%2F%3E%0A%20%20%20%20%3Crect%20x%3D%2264%22%20y%3D%226%22%20width%3D%224%22%20height%3D%2264%22%2F%3E%0A%20%20%20%20%3Cpath%20d%3D%22M68%2012%20Q108%2032%2068%2058%20Z%22%20fill%3D%22%23182235%22%20opacity%3D%220.9%22%2F%3E%0A%20%20%20%20%3Cpath%20d%3D%22M64%2016%20Q26%2036%2064%2056%20Z%22%20fill%3D%22%23121b2b%22%20opacity%3D%220.9%22%2F%3E%0A%20%20%20%20%3Cpath%20d%3D%22M64%206%20Q82%202%2092%208%20Q76%2013%2064%2011%20Z%22%20fill%3D%22%23f59e0b%22%20opacity%3D%220.85%22%2F%3E%0A%20%20%20%20%3Ccircle%20cx%3D%22122%22%20cy%3D%2264%22%20r%3D%223%22%20fill%3D%22%23fbbf24%22%2F%3E%0A%20%20%3C%2Fg%3E%0A%20%20%3Cg%20fill%3D%22none%22%20stroke%3D%22%231e293b%22%20stroke-width%3D%222%22%20opacity%3D%220.75%22%3E%0A%20%20%20%20%3Cpath%20d%3D%22M740%20165%20Q752%20154%20762%20164%20Q772%20154%20784%20165%22%2F%3E%0A%20%20%20%20%3Cpath%20d%3D%22M810%20142%20Q819%20134%20826%20141%20Q833%20134%20842%20142%22%2F%3E%0A%20%20%3C%2Fg%3E%0A%3C%2Fsvg%3E";

/** A cena atual tem o que a tela precisa para jogar? */
function hasPlayableScene() {
  const s = state.currentScene;
  return Boolean(s && Array.isArray(s.paragraphs) && Array.isArray(s.options));
}

/** Campanha começada com a cena perdida ou cortada (save velho): refaz a abertura com os dados do capitão. */
function restoreOpeningScene() {
  const cc = state.captainCanon || {};
  state.currentScene = buildOpeningScene1(state.meta.captainName || 'Capitão', cc.chosenArc1Fruit || '', cc.affinity || '', { age: cc.age, description: cc.description });
  window.UVP_NARRATOR_V3.enrichScene();
}

/**
 * O que a tripulação fez por conta própria numa cena, no formato do cartão da cena (só leitura do
 * UVP_CREW_ENGINE: ninguém age aqui, e custo e resultado são os que o motor cobrou).
 */
function crewActsForScene(sceneNumber) {
  return window.UVP_CREW_ENGINE.actsOfScene(sceneNumber).map(a => ({
    who: a.who, role: a.role, mark: a.mark, action: a.action, why: a.why, result: a.result, cost: a.cost, defies: a.defies, link: 'Tripulação/Navio'
  }));
}

/** A mesma coisa numa frase, para a voz do narrador ('' se ninguém agiu). */
function crewActionLine(sceneNumber) {
  const base = crewActsForScene(sceneNumber).map(a => a.who + ': ' + a.action).join(' ');
  if (base) return base;
  const side = Array.isArray(state && state.crew) && state.crew.length > 1 ? state.crew[(Math.abs(Number(sceneNumber) || 0) % (state.crew.length - 1)) + 1] : null;
  if (side && typeof window !== 'undefined' && window.UVP_LORE_MOTOR && typeof window.UVP_LORE_MOTOR.crewClassLines === 'function') {
    const lines = window.UVP_LORE_MOTOR.crewClassLines(side.classId || side.role || '', 'porto');
    if (Array.isArray(lines) && lines.length) {
      const picked = lines[Math.abs(Number(sceneNumber) || 0) % lines.length];
      const text = typeof picked === 'string' ? picked : (picked && (picked.text || picked.line)) || '';
      if (text) return `${side.name}: "${text}"`;
    }
  }
  return '';
}

/**
 * Cena 1 neutra: o capitão no cais da ilha inicial, sem bando, navio ou recruta pré-definidos.
 * As opções são caminhos abertos (ouvir o porto, procurar trabalho ou companhia, sentir o próprio poder);
 * quem entra na tripulação e o que acontece depois vem das escolhas e da narração.
 * @param {string} cap nome do capitão
 * @param {string} chosenFruit fruta escolhida ('Tipo — Nome') ou '' sem fruta
 * @param {string} chosenAffinity rótulo da afinidade (ex.: 'Haki')
 * @param {{age?: number, description?: string}} [profile] idade e descrição da criação
 */
function buildOpeningScene1(cap, chosenFruit, chosenAffinity, profile) {
  const startIsl = (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0]) ? ALL_ISLANDS[0] : { name: 'Enseada da Bruma Serena', sea: 'Mar do Leste', culture: 'Portuária', danger: 2, stance: 'Neutra' };
  const islName = startIsl.name || 'Enseada da Bruma Serena';
  const sea = startIsl.sea || 'Mar do Leste';
  const snap = (typeof collectFullContextSnapshot === 'function') ? collectFullContextSnapshot() : null;
  const pr = profile || {};
  const ageText = Number(pr.age) > 0 ? `${Number(pr.age)} anos` : '';
  const desc = String(pr.description || '').trim();
  const fruitName = String(chosenFruit || '').includes('—') ? String(chosenFruit).split('—').slice(1).join('—').trim() : String(chosenFruit || '').trim();
  const powerLine = fruitName
    ? `O poder de ${chosenAffinity || 'sua afinidade'} pulsa junto com algo novo no corpo: a ${fruitName}, que ainda responde de um jeito que ${cap} não domina.`
    : `O poder de ${chosenAffinity || 'sua afinidade'} ainda é mais instinto que técnica, mas já responde quando ${cap} precisa.`;
  return {
    id: 1,
    title: `O primeiro dia em ${islName}`,
    premise: `${cap}${ageText ? ` (${ageText})` : ''} está no cais de ${islName}, sem navio e sem bando. O porto segue a própria vida: mercadores, guardas e forasteiros, cada um com seus planos.`,
    readSnapshot: snap,
    paragraphs: [
      { speaker: 'Narrador', emotion: 'Atmosférico', text: `A maré da manhã bate nos esteios do cais de ${islName}. Cheiro de sal, peixe defumado e piche; a névoa baixa do ${sea} ainda não se desfez.${desc ? ` Entre estivadores e pescadores, ${cap} passa quase despercebido: ${desc}` : ` Ninguém ali conhece ${cap}.`}` },
      { speaker: cap, emotion: 'Decidido', text: `"Um navio, gente de confiança e o mar inteiro pela frente. Começa hoje."` },
      { speaker: 'Narrador', emotion: 'Tensão crescente', text: `Patrulhas da guarda costeira revistam barcos pequenos e as tavernas fervem de boatos. ${powerLine}` }
    ],
    autonomousActions: [
      { who: 'Cais de ' + islName, role: 'Mundo Vivo', action: 'Estivadores apressam o descarregamento com medo de apreensões da guarda costeira.', cost: 'Vigilância redobrada nas tavernas.', link: 'Mundo Vivo' },
      { who: 'Guarnição Costeira', role: 'Facção', action: 'Dois guardas inspecionam saveiros atrás de armas sem registro e forasteiros sem salvo-conduto.', cost: 'Risco de abordagem caso haja tumulto.', link: 'Mundo Vivo' }
    ],
    options: [
      {
        id: 'opt-ouvir-porto',
        label: 'Ouvir o porto na taverna: boatos, trabalhos e quem está procurando tripulação',
        rumo: 'Investigação',
        prioridade: 'Informação',
        risco: 'Ouvidos atentos da guarda',
        preco: 'Alguns trocados de bebida',
        outcome: `${cap} senta num canto da taverna de ${islName} e filtra conversas de pescadores e marinheiros até achar uma pista que valha seguir.`,
        suppliesDelta: -1
      },
      {
        id: 'opt-procurar-companhia',
        label: 'Andar pelo cais atrás de gente capaz que esteja sem rumo',
        rumo: 'Encontro',
        prioridade: 'Possíveis aliados',
        risco: 'Nem todo mundo quer ser encontrado',
        preco: 'Tempo e paciência',
        outcome: `${cap} percorre docas, oficinas e becos de ${islName}, reparando em quem trabalha bem, quem briga bem e quem parece não ter para onde ir.`,
        suppliesDelta: -2,
        engineAction: { type: 'seek_companion' }
      },
      {
        id: 'opt-testar-poder',
        label: 'Subir ao promontório, treinar o próprio poder e mapear correntes e patrulhas',
        rumo: 'Treino e rota',
        prioridade: 'Conhecer o próprio limite',
        risco: 'Vento cortante e olhos curiosos',
        preco: 'A manhã e algum esforço',
        outcome: `${cap} sobe as escarpas de ${islName}, testa até onde o próprio poder vai e memoriza canais de saída e a posição das chalupas da guarda.`,
        suppliesDelta: -3
      }
    ]
  };
}

// === ILUSTRAÇÕES: O ASSUNTO, A SILHUETA E A ETIQUETA <img> ===
// Aqui só se desenha. Quem acha a imagem pronta do acervo é o módulo 14. Nada disso entra no save.

/** Assunto de cada imagem já pedida por uma tela, pela identidade. Vive só enquanto a página está aberta. */
const ILLUSTRATION_SUBJECTS = new Map();

const ILLUSTRATION_PALETTES = Object.freeze([
  ['#1e293b', '#f5b942', '#0b1220'], ['#1c1917', '#fb7185', '#0c0a09'], ['#0f172a', '#34d399', '#060a14'],
  ['#172554', '#f97316', '#0a1130'], ['#27272a', '#2dd4bf', '#0f0f11'], ['#1e1b4b', '#60a5fa', '#0d0b26']
]);

/** Marca da silhueta: a ferramenta de cada classe, a construção de cada tipo de ilha e a forma de cada peça. */
const ILLUSTRATION_MARKS = Object.freeze({
  criatura: '<path d="M12 50Q20 24 44 28Q58 30 60 42L72 32Q70 56 52 58Q30 62 12 50Z"/>',
  poder: '<path d="M40 12l7 19 20-4-13 15 13 15-20-4-7 19-7-19-20 4 13-15-13-15 20 4z"/>',
  bandeira: '<path d="M20 12h4v58h-4zM26 16Q40 10 50 17T68 16V44Q58 51 48 44T26 45Z"/>',
  navio: '<path d="M78 14h3v44h-3zM83 18Q106 26 104 48H83zM75 24Q58 32 58 48h17z"/>',
  cena: '<path d="M80 18a14 14 0 1 0 .1 0z"/>',
  capitao: '<path d="M20 26Q40 4 60 26Q40 19 20 26Z"/>',
  combatente: '<path d="M60 10l4 3-20 34-4-3zM54 26l11 7-2 3-11-7z"/>',
  artilheiro: '<circle cx="60" cy="58" r="9"/><path d="M64 49q3-7 9-6" fill="none" stroke-width="2.5"/>',
  navegador: '<circle cx="60" cy="58" r="10" fill="none" stroke-width="2.5"/><path d="M60 50l3 8-3 8-3-8z"/>',
  inventor: '<circle cx="34" cy="30" r="5" fill="none" stroke-width="2.5"/><circle cx="46" cy="30" r="5" fill="none" stroke-width="2.5"/>',
  carpinteiro: '<path d="M56 46h16v7H56zM62 53h4v20h-4z"/>',
  cozinheiro: '<path d="M28 21q-7-11 5-12 7-8 14 0 12 1 5 12z"/>',
  medico: '<path d="M56 50h7v7h7v7h-7v7h-7v-7h-7v-7h7z"/>',
  timoneiro: '<circle cx="60" cy="59" r="8" fill="none" stroke-width="2.5"/><path d="M60 46v26M47 59h26M51 50l18 18M69 50L51 68" stroke-width="2"/>',
  vigia: '<path d="M50 31l22-7 2 6-22 7z"/>',
  musico: '<path d="M58 48l12-3v18a4 4 0 1 1-3-4V51l-6 2v13a4 4 0 1 1-3-4z"/>',
  especialista: '<path d="M22 40Q20 13 40 12Q60 13 58 40L52 31Q40 22 28 31Z"/>',
  civil: '<path d="M27 27Q40 11 53 27L56 30H24Z"/>',
  marinha: '<path d="M92 54V22h5v-5h5v5h6v-5h5v5h6v-5h5v5h5v32z"/>',
  sem_lei: '<path d="M106 54V12h3v42zM109 13h22l-6 7 6 7h-22z"/>',
  ilha: '<path d="M86 54V40l9-8 9 8v14zM108 54V36l10-9 10 9v18z"/>',
  arma: '<path d="M58 14l8 8-32 32-8-8zM22 44l14 14-4 4-14-14zM20 60l6 6-6 4z"/>',
  defesa: '<path d="M40 14l22 8v16q0 20-22 30-22-10-22-30V22z"/>',
  acessorio: '<circle cx="40" cy="46" r="16" fill="none" stroke-width="6"/><path d="M32 22h16l-8 11z"/>',
  consumivel: '<path d="M35 14h10v12q13 6 13 22 0 18-18 18T22 48q0-16 13-22z"/>',
  fruta: '<path d="M40 28q20-9 22 12 0 24-22 26-22-2-22-26 2-21 22-12z"/><path d="M40 28q0-12 10-14" fill="none" stroke-width="4"/>',
  item: '<path d="M18 30h44v32H18zM18 30l6-10h32l6 10z"/>'
});

function illustrationHash(text) {
  let h = 5381;
  for (const ch of String(text)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0;
  return h.toString(36);
}

/** Nome sem o que está entre parênteses: "Casaco (feitura de mestre)" usa a imagem do casaco. */
function illustrationPlainName(name) {
  return String(name || '').replace(/\s*\([^)]*\)/g, '').trim();
}

function illustrationSlug(name) {
  return illustrationPlainName(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** Tipos descritos só por um texto público do jogo: {name, look, sea}. */
const ILLUSTRATION_TOLD = Object.freeze(['criatura', 'poder', 'navio', 'bandeira', 'cena']);
/** Tipos de imagem deitada (16:9); o resto é quadrado. */
const ILLUSTRATION_WIDE = Object.freeze(['ilha', 'navio', 'cena']);

/** Raça e corpo do capitão para quem escreve a cena; '' quando ele é humano comum. */
function captainLookForProse(s) {
  const race = raceById(s && s.captainCanon && s.captainCanon.race);
  return race.id === RACES[0].id ? '' : `${race.name}: ${race.look}`;
}

/**
 * Quem ou o que vai na imagem, com o que o jogo sabe agora.
 * `rumor`: o capitão ainda não viu; fica a silhueta mesmo que o acervo tenha o rosto.
 * @param {'pessoa'|'ilha'|'item'|'criatura'|'poder'|'navio'|'bandeira'|'cena'} kind
 * @param {object} data registro do jogo, ou só {name, role}; nos tipos de ILLUSTRATION_TOLD, {name, look, sea}
 * @returns {{kind: string, key: string, name: string, data: object, mark: string, rumor: boolean}}
 */
function illustrationSubject(kind, data) {
  const d = data || {};
  const name = String(d.name || d.item || '').trim();
  if (ILLUSTRATION_TOLD.includes(kind)) {
    // Cena, navio e lugar podem repetir o nome com outra história: o texto entra na identidade.
    const own = kind === 'cena' ? ':' + illustrationHash(d.look) : '';
    return { kind, key: `${kind}:${illustrationSlug(name).slice(0, 60)}-${illustrationHash(name)}${own}`, name, data: d, mark: kind, rumor: false };
  }
  if (kind === 'ilha') {
    const naval = /marinha/.test(String(d.islandType));
    return { kind, key: 'ilha:' + (d.code || illustrationSlug(name)), name, data: d, mark: naval ? 'marinha' : d.islandType === 'sem_lei' ? 'sem_lei' : 'ilha', rumor: false };
  }
  if (kind === 'item') {
    const mark = ILLUSTRATION_MARKS[d.slot] ? d.slot : / no mi\b|fruta/i.test(name) ? 'fruta' : 'item';
    return { kind, key: 'item:' + illustrationSlug(name), name: illustrationPlainName(name), data: d, mark, rumor: false };
  }
  const cc = state.captainCanon || {};
  if (state.started && name === (state.meta.captainName || 'Capitão')) {
    const race = captainRace();
    const human = race.id === RACES[0].id;
    const who = { name, age: cc.age, description: cc.description, classId: cc.classId, subclass: cc.subclass, isCaptain: true };
    return { kind, key: 'pessoa:capitao:' + illustrationHash([name, cc.age, cc.description, cc.classId].concat(human ? [] : race.id).join('|')), name, data: who, mark: ILLUSTRATION_MARKS[cc.classId] ? cc.classId : 'capitao', rumor: false };
  }
  const npc = (state.npcs || []).find(n => n && n.name === name) || null;
  const mate = (state.crew || []).find(c => c && c.name === name) || null;
  const bank = npcBankById(npc ? npc.bankId : d.id) || null;
  const who = Object.assign({}, d, bank, npc, mate, { name });
  // Gente das obras e originais têm um rosto só; gente gerada leva o próprio registro na identidade.
  const own = bank ? '' : ':' + illustrationHash(npc ? [npc.id, npc.culture, npc.gender].join('|') : mate ? String(mate.id || '') : String(d.role || ''));
  return {
    kind, key: 'pessoa:' + illustrationSlug(name) + own, name, data: who,
    mark: ILLUSTRATION_MARKS[who.classId] ? who.classId : 'civil',
    rumor: Boolean(npc && npc.status === 'rumor' && !mate)
  };
}

/** Desenho de quem não tem imagem, feito no aparelho: silhueta da classe, da ilha ou da peça. */
function illustrationPlaceholder(subject) {
  const [bg, ink, dark] = ILLUSTRATION_PALETTES[parseInt(illustrationHash(subject.key), 36) % ILLUSTRATION_PALETTES.length];
  const mark = `<g fill="${ink}" stroke="${ink}" stroke-width="0" stroke-linejoin="round">${ILLUSTRATION_MARKS[subject.mark]}</g>`;
  const svg = ILLUSTRATION_WIDE.includes(subject.kind)
    ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="${bg}"/><circle cx="38" cy="24" r="9" fill="${ink}" opacity=".35"/>${mark}<path d="M22 66Q48 24 72 44Q96 52 142 56L150 66Z" fill="${dark}"/><path d="M0 66h160v24H0z" fill="${dark}" opacity=".75"/><path d="M14 74h34M66 80h42M118 73h28" stroke="${ink}" stroke-width="2" opacity=".5"/></svg>`
    : subject.kind !== 'pessoa'
      ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${bg}"/><ellipse cx="40" cy="70" rx="26" ry="4" fill="${dark}"/>${mark}</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" fill="${bg}"/><circle cx="40" cy="40" r="34" fill="${ink}" opacity=".22"/><path d="M10 80Q11 52 40 51Q69 52 70 80Z" fill="${dark}"/><path d="M34 42h12v12H34z" fill="${dark}"/><ellipse cx="40" cy="32" rx="13" ry="15" fill="${dark}"/>${mark}</svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

/**
 * Etiqueta <img> de uma pessoa, ilha ou peça. Já sai com a imagem se ela estiver pronta.
 * @param {'pessoa'|'ilha'|'item'} kind
 * @param {object} data registro do jogo
 * @param {string} cls classes do Tailwind
 * @param {{alt?: string, placeholder?: string}} [opts] `alt` vazio quando o nome já está escrito ao lado
 */
function illustrationImg(kind, data, cls, opts) {
  const o = opts || {};
  const subject = illustrationSubject(kind, data);
  ILLUSTRATION_SUBJECTS.set(subject.key, subject);
  const ready = window.UVP_ILLUSTRATIONS ? window.UVP_ILLUSTRATIONS.readySrc(subject) : '';
  return `<img src="${ready || o.placeholder || illustrationPlaceholder(subject)}" alt="${esc(o.alt || '')}" data-ilu="${esc(subject.key)}" class="${cls}" decoding="async" loading="lazy">`;
}

/** A mesma imagem num botão que a abre grande; sem imagem, o botão fica desligado. `opts.wide` ocupa a linha. */
function illustrationButton(kind, data, cls, opts) {
  const subject = illustrationSubject(kind, data);
  const { key } = subject;
  const ready = window.UVP_ILLUSTRATIONS && window.UVP_ILLUSTRATIONS.readySrc(subject);
  return `<button type="button" data-ilu-abrir="${esc(key)}"${ready ? '' : ' disabled'} aria-label="Ver a imagem de ${esc((data && (data.name || data.item)) || 'pessoa')}" class="ilu-botao${ready ? ' ilu-pronta' : ''} ${opts && opts.wide ? 'block w-full' : 'block shrink-0'} ${(opts && opts.box) || ''} rounded-lg">${illustrationImg(kind, data, cls, opts)}</button>`;
}

/** Imagem pequena no canto de um cartão de códex, com o texto correndo ao lado. */
function illustrationThumb(kind, data) {
  const size = ILLUSTRATION_WIDE.includes(kind) ? 'w-24 h-14' : 'w-14 h-14';
  return illustrationButton(kind, data, size + ' rounded-lg border border-slate-700 object-cover', { box: 'float-left mr-2.5 mb-1' });
}

/**
 * Quem aparece na cena e que peça entrou no baú nela, para a faixa "Nesta cena" (só leitura).
 * Vale quem fala e quem o texto cita, se o capitão já conhece.
 * @returns {Array<{kind: 'pessoa'|'item', data: object}>} até 6
 */
function sceneIllustrationCast(scene) {
  const paras = (scene && scene.paragraphs) || [];
  const told = [scene && scene.title, scene && scene.premise, ...paras.map(p => p.speaker + ' ' + p.text)].join(' ');
  const notes = ((scene && scene.mechanicalNotes) || []).join(' ');
  const cap = state.meta.captainName || 'Capitão';
  const people = [...(state.npcs || []).filter(n => n && n.status !== 'rumor'), ...(state.crew || [])]
    .filter((p, i, all) => p && p.name && p.name !== cap && (told + ' ' + notes).includes(p.name) && all.findIndex(q => q.name === p.name) === i)
    .map(data => ({ kind: 'pessoa', data }));
  const bag = window.UVP_EQUIPMENT_ENGINE ? window.UVP_EQUIPMENT_ENGINE.listInventory() : [];
  const things = bag.map(b => b.item)
    .filter((it, i, all) => it && notes.includes(it.name) && all.findIndex(q => q && q.name === it.name) === i)
    .map(data => ({ kind: 'item', data }));
  return [...people, ...things].slice(0, 6);
}

/** Ainda cabe um parágrafo de ambiente nesta cena? (generateScene diz quantos sobraram; cena sem a conta aceita.) */
function ambientRoom(scene) { return scene.ambientLeft === undefined || scene.ambientLeft > 0; }
function addAmbient(scene, emotion, text) {
  scene.paragraphs.push({ speaker: 'Narrador', emotion, text });
  if (scene.ambientLeft !== undefined) scene.ambientLeft -= 1;
}

function buildNarrativeBubbleHtml(speaker, line, roleTag = '') {
  return `
    <div class="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-950/90 border border-slate-800/90">
      ${illustrationButton('pessoa', { name: speaker, role: roleTag }, 'w-10 h-10 rounded-lg border border-amber-400/35 object-cover')}
      <div class="min-w-0 space-y-0.5">
        <div class="flex items-center gap-1.5">
          <strong class="text-[11px] uppercase tracking-wider text-amber-200">${esc(speaker)}</strong>
          ${roleTag ? `<span class="text-[9px] text-slate-400">${esc(roleTag)}</span>` : ''}
        </div>
        <p class="text-xs text-slate-200 leading-relaxed">${esc(line)}</p>
      </div>
    </div>
  `;
}


// === UVP_NARRATIVE_ENGINE (MOTOR DE NARRATIVA LITERÁRIA & ESCOLHAS DRAMÁTICAS) ===
(function initUvpNarrativeEngine() {
  'use strict';
  if (typeof window === 'undefined') return;

  function sanitizeLiteraryText(t) {
    if (!t || typeof t !== 'string') return '';
    return t
      .replace(/#\d+/g, '')
      .replace(/Arco\s*1/gi, 'Origem no Leste')
      .replace(/Arco\s*2/gi, 'A Grande Rota')
      .replace(/canônico\s*(\(\d+\/\d+\))?/gi, 'da lenda')
      .replace(/vaga\s*#\d+/gi, 'posto de bordo')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  /**
   * Fala do capitão quando ainda não há ação escolhida (abertura). Curta, no tom do momento,
   * sem decidir nada pelo jogador (guia do narrador, seção 6.3). A IA, quando ligada, troca esta
   * fala pela ação escolhida dita em voz alta (captainLine).
   */
  /** A cela: imagens por quem prendeu, e o bando que não esqueceu. */
  const JAIL_LINES = {
    marinha: ['A cela dá para o pátio, e no pátio marcham desde cedo.', 'Uma goteira cai no mesmo lugar desde ontem. O balde já encheu.', 'O carcereiro lê o cartaz do lado de fora, olha para dentro e compara.', 'Botas no corredor. Passam direto.', 'A luz entra por uma fresta e anda um palmo até a janta.'],
    cacador: ['O porão cheira a peixe velho e corda molhada.', 'Lá em cima, alguém discute quanto vale o que está aqui embaixo.', 'A corrente alcança o balde, mas não alcança a porta.', 'Jogam cartas do outro lado da tábua, e alguém rouba no jogo.', 'O chão balança um pouco: o porão fica em cima da água.'],
    bando: ['Do lado de fora do muro, alguém assobia uma música que só o bando conhece.', 'Dentro do pão tinha um bilhete: aguenta.', 'Um vendedor de frutas passa três vezes na mesma rua, e anda igual a alguém do bando.'],
    perto: ['Hoje o assobio veio de mais perto, e veio de dois lados.', 'Uma pedrinha bate na grade. Depois outra. Alguém está contando a distância.', 'O vendedor de frutas parou de vender. Só olha o muro.']
  };
  const JAIL_VOICES = ['Já dormi em lugar pior.', 'Grade enferruja. Eu espero.', 'Quantos passos ele deu? Conta de novo.', 'Se é para ficar aqui, que tenha sopa.', 'Eles sabem onde eu tô. Eu também sei onde eles tão.'];
  const GRIEF_LINES = ['Alguém põe um prato a mais na mesa e só repara quando ninguém senta. Era o de {quem}.', 'O lugar de {quem} continua vazio, e todo mundo dá a volta por ele.', 'Alguém começa uma história com o nome de {quem} e não termina.', 'As coisas de {quem} estão numa caixa. Ninguém decidiu o que fazer com a caixa.', 'De noite, alguém canta baixo a música preferida de {quem}, e erra a letra.'];
  const CAP_VOICES = {
    combat: ["Ninguém corre. Olho no da frente.", "Pés firmes. Quem escorregar, levanta sozinho.", "Eles vieram. Então vamos.", "Conta os da frente. Eu conto os de trás.", "Deixa a porta livre. Alguém vai querer sair.", "Respira antes. Depois não vai dar tempo."],
    investigate: ["Ouvido aberto e boca fechada.", "Alguém aqui sabe mais do que diz.", "Devagar. O cais fala sozinho se a gente deixar.", "Paga a bebida e espera. Quem quer contar, conta.", "Repara em quem parou de falar quando a gente entrou.", "Uma pergunta por vez. E a mais importante por último."],
    nautical: ["Amarra tudo antes da próxima maré.", "Olho no casco e no céu.", "Vento bom não espera ninguém.", "Nó duplo. O mar testa o simples.", "Quem não tá remando, tá bombeando.", "Se ranger de novo, me chama. Mesmo dormindo.", "Come antes de cansar. Depois é tarde.", "Céu desse jeito não promete nada."],
    diplomatic: ["Eu falo primeiro. Vocês olham as mãos deles.", "Palavra dada vale aqui. Vamos ver a deles.", "Escuta antes de responder.", "Ninguém senta de costas pra porta.", "Se sorrirem demais, a conta vem depois.", "Oferece pouco e olha pra cara deles."],
    bold: ["Solta as amarras.", "Bora ver o que tem do outro lado.", "Se fosse fácil, já tinha alguém lá.", "Um passo de cada vez, mas pra frente.", "Alguém tem que ir primeiro.", "Dá pra voltar depois. Agora, não.", "Se alguém perguntar, a gente sempre esteve aqui.", "Gostei deste lugar. Isso costuma dar problema.", "Primeiro a gente olha. Depois a gente se mete.", "Anda. O dia não vai esperar a gente decidir."]
  };

  /** O que o capitão diz depende do que ele acabou de fazer; sem fala própria, vale o tom da cena (CAP_VOICES). */
  const CAP_BY_ACTION = {
    talk: ["Esse lugar é de alguém?", "Você parece que conhece isto aqui.", "Tem um minuto? Eu não mordo.", "Dia comprido?"],
    rest_respiro: ["Hoje ninguém é herói. Hoje a gente dorme.", "Botas fora. O problema de amanhã não sabe onde a gente tá.", "Quem acordar primeiro faz o café.", "Troca esse pano antes que eu veja.", "Senta. Isso também é ordem."],
    voyage_day: ["Mantém a proa. O resto é paciência.", "Mais um risco no mastro.", "Se o vento ajudar, a gente agradece. Se não ajudar, rema.", "Alguém conta uma história. Nova, de preferência.", "Água primeiro para quem tá no leme."],
    set_sail: ["Solta a corda. Já ficamos tempo demais.", "Quem esqueceu alguma coisa, esqueceu.", "Olha bem para esse cais. Talvez demore.", "Vela em cima. Agora é com o mar."],
    clue: ["Duas pessoas contaram a mesma mentira. Quem ensinou?", "Isso não combina com o que disseram ontem.", "Guarda esse nome. Ele vai voltar.", "Ninguém esconde o que não tem valor."],
    seek_companion: ["Não quero o mais forte. Quero quem fica.", "Repara em quem ajuda sem olhar em volta.", "Pergunta pelo ofício. O resto a gente descobre no mar."],
    recruit: ["Não prometo ouro. Prometo que ninguém fica para trás.", "Pensa bem. Depois do cais não tem ponte.", "A comida é ruim, e a companhia melhora."],
    provisions: ["Conta os barris de novo, na frente do vendedor.", "Limão também. Ninguém gosta, todo mundo precisa.", "Se a farinha mexer sozinha, devolve."],
    train_power: ["De novo.", "Errei de um jeito diferente. Já é alguma coisa.", "Dói no lugar certo. Mais uma."],
    visit_place: ["Vamos pela rua que ninguém recomenda.", "Devagar. Quero ver como vivem aqui.", "Se a gente se perder, pelo menos conhece a ilha."],
    explore_part: ["Lanterna baixa. Ninguém anda na frente de ninguém.", "Marca o caminho de volta antes de ir.", "Se fizer barulho e não for a gente, para."]
  };
  ['repair_ship', 'buy_nav_gear', 'buy_boat'].forEach(k => { CAP_BY_ACTION[k] = ["Pechincha com educação. A gente ainda precisa deste porto.", "Quanto custa de verdade?", "Pago o justo. O susto eu não pago.", "Testa antes. O mar não aceita troca."]; });

  /** O bando reage ao que acabou de acontecer ou ao que aperta agora (reactionOf). */
  const CREW_REACTIONS = {
    vitoria: ["Ganhar cansa quase igual a perder. Mas a janta é melhor.", "Viu a cara deles? Eu vou contar isso errado por anos.", "Acabou? Ótimo. Alguém pisou no meu pé e eu quero saber quem foi.", "Recolhe o que é nosso e vamos, antes que apareça o irmão mais velho."],
    derrota: ["A gente tá de pé. Hoje isso conta como vitória.", "Da próxima vez eu puxo você antes. Não me faz carregar de novo.", "Não fala nada. Come.", "Eu vi por onde ele abriu a guarda. Vi tarde, mas vi."],
    fome: ["Ou a gente compra comida, ou eu começo a olhar torto para as botas.", "Contei os biscoitos. Não gostei do número.", "Hoje a sopa é mais ideia do que sopa."],
    casco: ["Esse rangido não tava aí ontem.", "Tem água onde não devia ter. Pouca, por enquanto.", "Mais uma onda daquelas e a gente conhece o fundo."],
    clima: ["Tem gente comendo de costas uma para a outra. Você devia ver isso.", "Ninguém reclama mais. É isso que me preocupa.", "O pessoal tá quieto do jeito errado."],
    clue: ["Se for armadilha, pelo menos é uma armadilha interessante.", "Quem contou isso olhou para a porta duas vezes.", "Eu não gosto quando a história encaixa fácil demais."],
    rest_respiro: ["Dormi de verdade. Tinha esquecido como era.", "Quem roncou ontem devia pagar imposto.", "Se for para acordar cedo, que seja pelo cheiro de comida."],
    recruit: ["Mais uma boca. Tomara que traga duas mãos.", "Eu também cheguei sem saber onde guardar a mochila.", "Gostei. Não fala que eu gostei."],
    set_sail: ["Deixei uma dívida pequena naquele porto. Bem pequena.", "Terra é boa, mas não sai do lugar.", "Sempre dá um aperto na hora de soltar a corda. Depois passa."],
    train_power: ["Você faz isso parecer fácil, e depois cai sentado.", "Avisa antes, na próxima. Eu tava com a sopa na mão.", "Tá melhor que na semana passada. Não muito. Melhor."]
  };

  /** Gestos de quem conversa. {cap} = o capitão, {n} = a outra pessoa. */
  const TALK_GESTURES = {
    abre: ['{n} para o que está fazendo e chama com o queixo.', '{n} chega perto sem pressa, olha em volta e só então fala.', '{n} deixa {cap} passar, pensa melhor e vem atrás.', 'Alguém puxa a manga de {cap}. É {n}.', '{n} fala primeiro, como quem já vinha ensaiando.'],
    pergunta: ['{cap} se encosta no que tem por perto e não tem pressa.', '{cap} baixa a voz para caber só entre os dois.', '{cap} afasta uma caixa do caminho e olha nos olhos de {n}.', '{cap} espera um carregador passar antes de falar.', '{cap} puxa um caixote e senta.'],
    ajuda: ['{cap} já está dobrando a manga quando responde.', '{cap} larga a mochila no chão. A tarde muda de dono.', '{cap} pega a ponta mais pesada sem perguntar qual era.'],
    atrito: ['{cap} responde sem parar de andar.', '{cap} nem se vira direito.', 'A resposta sai mais dura do que a pergunta pedia.', '{cap} ri pelo nariz.'],
    bordo: ['{cap} abre espaço no banco, e {n} senta.', '{cap} passa a caneca antes de responder.', 'O barco range uma vez, e {cap} espera ele terminar.', '{cap} olha para {n} e guarda a carta no bolso.']
  };
  /** Depois destas ações a cena já é sobre outra pessoa: ninguém mais puxa conversa. */
  /** Rumos que servem em qualquer porto. Vão para o fim da lista quando há coisa do lugar para decidir. */
  const COMMON_CHOICES = ['Olhos no porto', 'Marinharia & Sobrevivência', 'Preparo & Sobrevivência', 'Exploração & Lendas', 'Aliança & Presença', 'Encontro'];
  const TALK_WAITS = ['crew_act', 'recruit', 'culture_act', 'culture_event', 'rare_meet', 'straw_hat', 'crew_funeral', 'set_sail', 'island_trouble'];
  const TALK_TONES = {
    nada: ['pergunta', 'Ouvir a resposta'], laco: ['pergunta', 'Ganhar a confiança'], pista: ['pergunta', 'Ouvir o que não se conta'], nome: ['pergunta', 'Saber de alguém'],
    ajuda: ['ajuda', 'Ajudar com as próprias mãos'], mao: ['ajuda', 'Ajudar no que essa pessoa quer'], atrito: ['atrito', 'Bater de frente'],
    animo: ['bordo', 'Cuidar do bando'], escuta: ['bordo', 'Ouvir o bando'], azeda: ['atrito', 'Cortar o assunto']
  };

  /** Nome e ofício de quem fala. */
  function talkSpeaker(talk) {
    const m = talk.crew ? state.crew.find(x => String(x.id) === String(talk.id)) : null;
    const who = m ? window.UVP_CREW_ENGINE.crewClassText(m) || m.role : sanitizeNarrativeOutput(window.UVP_NPC_ENGINE.presenceLabel(talk.id));
    return who ? `${talk.name} (${who})` : talk.name;
  }

  /** As respostas do capitão, com as palavras dele no botão. */
  function buildTalkOptions(talk, { cap, sceneNumber, fresh }) {
    return talk.replies.map(re => {
      const say = fresh(re.say, { always: true });
      const [gesture, aim] = TALK_TONES[re.fx];
      const c = re.cost;
      return {
        id: `opt-${sceneNumber}-fala-${re.id}`, label: `"${say}"`, rumo: `Conversa com ${talk.name}`, prioridade: aim,
        risco: c.ends ? `${talk.name} não esquece, e a conversa acaba aí` : c.hours ? 'Trabalho de verdade, na frente de todo mundo' : 'Nenhum além do que for dito',
        preco: c.hours ? `${c.hours} horas de trabalho${c.supplies ? ` e ${c.supplies}% dos suprimentos` : ''}` : 'Meia hora',
        outcome: fresh(TALK_GESTURES[gesture].map(text => ({ key: text, text: text.replace(/\{cap\}/g, cap).replace(/\{n\}/g, talk.name) })), { always: true }),
        engineAction: { type: 'talk', reply: re.id, say }
      };
    });
  }

  /** A situação a que o bando reage nesta cena: a briga que acabou, o que aperta, ou o que o capitão fez. */
  function reactionOf(fight, actionType, ship) {
    if (fight) return fight.result === 'vitoria' ? 'vitoria' : fight.result === 'derrota' ? 'derrota' : '';
    if (Number(state.meta.supplies) < 30) return 'fome';
    if (ship && Number(state.meta.hull) < 50) return 'casco';
    if (state.crewMorale && state.crewMorale.morale < 35) return 'clima';
    return CREW_REACTIONS[actionType] ? actionType : '';
  }

  /**
   * Voz de cada função a bordo (guia do narrador, seção 6.1): assunto que puxa, jeito de abrir e
   * tamanho. A subclasse decide primeiro (Combatente/Atirador fala como atirador), depois a classe.
   * Cada fala traz informação, opção, custo ou atrito, e não chama "capitão" em toda linha.
   */
  const CREW_PERSONAS = {
    Combatente: {
      classes: ['combatente'], match: /espad|combat|lutad|brutam|duel|arcano/i, emotion: 'Curto e direto',
      dialogues: [
        "Dois na escada, um no telhado. Eu fico com a escada.",
        "Se vierem pelo cais, a saída é a rampa dos barris. Dali ninguém passa.",
        "Já soltei a bainha. Quem bater primeiro aqui decide a briga.",
        "Ele segura a faca com a mão errada. Ou é canhoto, ou quer que a gente pense isso.",
        "Dormi mal e acordei de mau humor. Hoje é um bom dia pra alguém me provocar.",
        "Se a briga vier, eu quero a parede nas costas e a luz nos olhos deles.",
        "Aquele ali anda como quem já levou facada. Desse eu gosto de ficar perto.",
        "Ninguém luta bem com fome. Come primeiro, ameaça depois.",
        "Faz três dias que ninguém me dá um motivo. Tô ficando sem assunto.",
        "O mais quieto da mesa é o que manda. Olha a mão dele, não a boca."
      ]
    },
    Atirador: {
      classes: [], match: /atirad|franco|arqueir/i, emotion: 'Calmo, contando',
      dialogues: [
        "Vento cruzado, vindo de terra. Daqui eu acerto o lampião, não o homem.",
        "Quatro janelas abertas na rua de cima. Duas têm gente parada demais.",
        "Tenho tiro pra uma troca, talvez duas. Depois é no braço.",
        "Três passos pra esquerda e o sol cega quem olhar pra cá. A gente fica ali.",
        "Aquele barril tem água. O do lado, não. Repara no som.",
        "Horizonte limpo até onde eu enxergo. Depois disso, não prometo.",
        "Fico no alto. Se eu assobiar duas vezes, vocês já deviam estar correndo.",
        "Respira, espera, solta. O resto é conversa de quem erra.",
        "Aquela sombra não mexe com o vento. Então não é pano.",
        "Contei os passos da ronda. Dá tempo de atravessar, se ninguém parar pra conversar.",
        "Mirar é fácil. Difícil é não atirar."
      ]
    },
    Artilheiro: {
      classes: ['artilheiro'], match: /artilh|canh|p[oó]lvora|sabotad/i, emotion: 'Cheiro de pólvora',
      dialogues: [
        "Pavio seco e canhão de bombordo carregado. Se aquele casco virar a proa pra cá, a primeira salva pega na linha d'água.",
        "Guardei a pólvora boa no porão de baixo, longe da maresia. Uma faísca errada e quem afunda é a gente.",
        "Dá pra derrubar o mastro deles sem tocar na carga. Só preciso de rumo firme e ninguém na frente da boca do canhão.",
        "Duas balas de ferro com ferrugem. Voam torto. De perto, ninguém reclama.",
        "Se ouvir um estalo antes do estrondo, abaixa. Não pergunta, abaixa.",
        "Meia bolsa de pólvora seca. Dá pra um susto grande ou dois pequenos.",
        "Ninguém fuma perto de mim. Não é educação, é conta.",
        "A mão ainda treme do último tiro. Bom sinal: ainda tenho mão.",
        "Troquei dois pavios velhos por um novo. O velho avisa, o novo não.",
        "Barulho resolve metade das brigas. A outra metade é estilhaço.",
        "Quem guardou lanterna do lado da pólvora? Só quero conversar."
      ]
    },
    Navegador: {
      classes: ['navegador'], match: /naveg|cart[oó]graf|meteor|astr[oô]nom/i, emotion: 'Impaciente com demora',
      dialogues: [
        "A maré vira antes do almoço. Saindo depois, a gente sai contra a corrente e chega de noite.",
        "Esse canal não tá em carta nenhuma da Marinha. Pela fenda das falésias corta caminho, se o fundo deixar.",
        "Gaivota voando baixo e céu amarelado. Vem borrasca. Quero abrigo antes de escurecer.",
        "Dois caminhos. O curto passa na frente da patrulha. O longo passa fome.",
        "Quem mexeu no meu compasso? Tava virado pro norte quando eu saí.",
        "Pelas estrelas, a gente tá onde eu disse. Podem agradecer depois.",
        "Me dá o nome da ilha e uma mesa limpa. O resto eu risco.",
        "Essa carta foi copiada de outra carta errada. Dá pra ver na dobra.",
        "O vento mudou duas vezes desde que a gente parou aqui. Ninguém mais reparou?",
        "Três dias por fora, um por dentro. Por dentro tem pedra.",
        "Quem desenhou esse mapa nunca saiu de casa."
      ]
    },
    Inventor: {
      classes: ['inventor'], match: /invent|engenh|armeir|alquimi/i, emotion: 'Animado',
      dialogues: [
        "Se eu soldar essa... não, espera. Se eu amarrar a bomba no eixo, o guincho puxa sozinho.",
        "Me dá uma tarde e aquela sucata vira polia. Duas tardes, vira duas.",
        "Quebrou? Ótimo. Agora eu sei onde era fraco.",
        "Isso aqui era uma dobradiça. Agora é uma tranca. Não encosta ainda.",
        "Preciso de arame, sebo e uma hora. O sebo eu já peguei da cozinha. Não conta.",
        "Funcionou! Quer dizer, pegou fogo, mas primeiro funcionou.",
        "Tenho um nome ótimo pra isso. Falta o isso.",
        "Não joga fora. Nada disso aí é lixo, é peça adiantada.",
        "Se fizer um clique, corre. Se fizer dois, tá certo.",
        "Dormi em cima da ideia e ela amoleceu. Hoje eu dobro ela."
      ]
    },
    Carpinteiro: {
      classes: ['carpinteiro'], match: /carpint|casco|calafat|forjad/i, emotion: 'Seco',
      dialogues: [
        "Ela aguenta mais uma ressaca. Duas, não. A tábua de bombordo tá gemendo desde ontem.",
        "Calafetei a popa de novo. Ela reclama, mas segura.",
        "Se for encostar naquele cais de pedra, encosta devagar. Ela não gosta de pedra.",
        "Essa tábua aguenta mais um inverno. A do lado não chega na próxima lua.",
        "Quem pregou isso aqui tava com pressa. Vou ter que soltar tudo e pregar de novo.",
        "Madeira boa a gente escolhe batendo com o nó do dedo. Essa aqui responde.",
        "Prego torto a gente endireita. Tábua podre, não.",
        "Martelo emprestado volta. O meu não voltou.",
        "Esse porto foi feito por três mãos. A segunda não gostava da primeira.",
        "Serra devagar que ela não lasca.",
        "Vi a viga daquela taverna. Eu não sentaria embaixo."
      ]
    },
    Cozinheiro: {
      classes: ['cozinheiro'], match: /cozinh|chef|mercador de bordo|herbal/i, emotion: 'Mandão e carinhoso',
      dialogues: [
        "Ninguém sobe pra vigia sem comer. Ninguém. Pega a tigela.",
        "O caixa dá pra umas semanas de feijão. Peixe, só se alguém pescar.",
        "Separei o caldo grosso pra quem vai remar. O resto come pão e não reclama.",
        "Sumiu um queijo. Eu sei o peso dele e vou olhar pra cara de cada um.",
        "O sal acabou. Dá pra trocar por peixe seco na rua de trás, se alguém acordar cedo.",
        "Quem deixou resto no prato vai lavar a panela. Eu vi quem foi.",
        "Pão de ontem com alho de hoje. Ninguém vai notar, e se notar, fica quieto.",
        "Barriga cheia pensa melhor. Senta aí antes de decidir besteira.",
        "Esse tempero não é daqui. Vou descobrir de quem é e fazer amizade.",
        "Tem chá no fogo pra quem perdeu o sono e pra quem perdeu a cabeça."
      ]
    },
    Medico: {
      classes: ['medico'], match: /m[eé]dic|cirurg|botic|curand/i, emotion: 'Firme, sem drama',
      dialogues: [
        "Senta. Não, não tá tudo bem. Tá sangrando na minha madeira limpa.",
        "Esse corte fecha em uns dias se você parar de abrir ele toda vez que levanta a espada.",
        "Quem tá dizendo que dormiu bem tá mentindo. Eu ouvi vocês a noite inteira.",
        "Lava essa mão. Com sabão. Eu espero.",
        "Tenho atadura pra dois. Se três voltarem furados, alguém escolhe.",
        "Bebe tudo. Se fosse gostoso, não era remédio.",
        "Isso aí não é coragem, é febre. Deita.",
        "Abre a boca. Agora fecha, e fica sem falar até amanhã.",
        "Já costurei pior. Também já costurei gente mais quieta.",
        "Se incharem os dedos, me chama. Se pararem de doer, me chama mais rápido."
      ]
    },
    Timoneiro: {
      classes: ['timoneiro'], match: /timone|piloto|amarrad|abordad/i, emotion: 'Poucas palavras',
      dialogues: [
        "Canal estreito. Segura todo mundo que eu passo raspando.",
        "Leme pesado hoje. Tem alga no fundo, ou tem coisa pior.",
        "Chego pela sombra do farol. Eles só veem a gente quando for tarde.",
        "Maré puxando pra pedra. Dou a volta e ninguém discute.",
        "Prefiro perder uma hora do que o leme.",
        "Corrente forte lá fora. Hoje não é dia de atalho.",
        "Me dá um rumo e me deixa quieto.",
        "Aqui raspa.",
        "Solto quando mandarem. Antes, não.",
        "Vento de través. Segura o chapéu.",
        "Já entrei em porto pior, de noite e sem luz.",
        "Se é pra sair correndo, avisa antes. O resto eu faço."
      ]
    },
    Vigia: {
      classes: ['vigia'], match: /vigia|batedor|infiltr|sentinel|ca[cç]ador/i, emotion: 'Primeiro o que viu',
      dialogues: [
        "Vela sem bandeira a leste. Parada demais pra ser pesca.",
        "O homem do chapéu cinza passou três vezes pelo mesmo beco. Não é visita.",
        "Fumaça na ilha de trás. Pouca. Fogueira de quem não quer ser visto.",
        "A janela do armazém abriu de noite. Hoje tá pregada.",
        "Contei nove no cais ontem. Hoje são sete, e os dois que faltam eram os quietos.",
        "Dormi pouco. Tinha uma luz lá longe que apagava toda vez que eu olhava.",
        "Dois homens, um embrulho, nenhuma conversa. Foram pra rua de baixo.",
        "O cachorro do porto parou de latir pra aquele barco. Conhece alguém ali.",
        "Tem pegada nova na areia, de bota boa. Bota boa não trabalha aqui.",
        "O guarda da esquina trocou, e o novo não sabe onde pôr as mãos.",
        "Passarinho saiu todo de uma vez do morro. Alguém passou por lá."
      ]
    },
    Musico: {
      classes: ['musico'], match: /m[uú]sic|bardo|cronist/i, emotion: 'Leve, de taverna',
      dialogues: [
        "A cidade tá cantando música de despedida. Alguém importante vai embora hoje.",
        "Toquei na praça e ganhei duas moedas e um boato. O boato vale mais.",
        "Bando que canta junto briga junto. Hoje à noite tem cantoria, nem que seja desafinada.",
        "Aprenderam o refrão. Se a patrulha perguntar, a gente nunca cantou isso aqui.",
        "O velho do bar chorou na segunda estrofe. Tem história ali, e ele quer contar.",
        "Arrebentou uma corda. Agora só toco música triste, e a culpa é da umidade.",
        "Falta um verso. O sujeito cai do telhado, mas ainda não sei por quê.",
        "Aquele assobio na rua é aviso, não é canção. Repete sempre no mesmo ponto.",
        "Me pagaram em sopa. Já me pagaram pior.",
        "Todo lugar tem uma música que ninguém canta na frente de estranho. Quero a daqui.",
        "Se a gente morrer hoje, pelo menos rima com alguma coisa."
      ]
    },
    Especialista: {
      classes: ['especialista'], match: /especial|arque[oó]log|exorc|detetiv|selad|estrateg/i, emotion: 'Jargão do ofício',
      dialogues: [
        "Essa marca na parede não é de agora. Alguém raspou e pintou por cima, mal.",
        "Já vi esse selo antes. Não aqui. E não terminou bem da outra vez.",
        "Me dá tempo com isso e eu digo de onde veio. Sem tempo, eu chuto, e chute custa caro.",
        "Tem letra demais nesse papel pra dizer tão pouco. Alguém tá escondendo o assunto.",
        "Não toca. Se for o que eu penso, encostar já é assinar.",
        "Isso é cópia. Boa, mas quem copiou tinha pressa na última linha.",
        "Três pessoas me contaram a mesma história com as mesmas palavras. Alguém ensaiou.",
        "O pó tá mais fino desse lado. Mexeram aqui faz pouco.",
        "Anota a hora. Depois todo mundo jura que foi mais tarde.",
        "Não é maldição, é mofo. Dessa vez."
      ]
    }
  };

  /** Fala do capitão quando a briga acaba, e o nome que a cena leva. */
  const FIGHT_END_VOICES = {
    vitoria: ["Alguém mais?", "Acabou. Ajuda a levantar.", "Dói tudo. Mas acabou.", "Agora o cais respira."],
    derrota: ["Da próxima vez eu começo.", "Tô vivo. Tem gente que apostou contra.", "Me lembra de não fazer isso de novo. Não assim."],
    recuo: ["Hoje não.", "Perna boa também ganha briga.", "Eu volto. E volto descansado."],
    rendicao: ["Então acabou. Pode levantar.", "Vai embora andando. Já é mais do que muita gente consegue.", "Ninguém precisa cair hoje."],
    fuga_inimigo: ["Deixa ir. Já entendeu.", "Correr também é resposta.", "Se voltar, volta com mais medo."],
    objetivo: ["Era isso. O resto não importa.", "Feito. Agora ninguém para.", "Ganhar é sair com o que se veio buscar."],
    acordo: ["Conta de novo, se quiser. Tá tudo aí.", "Dinheiro volta. Dente, não.", "Sai barato. Não conta pra ninguém."]
  };
  const FIGHT_EMOTIONS = { luta: 'Aço contra aço', vitoria: 'De pé', derrota: 'No chão', recuo: 'Saída', rendicao: 'Mãos abertas', acordo: 'Trégua', fuga_inimigo: 'Rua livre', objetivo: 'Feito' };

  function fightTitle(fight, cap) {
    const foe = fight.enemy;
    return { luta: `Frente a frente com ${foe}`, vitoria: `${foe} cai`, derrota: `${cap} cai`, recuo: `Longe de ${foe}`, rendicao: `${foe} larga a arma`, acordo: `Trégua com ${foe}`, fuga_inimigo: `${foe} foge`, objetivo: { salvar: `${fight.goal && fight.goal.who} está a salvo`, carga: 'A carga muda de mãos', porta: 'A passagem aguentou', lider: `${foe} perde a própria gente` }[fight.goal && fight.goal.id] || 'Feito' }[fight.result];
  }

  /** Uma frase de imagem por ritmo do diretor (guia, seção 4). */
  const BEAT_IMAGES = {
    exploracao: ['A feira do cais já tá no fim e as gaivotas brigam pelo resto.', 'Rede secando no varal e criança correndo descalça entre os barris.', 'O sino do porto bate fora de hora, e ninguém parece estranhar.', 'Um cachorro dorme em cima do cabo de amarração e não sai por nada.', 'Uma carroça passa coberta demais para quem diz levar nabo.', 'Tem pegada molhada subindo do mar, e só subindo.'],
    politica: ['O mestre do porto sorri com a boca e conta moeda com os olhos.', 'Na taverna, as conversas baixam meio tom quando o bando entra.', 'Dois guardas fingem não olhar. Olham.', 'Dois mercadores apertam as mãos e limpam a palma na calça logo depois.', 'O escrivão risca um nome da lista e vira o papel para baixo.', 'Alguém paga a conta de uma mesa que ainda não pediu nada.'],
    combate: ['O chão do cais tá molhado e escorrega pior que qualquer golpe.', 'Alguém derruba um lampião, e o óleo acende a ponta de uma rede.', 'A primeira lâmina pega no corrimão e arranca lasca.', 'As portas da rua fecham uma a uma, e o ferrolho faz mais barulho que a gente.', 'Um banco voa pela janela antes de alguém gritar.', 'Tem um dente no chão, e ninguém parou para ver de quem é.'],
    respiro: ['O ensopado tem mais sal que peixe, e ninguém reclama.', 'Alguém afina um violão no convés e ri do próprio erro.', 'A roupa estendida pinga devagar no assoalho.', 'Alguém ronca dentro de um barril vazio, e apostam quanto tempo dura.', 'Uma bota seca ao sol, sozinha, e a outra ninguém sabe onde foi parar.', 'O café queimou de novo, e a caneca passa de mão em mão assim mesmo.']
  };

  /** Imagem de briga onde não há cais: o porto fica com BEAT_IMAGES.combate. */
  const GROUND_IMAGES = {
    conves: ['O convés inclina, e todo mundo dá o mesmo passo sem querer.', 'Um balde solto atravessa o convés e volta.', 'A madeira range embaixo dos dois, e nenhum dos dois olha.', 'Alguém segura o sino para ele não bater sozinho.'],
    mata: ['Um bando de pássaros sobe de uma vez e leva o silêncio junto.', 'As folhas ainda balançam onde ninguém está mais.', 'O chão de folha seca avisa cada passo.', 'Um bicho pequeno atravessa no meio dos dois e não pede licença.'],
    ruina: ['Poeira velha desce do teto a cada passo.', 'O eco devolve o golpe um segundo depois.', 'Um rosto de pedra sem nariz assiste a tudo.', 'O chão antigo afunda um dedo e aguenta.']
  };
  /** O tempo e a hora no meio da briga (BATTLE_SKIES). */
  const SKY_IMAGES = {
    chuva: ['A chuva entra no olho dos dois lados.', 'O chão virou lama, e a lama não escolhe lado.', 'A roupa molhada pesa, e o pé escorrega antes de firmar.'],
    vento: ['O vento leva metade de cada grito.', 'Uma rajada empurra os dois para o mesmo lado.', 'Com esse vento, ninguém ouve ninguém.'],
    neblina: ['A neblina fecha, e por um instante cada um luta com um vulto.', 'Na neblina, quem fala entrega onde está.', 'O vulto da esquerda não era ninguém.'],
    frio: ['O ar sai branco da boca de todo mundo.', 'Os dedos demoram a fechar, de tanto frio.'],
    calor: ['O suor arde no olho, e ninguém tem mão livre para limpar.', 'O calor cansa antes do golpe.'],
    noite: ['No escuro, o som do passo vale mais que o olho.', 'A noite esconde a mão até ela chegar.', 'Só dá para ver o brilho da lâmina, e só quando ela já vem.']
  };

  /** Frases de lugar por região (guia, "Tom por região"). */
  const HELL_LINES = ['O calor não seca nada. Só pesa.', 'A sombra aqui é mais quente que o sol lá de cima.', 'Ninguém pergunta há quanto tempo o outro chegou.', 'O chão estala, e quem mora aqui pisa sem olhar.'];
  const REGION_LINES = {
    'Mar do Leste': ['Cheiro de pão e peixe frito desce da rua de cima.', 'Uma avó discute o preço da sardinha como quem negocia tratado.', 'Moleque vende limonada morna e jura que é gelada.', 'Do outro lado da rua, alguém lava a calçada e molha quem passa.', 'O ferreiro para o martelo para cumprimentar todo mundo pelo nome.', 'Tem casamento na capela do morro, e o vento traz metade da música.'],
    'Mar do Oeste': ['Mercador grita preço em três sotaques no mesmo quarteirão.', 'Um terno caro atravessa a rua, e a rua se afasta sem ele pedir.', 'O jornal de ontem embrulha o peixe de hoje, com a notícia virada para dentro.', 'Atrás do armazém, duas caixas trocam de dono sem ninguém contar as moedas.', 'A florista sabe quem morreu antes do padre.'],
    'Mar do Norte': ['O frio entra pela gola e ninguém tira o casaco nem dentro da taverna.', 'A neve cobre a rua, e as pegadas contam quem saiu cedo.', 'Quebram o gelo dos baldes com o cabo do machado.', 'A fumaça das chaminés sobe reta e some no cinza.', 'Quem conversa na rua conversa andando, para o pé não gelar.'],
    'Mar do Sul': ['Martelo de forja ecoa do outro lado da baía o dia inteiro.', 'O calor junta gente debaixo do mesmo toldo, e ali se sabe de tudo.', 'Fruta madura demais escorre das caixas, e as abelhas já acharam.', 'Um galo canta na hora errada e leva uma chinelada.', 'As redes ficam na sombra, e os donos delas também.'],
    'Grande Linha': ['A agulha da bússola gira duas vezes e para, como se nada fosse.', 'Chove de um lado da rua. Só de um lado.', 'O peixe na banca pisca, e o vendedor cobra mais caro por isso.', 'A maré subiu duas vezes desde o almoço, e ninguém comenta.', 'Uma placa avisa do que não fazer, e metade dela foi comida.', 'O vento muda de cheiro no meio da frase.'],
    'Ilha dos Homens-Peixe': ['A luz chega verde, filtrada pela água lá em cima.', 'Um cardume passa pela janela do segundo andar.', 'A voz das pessoas chega um pouco depois da boca.', 'Bolha grande sobe devagar, e as crianças apostam qual estoura primeiro.', 'A pressão lembra o ouvido, toda hora, de onde a gente está.'],
    'Ilhas do Céu': ['O ar é fino, e cada respiro custa um pouco mais.', 'O chão cede como colchão, e a xícara fica de pé assim mesmo.', 'Lá embaixo troveja, e aqui em cima faz sol.', 'Uma concha na mesa repete a conversa de ontem.', 'Quem deixa cair alguma coisa pela beirada não procura.'],
    'Novo Mundo': ['Ninguém fala alto aqui.', 'O dono do bar olha as mãos antes do rosto.', 'Tem uma bandeira em cada porta, e todas são a mesma.', 'As ruínas do bairro velho ainda soltam calor.', 'Os barcos dormem com a proa virada para a saída.'],
    'Portal do Inferno': HELL_LINES,
    'Inferno': HELL_LINES
  };

  /** O mar pelo que se vê, nunca por nós, hPa ou porcentagem. */
  const HAZARD_LINES = {
    Moderado: ['O vento firme já faz a amarra ranger.', 'As velas batem cheias, e quem tem chapéu segura.', 'A onda sobe um palmo e molha a barra da calça.', 'O mastro canta baixo quando a rajada passa.'],
    Elevado: ['O vento forte deita a fumaça das chaminés de lado.', 'Um toldo solta de um canto e estala feito chicote.', 'A espuma passa por cima da mureta e corre pela pedra.', 'Falar agora é gritar, e gritar gasta fôlego.'],
    Borrasca: ['O céu fecha rápido, e os pescadores puxam os botes pra areia.', 'O trovão chega antes da luz terminar.', 'A chuva vem de lado e apaga o que tem de lanterna.', 'O mar bate na pedra e o chão responde.']
  };

  /** O que o cais acha do bando, conforme a fama no lugar. */
  const REPUTATION_LINES = {
    proibida: ['Uma porta bate, depois outra. Em meia rua não sobra uma aberta.', 'Alguém riscou a bandeira do bando na parede do mercado e passou um traço por cima.', 'O padeiro vê quem é, vira a placa e apaga o forno.', 'Um velho fica no meio da rua até o bando dar a volta. Ninguém pede que ele saia.'],
    aliada: ['Uma criança corre na frente gritando que eles voltaram.', 'A dona da pensão já está com a mesa posta e reclama da demora.', 'Um pescador entrega um peixe embrulhado e recusa a moeda.', 'Quando um estranho pergunta pelo bando, três pessoas apontam para três lados diferentes.'],
    ruim: ['Pelo cais, olhares desconfiados acompanham cada passo do seu bando.', 'Uma mãe troca o filho de lado quando o bando passa.', 'O vendedor guarda o troco na mão e espera vocês irem embora.', 'Alguém cospe no chão, não perto o bastante para ser ofensa.'],
    boa: ['Pelo cais, o nome do grupo já circula com respeito discreto entre os marinheiros.', 'Um estivador abre caminho com a caixa no ombro e acena com o queixo.', 'A dona da banca separa a fruta melhor sem dizer nada.', 'Dois moleques brigam para ver quem vai ser o capitão na brincadeira.'],
    neutra: ['Pelo cais, ninguém subestima desconhecidos que chegam com postura firme.', 'Perguntam de onde o bando veio, e não perguntam mais nada.', 'Os marinheiros medem o tamanho da bagagem antes do tamanho das pessoas.', 'O fiscal anota alguma coisa e não mostra o quê.']
  };

  /** O que a pessoa conhecida faz enquanto o bando passa. */
  const PRESENCE_LINES = {
    crianca: ['corre entre os barris e para só pra espiar quem chega', 'conta os mastros em voz alta e erra no sete', 'arrasta um caranguejo num barbante e apresenta ele pelo nome'],
    lutador: ['encosta num poste do cais e mede, sem pressa, quem passa', 'passa pano na mesma arma há um bom tempo', 'come de pé, com as costas na parede e a rua inteira na frente', 'gira uma moeda entre os dedos e não perde ninguém de vista'],
    civil: ['cuida da própria vida sem tirar o olho de quem é de fora', 'reclama do preço da corda com quem quiser ouvir', 'empilha caixa e finge que não tá escutando', 'varre a mesma pedra duas vezes, de orelha em pé']
  };

  /** Cenas que uma frase do mundo espera antes de voltar, e por quantas o narrador se lembra dela. */
  const LINE_REST = 20;
  const LINE_MEMORY = 60;

  /** Marca curta de uma frase: o save guarda a marca e o número da cena, não o texto. */
  function lineMark(key) {
    let h = 2166136261;
    const t = String(key);
    for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
    return (h >>> 0).toString(36);
  }

  /**
   * Escolhe uma frase que o narrador não disse há pouco e se lembra dela em `state.narratorLines`.
   * Roda só quando a cena nasce (criação e avanço), dentro da transação da cena.
   * @param {Array<string|{key: string, text: string}>} candidates `key` junta frases do mesmo molde.
   * @param {number} sceneNumber
   * @param {{rest?: number, once?: boolean, always?: boolean, inOrder?: boolean}} [opts] `once`: só volta depois que
   *   o narrador esquece; `always`: sem frase descansada, volta a
   *   mais antiga (senão devolve ''); `inOrder`: respeita a ordem dada em vez de girar com a cena.
   * @returns {string}
   */
  function freshLine(candidates, sceneNumber, opts) {
    const o = opts || {};
    const rest = o.once ? LINE_MEMORY : o.rest || LINE_REST;
    const now = Number(sceneNumber) || 0;
    if (!state.narratorLines || typeof state.narratorLines !== 'object' || Array.isArray(state.narratorLines)) state.narratorLines = {};
    const memory = state.narratorLines;
    Object.keys(memory).forEach(k => { if (!(memory[k] <= now && now - memory[k] < LINE_MEMORY)) delete memory[k]; });
    const list = (candidates || [])
      .map(c => (typeof c === 'string' ? { key: c, text: c } : c))
      .filter(c => c && c.text)
      .map(c => ({ mark: lineMark(c.key), text: c.text }));
    if (!list.length) return '';
    const from = o.inOrder ? 0 : now % list.length;
    const turn = list.slice(from).concat(list.slice(0, from));
    // Refazer a mesma cena não conta como repetição.
    const age = c => (c.mark in memory && memory[c.mark] !== now ? now - memory[c.mark] : Infinity);
    let pick = turn.find(c => age(c) >= rest);
    if (!pick && o.always) pick = turn.reduce((best, c) => (age(c) > age(best) ? c : best));
    if (!pick) return '';
    memory[pick.mark] = now;
    return pick.text;
  }

  /**
   * Um mistério na boca do cais. Título em forma de pergunta vira pergunta de alguém no balcão;
   * os outros viram assunto. Sempre termina com pontuação certa.
   */
  function mysteryAside(title) {
    const t = sanitizeNarrativeOutput(String(title || '')).trim();
    if (!t) return '';
    if (/\?$/.test(t)) return `No balcão, alguém pergunta de novo: "${t}"`;
    return `No balcão, tem quem ligue isso a ${t.replace(/[.!]+$/, '')}.`;
  }

  /** Citação entre aspas que sempre fecha com um ponto só. */
  function quoted(text) {
    const t = String(text || '').trim();
    return /[?!…]$/.test(t) ? `"${t}"` : `"${t.replace(/[.\s]+$/, '')}."`;
  }

  /** O mesmo mistério volta de outro jeito, ou não volta: cada molde descansa (freshLine). */
  function mysteryTalk(title, sceneNumber, opts) {
    const t = sanitizeNarrativeOutput(String(title || '')).trim();
    if (!t) return '';
    const plain = t.replace(/[.!]+$/, '');
    const ask = `"${plain}"`;
    const ways = /\?$/.test(t)
      ? [mysteryAside(t), `Numa mesa de canto, a pergunta volta: ${ask}`, `Alguém escreveu na parede do beco, com letra de criança: ${ask}`, `Duas pessoas discutem baixo, e dá para ouvir o fim: ${ask}`]
      : [mysteryAside(t), `Por aqui, ninguém esqueceu ${plain}.`, `Quando alguém fala em ${plain}, a conversa do lado para.`, `Um velho troca histórias por bebida. A de hoje é sobre ${plain}.`];
    return freshLine(ways.map((text, i) => ({ key: 'molde-misterio|' + i, text })), sceneNumber, Object.assign({ rest: 12 }, opts));
  }

  /** Nome do lugar pelo id (LOC-xxx) para a prosa; nunca mostra o código. */
  function placeNameForProse(locId) {
    // Porto do atlas (GL-030) ou lugar do banco (LOC-009): a prosa só conhece o nome.
    const isl = typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS.find(i => i && i.code === locId) : null;
    if (isl) return sanitizeNarrativeOutput(isl.name);
    const db = (typeof window !== 'undefined' && window.UVP_EXPANSAO_COLOSSAL && window.UVP_EXPANSAO_COLOSSAL.db) || null;
    const loc = db && Array.isArray(db.locations) ? db.locations.find(l => l && l.id === locId) : null;
    return loc && loc.name ? sanitizeNarrativeOutput(loc.name) : 'outro porto';
  }

  /** Região de dificuldade do lugar atual, para o tom (Mar do Leste se não houver dado). */
  function regionForProse(st) {
    if (typeof regionOfPlace !== 'function') return 'Mar do Leste';
    const isl = st && st.currentIsland;
    return regionOfPlace(isl && (isl.sea || isl.code) ? isl : ((st && st.meta && st.meta.sea) || 'Mar do Leste'));
  }

  function sanitizeNarrativeOutput(t) {
    if (!t || typeof t !== 'string') return '';
    return sanitizeLiteraryText(t)
      .replace(/<[^>]*>/g, '')
      .replace(/authorTruth/gi, '')
      .replace(/trueVersion/gi, '')
      .replace(/\bEXCL-\d+\b/gi, '')
      // Códigos internos (NPC-004, EVT-001, MYS-005, LOC-001, GL-013) e marcas de bastidor.
      .replace(/\s*\((?:NPC|CHAR|ANT|EVT|MYS|LOC|ORG|ITEM|TEC|SKL|SYS|CAN|PROC)-[A-Z0-9-]+\)/g, '')
      .replace(/\b(?:NPC|CHAR|ANT|EVT|MYS|ORG|ITEM|TEC|SKL|SYS)-\d+\s*[—-]\s*/g, '')
      .replace(/\b(?:NPC|CHAR|ANT|EVT|MYS|ORG|ITEM|TEC|SKL|SYS)-\d+\b/g, '')
      .replace(/\s*\((?:NO LOCAL|FORA DE TELA)\)/gi, '')
      .replace(/\s*\([A-Z]{2}-\d{3}\)/g, '')
      .replace(/\s+(?:de|da|do|para|em|sobre)\s*([.;,])/g, '$1')
      // Porto citado pelo código do atlas vira o nome do porto.
      .replace(/\b(?:EB|WB|NB|SB|GL|NM|HP|IF|SK)-\d{3}\b/g, code => { const isl = typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS.find(i => i.code === code); return isl ? isl.name : 'outro porto'; })
      .replace(/\s*\(outrora\)|\s+em outrora\b/g, '')
      .replace(/\b1522\b/g, '')
      .replace(/\bCM\b/g, '')
      .replace(/timeskip/gi, '')
      .replace(/multiverso/gi, 'único oceano')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function buildLiveNarrativeContext(st) {
    const s = st || (typeof state !== 'undefined' ? state : null);
    if (!s) return null;
    const w = typeof window !== 'undefined' ? window : {};
    const voyage = (w.UVP_VOYAGE_ENGINE && typeof w.UVP_VOYAGE_ENGINE.getState === 'function')
      ? w.UVP_VOYAGE_ENGINE.getState()
      : null;
    const currentLocId = String(
      (voyage && voyage.currentLocId)
      || (s.currentIsland && s.currentIsland.locId)
      || 'LOC-001'
    ).toUpperCase();

    const isDead = (id) => {
      const k = String(id || '').toUpperCase();
      if (w.UVP_WORLD_SYNC && typeof w.UVP_WORLD_SYNC.isActorDead === 'function' && w.UVP_WORLD_SYNC.isActorDead(k)) return true;
      if (s.txInfra && s.txInfra.deadActors && s.txInfra.deadActors[k]) return true;
      return false;
    };

    let liveNpcs = [];
    let presenceMode = voyage && voyage.active ? 'sea' : 'docked';
    if (w.UVP_LOCATION_PRESENCE_ENGINE && typeof w.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot === 'function') {
      const pres = w.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({ state: s, includeRumors: false });
      presenceMode = pres.context.mode;
      const pool = pres.context.isAtSea ? pres.seaEncounters : pres.presentOnIsland;
      liveNpcs = pool
        .filter(a => a && a.status !== 'morto' && !isDead(a.id) && !isDead(a.name))
        .map(a => ({
          id: a.id,
          name: sanitizeNarrativeOutput(a.name || a.id),
          faction: sanitizeNarrativeOutput(a.faction || a.role || ''),
          goal: sanitizeNarrativeOutput(a.goal || ''),
          status: a.status || 'em campo',
          subPlaceName: a.subPlaceName ? sanitizeNarrativeOutput(a.subPlaceName) : null
        }));
    } else {
      const rawAgents = (w.UVP_NPC_BRAIN && typeof w.UVP_NPC_BRAIN.getAgentsAtLocation === 'function')
        ? w.UVP_NPC_BRAIN.getAgentsAtLocation(currentLocId)
        : [];
      liveNpcs = rawAgents
        .filter(a => a && a.status !== 'morto' && a.status !== 'em viagem' && !isDead(a.id))
        .map(a => ({
          id: a.id,
          name: sanitizeNarrativeOutput(a.name || a.id),
          faction: sanitizeNarrativeOutput(a.faction || ''),
          goal: sanitizeNarrativeOutput(a.goal || ''),
          status: a.status || 'em campo'
        }));
    }

    const director = (w.UVP_DIRECTOR_ENGINE && typeof w.UVP_DIRECTOR_ENGINE.recommendNextBeat === 'function')
      ? w.UVP_DIRECTOR_ENGINE.recommendNextBeat()
      : { beat: 'exploracao', tension: 20, respectInjuries: false, injuriesCount: 0, reason: 'Ritmo padrão.' };

    // O que se pergunta nesta ilha. O que já tem resposta não volta.
    const publicMysteries = (w.UVP_MYSTERY_ENGINE && typeof w.UVP_MYSTERY_ENGINE.islandMysteries === 'function')
      ? w.UVP_MYSTERY_ENGINE.islandMysteries()
          .filter(m => m && m.status !== 'Confirmado')
          .slice(0, 4)
          .map(m => ({
            id: m.id,
            title: sanitizeNarrativeOutput(m.question || m.title || m.id),
            publicPrompt: sanitizeNarrativeOutput(m.publicKnowledge || m.publicPrompt || ''),
            cluesFound: Array.isArray(m.discoveredClues) ? m.discoveredClues.length : Number(m.cluesFound || 0),
            cluesNeeded: Number(m.cluesTotal)
          }))
      : [];

    const hereSea = w.UVP_LIVING_WORLD && typeof w.UVP_LIVING_WORLD.weatherHere === 'function' ? w.UVP_LIVING_WORLD.weatherHere().region : (s.currentIsland && s.currentIsland.sea);
    const headlines = (w.UVP_WORLD_SIM && typeof w.UVP_WORLD_SIM.getHeadlines === 'function')
      ? w.UVP_WORLD_SIM.getHeadlines()
          // O cais conversa do próprio mar; de longe só chega o que é do bando.
          .filter(h => h.mine || !h.scope || h.scope === hereSea)
          .slice(0, 3)
          .map(h => sanitizeNarrativeOutput(typeof h === 'string' ? h : (h.text || h.headline || h.title || '')))
          .filter(Boolean)
      : [];

    const startingSea = (s.meta && s.meta.startingSea) || (s.currentIsland && s.currentIsland.sea) || 'Mar do Leste';
    const reputation = (w.UVP_SOCIAL_MEMORY && typeof w.UVP_SOCIAL_MEMORY.getReputationView === 'function')
      ? w.UVP_SOCIAL_MEMORY.getReputationView(currentLocId, startingSea)
      : { locationId: currentLocId, sea: startingSea, local: 0, global: 0, worldAwarenessPct: 0 };

    const legacyInjuries = Array.isArray(s.injuries)
      // A pancada em quem estava só passando é do dossiê dessa pessoa, não do corpo do bando.
      ? s.injuries.filter(i => !(i && i.cause === 'COMBAT_BYSTANDER')).map(i => {
        if (typeof i === 'string') return i;
        const base = i.name || i.label || '';
        if (!base || i.permanent || typeof i.daysRemaining !== 'number') return base;
        return base + ' (' + (i.part && i.part !== 'corpo' ? i.part + ', ' : '') + 'sara em ' + i.daysRemaining + ' dia(s))';
      }).filter(Boolean)
      : [];
    const v6Injuries = (s.enginesV6 && s.enginesV6.combat && Array.isArray(s.enginesV6.combat.permanentInjuries))
      ? s.enginesV6.combat.permanentInjuries.filter(Boolean)
      : [];
    const injuries = Array.from(new Set([...legacyInjuries, ...v6Injuries])).map(sanitizeNarrativeOutput);

    const combatFatigue = (s.enginesV6 && s.enginesV6.combat) ? Number(s.enginesV6.combat.playerFatigue || 0) : 0;
    const deadActorsCount = (s.txInfra && s.txInfra.deadActors) ? Object.keys(s.txInfra.deadActors).length : 0;
    const activeVoyageObj = (voyage && voyage.active && typeof voyage.active === 'object') ? voyage.active : null;

    const locBg = (w.UVP_BACKGROUND_ENGINE && typeof w.UVP_BACKGROUND_ENGINE.enrichEntity === 'function')
      ? w.UVP_BACKGROUND_ENGINE.enrichEntity('island', s.currentIsland || { name: (s.meta && s.meta.location) || 'Enseada da Bruma Serena', sea: startingSea }, { forGm: false })
      : null;

    const procSnap = (w.UVP_PROCEDURAL_ENGINE && typeof w.UVP_PROCEDURAL_ENGINE.getContextSnapshot === 'function')
      ? w.UVP_PROCEDURAL_ENGINE.getContextSnapshot({ state: s })
      : null;

    const semanticMemory = (w.UVP_VECTOR_MEMORY && typeof w.UVP_VECTOR_MEMORY.retrieveContextForScene === 'function')
      ? w.UVP_VECTOR_MEMORY.retrieveContextForScene({ state: s, topK: 5 })
          .filter(h => h && h.visibility !== 'gm_only')
          .map(h => ({
            id: h.id,
            kind: sanitizeNarrativeOutput(h.kind || 'Memória'),
            domain: h.domain || 'geral',
            title: sanitizeNarrativeOutput(h.title || ''),
            score: Number(h.score || 0)
          }))
      : [];

    // Poderes do capitão vindos da ficha (UVP_POWER_ENGINE). Só texto: a IA descreve, não calcula.
    const powerSummary = (w.UVP_POWER_ENGINE && typeof w.UVP_POWER_ENGINE.getNarrativeSummary === 'function')
      ? w.UVP_POWER_ENGINE.getNarrativeSummary()
      : null;

    // Quem já é do bando não aparece como desconhecido no cais.
    if (w.UVP_CREW_ENGINE) liveNpcs = liveNpcs.filter(n => !w.UVP_CREW_ENGINE.isCrewMember(n.id) && !w.UVP_CREW_ENGINE.isCrewMember(n.name));

    return {
      currentLocId,
      presenceMode,
      locationName: sanitizeNarrativeOutput((s.meta && s.meta.location) || 'Enseada da Bruma Serena'),
      locationBackground: locBg ? {
        origin: locBg.origin,
        popInspiration: locBg.popInspiration,
        signatureTrait: locBg.signatureTrait,
        hook: locBg.hook
      } : null,
      proceduralContext: procSnap ? {
        recruitPhase: procSnap.recruitPhase,
        nextRequiredTop3: procSnap.nextRequiredTop3 ? procSnap.nextRequiredTop3.name : null,
        econMultiplier: procSnap.econMultiplier,
        mode: procSnap.mode,
        activeEvents: procSnap.activeEvents,
        vectorHint: procSnap.vectorHint || ''
      } : null,
      semanticMemory,
      startingSea: sanitizeNarrativeOutput(startingSea),
      worldDay: Number(s.worldDay || 1),
      sceneNumber: Number((s.meta && s.meta.sceneNumber) || 0),
      weather: sanitizeNarrativeOutput((s.meta && s.meta.weather) || 'Brisa salgada, névoa baixa'),
      seaCondition: sanitizeNarrativeOutput((s.meta && s.meta.seaCondition) || 'Mar calmo'),
      captain: {
        name: sanitizeNarrativeOutput((s.meta && s.meta.captainName) || 'Capitão'),
        affinity: sanitizeNarrativeOutput((s.captainCanon && s.captainCanon.affinity) || 'Haki'),
        look: captainLookForProse(s),
        chosenArc1Fruit: sanitizeNarrativeOutput((s.captainCanon && s.captainCanon.chosenArc1Fruit) || ''),
        powers: powerSummary ? powerSummary.powers.map(sanitizeNarrativeOutput) : [],
        lastTechnique: powerSummary && powerSummary.lastTechnique ? sanitizeNarrativeOutput(powerSummary.lastTechnique) : null,
        weaknesses: powerSummary ? powerSummary.weaknesses.map(sanitizeNarrativeOutput) : []
      },
      ship: {
        name: sanitizeNarrativeOutput((s.meta && s.meta.shipName) || 'Embarcação'),
        hull: Number((s.meta && s.meta.hull) ?? 100),
        supplies: Number((s.meta && s.meta.supplies) ?? 100),
        berries: Number((s.meta && s.meta.berries) ?? 0)
      },
      voyage: activeVoyageObj ? {
        active: true,
        fromLocId: activeVoyageObj.fromLocId || null,
        toLocId: activeVoyageObj.toLocId || null,
        daysRemaining: Math.ceil(Number(activeVoyageObj.daysRemaining || 0)),
        water: Number(activeVoyageObj.water ?? 100),
        food: Number(activeVoyageObj.food ?? 100),
        fatigue: Number((voyage && voyage.crewFatigue) ?? 0),
        lastIncident: sanitizeNarrativeOutput(activeVoyageObj.lastIncident || '')
      } : { active: false, fromLocId: null, toLocId: null, daysRemaining: 0, water: 100, food: 100, fatigue: Number((voyage && voyage.crewFatigue) ?? 0), lastIncident: '' },
      director,
      liveNpcs,
      deadActorsCount,
      publicMysteries,
      headlines,
      reputation: {
        locationId: reputation.locationId || currentLocId,
        sea: sanitizeNarrativeOutput(reputation.sea || startingSea),
        local: Number(reputation.local || 0),
        global: Number(reputation.global || 0),
        worldAwarenessPct: Number(reputation.worldAwarenessPct || 0)
      },
      injuries,
      combatFatigue,
      // Mundo vivo em texto (tempo, gente, facções, boatos que chegaram): só prosa de contexto.
      livingWorld: (w.UVP_LIVING_WORLD && typeof w.UVP_LIVING_WORLD.narratorSummary === 'function')
        ? w.UVP_LIVING_WORLD.narratorSummary().lines.map(l => sanitizeNarrativeOutput(l))
        : []
    };
  }

  /**
   * Opções do arco 1 a partir do que o diretor pede (UVP_ARC1.beats). Texto no tom do guia:
   * sem número, sem nome de sistema; o resultado mecânico vai para o registro da cena.
   */
  function buildArc1Options(beats, ctx) {
    const { cap, loc, sceneNumber } = ctx;
    const out = [];
    const rival = beats.rival;
    if (rival && rival.met && rival.act) {
      const texts = {
        cumprirPacto: [`Propor a ${rival.captainName} um pacto contra ${beats.antagonist ? beats.antagonist.name : 'quem manda no cais'}, e cumprir a parte do bando`, `${cap} e ${rival.captainName} apertam as mãos sobre um barril; cada bando faz a sua parte.`],
        honrarDuelo: [`Duelar com ${rival.captainName}, só os dois, até alguém cair`, `${cap} aceita as regras de ${rival.captainName}, e o cais faz roda.`],
        dividirSaque: [`Dividir com ${rival.name} o que o bando achou no porto`, `${cap} põe metade do achado na mesa de ${rival.captainName}, sem pedir nada de volta.`],
        disputarLimpo: [`Disputar com ${rival.name} o mesmo serviço do cais, sem trapaça`, `Os dois bandos correm atrás do mesmo serviço, e ninguém puxa tapete de ninguém.`],
        provocar: [`Provocar ${rival.captainName} na frente do bando dele`, `${cap} diz em voz alta o que pensa de ${rival.name}, e o cais ri.`],
        humilhar: [`Humilhar ${rival.name} em público para ganhar o respeito do porto`, `${cap} faz ${rival.captainName} passar vergonha diante de todo o porto.`],
        devolver: [`Devolver a ${rival.name} o que foi tirado deles`, `${cap} entrega de volta o que era de ${rival.name}, na frente de testemunhas.`]
      };
      const t = texts[rival.act];
      if (t) {
        const duel = rival.act === 'honrarDuelo';
        const positive = ['cumprirPacto', 'dividirSaque', 'disputarLimpo', 'devolver'].includes(rival.act);
        out.push({
          id: `opt-${sceneNumber}-arc-rival`,
          label: t[0],
          rumo: 'Bando rival',
          prioridade: positive ? 'Confiança entre bandos' : 'Respeito pela força',
          risco: duel ? 'O bando só assiste, e quem corre fica marcado' : positive ? 'Quem confia pode ser traído' : 'Rival ofendido não esquece',
          preco: duel ? 'Dias de ferida, se perder' : positive ? 'A palavra do capitão' : 'A paz no cais',
          outcome: t[1],
          engineAction: duel ? { type: 'rival_duel', name: rival.captainName } : { type: 'arc_rival_act', actId: rival.act, reason: t[1] }
        });
      }
    }
    if (beats.confront) {
      out.push({
        id: `opt-${sceneNumber}-arc-antagonista`,
        label: `Enfrentar ${beats.confront.name}, que ${beats.confront.villainy}`,
        rumo: 'Combate Real',
        prioridade: 'Quem manda no cais',
        risco: 'Ele não luta limpo e o porto inteiro assiste',
        preco: 'Sangue e desgaste',
        outcome: `${cap} atravessa o cais de ${loc} até ${beats.confront.name} e não abaixa os olhos.`,
        suppliesDelta: -1,
        engineAction: { type: 'combat', defenderId: beats.confront.npcId, defenderName: beats.confront.name, techniqueId: 'TEC-001' }
      });
      // Fora da luta, só abrir com a técnica; guarda, água e o resto aparecem dentro da luta (antes eram três opções a mais em toda cena).
      out.push(...buildPowerFightOptions({ id: beats.confront.npcId, name: beats.confront.name }, 'arc-antagonista', ctx).options.filter(o => /-(tecnica|forcar)$/.test(o.id)));
    }
    if (beats.rally) {
      const last = beats.rally.step + 1 >= beats.rally.steps;
      out.push({
        id: `opt-${sceneNumber}-arc-porto`,
        label: last ? `Levar o porto inteiro ao cais e mandar ${beats.rally.name} embora` : beats.rally.step ? `Continuar juntando gente contra ${beats.rally.name}` : `Procurar quem está cansado de ${beats.rally.name} e juntar o porto`,
        rumo: 'O porto contra ele',
        prioridade: 'Que a ilha se livre dele com as próprias mãos',
        risco: 'Alguém pode contar antes da hora',
        preco: 'Horas de conversa e portas fechadas na cara',
        outcome: `${cap} ${hasOwnShip() ? 'deixa a arma no navio' : 'enrola a arma num pano'} e vai conversar.`,
        engineAction: { type: 'arc_antagonist', way: 'povo' }
      });
    }
    if (beats.bribe) {
      out.push({
        id: `opt-${sceneNumber}-arc-acordo`,
        label: `Pagar para ${beats.bribe.name} ir embora`,
        rumo: 'Acordo',
        prioridade: 'Acabar com isso hoje, sem sangue',
        risco: 'Quem paga uma vez fica conhecido por pagar',
        preco: `${Number(beats.bribe.price).toLocaleString('pt-BR')} B$`,
        outcome: `${cap} põe um saco de moedas na mesa e não senta.`,
        engineAction: { type: 'arc_antagonist', way: 'acordo' }
      });
    }
    if (beats.treasure && beats.treasure.holder) {
      const enemy = beats.treasure.estado === 'inimiga';
      out.push({
        id: `opt-${sceneNumber}-arc-tesouro`,
        label: enemy ? `Tomar de ${beats.treasure.holder} o cofre que era de ${beats.treasure.owner}` : `Pedir a ${beats.treasure.holder} o que havia no cofre de ${beats.treasure.owner}`,
        rumo: 'Tesouro',
        prioridade: 'O que ele escondia do porto',
        risco: enemy ? 'Ele vai querer de volta' : 'Ficar devendo a um rival',
        preco: enemy ? 'Uma noite sem dormir' : 'Ouvir a história inteira, contada por ele',
        outcome: enemy ? `${cap} entra no navio de ${beats.treasure.holder} de madrugada e sai com o cofre debaixo do braço.` : `${beats.treasure.holder} empurra o cofre com o pé. "Não serve em ninguém daqui. E você demorou."`,
        engineAction: { type: 'arc_treasure' }
      });
    } else if (beats.treasure) {
      out.push({
        id: `opt-${sceneNumber}-arc-tesouro`,
        label: `Abrir o cofre que ${beats.treasure.owner} guardava`,
        rumo: 'Tesouro',
        prioridade: 'O que ele escondia do porto',
        risco: 'Nem todo tesouro faz bem',
        preco: 'Nenhum',
        outcome: `${cap} força a tampa do cofre de ${beats.treasure.owner}.`,
        engineAction: { type: 'arc_treasure' }
      });
    }
    if (beats.depart && !beats.depart.missing.length) {
      out.push(beats.depart.tide.full
        ? {
          id: `opt-${sceneNumber}-arc-zarpar`,
          label: 'Zarpar agora, com a maré cheia, para fora deste mar',
          rumo: 'Partida',
          prioridade: 'O mar aberto',
          risco: 'O que fica para trás não espera',
          preco: 'Despedidas',
          outcome: `${cap} manda soltar as amarras enquanto a água ainda cobre os esteios.`,
          engineAction: { type: 'arc_depart' }
        }
        : {
          id: `opt-${sceneNumber}-arc-mare`,
          label: 'Esperar a maré cheia no cais para zarpar',
          rumo: 'Partida',
          prioridade: 'Sair com o mar a favor',
          risco: 'Horas paradas no porto',
          preco: 'Paciência',
          outcome: `O bando espera sentado nas caixas, de olho na água subindo nos esteios.`,
          engineAction: { type: 'arc_wait_tide' }
        });
    }
    return out;
  }

  /** Imagem, voz do capitão e bastidor da cena enquanto a ilha cai (crise) e enquanto o bando sai (fuga). */
  const ARC_MOMENTS = {
    crise: {
      emotion: 'A tragédia',
      images: ['O sino toca sem parar, e ninguém sabe quem está puxando a corda.', 'Gente corre para a água, e gente corre da água.', 'A fumaça desce até a altura do peito, e as pessoas se chamam pelo nome.'],
      captain: ['Conta o nosso pessoal. Em voz alta.', 'Vão dizer que fomos nós. Então que vejam o que a gente fez de verdade.', 'Primeiro quem respira. Depois a gente discute.'],
      crew: 'Conta quem falta e grita os nomes no meio da fumaça.',
      place: 'Soldados fecham as ruas que dão no cais, uma por uma.'
    },
    // A mesma crise quando a tragédia foi longe e o jornal alcançou o bando neste porto.
    cerco: {
      emotion: 'A notícia',
      images: ['O jornal passa de mão em mão, e cada mão que solta o papel aponta para o navio.', 'Uma mãe puxa o filho para dentro sem tirar o olho do bando.', 'A venda da esquina fecha no meio do dia. Depois a outra.'],
      captain: ['Nenhum de nós estava lá. Vamos ver a quem isso importa.', 'Deixa eles lerem até o fim. Depois a gente fala.', 'Todo mundo junto. Ninguém anda só neste porto hoje.'],
      crew: 'Lê a notícia duas vezes e dobra o papel bem pequeno.',
      place: 'Soldados descem do navio branco e ficam entre o bando e o mar.'
    },
    fuga: {
      emotion: 'A caçada',
      images: ['Os cartazes ainda estão molhados de cola, e o rosto no papel é conhecido.', 'Lanternas descem o morro em fila, sem pressa de quem já fechou a saída.', 'Do mar vem o som de corrente correndo: estão fechando a barra.'],
      captain: ['Ninguém volta por mala.', 'Se perguntarem quem foi, eu respondo depois. Agora, rema.', 'Olha pra frente. A ilha a gente chora no mar.'],
      crew: 'Solta as velas no escuro e reza para o nó não prender.',
      place: 'Navios de casco branco apagam as luzes e esperam na saída da baía.'
    }
  };

  /** O que cada saída do clímax arrisca e cobra (o ato em si vem de ARC_CLIMAX_ACTS). */
  const ARC_ACT_STAKES = {
    'enfrentar': ['Quem bate numa farda não volta a ser desconhecido', 'Sangue e desgaste', 'Que todos vejam quem apontou o dedo'],
    'tirar-civis': ['O navio pesado foge devagar', 'Espaço, água e o sossego do bando', 'Quem ainda dá para salvar'],
    'destruir-prova': ['Fogo não escolhe papel, e o prédio está cercado', 'Parecer culpado para sempre', 'Que ninguém mais seja preso com papel falso'],
    'gritar-verdade': ['Quem escuta pode não acreditar', 'O capitão vira alvo no ponto mais alto da ilha', 'Que alguém saiba o que aconteceu de verdade'],
    'furar-cerco': ['A corrente do bloqueio já partiu navios maiores', 'O casco', 'Abrir caminho para todo barco que quiser sair'],
    'silencio': ['Quem cala também é procurado', 'O nome do bando', 'Os seus, antes do resto'],
    'fuga-custodia': ['A palavra do Governo pode não valer nada', 'As mãos do capitão nas algemas', 'O bando inteiro fora do porto']
  };

  /**
   * Opções dos arcos 2 a 5 a partir do que o diretor pede (UVP_ARCS.beats). São convites: fora da
   * crise e da fuga, entram depois das opções normais. Texto sem número; o resultado vai para o registro.
   */
  function buildArcsOptions(beats, ctx) {
    const { cap, loc, sceneNumber } = ctx;
    const out = [];
    const add = (key, label, rumo, prioridade, risco, preco, outcome, engineAction) => out.push({ id: `opt-${sceneNumber}-arcos-${key}`, label, rumo, prioridade, risco, preco, outcome, engineAction });
    (beats.acts || []).forEach(x => {
      const st = ARC_ACT_STAKES[x.id];
      add('ato-' + x.id, x.label, 'O ato do capitão', st[2], st[0], st[1], `${cap} olha a ilha uma vez só e escolhe.`, { type: 'arc_climax', actId: x.id });
    });
    if (beats.hold) {
      const st = ARC_ACT_STAKES.silencio;
      add('calar', beats.hold.standing ? 'Continuar calado, de pé, diante da ordem de rendição' : 'Não responder a ninguém e cuidar do próprio bando', beats.hold.standing ? 'O ato do capitão' : 'Silêncio', st[2], beats.hold.standing ? st[0] : 'A ordem de rendição ainda vem', st[1], beats.hold.standing ? `${cap} não abaixa os olhos.` : `${cap} ouve a acusação até o fim.`, { type: 'arc_hold' });
    }
    (beats.third || []).forEach(m => add('terceiro-' + m.id, `Pôr ${m.name} ao lado do capitão na foto do cartaz`, 'O terceiro nome', 'Quem o mundo vai caçar junto', 'Cartaz não se devolve', `O sossego de ${m.name}`, 'O fotógrafo do Governo levanta a câmera no meio da confusão.', { type: 'arc_third', memberId: m.id }));
    (beats.escape || []).forEach(d => add('fuga-' + d.code, `Fugir pelo mar até ${d.name}`, 'Fuga', 'Tirar o bando vivo daqui', 'O bloqueio atira antes de perguntar', 'O casco, e talvez alguém', `${cap} aponta a proa e não espera a maré.`, { type: 'arc_escape', toCode: d.code }));
    if (beats.hide) add('esconder', 'Esconder o bando na ilha e esperar o cerco afrouxar', 'Esconderijo', 'Sair com o navio inteiro', 'Cada dia aqui é mais gente que viu', 'Fome, e a confiança em quem abriu a porta', `${cap} manda apagar as lanternas e largar o cais em silêncio.`, { type: 'arc_hide' });
    if (beats.contractOffer) {
      const c = beats.contractOffer;
      add('contrato-sim', `Aceitar o serviço: ${c.title.toLowerCase()} até ${c.toName}`, 'Serviço', `${Number(c.payout).toLocaleString('pt-BR')} B$ na entrega`, 'Quem paga bem demais costuma esconder alguma coisa', 'A palavra do capitão', `${cap} escuta a proposta até o fim e estende a mão.`, { type: 'arc_contract', choice: 'aceitar' });
      add('contrato-nao', 'Recusar o serviço e guardar o rosto de quem ofereceu', 'Serviço', 'Não dever nada a estranhos', 'Outro bando pode aceitar', 'O dinheiro', `${cap} escuta a proposta até o fim e balança a cabeça.`, { type: 'arc_contract', choice: 'recusar' });
    }
    if (beats.contractDeliver) add('entrega', `Entregar em ${beats.contractDeliver.toName} o que o bando prometeu`, 'Serviço', 'Receber e encerrar a conta', 'O bando não sabe o que está entregando', 'Fazer parte disso', `O bando leva a encomenda até o lugar combinado em ${loc}.`, { type: 'arc_contract', choice: 'entregar' });
    (beats.prep || []).forEach(p => add('preparo-' + p.id, p.label, 'Mau pressentimento', `A gente de ${loc}`, 'Pode não ser nada, e pode chamar atenção', 'Tempo e sono', `${cap} olha ${loc} do convés, conta as lanternas e resolve não esperar.`, { type: 'arc_prep', prepId: p.id }));
    if (beats.rescue) add('resgate', `Tirar ${beats.rescue.name} da cela`, 'Resgate', 'Ninguém fica para trás', 'A guarda espera por isso', 'Sangue, se o alarme tocar', `O bando rodeia a prisão de ${loc} depois que as lanternas mudam de turno.`, { type: 'arc_rescue' });
    if (beats.rescueVoyage) add('rumo-resgate', beats.rescueVoyage.via ? `Zarpar para ${beats.rescueVoyage.via}, no caminho de ${beats.rescueVoyage.place}, onde ${beats.rescueVoyage.name} está preso` : `Zarpar para ${beats.rescueVoyage.place}, onde ${beats.rescueVoyage.name} está preso`, 'Resgate', 'Ninguém fica para trás', 'Porto de Marinha', 'Dias de mar', `${cap} abre a carta na mesa e ninguém pergunta para onde.`, { type: 'arc_voyage', toCode: beats.rescueVoyage.code });
    if (beats.truth) add('verdade', beats.truth.label, 'A verdade', 'Saber quem fez aquilo', 'Pergunta certa em ouvido errado', 'Mexer na ferida de alguém', `${cap} puxa um banco e pergunta baixo.`, { type: 'arc_truth' });
    if (beats.memberDeed) add('feito-tripulante', `Deixar ${beats.memberDeed.name} resolver por conta própria uma encrenca do cais`, 'Nome no mundo', `O nome de ${beats.memberDeed.name}`, 'Pode voltar machucado', 'Confiança', `${cap} cruza os braços e fica no navio. A encrenca é de ${beats.memberDeed.name}.`, { type: 'arc_member_deed', memberId: beats.memberDeed.id });
    if (beats.voyage) add('rumo', beats.voyage.toward ? `Seguir a agulha até ${beats.voyage.name}, no caminho de ${beats.voyage.toward}` : `Zarpar rumo a ${beats.voyage.name}`, 'Rota', 'O próximo pedaço de mar', 'O mar de lá não perdoa erro', 'Dias de viagem', `${cap} marca ${beats.voyage.name} na carta com a ponta da faca.`, { type: 'arc_voyage', toCode: beats.voyage.code });
    return out;
  }

  /** Salto de tempo escolhido: primeiro o convite; na cena seguinte, só as durações. O jogo oferece e nunca pula. */
  function buildTimeSkipOptions(beats, ctx) {
    const { cap, sceneNumber } = ctx;
    const x = beats.skipChoices || beats.skipOffer;
    if (!x) return [];
    const one = (key, o, extra) => Object.assign({ id: `opt-${sceneNumber}-tempo-${key}`, rumo: 'Tempo', engineAction: { type: 'time_skip', choice: key } }, o, extra);
    if (!beats.skipChoices) return [one('pensar', {
      label: `Passar um tempo em ${x.place} treinando`, prioridade: 'O bando inteiro, sem pressa', risco: 'O mundo não espera por ninguém', preco: 'Meses de vida',
      outcome: `${cap} junta o bando em volta da mesa e diz o que está pensando: ficar.`
    })];
    return x.list.map(c => one(c.id, {
      label: `Passar ${c.label} em ${x.place} treinando`, prioridade: 'Voltar melhor do que parou', risco: 'Quem está lá fora também não fica parado', preco: 'O tempo não volta, e a idade vem junto',
      outcome: `${cap} manda desfazer as trouxas. Ninguém sai daqui tão cedo.`
    }, { playerTimeOrder: true })).concat(one('depois', {
      label: 'Deixar para outra hora e seguir', prioridade: 'O próximo porto', risco: 'Outra chance dessas demora', preco: 'Nenhum',
      outcome: `${cap} olha a maré, olha o bando e balança a cabeça.`
    }));
  }

  /** Opções com gente do mundo: aparição rara, bando do chapéu de palha e o amigo que quer treinar. */
  function buildPeopleOptions(who, ctx) {
    const { cap, loc, sceneNumber } = ctx;
    const out = [];
    const add = (key, label, rumo, prioridade, risco, preco, outcome, engineAction) => out.push({ id: `opt-${sceneNumber}-gente-${key}`, label, rumo, prioridade, risco, preco, outcome, engineAction });
    if (who.rare) add('rara', who.rare.label, 'Gente de passagem', 'Uma chance que não volta', 'Não se sabe com quem se está falando', 'Um pouco de coragem', `${cap} atravessa a rua antes que a coragem passe.`, { type: 'rare_meet' });
    if (who.seat) add('assento', `Desafiar ${who.seat.name}, ${who.seat.title}`, 'Luta por assento', 'Um lugar entre os maiores do mar', who.seat.risco, 'Tudo o que o bando tem', `${cap} atravessa o porto inteiro até a mesa de ${who.seat.name}.`, { type: 'seat_challenge', name: who.seat.name });
    if (who.hatHere) {
      who.hatHere.choices.forEach(id => {
        const c = STRAW_HAT_SCENE.choices[id];
        add('chapeu-' + id, c.label, 'Chapéu de palha', 'O que acontece em ' + loc, c.risco, c.preco, `${cap} escolhe um lado antes que a ilha escolha por ele.`, { type: 'straw_hat', choice: id });
      });
    }
    if (who.hatAhead) {
      const a = who.hatAhead;
      add('chapeu-ir', a.invited ? `Atender ao chamado do garoto do chapéu e zarpar para ${a.name}` : `Seguir o boato do chapéu de palha até ${a.name}`, 'Chapéu de palha', 'Chegar antes de tudo acabar', 'Encrenca dos outros também sangra', 'Dias de mar', `${cap} abre a carta e procura ${a.name} com o dedo.`, { type: 'straw_hat', choice: 'ir' });
      if (a.invited) add('chapeu-nao', 'Mandar dizer que desta vez o bando não vai', 'Chapéu de palha', 'O próprio rumo', 'Nenhum: amigo entende', 'Uma festa perdida', `${cap} lê o bilhete duas vezes e balança a cabeça.`, { type: 'straw_hat', choice: 'recusar' });
    }
    if (who.word.help) add('ajuda', `Pedir ajuda a ${who.word.help.name} para o bando não parar`, 'Favor', 'Dinheiro e comida hoje', 'Quem ajuda cobra, e quem não devolve ganha um inimigo', `Devolver ${formatBerries(PROMISE_RULES.help.back)} até o dia ${Number(state.worldDay) + PROMISE_RULES.help.dueDays}`, `${cap} engole o orgulho e bate na porta de ${who.word.help.name}.`, { type: 'give_word', choice: 'ajuda' });
    if (who.word.keep && who.word.keep.errand === 'ajuda') add('cumprir', `Devolver a ajuda de ${who.word.keep.npc}`, 'Palavra dada', `A confiança de ${who.word.keep.npc}`, 'Nenhum', formatBerries(who.word.keep.back), `${cap} conta o dinheiro antes de sair e conta de novo na porta.`, { type: 'give_word', choice: 'cumprir' });
    else if (who.word.keep) add('cumprir', `Entregar o que foi prometido a ${who.word.keep.npc}`, 'Palavra dada', `A confiança de ${who.word.keep.npc}`, 'Nenhum', hasOwnShip() ? 'Um canto do porão' : 'Espaço na mochila', `${cap} atravessa a rua com o embrulho debaixo do braço.`, { type: 'give_word', choice: 'cumprir' });
    if (who.word.ask) add('prometer', `Prometer a ${who.word.ask.name} ${who.word.ask.errand.ask}`, 'Palavra dada', `A confiança de ${who.word.ask.name}`, 'Promessa esquecida vira conversa de cais', 'Voltar aqui a tempo', `${cap} ouve o pedido até o fim.`, { type: 'give_word', choice: 'dar' });
    if (who.friend) add('treino', `Ensinar ${who.friend.name} a se defender`, 'Amizade', `O futuro de ${who.friend.name}`, 'Quem aprende a lutar arruma briga', 'Uma tarde inteira', `${cap} separa dois pedaços de pau e chama ${who.friend.name} para o fundo do cais.`, { type: 'mentor_civil', npcId: who.friend.id });
    return out;
  }

  /** O primeiro barco do bando, para quem juntou o dinheiro antes de achar o do chefe do cais. */
  function boatOption(cap, sceneNumber) {
    return {
      id: `opt-${sceneNumber}-barco`,
      label: 'Comprar um barco usado no fim do porto',
      rumo: 'Navio próprio',
      prioridade: 'Sair deste mar sem pedir carona',
      risco: 'Barco barato tem motivo para ser barato',
      preco: formatBerries(SHIP_RULES.boatPrice),
      outcome: `${cap} anda até o fim do porto, onde ficam os barcos que ninguém quis, e escolhe o menos torto.`,
      engineAction: { type: 'buy_boat' }
    };
  }

  /**
   * Navegação e partes da ilha: a agulha, o revestimento ou a Agulha Eterna que o porto vende e o bando pode
   * pagar, e uma ruína, gruta ou vila escondida que ninguém do bando viu ainda.
   */
  function buildNavOptions(ctx) {
    const { cap, loc, sceneNumber } = ctx;
    const V = window.UVP_VOYAGE_ENGINE;
    const out = [];
    const story = !state.enginesV6.arc1 || state.enginesV6.arc1.status === 'concluido';
    const gear = story && sceneNumber % 3 === 0 ? V.navShop().filter(g => g.kind !== 'gravarPose' && g.price <= Number(state.meta.berries)) : [];
    if (gear.length) out.push(navGearOption(gear[0], cap, sceneNumber));
    const part = story && sceneNumber % 3 === 2 ? V.partsHere().find(p => !p.exploredDay && p.supplies <= Number(state.meta.supplies)) : null;
    if (part) out.push(islandPartOption(part, cap, loc, sceneNumber));
    return out;
  }
  function navGearOption(g, cap, sceneNumber) {
    return { id: `opt-${sceneNumber}-agulha`, label: g.kind === 'revestimento' ? 'Mandar revestir o casco para descer ao fundo' : `Comprar ${g.name}`, rumo: 'Navegação', prioridade: g.hint, risco: 'O bolso mais leve no próximo aperto', preco: formatBerries(g.price), outcome: `${cap} acha a oficina pelo barulho e põe o dinheiro no balcão.`, engineAction: { type: 'buy_nav_gear', gearId: g.id } };
  }
  function islandPartOption(p, cap, loc, sceneNumber) {
    return { id: `opt-${sceneNumber}-parte-${p.id}`, label: `Deixar o cais de ${loc} e procurar ${p.name}`, rumo: p.label, prioridade: p.hint, risco: 'Dias longe do navio', preco: `${p.days} dia(s) e ${p.supplies}% dos mantimentos`, outcome: `${cap} divide a carga, amarra a bota e segue quem jura conhecer o caminho.`, engineAction: { type: 'explore_part', partId: p.id } };
  }

  /** Opções das culturas: o marco na ilha, o que acontece no porto e o boato que dá para seguir. */
  function buildCultureOptions(what, ctx) {
    const { cap, loc, sceneNumber } = ctx;
    const out = [];
    const add = (key, o, rumo, prioridade, outcome, engineAction) => out.push({ id: `opt-${sceneNumber}-cultura-${key}`, label: o.label, rumo, prioridade, risco: o.risco, preco: o.preco, outcome, engineAction });
    if (what.mark) what.mark.options.forEach(o => add('marco-' + o.choice, o, cultureName(what.mark.culture), 'O que está para acontecer em ' + loc, CULTURE_ACT_OUTCOMES[o.choice].replace('{cap}', cap), { type: 'culture_act', choice: o.choice }));
    if (what.event) what.event.options.forEach(o => add('porto-' + o.choice, o, what.event.scope === 'festa' ? 'Festa' : 'No porto', what.event.title, hasOwnShip() ? `${cap} deixa o navio com a vigia e vai ver de perto.` : `${cap} segue o barulho e vai ver de perto.`, { type: 'culture_event', choice: o.choice }));
    if (what.ahead) add('ir', { label: `Seguir a conversa do cais até ${what.ahead.name}`, risco: 'Pode ser só conversa', preco: 'Dias de mar' }, cultureName(what.ahead.culture), 'Chegar antes de tudo acontecer', `${cap} pergunta o rumo duas vezes, a duas pessoas diferentes.`, { type: 'culture_act', choice: 'ir' });
    return out;
  }

  /** Opções de Zonas de Alto Risco (Portal do Vazio, Zonas Perigosas e Portal do Inferno): contenção e combate contra brecha. */
  function buildHighRiskZoneOptions(ctx) {
    const { cap, sceneNumber } = ctx;
    if (typeof window === 'undefined' || !window.UVP_HIGH_RISK_ZONES || !window.UVP_LIVING_WORLD) return [];
    const curCode = state && state.currentIsland && (state.currentIsland.code || state.currentIsland);
    if (!curCode) return [];
    const zone = window.UVP_LIVING_WORLD.highRiskZone(curCode);
    if (!zone) return [];
    const out = [];
    const cont = zone.containment || { level: 50, status: 'tensao' };
    const inv = window.UVP_LIVING_WORLD.evaluateZoneInvasion(zone.code);
    const kindName = zone.kind === 'portal_vazio' ? 'Portal do Vazio' : zone.kind === 'portal_inferno' ? 'Fenda Rubra' : 'Zona Perigosa';
    if (cont.level < 95) {
      out.push({
        id: `opt-${sceneNumber}-zona-contencao`,
        label: `Reforçar a contenção em ${zone.name} (${kindName})`,
        rumo: kindName,
        prioridade: `Contenção em ${cont.status}`,
        risco: 'Fenda instável e exaustão do bando',
        preco: 'Meio dia de vigília sob pressão',
        outcome: `${cap} organiza o bando na borda de ${zone.name} para firmar os selos antes que a rachadura abra mais.`,
        engineAction: { type: 'zone_containment', zoneCode: zone.code, delta: 12 }
      });
    }
    if (cont.status !== 'estavel' || (inv && inv.triggered)) {
      const threatName = (inv && inv.threat && inv.threat.name) || 'ameaça da fenda';
      out.push({
        id: `opt-${sceneNumber}-zona-brecha`,
        label: `Enfrentar a brecha em ${zone.name}: ${threatName}`,
        rumo: 'Invasão de Fenda',
        prioridade: `Conter ${threatName} antes que avance`,
        risco: 'Combate de alto risco',
        preco: 'Sangue e fôlego',
        outcome: `${cap} avança contra a brecha aberta em ${zone.name} antes que ${threatName} ganhe o cais.`,
        engineAction: { type: 'zone_breach_fight', zoneCode: zone.code, threatName }
      });
    }
    return out;
  }

  /** Opções táticas das mecânicas de cultura (Ondas 1 e 2: Semente Verde, Dial, Voto de Aura, Darkin, Bankai). */
  function buildCultureMechanicOptions(ctx, fightOn) {
    const { cap, sceneNumber } = ctx;
    if (typeof window === 'undefined' || !window.UVP_POWER_ENGINE || typeof window.UVP_POWER_ENGINE.getCultureState !== 'function') return [];
    const cs = window.UVP_POWER_ENGINE.getCultureState();
    const sheet = window.UVP_POWER_ENGINE.getPowerSheet ? window.UVP_POWER_ENGINE.getPowerSheet() : null;
    const aff = sheet && sheet.affinityId ? String(sheet.affinityId) : '';
    const out = [];
    if (cs && cs.ki && Number(cs.ki.greenSeeds) > 0 && (fightOn || (state.injuries && state.injuries.length))) {
      out.push({
        id: `opt-${sceneNumber}-cult-semente`,
        label: `Mastigar uma Semente Verde (${cs.ki.greenSeeds} restante${cs.ki.greenSeeds === 1 ? '' : 's'})`,
        rumo: 'Mecânica de Cultura',
        prioridade: 'Recuperar o fôlego na hora',
        risco: 'Estoque finito',
        preco: '1 Semente Verde',
        outcome: `${cap} tira uma semente verde do bolso, mastiga depressa e sente o fôlego voltar aos braços.`,
        engineAction: { type: 'culture_mechanic', action: 'green_seed' }
      });
    }
    if (fightOn && cs && cs.haki && cs.haki.dials && Number(cs.haki.dials.impacto) > 0) {
      out.push({
        id: `opt-${sceneNumber}-cult-dial`,
        label: `Disparar Dial de Impacto (${cs.haki.dials.impacto} carga${cs.haki.dials.impacto === 1 ? '' : 's'})`,
        rumo: 'Mecânica de Cultura',
        prioridade: 'Devolver o golpe com recuo pesado',
        risco: 'Recuo machuca o próprio pulso',
        preco: '1 carga de Dial',
        outcome: `${cap} encaixa a concha na palma e solta a pressão guardada de uma vez.`,
        engineAction: { type: 'culture_mechanic', action: 'dial', dialType: 'impacto' }
      });
    }
    if (fightOn && aff === 'nen' && cs && cs.nen && !cs.nen.vowBroken) {
      out.push({
        id: `opt-${sceneNumber}-cult-voto-nen`,
        label: 'Forçar além do Voto de Aura para virar o combate',
        rumo: 'Mecânica de Cultura',
        prioridade: 'Romper a própria regra em aperto',
        risco: 'Trava técnica severa depois do golpe',
        preco: 'Quebra do voto de Aura',
        outcome: `${cap} cruza a linha que prometeu não cruzar e paga o preço no mesmo instante.`,
        engineAction: { type: 'culture_mechanic', action: 'nen_vow' }
      });
    }
    return out;
  }

  /** O Governo no cais: resposta ao convite dos Corsários ou à ordem do pacto. */
  function buildWarlordOptions(gov, ctx) {
    const { cap, sceneNumber } = ctx;
    return gov.choices.map(id => {
      const c = WARLORD_RULES.choices[id];
      return { id: `opt-${sceneNumber}-governo-${id}`, label: c.label, rumo: c.rumo, prioridade: gov.order ? gov.order.name : 'O assento vago', risco: c.risco, preco: c.preco, outcome: `${cap} ${c.outcome}`, engineAction: { type: 'warlord_pact', choice: id } };
    });
  }

  /**
   * Quem encara um inimigo escolhe também com quê: a técnica que mais fere, uma que abre a guarda e,
   * contra corpo de elemento, a água parada. Os números ficam no motor (UVP_POWER_ENGINE.fightChoices).
   * @param {object} [sight] o que já se sabe do inimigo (roundChoices): só quem leu o elemento dele vê se a técnica rende
   */
  function buildPowerFightOptions(foe, key, ctx, sight) {
    const { cap, sceneNumber } = ctx;
    const f = window.UVP_POWER_ENGINE.fightChoices(foe.id, sceneNumber);
    const out = [];
    const add = (id, label, prioridade, risco, preco, outcome, extra) => out.push({
      id: `opt-${sceneNumber}-${key}-${id}`, label, rumo: 'Combate de poder', prioridade, risco, preco, outcome, suppliesDelta: -1,
      engineAction: Object.assign({ type: 'combat', defenderId: foe.id, defenderName: foe.name, techniqueId: 'TEC-001' }, extra)
    });
    if (f.technique && f.technique.overexert) {
      add('forcar', `Forçar ${f.technique.name} contra ${foe.name}, além do limite`, 'Passar do próprio limite', 'O corpo paga por alguns dias', 'Uma lesão certa', `${cap} já não tem de onde tirar força, e tira assim mesmo.`, { powerTechniqueId: f.technique.id, overexert: true });
    } else if (f.technique) {
      add('tecnica', `Usar ${f.technique.name} contra ${foe.name}`, elementHint(f.technique, sight) || f.technique.note, 'Gastar o que pode faltar depois', 'Energia do poder', `${cap} para de medir ${foe.name} e solta ${f.technique.name}.`, { powerTechniqueId: f.technique.id });
    }
    if (f.setup && sceneNumber % 2 === 0) {
      const how = { defesa: `Segurar o golpe de ${foe.name} com ${f.setup.name}`, suporte: `Preparar o próximo golpe com ${f.setup.name}`, anulacao: `Calar o poder de ${foe.name} com ${f.setup.name}` };
      add('guarda', how[f.setup.kind] || `Abrir a guarda de ${foe.name} com ${f.setup.name}`, 'Fazer o próximo golpe valer mais', 'Dar tempo ao inimigo', 'Energia do poder', `${cap} não tem pressa: primeiro ${f.setup.name}, depois o resto.`, { powerTechniqueId: f.setup.id });
    }
    if (f.water) {
      add('agua', `Arrastar ${foe.name} para a água parada do cais`, 'Calar a fruta dele', f.ownFruit ? 'A fruta do capitão se cala junto' : 'Brigar com água pela cintura', 'Roupa encharcada e fôlego curto', `${cap} agarra ${foe.name} pela gola e os dois caem na bacia do cais, onde a água não corre.`, { inWater: true });
    }
    return { options: out, steelTouches: f.steelTouches };
  }

  /** "Água contra fogo: fere mais", quando o elemento do inimigo já foi lido e a tabela pesa. */
  function elementHint(tech, sight) {
    const foeEl = sight && sight.element && sight.element.id;
    if (!foeEl || !tech.element || tech.edge === 1) return '';
    return `${ELEMENT_TABLE[tech.element].label} contra ${ELEMENT_TABLE[foeEl].label.toLowerCase()}: ${tech.edge > 1 ? 'fere mais' : 'fere menos'}`;
  }

  /** Risco do golpe comum contra quem o aço não encontra. */
  const STEEL_FAILS = 'Aço comum passa por ele e não acha o que cortar';

  /** Opções de ofício: treinar o poder, tirar material raro da ilha e explorar o interior. */
  function buildCraftOptions(ctxNow, ctx) {
    const { cap, loc, sceneNumber } = ctx;
    const out = [];
    const add = (key, label, rumo, prioridade, risco, preco, outcome, engineAction) => out.push({ id: `opt-${sceneNumber}-oficio-${key}`, label, rumo, prioridade, risco, preco, outcome, engineAction });
    const mat = window.UVP_CRAFT_ENGINE.materialHere();
    if (mat) add('material', mat.label, 'Oficina', mat.name, mat.risco, 'Meio dia de trabalho pesado', `${cap} arregaça as mangas e segue quem conhece o caminho.`, { type: 'collect_material', matId: mat.id });
    const sheet = window.UVP_POWER_ENGINE.getPowerSheet();
    // No muro, treinar sozinho não leva a nada: a cena só oferece o treino com quem possa ensinar.
    const lessons = sheet && !sheet.trainedToday && !ctxNow.needsRespiro && sceneNumber % 2 === 0
      ? sheet.systems.map(s => ({ sys: s, master: window.UVP_POWER_ENGINE.masterHere(s.id) })).filter(x => x.master || !(x.sys.gate && x.sys.gate.held)) : [];
    if (lessons.length) {
      const { sys, master } = lessons[(sceneNumber / 2) % lessons.length];
      const what = (sys.id === 'akuma_no_mi' ? 'o poder da fruta' : sys.label) + (master ? (master.name ? ' com ' + master.name : ' com um mestre da ilha') : ', longe dos olhos do cais');
      add('treino', 'Treinar ' + what, 'Treino', sys.gate && sys.gate.held ? sys.gate.text : 'Domínio do próprio poder', 'Chegar cansado na próxima briga', 'Uma tarde inteira e os braços do dia seguinte', `${cap} acha um canto vazio atrás de ${loc} e começa do começo.`, { type: 'train_power', systemId: sys.id });
    }
    // Aula de técnica de selo ou de feitiçaria, com mestre por perto (módulo 16): uma por dia, cena sim, cena não.
    const aula = window.UVP_TECNICAS_MESTRE && sceneNumber % 2 === 1 && !ctxNow.needsRespiro ? window.UVP_TECNICAS_MESTRE.offer(sceneNumber) : null;
    if (aula) {
      const quem = aula.master.name || 'um mestre da ilha';
      add('aula-tecnica', `${aula.done ? 'Voltar à aula' : 'Pedir aula'} de ${aula.tech.name} a ${quem}`, 'Aprendizado', `${aula.tech.school}: aula ${aula.done + 1} de ${aula.tech.lessons}`, 'Chegar cansado na próxima briga', 'Uma tarde inteira com o mestre', `${cap} pede a ${quem} a mesma coisa até a mão aprender.`, { type: 'master_lesson', techId: aula.tech.id });
    }
    const pe = window.UVP_POWER_ENGINE;
    const cure = pe.healingAvailable();
    if (cure) add('cura', `Cuidar do ferimento de ${cure.target === 'Capitão' ? cap : cure.target} com ${cure.name}`, 'Cura', 'Um dia a menos de cama', 'Ficar sem força para a próxima briga', 'Energia do poder', `${cap} pede silêncio e põe a mão perto da ferida.`, { type: 'heal_power', techniqueId: cure.id });
    const second = sceneNumber % 3 === 2 ? pe.secondPathOptions() : [];
    if (second.length) {
      const p = second[Math.floor(sceneNumber / 3) % second.length];
      add('segundo-caminho', `Começar do zero num segundo caminho: ${p.name}`, 'Aprendizado', p.summary, 'Só se escolhe um, e uma vez na vida', 'Uma tarde inteira e o orgulho de quem já era bom', `${cap} volta a ser o pior aluno da sala.`, { type: 'second_path', pathId: p.id });
    }
    const pact = pe.pactOffer(sceneNumber);
    if (pact) add('pacto', `Aceitar o pacto: ${pact.name}`, 'Pacto', 'Força agora, de um lugar errado', pact.price, 'Para sempre', `${cap} olha em volta. Ninguém viu. Então faz que sim.`, { type: 'seal_pact', scene: sceneNumber });
    if (sceneNumber % 3 === 1) add('explorar', `Deixar o cais e explorar o interior de ${loc}`, 'Exploração', 'O que a ilha não mostra a quem só vê o porto', 'Trilha que ninguém varre', 'Horas de caminhada', `${cap} deixa o cheiro de peixe para trás e sobe pela trilha.`, { type: 'scout_place' });
    return out;
  }

  /** Uma frase para a hora em que o dia muda de parte. */
  const PART_TURN_LINES = {
    manha: ['O sol sai devagar, e quem trabalha já estava de pé.', 'Amanhece sem pedir licença, e a água troca de cor.', 'O primeiro galo canta, e ninguém agradece.'],
    tarde: ['O sol passa do alto, e as sombras trocam de lado.', 'O calor da tarde deixa todo mundo mais lento e menos paciente.', 'O sino do meio-dia já bateu, e metade do dia foi embora.'],
    noite: ['A noite cai de uma vez, como faz por aqui.', 'Escurece, e as vozes ficam mais baixas e mais próximas.', 'As lanternas acendem uma por uma, e cada uma esconde um canto.']
  };

  /** Pescaria rende mais para quem nada bem. */
  const catchOf = () => DAY_PART_JOBS.pesca.supplies + (captainSwim() === 'bem' ? RACE_RULES.fishing : 0);

  /** O que só esta parte do dia oferece em terra (DAY_PART_JOBS). null = nada que o capitão possa pagar. */
  function dayPartOption(partId, cap, sceneNumber) {
    const J = DAY_PART_JOBS;
    const id = `opt-${sceneNumber}-hora-${partId}`;
    if (partId === 'manha') return { id, label: 'Descarregar navio no cais com o turno da manhã', rumo: 'Trabalho da manhã', prioridade: 'Dinheiro honesto', risco: 'Ombro moído e capataz sem paciência', preco: 'Horas de sol e de saco nas costas',
      outcome: `${cap} carrega saco por horas ao lado de gente que faz isso todo dia, e recebe o mesmo que ela.`, berriesDelta: J.cais.berries, suppliesDelta: -1, hours: J.cais.hours };
    if (partId === 'tarde') return { id, label: 'Pescar nas pedras enquanto tem luz', rumo: 'Trabalho da tarde', prioridade: 'Comida', risco: 'Voltar com menos do que a fome pede', preco: 'Boa parte da tarde',
      outcome: `${cap} passa horas com a linha na água, perde duas iscas para o mesmo peixe e volta com o balde cheio.`, suppliesDelta: catchOf(), hours: J.pesca.hours };
    return Number(state.meta.berries) < J.rodada.berries ? null : { id, label: 'Pagar uma rodada na taverna e ouvir quem fala demais', rumo: 'Conversa da noite', prioridade: 'Um nome novo', risco: 'Quem paga a rodada também é visto', preco: `${J.rodada.berries.toLocaleString('pt-BR')} B$`,
      outcome: `${cap} paga uma rodada e escuta mais do que fala.`, berriesDelta: -J.rodada.berries, engineAction: { type: 'tavern_round' } };
  }

  /** O preço de fugir, dito antes de fugir. */
  function flightText(flight) {
    return { gente: `${flight.name} fica para trás, e o nome do capitão pesa menos`, bolsa: `Largar ${formatBerries(flight.berries)}, e o nome pesa menos`, peca: 'Largar uma peça do corpo, e o nome pesa menos', nome: 'O cais viu quem saiu primeiro' }[flight.kind];
  }

  /** Texto de um objetivo de luta (BATTLE_GOALS) com os nomes no lugar. */
  function goalText(goal, field, foeName) {
    return BATTLE_GOALS[goal.id][field].replace(/\{who\}/g, goal.who ? goal.who.name : '').replace(/\{foe\}/g, foeName);
  }

  /**
   * O resto da rodada além do golpe: ler o inimigo, usar o lugar ou o que está no baú, falar e mandar no bando. Uma
   * escolha de cada tipo, a que mais serve agora; o resto cabe na ação livre. Todas ficam dobradas em "Mais escolhas" (fold).
   */
  function buildRoundOptions(foe, fight, ctx, act, c) {
    const { cap, bribe, sceneNumber } = ctx;
    const with_ = (type, extra) => Object.assign({ type, defenderId: foe.id, defenderName: foe.name }, extra);
    const out = [];
    if (!c.sight.weak) out.push(act('observar', c.sight.style ? `Procurar o ponto fraco de ${foe.name}` : `Observar como ${foe.name} luta`, 'Leitura', c.sight.style ? 'Achar onde dói' : 'Saber o que vem na próxima rodada', 'Quem olha não bate', 'A vez do capitão', `${cap} para de bater e começa a olhar.`, with_('combat_watch')));
    const prop = c.props[sceneNumber % Math.max(1, c.props.length)];
    if (prop) out.push(act('lugar', prop.label.replace('{foe}', foe.name), 'Usar o lugar', { abre: 'Abrir a guarda', fere: 'Machucar sem encostar', cobre: 'Sair da frente do golpe' }[prop.effect], 'Só dá para usar uma vez', 'A vez do capitão', `${cap} olha em volta antes de olhar para ${foe.name}.`, with_('combat_try', { tryKind: 'ambiente', prop: prop.id, strike: false })));
    const item = c.items.find(x => x.restores === (c.captainPct < 70 ? 'hp' : 'energy'));
    if (item) out.push(act('item', `Usar ${item.name}`, 'Item', item.restores === 'hp' ? 'Recuperar vida' : 'Recuperar a energia do poder', 'Perder a vez de bater', 'O item some depois do uso', `${cap} enfia a mão no bolso sem tirar os olhos de ${foe.name}.`, with_('combat_item', { instId: item.instId })));
    if (c.crew) {
      const order = c.captainPct < 45 ? 'proteger' : c.someoneDown ? 'recuar' : 'avancar';
      if (c.order !== order) {
        const how = { avancar: [(c.foes || []).length > 1 ? `Mandar todo mundo em cima de ${foe.name}` : 'Mandar o bando avançar junto', 'Acabar mais rápido', 'Quem avança apanha', `"Todo mundo, agora!" A voz de ${cap} passa por cima do barulho.`], proteger: ['Mandar o bando proteger o capitão', 'Ganhar fôlego', 'O golpe sobra para quem protege', `"Fecha aqui!" ${cap} chama o bando para perto.`], recuar: ['Mandar o bando recuar', 'Ninguém fica para trás', 'Ficar só na frente', `"Pra trás, todo mundo!" ${cap} fica onde está.`] }[order];
        out.push(act('ordem', how[0], 'Ordem ao bando', how[1], how[2], 'A vez do capitão', how[3], with_('combat_talk', { talk: 'ordem', order })));
      }
    }
    // Só vira escolha a conversa que o capitão vê que pode dar certo; a frase escrita tenta qualquer uma.
    if (c.works.render) out.push(act('render', `Pedir que ${foe.name} largue a arma`, 'Conversa', 'Acabar sem mais sangue', 'Quem fala não bate', 'A vez do capitão', `${cap} para a um passo de ${foe.name}. "Já deu. Larga isso."`, with_('combat_talk', { talk: 'render' })));
    else if (c.works.provocar && !fight.openedGuard) out.push(act('provocar', `Provocar ${foe.name} até a raiva atrapalhar`, 'Conversa', 'Abrir a guarda e tirar o bando da mira', 'O golpe vem com mais força', 'A vez do capitão', c.ground === 'porto' ? `${cap} ri alto, para o cais inteiro ouvir.` : `${cap} ri alto, sem pressa nenhuma.`, with_('combat_talk', { talk: 'provocar' })));
    if (!bribe && !c.boss && c.canPay && c.works.negociar) out.push(act('negociar', `Oferecer dinheiro para ${(c.foes || []).length > 1 ? c.voice : foe.name} parar`, 'Conversa', 'Sair sem cair', 'Fica fama de quem paga para sair', formatBerries(c.price), `${cap} levanta uma mão e, com a outra, mostra a bolsa.`, with_('combat_talk', { talk: 'negociar' })));
    return out.map(o => Object.assign(o, { fold: true }));
  }

  /** O que o capitão ganha ao se defender agora, dito antes: a guarda aguenta, está para quebrar ou não sobe. */
  function guardRisk(c, foeName) {
    if (c.captainOpen) return 'A guarda está aberta e só segura metade';
    if (c.guard <= COMBAT_ROUND.guard.onCaptain.golpe) return 'Mais um golpe quebra a guarda';
    return c.sight.next === 'forte' ? `${foeName} vem forte, e a guarda sente` : 'Defender sempre quebra a guarda';
  }

  /** No meio da briga só existe a briga: bater, defender, cumprir o que se veio fazer, usar o que se tem, falar, comprar a saída ou recuar. */
  /** O que dá para fazer de dentro de uma cela. Sempre há um caminho que não pede dinheiro nem bando. */
  function buildJailOptions(jail, { cap, sceneNumber }) {
    const say = (list) => freshLine(list, sceneNumber, { always: true, rest: 3 });
    const act = (key, label, rumo, prioridade, risco, preco, outcome) => ({ id: `opt-${sceneNumber}-cela-${key}`, label, rumo, prioridade, risco, preco, outcome, engineAction: { type: 'jail_act', choice: key } });
    const out = [];
    if (jail.ready) out.push(act('fugir', 'Sair hoje, na troca da guarda', 'Fuga', 'A porta', 'Quem foge volta para a lista, com a tinta mais fresca', 'Uma noite sem dormir',
      say([`${cap} espera o molho de chaves passar, conta até sete e empurra.`, `A dobradiça que ${cap} vem soltando há dias finalmente cede.`, `${cap} sai pela cozinha, com um balde na mão e a cabeça baixa.`])));
    else out.push(act('plano', 'Estudar a rotina da guarda', 'Fuga', `Plano em andamento (${jail.plan} de ${jail.need})`, 'Olhar demais chama atenção', 'Um dia de cela',
      say([`${cap} conta os passos do guarda: vinte para ir, dezoito para voltar.`, `${cap} descobre qual grade a ferrugem já comeu.`, `${cap} aprende o nome de cada guarda e qual deles cochila.`, `Com uma colher torta, ${cap} raspa a argamassa atrás do balde.`])));
    out.push(act('pagar', 'Pagar o carcereiro para esquecer a chave', 'Suborno', 'Sair hoje', jail.canPay ? 'Quem vende uma vez vende de novo' : 'A bolsa não chega lá', `${Number(jail.fine).toLocaleString('pt-BR')} B$`,
      say([`${cap} fala baixo, e o carcereiro escuta com a mão aberta.`, `${cap} pergunta quanto custa uma chave perdida.`])));
    const waits = jail.crewIn !== null ? 'O bando está lá fora' : jail.freeIn !== null ? 'Uma pena curta' : 'O dia de amanhã';
    out.push(act('esperar', jail.crewIn !== null ? 'Esperar o bando' : 'Deixar o dia passar', 'Paciência', waits, jail.crewIn !== null ? 'Alguém pode se machucar vindo' : 'O mundo anda sem o capitão', 'Um dia de cela',
      say([`${cap} deita no banco de pedra e escuta a rua do outro lado do muro.`, `${cap} divide o pão com um rato e perde a discussão.`, `${cap} marca mais um risco na parede.`, `O preso do lado canta mal a noite inteira, e ${cap} aprende a letra.`])));
    return out;
  }

  function buildFightOptions(fight, ctx) {
    const { cap, sceneNumber, bribe } = ctx;
    const foe = { id: fight.defenderId, name: fight.enemy };
    const c = window.UVP_COMBAT_RESOLVER.roundChoices(foe.id);
    // Em grupo, o objetivo e a saída são com quem puxou a briga, não com quem está de frente agora.
    const chief = ((c.foes || []).find(x => x.lead) || foe).name;
    const power = buildPowerFightOptions(foe, 'luta', ctx, c.sight);
    const say = (list, always) => { const fits = list.filter(x => groundFits(x, c.ground)); return freshLine(fits.length ? fits : list, sceneNumber, { always, rest: 3 }); };
    const act = (key, label, rumo, prioridade, risco, preco, outcome, engineAction) => ({ id: `opt-${sceneNumber}-luta-${key}`, label, rumo, prioridade, risco, preco, outcome, engineAction });
    const to = (type, extra) => Object.assign({ type, defenderId: foe.id, defenderName: foe.name }, extra);
    const answer = c.captainOpen ? 'A guarda do capitão está aberta, e a resposta entra inteira' : c.sight.next ? `${foe.name} ${FOE_TURN_TEXT[c.sight.next]}` : `${foe.name} vai responder`;
    const out = [act('golpe',
      say(fight.round
        ? [`Partir para cima de ${foe.name} de novo`, `Encurtar a distância e bater em ${foe.name}`, `Esperar o erro de ${foe.name} e bater no erro`, `Bater em ${foe.name} onde já dói`]
        : [`Bater primeiro em ${foe.name}`, `Deixar ${foe.name} vir e responder no soco`, `Encurtar a distância e bater em ${foe.name}`], true),
      'Combate Real', 'Acabar com isso', power.steelTouches ? answer : STEEL_FAILS, c.canHeavy ? 'Fôlego e sangue' : 'O pouco fôlego que sobra',
      say([`${cap} não dá tempo para ${foe.name} se arrumar.`, `${cap} entra por baixo da guarda.`, `${cap} finge que vai por um lado e vai pelo outro.`, `${cap} firma o pé e solta o braço.`], true),
      to('combat', { techniqueId: 'TEC-001' })), ...power.options];
    if (c.canHeavy && power.steelTouches) out.push(act('forte', `Soltar um golpe forte em ${foe.name}`, 'Combate Real', 'Quebrar guarda e osso', 'Sai mais devagar que o comum', 'Muito fôlego',
      say([`${cap} puxa o braço até onde ele vai e um pouco mais.`, `${cap} põe o peso do corpo inteiro no golpe.`, `${cap} respira fundo e bate para derrubar.`], true), to('combat', { techniqueId: 'TEC-001', heavy: true })));
    if (c.dying) out.unshift(act('salvar', `Largar a briga e tirar ${c.dying.name} dali`, 'Salvar', `${c.dying.name} ainda respira`, c.dying.left > 1 ? 'Sem ajuda, não dura muito mais' : 'Sem ajuda, não passa de agora', 'A vez de bater',
      say([`${cap} vira as costas para ${foe.name} e corre até ${c.dying.name}.`, `${cap} escorrega no chão molhado, agarra ${c.dying.name} pela gola e puxa.`], true), to('combat_save')));
    if (c.canPursueGoal) out.push(act('objetivo', goalText(c.goal, 'act', chief), 'Objetivo', goalText(c.goal, 'title', chief), goalText(c.goal, 'risk', chief), 'A vez de bater',
      { salvar: `${cap} vira as costas para ${chief} e vai atrás de ${c.goal.who && c.goal.who.name}.`, carga: `${cap} mete a mão na carga em vez de meter a mão em ${chief}.`, porta: `${cap} planta os pés e não sai dali.`, lider: `${cap} abre caminho no ombro, de olho só em ${chief}.` }[c.goal.id], to('combat_goal')));
    out.push(act('defesa', 'Erguer a guarda e aguentar o golpe', 'Defesa', 'Recuperar fôlego', guardRisk(c, foe.name), 'A vez de bater',
      say([`${cap} fecha os braços e espera.`, `${cap} deixa ${foe.name} vir, de guarda alta.`, `${cap} segura o ar e protege a cabeça.`], true), to('combat_guard')));
    out.push(...buildRoundOptions(foe, fight, ctx, act, c));
    if (bribe) out.push(act('acordo', `Parar a briga e pagar para ${chief} ir embora`, 'Acordo', 'Acabar com isso hoje', 'Quem paga uma vez fica conhecido por pagar', `${Number(bribe.price).toLocaleString('pt-BR')} B$`, `${cap} baixa a guarda e põe um saco de moedas no chão, entre os dois.`, { type: 'arc_antagonist', way: 'acordo' }));
    out.push(act('recuar', `Recuar e deixar ${chief} para outro dia`, 'Recuo', 'Sair de pé', fight.openedGuard ? 'Pouco: a guarda de lá está aberta' : 'Um golpe na saída', flightText(c.flight),
      say([`${cap} recua sem dar as costas, passo por passo.`, `${cap} derruba uma pilha de caixas no caminho e sai por trás dela.`, `${cap} escolhe a rua mais estreita e some nela.`], true),
      to('combat_retreat')));
    return out;
  }

  /** Quantos são de cada lado, para o risco de encarar um grupo. */
  function headCount(many, withMe, cap) { return `São ${COUNT_WORDS[many]}. Do lado de ${cap}, ${withMe ? `contando com ${cap}, ${COUNT_WORDS[withMe + 1]}` : 'mais ninguém'}`; }

  /** Uma transação da cena que devolve a resposta do motor (com o recado dele), e não o recibo da transação. */
  function sceneMove(name, execute) {
    let out = null;
    const tx = window.UVP_TRANSACTION_ENGINE.run({ name, engines: ['UVP_NARRATIVE_ENGINE', 'UVP_COMBAT_RESOLVER'], execute: () => { out = execute(); return out; } });
    return tx.ok || (out && !out.ok) ? out : { ok: false, msg: tx.error || 'Nada mudou.' };
  }

  /** Muda o grupo do capitão (`change` é a chamada do motor) e refaz a conta que a escolha de encarar mostra na mesma cena. */
  function changeParty(change) {
    return sceneMove('Grupo de luta na cena', () => {
      const r = change(window.UVP_COMBAT_RESOLVER);
      if (!r.ok) return r;
      const o = ((state.currentScene || {}).options || []).find(x => x.soloRisk && x.engineAction && x.engineAction.type === 'combat');
      if (o) {
        const many = window.UVP_COMBAT_RESOLVER.groupView(o.engineAction.defenderId).length;
        o.risco = many > 1 ? headCount(many, r.members.length, state.meta.captainName || 'O capitão') : o.soloRisk;
      }
      return r;
    });
  }

  /**
   * O capitão passa a mirar em outro inimigo da luta de grupo. Não gasta a vez: muda quem está de frente no placar e refaz as escolhas da
   * mesma cena.
   */
  function retarget(foeId) {
    const scene = state.currentScene;
    const fight = scene && scene.combatState;
    if (!fight || !fight.active || !fight.enemies) return { ok: false, msg: 'Não há outro alvo nesta luta.' };
    return sceneMove('Troca de alvo na cena', () => {
      const r = window.UVP_COMBAT_RESOLVER.setTarget(foeId);
      if (!r.ok) return r;
      const c = window.UVP_COMBAT_RESOLVER.roundChoices(r.foeId);
      Object.assign(fight, { defenderId: r.foeId, enemy: r.name, foeHp: r.vitals.hp, foeMaxHp: r.vitals.maxHp, sight: Object.assign({}, c.sight), openedGuard: false,
        enemies: fight.enemies.map(x => Object.assign({}, x, { target: x.id === r.foeId })) });
      // Pagar o chefe do cais é com ele, seja quem for o alvo: essa escolha fica.
      const kept = (scene.options || []).find(o => o.engineAction && o.engineAction.type === 'arc_antagonist');
      const list = buildFightOptions(fight, { cap: state.meta.captainName || 'O capitão', sceneNumber: scene.id, bribe: null });
      scene.options = kept ? list.slice(0, -1).concat(kept, list.slice(-1)) : list;
      return r;
    });
  }

  /**
   * Título da cena a partir da escolha feita: "Pescar nas pedras", "Treinar Haki". Sem escolha
   * (primeira cena, volta de viagem), a parte do dia e o lugar: "Manhã em Enseada da Bruma Serena".
   */
  function sceneTitleFromChoice(label, loc, partLabel) {
    if (/^(Investigar pistas|Perguntar aos barcos que cruzam)/.test(String(label || ''))) return `Atrás de pistas em ${loc || 'Docas'}`.slice(0, 52);
    let t = String(label || '').replace(/\s*\([^)]*\)\s*/g, ' ').replace(/["“”]/g, '').split(/[:;,.!?]| e depois | enquanto | para (?=ouvir|ver|saber)/)[0].replace(/\s+/g, ' ').trim();
    if (t.length > 44) t = t.slice(0, 44).replace(/\s+\S*$/, '');
    if (t.length >= 6) return t.charAt(0).toUpperCase() + t.slice(1);
    const where = loc || 'Docas';
    return partLabel ? `${partLabel} em ${where}` : where;
  }

  function generateScene({ sceneNumber, worldDay, label, outcome, state, cap, sideCrew, snap, fight, actionType }) {
    const liveCtx = buildLiveNarrativeContext(state);
    const loc = liveCtx ? liveCtx.locationName : sanitizeLiteraryText(state.meta.location || 'Enseada da Bruma Serena');
    const weather = state.meta.weather || 'Brisa salgada, névoa baixa';
    const sea = state.meta.seaCondition || 'Mar calmo';
    // Facção mais presente no mar onde a cena está (calor dela ali, mundo vivo), não pelo número da cena.
    const lwPresence = (typeof window !== 'undefined' && window.UVP_LIVING_WORLD && typeof window.UVP_LIVING_WORLD.presenceIn === 'function')
      ? window.UVP_LIVING_WORLD.presenceIn(window.UVP_LIVING_WORLD.weatherHere().region) : [];
    const topFac = (lwPresence.length && Array.isArray(state.factions)) ? (state.factions.find(f => f.id === lwPresence[0].id) || null) : null;
    const topFruit = (state.fruits && state.fruits.length) ? state.fruits[sceneNumber % state.fruits.length] : null;
    const activeDC = (state.delayedConsequences || []).find(d => d.status === 'ativa');
    const sysBrief = (typeof window !== 'undefined' && window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.getCompactBrief === 'function')
      ? window.UVP_SYSTEMIC_ENGINES.getCompactBrief()
      : null;

    const directorBeat = (liveCtx && liveCtx.director && liveCtx.director.beat) || 'exploracao';
    // Quem apanhou feio não aparece na rua como se nada fosse.
    const part = dayPartOf(UVP_CLOCK.getMinute());
    // Quem está em casa, no campo ou no mar a esta hora (rotina) não está na rua para a cena achar.
    const outside = (n) => { const rec = window.UVP_NPC_ENGINE.findKnown(n.id); return !rec || !window.UVP_NPC_ENGINE.placeNow(rec).away; };
    const liveNpcs = ((liveCtx && liveCtx.liveNpcs) || []).filter(n => outside(n) && !window.UVP_COMBAT_RESOLVER.isBeaten(n.id) && !(fight && [fight.defenderId].concat((fight.enemies || []).map(x => x.id)).some(id => String(n.id).toUpperCase() === String(id).toUpperCase())));
    const leadNpc = liveNpcs.length ? liveNpcs[sceneNumber % liveNpcs.length] : null;
    // Favor se pede a quem não é o problema: nem o chefe do cais nem o capitão rival.
    const arcBoss = state.enginesV6.arc1 && state.enginesV6.arc1.antagonist;
    const foes = [arcBoss && !arcBoss.resolved && arcBoss.npcId, state.rivalCrew && state.rivalCrew.captainNpcId].filter(Boolean).map(id => String(id).toUpperCase());
    const favorable = liveNpcs.filter(n => !foes.includes(String(n.id).toUpperCase()));
    // Um mistério por vez: o que já tem pista segue na frente; sem pista, a ilha escolhe sempre o mesmo.
    // (Antes trocava a cada cena, e a opção "Investigar" mudava de assunto toda hora.)
    const activeMystery = (() => {
      const list = (liveCtx && liveCtx.publicMysteries) || [];
      if (!list.length) return null;
      const started = list.filter(m => Number(m.cluesFound) > 0).sort((a, b) => Number(b.cluesFound) - Number(a.cluesFound) || String(a.id).localeCompare(String(b.id)));
      if (started.length) return started[0];
      const key = String((state.currentIsland && state.currentIsland.code) || loc || '');
      let h = 0; for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
      return list[h % list.length];
    })();
    const voyageActive = Boolean(liveCtx && liveCtx.voyage && liveCtx.voyage.active);
    const activeInjuries = (liveCtx && liveCtx.injuries) || [];
    // A ferida de uma derrota dura dias, mas só os primeiros prendem ao descanso: depois a briga volta, com o corpo ruim.
    const oldAche = (state.injuries || []).some(i => i && i.cause === 'COMBAT_DEFEAT' && Number(state.worldDay) - Number(i.startedDay) >= COMBAT_FLOW.defeat.bedDays);
    // Marca leve de luta dói, mas não prende ninguém à cama.
    const marked = (state.injuries || []).some(i => i && i.cause === 'COMBAT_MARK');
    const bedridden = activeInjuries.length > (oldAche ? 1 : 0) + (marked ? 1 : 0);
    const localRep = (liveCtx && liveCtx.reputation) ? liveCtx.reputation.local : 0;
    const islandRep = islandReputationIn(state, state.currentIsland);

    // Arcos 2 a 5: na crise e na fuga a cena inteira é aquilo; fora delas, o diretor só acrescenta convites.
    const arcsBeats = (typeof window !== 'undefined' && window.UVP_ARCS && !voyageActive) ? window.UVP_ARCS.beats(sceneNumber) : null;
    const arcMoment = arcsBeats && arcsBeats.replace ? arcsBeats.phase : null;
    const moment = arcMoment ? ARC_MOMENTS[arcMoment === 'crise' && arcsBeats.far ? 'cerco' : arcMoment] : null;

    // Briga em andamento: a cena inteira é ela, até alguém cair ou sair. A crise de um arco passa na frente.
    const fightOn = Boolean(fight && fight.active && !arcMoment);
    // Preso: a cena inteira é a cela, até alguém abrir a porta.
    const jail = moment || fightOn || !window.UVP_LIVING_WORLD ? null : window.UVP_LIVING_WORLD.jailView();
    const calm = !moment && !fightOn && !jail;
    const mourn = window.UVP_LIVING_WORLD ? window.UVP_LIVING_WORLD.mourningView() : { waiting: null, mourning: null };

    // Conversa: a que o capitão abriu ou respondeu nesta cena, ou a que alguém puxa agora (ADR 0035).
    const turnOf = (list) => list.map((_, i) => list[(i + sceneNumber) % list.length]);
    const talkIds = voyageActive ? [] : turnOf(favorable).map(n => n.id);
    const bandOffers = calm && !bedridden && window.UVP_CREW_ENGINE && window.UVP_CRAFT_ENGINE ? window.UVP_CREW_ENGINE.sceneOffers(sceneNumber).concat(window.UVP_CRAFT_ENGINE.portOffers(sceneNumber)) : [];
    const talk = !calm || !window.UVP_NPC_ENGINE ? null : window.UVP_NPC_ENGINE.talkView(sceneNumber)
      || (fight || mourn.waiting || (arcsBeats && (arcsBeats.skipReport || arcsBeats.skipChoices || arcsBeats.skipOffer)) || bandOffers.some(o => o.press || o.first) || TALK_WAITS.includes(actionType) ? null : window.UVP_NPC_ENGINE.openTalk(sceneNumber, { ids: talkIds, crewId: sideCrew ? sideCrew.id : '', mystery: activeMystery }));

    const lbl = (label || '').toLowerCase();
    let tone = 'bold';
    if (lbl.includes('combate') || lbl.includes('soco') || lbl.includes('lâmina') || lbl.includes('espadachim') || lbl.includes('briga') || lbl.includes('armadilha') || lbl.includes('confronto')) {
      tone = 'combat';
    } else if (lbl.includes('investigar') || lbl.includes('boato') || lbl.includes('taverna') || lbl.includes('ouvir') || lbl.includes('pista') || lbl.includes('mistério')) {
      tone = 'investigate';
    } else if (lbl.includes('navio') || lbl.includes('treinar') || lbl.includes('casco') || lbl.includes('mantimento') || lbl.includes('maré') || lbl.includes('travessia') || voyageActive) {
      tone = 'nautical';
    } else if (lbl.includes('conversar') || lbl.includes('acordo') || lbl.includes('aliado') || lbl.includes('negociar') || lbl.includes('favor') || directorBeat === 'politica') {
      tone = 'diplomatic';
    } else if (directorBeat === 'combate') {
      tone = 'combat';
    }

    const ending = fight && !fightOn ? FIGHT_END_VOICES[fight.result] : jail ? JAIL_VOICES : null;
    const capLines = ending || (fightOn ? null : CAP_BY_ACTION[actionType]) || CAP_VOICES[fightOn ? 'combat' : fight || tone !== 'combat' ? tone : 'bold'] || CAP_VOICES.bold;

    // Imagem, movimento e pressão (guia, seção 3). Sem nós, hPa, porcentagem nem "Dia N".
    const pickOf = (arr) => arr[Math.abs(Number(sceneNumber) || 0) % arr.length];
    const region = regionForProse(state);
    // Só entra frase que cabe no lugar: nada de taverna em alto-mar nem de convés para quem não tem navio.
    const place = { atSea: voyageActive, ship: hasOwnShip(state) };
    const hour = parseInt(state.sceneTimeHour, 10);
    const fresh = (list, opts) => freshLine((list || []).filter(x => { const t = typeof x === 'string' ? x : x && x.text; return placeFits(t, place) && hourFits(t, hour) && (!fight || groundFits(t, fight.ground)); }), sceneNumber, opts);
    // A virada da parte do dia aparece uma vez, na cena em que acontece.
    const partBefore = state.currentScene && state.currentScene.dayPart;
    const turnLine = !calm || !partBefore || partBefore === part.id ? '' : fresh(PART_TURN_LINES[part.id].map((text, i) => ({ key: `virada-${part.id}-${i}`, text })));
    const hazardLine = moment || !sysBrief ? '' : fresh(HAZARD_LINES[sysBrief.hazardLevel]);
    const moved = sanitizeNarrativeOutput(outcome);
    let openingText;
    if (voyageActive && !fightOn) {
      const v = liveCtx.voyage;
      const dest = placeNameForProse(v.toLocId);
      const pressure = fresh(v.water < 30 ? ['Os barris de água já soam ocos quando alguém bate.', 'A concha raspa no fundo do barril, e todo mundo ouve.', 'Alguém lambe a chuva da vela e não acha graça.']
        : v.food < 30 ? ['A ração encolheu de novo no prato de todo mundo.', 'A bolacha dura virou assunto, e depois virou briga.', 'Pescaram duas vezes hoje. O balde voltou vazio nas duas.']
          : v.daysRemaining <= 1 ? [{ key: 'chegada-1', text: `${dest} deve aparecer antes da próxima maré.` }, { key: 'chegada-2', text: `Tem pássaro de terra no mastro. ${dest} tá perto.` }]
            : v.daysRemaining <= 3 ? [{ key: 'perto-1', text: `Ainda tem uns dias de mar até ${dest}.` }, { key: 'perto-2', text: `Na carta, ${dest} já cabe entre dois dedos.` }, { key: 'perto-3', text: 'A água muda de cor, e ninguém confia nela ainda.' }]
              : [{ key: 'longe-1', text: `${dest} ainda tá longe.` }, { key: 'longe-2', text: `Nem sinal de ${dest}, só água para todo lado.` }, { key: 'longe-3', text: 'Um navio cruza o horizonte e não muda de rumo.' }, { key: 'longe-4', text: 'De noite, a única luz é a do próprio convés.' }]);
      const roughSea = sysBrief && (sysBrief.hazardLevel === 'Elevado' || sysBrief.hazardLevel === 'Borrasca');
      const seaSky = fresh(roughSea ? ['Mar aberto, e o tempo virando.', 'A água fica escura antes do céu.', 'O horizonte sumiu faz uma hora.']
        : [{ key: 'mar-1', text: `${weather} em mar aberto.` }, { key: 'mar-2', text: `${weather}, e nenhuma terra à vista.` }, { key: 'mar-3', text: `${weather}. O casco corta a água e o resto é silêncio.` }], { always: !moved });
      openingText = [seaSky, moved, turnLine, hazardLine, pressure].filter(Boolean).join(' ');
    } else if (moment) {
      openingText = [moved, pickOf(moment.images)].filter(Boolean).join(' ');
    } else if (fight) {
      // A troca de golpes abre a cena; no meio dela, só uma imagem de briga. Antes do primeiro golpe, nenhuma.
      const sky = (fight.skies || []).flatMap(k => SKY_IMAGES[k] || []);
      openingText = [moved, fightOn && fight.round ? (sceneNumber % 2 ? fresh(sky) : '') || fresh(GROUND_IMAGES[fight.ground] || BEAT_IMAGES.combate) : ''].filter(Boolean).join(' ');
    } else if (jail) {
      const coming = jail.crewIn === null ? '' : fresh(jail.crewIn <= 1 ? JAIL_LINES.perto : JAIL_LINES.bando);
      openingText = [moved, turnLine, fresh(JAIL_LINES[jail.side === 'marinha' ? 'marinha' : 'cacador'], { always: !moved }), coming].filter(Boolean).join(' ');
    } else {
      // A cena abre pelo que o capitão fez. Em volta, no máximo uma imagem, e só de vez em quando:
      // antes eram quatro ou cinco frases de cenário por cena (céu, imagem, hora, região), e elas se repetiam.
      const rough = sysBrief && (sysBrief.hazardLevel === 'Elevado' || sysBrief.hazardLevel === 'Borrasca');
      const skyLine = () => fresh(rough ? [{ key: 'virando-1', text: `Tempo virando sobre ${loc}.` }, { key: 'virando-2', text: `Em ${loc}, já tem gente pregando tábua na janela.` }]
        : [{ key: 'ceu-1', text: `${weather} sobre ${loc}.` }, { key: 'ceu-2', text: `${weather}, e ${loc} segue no próprio passo.` }, { key: 'ceu-3', text: `${weather}. No cais de ${loc}, a carga não para de chegar.` }], { always: !moved });
      const scenery = talk && talk.say ? '' : turnLine || hazardLine || (!moved ? skyLine() : sceneNumber % 3 === 0 ? skyLine() : sceneNumber % 3 === 1 ? fresh(BEAT_IMAGES[directorBeat] || BEAT_IMAGES.exploracao) : '');
      openingText = moved ? [moved, scenery].filter(Boolean).join(' ') : [scenery, fresh(REGION_LINES[region])].filter(Boolean).join(' ');
    }

    const capSpeech = talk && talk.say ? talk.say : moment ? pickOf(moment.captain) : fresh(capLines, { always: true });
    const paragraphs = [
      {
        speaker: 'Narrador',
        emotion: voyageActive && !fight ? 'Travessia' : moment ? moment.emotion : fight ? FIGHT_EMOTIONS[fight.result] : jail ? 'Atrás das grades' : 'Chegada',
        text: openingText
      },
      {
        speaker: cap,
        emotion: 'Voz do capitão',
        text: `"${capSpeech}"`
      }
    ];

    if (talk && talk.answer) paragraphs.push({ speaker: talkSpeaker(talk), emotion: talk.open ? 'Responde' : 'Encerra a conversa', text: `"${talk.answer}"` });
    // Ambiente: no máximo dois parágrafos por cena, e nenhum no meio de uma conversa. Antes eram até sete, sem ligação entre si.
    let extras = 0;
    const room = () => !talk && extras < 2;
    const ambient = (p) => { extras += 1; paragraphs.push(p); };

    // A última rodada fecha com a cena de como tudo acabou e do que ficou. A IA não troca este parágrafo.
    if (fight && !fightOn && fight.closing) paragraphs.push({ speaker: 'Narrador', emotion: 'Cena final', text: fight.closing });

    // A volta de um salto de tempo: o que mudou, contado uma vez, só nesta cena. A IA não troca estes parágrafos.
    const skipReport = (arcsBeats && arcsBeats.skipReport) || null;
    if (skipReport) skipReport.parts.forEach(p => paragraphs.push({ speaker: 'Narrador', emotion: p.emotion, text: p.text }));

    // Luto: enquanto dura, alguém repara no lugar vazio.
    if (calm && mourn.mourning) {
      const grief = fresh(GRIEF_LINES.map((text, i) => ({ key: `luto-${mourn.mourning.name}-${i}`, text: text.replace(/\{quem\}/g, mourn.mourning.name) })), { rest: 6 });
      if (grief) paragraphs.push({ speaker: 'Narrador', emotion: 'Luto', text: grief });
    }

    // Alguém do bando fala: primeiro do que acabou de acontecer; se sobrar espaço, no fim, com a voz do ofício.
    // Falas por função (classe), nunca por nome fixo: qualquer tripulante que a narração trouxer serve.
    const crewSays = (lines, rest, data) => {
      // Sem fala descansada, a pessoa fica calada: melhor que repetir a de ontem.
      const line = fresh(lines, { rest });
      const role = window.UVP_CREW_ENGINE.crewClassText(sideCrew) || sideCrew.role;
      if (line) ambient({ speaker: `${sideCrew.name} (${role})`, emotion: (data && data.emotion) || 'A bordo', text: `"${line}"` });
      return Boolean(line);
    };
    const reacted = Boolean(sideCrew && calm && room() && crewSays(CREW_REACTIONS[reactionOf(fight, actionType, hasOwnShip(state))], 30, null));

    // Consequência física real de ferimentos permanentes ativos (UVP_DIRECTOR_ENGINE.respectInjuries)
    // O corpo lembra de vez em quando; a mesma ferida não abre toda cena.
    if (activeInjuries.length > 0 && !fightOn && room() && fresh([{ key: 'ritmo-corpo', text: 'corpo' }], { rest: 5 })) {
      ambient({
        speaker: 'Narrador',
        emotion: 'O corpo cobra',
        text: `${sanitizeNarrativeOutput(activeInjuries.slice(0, 2).map(t => String(t).replace(/\s*\(.*$/, '')).join(' e ')).replace(/^./, c => c.toUpperCase())} ${fresh(['ainda cobra cada movimento brusco. Alguém já deixou atadura limpa do lado da rede, antes de ser pedido.', 'lateja quando o tempo muda, e o tempo mudou.', 'faz qualquer escada parecer mais alta.', 'não deixa ninguém dormir do lado preferido.'], { always: true })}`
      });
    }

    if (activeDC && calm && room()) {
      const dcTitle = sanitizeNarrativeOutput(activeDC.title);
      const dcLine = fresh([
        { key: 'mal-resolvida-1', text: `${dcTitle} ainda tá no ar. No cais, duas conversas param quando o bando passa.` },
        { key: 'mal-resolvida-2', text: `Ninguém fala em voz alta, mas é de ${dcTitle} que estão falando.` },
        { key: 'mal-resolvida-4', text: `${dcTitle}. Ninguém disse em voz alta, mas foi nisso que todo mundo pensou.` },
        { key: 'mal-resolvida-3', text: `${dcTitle}: alguém escreveu isso a carvão no muro, e alguém tentou apagar.` }
      ]);
      if (dcLine) ambient({ speaker: 'Narrador', emotion: 'Coisa mal resolvida', text: dcLine });
    }

    if (calm && !skipReport && room()) {
      // Cada manchete e cada boato chegam uma vez; o que o porto já leu não volta como novidade.
      // E notícia não vem em toda cena: o correio também dorme.
      const newsDay = Boolean(fresh([{ key: 'ritmo-noticia', text: 'noticia' }], { rest: 3 }));
      const headline = !newsDay ? '' : fresh(((liveCtx && liveCtx.headlines) || []).slice(0, 4).map(h => sanitizeNarrativeOutput(h)), { once: true, inOrder: true });
      const rumor = headline || !newsDay ? '' : fresh(window.UVP_LIVING_WORLD.rumorsHere().slice(0, 4).map(x => sanitizeNarrativeOutput(x && x.spreadVersion)), { once: true, inOrder: true });
      if (headline) {
        const lead = fresh(['A gazeta chega molhada no barco do correio:', 'A gaivota do jornal larga o rolo no meio da rua:', 'Alguém lê a gazeta em voz alta para quem não sabe ler:', 'Na porta da taverna, a primeira página já tá pregada:', 'O pássaro do correio pousa, larga o rolo e cobra na hora:', 'A gazeta é de anteontem, mas é a que tem:'], { always: true });
        const aside = activeMystery && !voyageActive ? mysteryTalk(activeMystery.title, sceneNumber) : '';
        ambient({ speaker: 'Narrador', emotion: 'Notícia do mar', text: `${lead} ${quoted(headline)}${aside ? ' ' + aside : ''}` });
      } else if (rumor) {
        const tail = fresh(['Quem conta já não lembra quem contou primeiro.', 'Na mesa do lado, a mesma história já tem outro final.', 'Metade do balcão acredita. A outra metade pagou para ouvir.']);
        ambient({ speaker: 'Narrador', emotion: 'Boato', text: `${fresh(voyageActive ? ['De borda a borda, um pesqueiro grita o que ouviu:', 'Um barco que cruza a rota troca peixe por conversa:', 'Na garrafa que alguém pescou tinha um bilhete:'] : ['Entre os barris da orla, corre um boato:', 'A lavadeira conta para quem passa:', 'No balcão, uma história anda de copo em copo:', 'Um carregador jura que é verdade:'], { always: true })} ${quoted(rumor)}${tail ? ' ' + tail : ''}` });
      }
    }

    if (sideCrew && calm && !reacted && sceneNumber % 2 === 0 && room()) {
      const sideClass = window.UVP_CREW_ENGINE.memberClass(sideCrew);
      // A subclasse decide primeiro (Combatente/Atirador fala como atirador), depois a classe e a função escrita.
      const pData = (sideClass && sideClass.subclass && Object.values(CREW_PERSONAS).find(pp => pp.match.test(sideClass.subclass)))
        || (sideClass && Object.values(CREW_PERSONAS).find(pp => pp.classes.includes(sideClass.classId)))
        || Object.values(CREW_PERSONAS).find(pp => pp.match.test(String(sideCrew.role || '')));
      if (pData) crewSays(pData.dialogues, 14, pData);
    }

    // Presença viva real de agentes do UVP_NPC_BRAIN (mortos são estritamente excluídos)
    if (!voyageActive && leadNpc && calm && room()) {
      const repLine = () => fresh(REPUTATION_LINES[{ Proibida: 'proibida', Aliada: 'aliada' }[islandPosture(islandRep).posture] || (islandRep <= -10 ? 'ruim' : islandRep >= 10 ? 'boa' : 'neutra')]);
      const who = (typeof window !== 'undefined' && window.UVP_NPC_ENGINE) ? window.UVP_NPC_ENGINE.presenceLabel(leadNpc.id) : '';
      const rec = (typeof window !== 'undefined' && window.UVP_NPC_ENGINE) ? window.UVP_NPC_ENGINE.findKnown(leadNpc.id) : null;
      const ways = PRESENCE_LINES[rec && rec.ageGroup === 'crianca' ? 'crianca' : rec && rec.kind && rec.kind !== 'civil' ? 'lutador' : 'civil'];
      // Quem não aparece há algumas cenas é sempre apresentado; quem segue ali só volta com um gesto novo.
      const introduce = Boolean(fresh([{ key: 'presenca|' + leadNpc.name, text: leadNpc.name }]));
      const doing = fresh(ways, { always: introduce });
      // Um gesto novo também conta como aparição: sem isto a pessoa era reapresentada logo depois, com o gesto antigo.
      if (doing && !introduce) fresh([{ key: 'presenca|' + leadNpc.name, text: leadNpc.name }], { always: true });
      // Pessoa conhecida aparece pelo ofício ou pelo jeito de lutar, nunca por facção ou objetivo cru.
      // Só aparece quando a pessoa entra em cena; quem já está ali não ganha um gesto novo a cada cena.
      const seen = doing && introduce ? `Nas docas de ${loc}, ${leadNpc.name}${who ? `, ${sanitizeNarrativeOutput(who)},` : ''} ${doing}.` : '';
      // Como a ilha recebe o bando volta de tempos em tempos, mesmo sem gente nova no cais.
      const welcome = seen ? repLine() : fresh([{ key: 'ritmo-recepcao', text: 'recepcao' }], { rest: 6 }) ? repLine() : '';
      if (seen || welcome) ambient({ speaker: 'Narrador', emotion: 'No cais', text: [seen, welcome].filter(Boolean).join(' ') });
    }

    // O porto repara no corpo do capitão (raça), de vez em quando. As falas moram no códex de regras (RACES[].lines).
    if (!voyageActive && calm && room()) {
      const notices = captainRace().lines.filter(l => !l.at || l.at.includes(region)).map(l => ({ key: 'raca|' + l.text, text: l.text.replace(/\{cap\}/g, cap) }));
      if (notices.length && fresh([{ key: 'ritmo-raca', text: 'raca' }], { rest: 7 })) {
        const notice = fresh(notices, { rest: 20 });
        if (notice) ambient({ speaker: 'Narrador', emotion: 'Quem olha', text: notice });
      }
    }

    // O que mudou na vida de alguém do bando nestes dias, contado uma vez.
    if (calm && window.UVP_CREW_ENGINE) {
      const told = fresh(window.UVP_CREW_ENGINE.news(), { once: true, inOrder: true });
      if (told) paragraphs.push({ speaker: 'Narrador', emotion: 'O bando', text: told });
      const shared = window.UVP_CREW_ENGINE.lifeOfScene(sceneNumber);
      if (shared && room()) ambient({ speaker: 'Narrador', emotion: 'Vida entre eles', text: shared.text });
    }

    // Gente de passagem e o bando do chapéu de palha: um sinal na prosa e o convite nas opções.
    const people = (!voyageActive && calm && typeof window !== 'undefined' && window.UVP_NPC_ENGINE) ? window.UVP_NPC_ENGINE : null;
    const rare = people ? people.rareEventHere() : null;
    const hatHere = people ? people.strawHatHere() : null;
    const hatAhead = people && !hatHere ? people.strawHatAhead() : null;
    const gov = people ? window.UVP_LIVING_WORLD.warlordHere() : null;
    const govSign = gov ? fresh([gov.sign]) : '';
    if (govSign) paragraphs.push({ speaker: 'Narrador', emotion: 'Carta do Governo', text: govSign });
    const rareSign = rare ? fresh([rare.sign]) : '';
    if (rareSign) paragraphs.push({ speaker: 'Narrador', emotion: 'Gente de passagem', text: rareSign });
    const hatSign = hatHere ? fresh([{ key: 'chapeu-aqui|' + loc, text: `Um navio de bandeira engraçada está no porto: caveira com chapéu de palha. Em ${loc}, metade da rua ri deles e a outra metade fecha a janela.` }])
      : hatAhead && hatAhead.invited ? fresh([{ key: 'chapeu-recado|' + hatAhead.name, text: `Um pescador entrega um bilhete manchado de molho. A letra é péssima, mas dá para ler: o garoto do chapéu de palha espera o bando em ${hatAhead.name}, e não quer comer sozinho.` }]) : '';
    if (hatSign) paragraphs.push({ speaker: 'Narrador', emotion: hatHere ? 'Um navio diferente' : 'Um recado', text: hatSign });

    // As culturas: o que está para acontecer nesta ilha, o que acabou de acontecer, a cena do porto e o boato que dá para seguir.
    const cult = (people && window.UVP_CULTURE_ENGINE) ? window.UVP_CULTURE_ENGINE : null;
    const cultMark = cult ? cult.milestoneHere() : null;
    const cultEvent = cult && !cultMark ? cult.eventHere() : null;
    const cultAhead = cult ? cult.milestoneAhead() : null;
    const cultAfter = cult ? cult.aftermathHere() : null;
    const cultSay = (emotion, key, text) => {
      const line = fresh([{ key, text: sanitizeNarrativeOutput(text) }], { once: true });
      if (line) paragraphs.push({ speaker: 'Narrador', emotion, text: line });
    };
    if (cultAfter) cultSay('O que ficou', 'cultura-fim|' + cultAfter.key, cultAfter.text);
    if (cultMark) cultSay('O assunto da ilha', 'cultura-marco|' + cultMark.key, cultMark.sign);
    if (cultEvent) cultSay(cultEvent.scope === 'festa' ? 'Festa no porto' : 'No porto', 'cultura-evento|' + cultEvent.id, cultEvent.sign);

    // O problema desta ilha: dito uma vez, com as palavras dela; as escolhas vêm logo abaixo das do arco.
    const trouble = people && !bedridden ? window.UVP_LIVING_WORLD.troubleView() : null;
    if (trouble && trouble.status === 'aberto' && !talk) cultSay('O assunto da ilha', 'problema|' + loc, trouble.text);

    const pactHere = people && window.UVP_POWER_ENGINE ? window.UVP_POWER_ENGINE.pactOffer(sceneNumber) : null;
    if (pactHere) paragraphs.push({ speaker: 'Narrador', emotion: 'Uma oferta', text: pactHere.offer });

    const options = [];
    // Briga só com quem luta: civil e criança nunca viram alvo de confronto oferecido.
    // Nem amigo, candidato ao bando, rival de palavra ou quem já caiu (UVP_COMBAT_RESOLVER.canFace).
    // Quem manda no cais tem as opções dele (buildArc1Options).
    const bossId = String((state.enginesV6.arc1 && state.enginesV6.arc1.antagonist && state.enginesV6.arc1.antagonist.npcId) || '').toUpperCase();
    const canFight = (n) => String(n.id).toUpperCase() !== bossId && window.UVP_COMBAT_RESOLVER.canFace(n.id);
    const fightNpc = (leadNpc && canFight(leadNpc)) ? leadNpc : liveNpcs.find(canFight) || null;
    const passenger = Boolean(voyageActive && state.enginesV6.voyage.active && state.enginesV6.voyage.active.passage);

    // Opção A: Ação contextual conectada ao motor real (Viagem ativa OU Confronto com NPC vivo OU Reconhecimento)
    if (voyageActive) {
      const dest = placeNameForProse(liveCtx.voyage.toLocId);
      options.push({
        id: `opt-${sceneNumber}-a`,
        label: passenger ? `Seguir de passagem por mais um dia, rumo a ${dest}` : `Manter curso firme e avançar um dia de travessia rumo a ${dest}`,
        rumo: 'Navegação Real',
        prioridade: `Chegada (${liveCtx.voyage.daysRemaining}d restantes)`,
        risco: passenger ? 'O barco é dos outros, e o tempo não é de ninguém' : 'Consumo de água, rações e incidentes climáticos em alto-mar',
        preco: passenger ? 'Mais um dia de favor' : 'Fadiga de convés e suprimentos diários',
        outcome: fresh((passenger ? [
          `${cap} dorme entre sacos de farinha e acorda um dia mais perto de ${dest}.`,
          `${cap} descasca batata com a tripulação dos outros, e o barco ganha mais um dia de mar.`,
          `O dono do barco não faz pergunta, e ${cap} não oferece resposta. O dia passa.`
        ] : [
          `${cap} segura o rumo contra a arrebentação, e o barco ganha mais um dia de mar na direção de ${dest}.`,
          `${cap} passa a manhã no leme e a tarde remendando vela. ${dest} fica um dia mais perto.`,
          `O vento muda duas vezes, e ${cap} muda a vela nas duas. À noite, a carta diz que valeu a pena.`,
          `Dia de sol, sal e nada no horizonte. ${cap} risca mais uma marca no mastro.`,
          `${cap} acorda antes do sol, confere a carta e deixa a proa onde estava: apontada para ${dest}.`
        ]).map((text, i) => ({ key: (passenger ? 'passagem-' : 'rumo-') + i, text })), { always: true }),
        engineAction: { type: 'voyage_day' }
      });
      const prey = window.UVP_LIVING_WORLD && !bedridden ? window.UVP_LIVING_WORLD.merchantAhead() : null;
      if (prey) options.push({
        id: `opt-${sceneNumber}-mercante`,
        label: `Abordar o ${prey.name}, mercante de ${prey.homeName}`,
        rumo: 'Saque',
        prioridade: 'Dinheiro e comida no porão dos outros',
        risco: `A escolta reage, ${prey.homeName} não esquece, e a Marinha vem atrás`,
        preco: 'O nome do bando',
        outcome: `${cap} manda virar o leme. O ${prey.name} demora a entender, e quando entende já é tarde.`,
        engineAction: { type: 'raid_merchant' }
      });
    } else if (fightNpc && (directorBeat === 'combate' || !bedridden)) {
      const power = buildPowerFightOptions(fightNpc, 'a', { cap, sceneNumber });
      const set = window.UVP_COMBAT_RESOLVER.battleSetting(fightNpc.id);
      const goalLine = set.goal ? goalText(set.goal, 'title', fightNpc.name) : '';
      const many = window.UVP_COMBAT_RESOLVER.groupView(fightNpc.id).length;
      const withMe = many ? window.UVP_COMBAT_RESOLVER.partyView().members.filter(m => m.goes).length : 0;
      options.push({
        id: `opt-${sceneNumber}-a`,
        label: `Encarar ${fightNpc.name} ${{ porto: `em confronto direto nas docas de ${loc}`, conves: 'no convés do próprio navio', mata: 'na trilha da mata, longe do cais', ruina: `nas ruínas de ${loc}` }[set.ground]}`,
        rumo: 'Combate Real',
        prioridade: goalLine || `Confronto com ${fightNpc.name}`,
        soloRisk: goalLine ? `${goalLine}: a luta não é só bater` : power.steelTouches ? 'Fadiga física, dano real e escalada de reputação local' : STEEL_FAILS,
        risco: many > 1 ? headCount(many, withMe, cap) : goalLine ? `${goalLine}: a luta não é só bater` : power.steelTouches ? 'Fadiga física, dano real e escalada de reputação local' : STEEL_FAILS,
        preco: 'Desgaste corporal e atenção da guarnição',
        outcome: set.ground === 'porto' ? `${cap} avança contra ${fightNpc.name} sem recuar, e o cais inteiro para pra olhar.` : `${cap} acha ${fightNpc.name} ${BATTLE_GROUNDS[set.ground].at} e avança sem recuar.`,
        suppliesDelta: -1,
        engineAction: { type: 'combat', defenderId: fightNpc.id, defenderName: fightNpc.name, techniqueId: 'TEC-001' }
      });
      options.push(...power.options);
    } else if (fresh([{ key: 'opcao-ancoradouro', text: 'ancoradouro' }], { rest: 4 })) {
      options.push({
        id: `opt-${sceneNumber}-a`,
        label: 'Andar pelo ancoradouro e reparar em quem manda nele',
        rumo: 'Olhos no porto',
        prioridade: 'Entender como o porto funciona',
        risco: 'Atenção redobrada de batedores e sentinelas costeiras',
        preco: 'Tempo e algumas moedas com informantes',
        outcome: `${cap} anda pelas docas de ${loc} reparando em quem carrega o quê, e uma rota de marinheiro começa a fazer sentido.`,
        berriesDelta: -1500,
        suppliesDelta: -2
      });
    }

    // Opção B: Marinharia, reparo sincronizado de casco ou respiro tático (respeita ferimentos/fadiga)
    const needsRespiro = directorBeat === 'respiro' || (liveCtx && liveCtx.combatFatigue >= 35) || bedridden;
    // Sem ferida nem casco furado, cuidar do bando é uma ideia de vez em quando, não a mesma linha em toda cena.
    const hull = Number(state.meta.hull);
    const ownShip = place.ship;
    const offerRest = voyageActive || needsRespiro || (ownShip && hull < 90) || Boolean(fresh([{ key: 'opcao-preparo', text: 'preparo' }], { rest: 3 }));
    if (offerRest) {
      // Na calma entre duas sagas ninguém tem pressa: parar em porto toma uns dias, não uma noite.
      const slow = Boolean(arcsBeats && arcsBeats.calm);
      const care = !ownShip ? 'dormir em lugar seco' : hull < 100 ? `reforçar o casco (${hull}%)` : 'revisar o convés sem pressa';
      options.push({
        id: `opt-${sceneNumber}-b`,
        label: slow ? fresh([`Ficar uns dias em ${loc}, sem rumo marcado, e ${care}`, `Dar uns dias de folga ao bando em ${loc} e ${care}`, `Parar uns dias em ${loc}, dormir até tarde e ${care}`], { always: true }) : fresh(needsRespiro
          ? [{ key: 'respiro-1', text: `Dar um respiro ao grupo, tratar a fadiga e ${care}` }, { key: 'respiro-2', text: `Tirar o dia de respiro: curativo, sopa e ${care}` }, { key: 'respiro-3', text: `Parar para um respiro, trocar as ataduras e ${care}` }]
          : ownShip
            ? ['Consolidar provisões, reforçar o cordame e coordenar a vigília do grupo', 'Revisar amarras e velas antes que o tempo mude', 'Contar a despensa e remendar o que a viagem gastou', 'Baixar âncora por uma noite e pôr o navio em ordem']
            : ['Repartir o que tem de comida e dormir em turnos', 'Afiar, remendar e contar o que ainda tem na mochila', 'Passar a noite com um de vigia por vez', 'Sentar, comer direito e pôr o equipamento em ordem'], { always: true }),
        rumo: needsRespiro ? 'Respiro & Reparo' : ownShip ? 'Marinharia & Sobrevivência' : 'Preparo & Sobrevivência',
        prioridade: needsRespiro ? 'Recuperar fôlego sem apagar cicatrizes' : 'Preparo sem concessões',
        risco: 'O tempo passa enquanto rivais se movimentam nas outras ilhas',
        preco: slow ? 'Uns dias no calendário, e comida da despensa' : `${ownShip ? 'Consumo racionado de víveres' : 'Consumo racionado de víveres e um dia parado'}. ${part.id === 'noite' ? 'De noite o sono rende' : 'De dia o corpo descansa menos'}`,
        outcome: fresh(ownShip
          ? ['A tripulação revisa as amarras, prega tábua nova onde o casco gemia e dorme em turnos, um olho aberto por vez.', 'O balde de breu passa de mão em mão, e no fim do dia o convés cheira a remendo novo.', 'Alguém costura vela, alguém costura gente, e a noite passa sem sino.', 'A despensa é contada duas vezes. A segunda conta sai menor, e ninguém confessa.']
          : ['A comida é dividida em partes quase iguais, e cada um dorme um pouco com um olho aberto.', 'As botas secam perto do fogo, e as lâminas ganham fio outra vez.', 'A noite passa devagar, com um acordado e o resto fingindo que dorme.', 'Alguém remenda a mochila com linha de pesca, e o ponto fica torto e firme.'], { always: true }),
        hullDelta: 4,
        suppliesDelta: -4,
        engineAction: { type: 'rest_respiro' }
      });
      if (slow) options[options.length - 1].hours = SAGA_TUNING.calmRestHours;
    }

    // Opção C: o mistério desta ilha. Cada passo é uma pista do códex; com todas, o bando vai ver a resposta. Descansa entre as cenas.
    const clueStep = activeMystery && !voyageActive ? window.UVP_MYSTERY_ENGINE.nextStep(activeMystery.id) : null;
    const clueTurn = Boolean(clueStep && fresh([{ key: 'opcao-misterio', text: 'misterio' }], { rest: 2 }));
    const canBribe = Number(state.meta.berries) >= 1000;
    if (clueTurn && !clueStep.clue) {
      options.push({
        id: `opt-${sceneNumber}-c`,
        label: `Ir ver com os próprios olhos: "${activeMystery.title}"`,
        rumo: 'Investigação & Mistério',
        prioridade: 'As pistas já bastam: falta a resposta',
        risco: 'Quem guardou o segredo pode estar perto',
        preco: 'Metade do dia',
        outcome: `${cap} ${fresh(['junta o que ouviu, escolhe a hora de menos gente e vai.', 'para de perguntar e segue a pista até onde ela acaba.', 'chama quem está à mão, apaga a lanterna na última curva e olha.'], { always: true })}`,
        engineAction: { type: 'clue', mysteryId: activeMystery.id, title: activeMystery.title }
      });
    } else if (clueTurn) {
      options.push({
        id: `opt-${sceneNumber}-c`,
        label: `Investigar pistas sobre "${activeMystery.title}"`,
        rumo: 'Investigação & Mistério',
        prioridade: `Pista ${clueStep.step + 1} de ${clueStep.need}`,
        risco: 'Despertar atenção de quem protege o segredo no porto',
        preco: canBribe ? '1.000 B$ em subornos discretos e 2% de suprimentos' : 'Uma tarde inteira de conversa, sem moeda para apressar ninguém',
        outcome: `${cap} ${fresh(['cruza testemunhos e marcas de carga nas docas, e uma pista nova aparece.', 'paga duas rodadas e ouve três versões. Num ponto, as três combinam.', 'acha o mesmo sinal riscado em dois lugares que não deviam ter nada em comum.', 'segue um estivador que mente mal até a porta certa.'], { always: true })}`,
        berriesDelta: canBribe ? -1000 : 0,
        suppliesDelta: canBribe ? -2 : 0,
        hours: canBribe ? undefined : 6,
        engineAction: { type: 'clue', mysteryId: activeMystery.id, title: activeMystery.title }
      });
    } else if (!clueStep && fresh([{ key: 'opcao-enseada', text: 'enseada' }], { rest: 3 })) {
      options.push({
        id: `opt-${sceneNumber}-c`,
        label: `Rastrear os sussurros marítimos sobre as correntes de ${topFruit ? topFruit.name : 'uma enseada oculta'}`,
        rumo: 'Exploração & Lendas',
        prioridade: 'Poder & Segredos Navais',
        risco: 'Correntes violentas e possibilidade de emboscada costeira',
        preco: ownShip ? 'Desgaste de velas e cansaço dos remadores' : 'Braço cansado e roupa molhada',
        outcome: fresh((ownShip || voyageActive ? [
          'O barco passa rente aos recifes rasos, contra a arrebentação, para ver de perto se o boato tem fundo.',
          `${cap} manda baixar a vela e segue a corrente fria com a mão na água, para saber de onde ela vem.`,
          'Alguém sobe no mastro e aponta a mancha escura entre duas ondas. O barco vira para lá devagar.'
        ] : [
          `Um pescador empresta o bote por umas horas, e ${cap} rema rente aos recifes para ver se o boato tem fundo.`,
          `${cap} desce pelas pedras na maré baixa e procura a boca da enseada com água pela cintura.`,
          `Um menino conhece o caminho e cobra uma maçã. ${cap} paga e vai atrás dele pela beira da água.`
        ]).map((text, i) => ({ key: (ownShip || voyageActive ? 'recife-' : 'enseada-') + i, text })), { always: true }),
        hullDelta: -2,
        suppliesDelta: -3
      });
    }

    // Opção D: Diplomacia / Memória Social conectada a NPC vivo presente (ou aliança portuária)
    const chat = voyageActive || talk || !window.UVP_NPC_ENGINE ? null : window.UVP_NPC_ENGINE.talkReady(talkIds, sceneNumber + 1, activeMystery);
    if (chat && fresh([{ key: 'opcao-conversa', text: 'conversa' }], { rest: 3 })) {
      options.push({
        id: `opt-${sceneNumber}-d`,
        label: fresh([['Puxar conversa com ', ''], ['Sentar perto de ', ' e perguntar da vida'], ['Parar para ouvir ', '']].map(([a, b]) => ({ key: a, text: a + chat.name + b })), { always: true }),
        rumo: 'Conversa',
        prioridade: 'Saber o que essa pessoa tem a dizer',
        risco: 'O que se pergunta também conta alguma coisa',
        preco: 'Meia hora',
        outcome: fresh(TALK_GESTURES.pergunta.map(text => ({ key: text, text: text.replace(/\{cap\}/g, cap).replace(/\{n\}/g, chat.name) })), { always: true }),
        engineAction: { type: 'talk', npcId: chat.id, mystery: activeMystery ? { id: activeMystery.id, title: activeMystery.title } : null }
      });
    } else if (!chat && !talk && !voyageActive && part.id !== 'noite' && fresh([{ key: 'opcao-contenda', text: 'contenda' }], { rest: 6 })) {
      options.push({
        id: `opt-${sceneNumber}-d`,
        label: 'Intervir na contenda dos armazéns portuários e conquistar o respeito dos estivadores',
        rumo: 'Aliança & Presença',
        prioridade: 'Conexões no submundo',
        risco: 'Desafiar a autoridade dos contrabandistas locais',
        preco: 'Exposição direta em praça aberta',
        outcome: `${cap} entra no meio da discussão das docas, e os estivadores, que conhecem cada saída da baía, passam a cumprimentar o bando.`,
        berriesDelta: 2500,
        suppliesDelta: -1
      });
    }

    // O que só esta parte do dia oferece em terra: descarga de manhã, pesca à tarde, taverna à noite.
    if (!voyageActive && !bedridden) {
      const job = dayPartOption(part.id, cap, sceneNumber);
      if (job && fresh([{ key: 'opcao-hora|' + part.id, text: 'hora' }], { rest: 4 })) options.splice(1, 0, job); // logo no começo: some da lista quando a hora passa
    }

    // Arco 1: o diretor diz o que está ao alcance do capitão agora.
    const arcBeats = (typeof window !== 'undefined' && window.UVP_ARC1) ? window.UVP_ARC1.beats(sceneNumber) : null;
    const arcOptions = arcBeats && !voyageActive ? buildArc1Options(arcBeats, { cap, loc, sceneNumber }) : [];

    // Opção E: tripulação pela narração — convidar quem o capitão já conheceu aqui, ou procurar gente capaz.
    // O companheiro que o arco 1 ainda pede vem primeiro.
    const crewEngine = (typeof window !== 'undefined') ? window.UVP_CREW_ENGINE : null;
    const crewFull = (state.crew || []).length >= 11;
    if (!voyageActive && crewEngine && !crewFull) {
      // Quem pede mais do que há no caixa espera: convite que não pode ser aceito não é escolha.
      const here = crewEngine.candidatesHere().filter(c => (Number(c.cost) || 0) <= (Number(state.meta.berries) || 0));
      const met = (arcBeats && arcBeats.companionId && here.find(c => c.id === arcBeats.companionId)) || here[0];
      if (met) {
        const fn = crewEngine.crewClassText(met);
        const cost = Number(met.cost) || 0;
        const asked = crewEngine.trialOf(met.id);
        options.push({
          id: `opt-${sceneNumber}-e`,
          label: asked ? `Voltar a ${met.name} (${fn}) com o combinado` : `Convidar ${met.name} (${fn}) para o bando`,
          rumo: met.rare ? 'Gente rara' : 'Tripulação',
          prioridade: `Uma nova função a bordo: ${fn}`,
          risco: 'Cada pessoa traz o próprio passado e as próprias dívidas',
          preco: cost > 0 ? `${cost.toLocaleString('pt-BR')} B$ para acertar as pendências dela` : 'A palavra do capitão',
          outcome: `${cap} faz o convite a ${met.name} sem promessas fáceis e espera a resposta.`,
          engineAction: { type: 'recruit', candidateId: met.id, candidateName: met.name }
        });
      } else if (part.id !== 'noite' && sceneNumber % 3 === 0 && crewEngine.seekReady()) {
        options.push({
          id: `opt-${sceneNumber}-e`,
          label: `Procurar gente capaz e sem rumo pelo cais de ${loc}`,
          rumo: 'Encontro',
          prioridade: 'Possíveis tripulantes',
          risco: 'Nem todo mundo quer ser encontrado',
          preco: 'Tempo e paciência',
          outcome: `${cap} anda por oficinas, docas e tavernas de ${loc} reparando em quem trabalha bem e em quem parece não ter para onde ir.`,
          suppliesDelta: -1,
          engineAction: { type: 'seek_companion' }
        });
      }
    }

    // Passo de facção ou bando que vai acontecer nesta ilha (faccoes-e-bandos 14.5): o capitão pode ajudar,
    // atrapalhar ou lucrar. Ficar de fora é seguir outra opção: o passo acontece no dia dele.
    const lw = (typeof window !== 'undefined') ? window.UVP_LIVING_WORLD : null;
    if (!voyageActive && lw && typeof lw.imminentAt === 'function' && state.islandCode && typeof interventionOptions === 'function') {
      const step = lw.imminentAt(state.islandCode)[0];
      if (step) {
        interventionOptions(step, lw.weatherHere().region).forEach(op => {
          options.push({
            id: `opt-${sceneNumber}-faccao-${op.choice}`,
            label: op.label,
            rumo: op.rumo,
            prioridade: 'O que acontece na ilha',
            risco: op.risco,
            preco: op.preco,
            outcome: `${cap} se mete no que ${step.name} está fazendo em ${loc}.`,
            engineAction: { type: 'faction_step', actorId: step.actor, choice: op.choice, actorName: step.name }
          });
        });
      }
    }

    if (people && !ownShip && Number(state.meta.berries) >= SHIP_RULES.boatPrice && fresh([{ key: 'opcao-barco', text: 'barco' }], { rest: 4 })) options.push(boatOption(cap, sceneNumber));
    // O que o bando pede ou oferece: aula, escola, fruta achada (ADR 0023). Cada assunto descansa antes de voltar.
    if (calm && !bedridden && crewEngine) {
      const shown = {};
      const invites = [];
      const urgent = [];
      const signed = new Set();
      bandOffers.forEach(o => {
        if (!(o.key in shown)) shown[o.key] = Boolean(o.first) || Boolean(fresh([{ key: 'opcao-bando|' + o.key, text: o.key }], { rest: o.rest || 2 }));
        if (!shown[o.key]) return;
        const { key, rest, id, first, press, sign, signTitle, ...option } = o;
        // O que se vê antes de escolher vem na prosa, uma vez por assunto.
        if (sign && !signed.has(sign)) {
          signed.add(sign);
          // O rastro ou o pedido pode durar dias: frase já lida há pouco não volta.
          const text = sign.split(/(?<=[.!?]) (?=[A-ZÀ-Ú])/).map(line => fresh([{ key: 'sinal|' + line, text: line }])).filter(Boolean).join(' ');
          if (text) paragraphs.push({ speaker: 'Narrador', emotion: signTitle, text });
        }
        (first || key === 'fruta' ? urgent : invites).push(Object.assign({ id: `opt-${sceneNumber}-bando-${id}` }, option));
      });
      // Escolha sem volta vem na frente; o resto espera a vez no fim.
      options.unshift(...urgent);
      options.push(...invites);
    }
    if (gov) options.push(...buildWarlordOptions(gov, { cap, sceneNumber }));
    if (people) options.push(...buildCraftOptions({ needsRespiro }, { cap, loc, sceneNumber }));
    if (people) options.push(...buildNavOptions({ cap, loc, sceneNumber }));
    if (people) options.push(...buildPeopleOptions({ rare, seat: bedridden ? null : window.UVP_LIVING_WORLD.seatHere(), hatHere, hatAhead, friend: people.mentorCandidateHere(), word: people.wordHere() }, { cap, loc, sceneNumber }));
    options.push(...buildCultureOptions({ mark: cultMark, event: cultEvent, ahead: cultAhead }, { cap, loc, sceneNumber }));
    if (!voyageActive && calm) options.push(...buildHighRiskZoneOptions({ cap, loc, sceneNumber }));
    options.push(...buildCultureMechanicOptions({ cap, loc, sceneNumber }, fightOn));

    // O problema da ilha: enquanto ninguém perguntou, aparece de vez em quando; depois da pista, fica à mão.
    if (trouble && trouble.status === 'aberto' && (trouble.clue || (!talk && fresh([{ key: 'opcao-problema', text: 'problema' }], { rest: 2 })))) {
      options.unshift(...window.UVP_LIVING_WORLD.troubleOffers().map(o => Object.assign({}, o, { id: `opt-${sceneNumber}-problema-${o.id}` })));
    }

    // As escolhas do arco vêm na frente porque são as que somem se o capitão deixar para lá; nenhuma é obrigatória.
    if (arcOptions.length) options.unshift(...arcOptions);

    // Arcos 2 a 5: convites no fim da lista; na crise e na fuga, só o que a hora permite.
    const arcsOptions = arcsBeats ? buildArcsOptions(arcsBeats, { cap, loc, sceneNumber }) : [];
    if (arcMoment && arcsOptions.length) options.length = 0;
    options.push(...arcsOptions);

    // O que só existe aqui e agora vem primeiro; o que dá para fazer em qualquer porto fica para o fim da lista.
    if (!voyageActive && calm) {
      const common = (o) => COMMON_CHOICES.includes(o.rumo) && !(o.rumo === 'Marinharia & Sobrevivência' && ownShip && hull < 60);
      options.splice(0, options.length, ...options.filter(o => !common(o)), ...options.filter(common));
    }

    // O convite para passar um tempo some em poucos dias: vem na frente. Com a conversa do salto aberta, a cena é só ela.
    if (calm && arcsBeats) {
      if (arcsBeats.skipChoices) options.length = 0;
      options.unshift(...buildTimeSkipOptions(arcsBeats, { cap, sceneNumber }));
    }

    // Quem falou espera resposta: as falas do capitão abrem a lista.
    if (talk) options.unshift(...buildTalkOptions(talk, { cap, sceneNumber, fresh }));
    if (talk && talk.lines.length && !talk.asked) paragraphs.push({ speaker: 'Narrador', emotion: 'Alguém chama', text: fresh(TALK_GESTURES.abre.map(text => ({ key: text, text: text.replace(/\{cap\}/g, cap).replace(/\{n\}/g, talk.name) })), { always: true }) });
    if (talk && talk.lines.length) paragraphs.push({ speaker: talkSpeaker(talk), emotion: 'Puxa conversa', text: `"${fresh(talk.lines, { always: true })}"` });

    if (calm && mourn.waiting) options.unshift({
      id: `opt-${sceneNumber}-funeral`,
      label: `Enterrar ${mourn.waiting.name}${voyageActive ? ' no mar' : ''}, com o bando inteiro`,
      rumo: 'Despedida',
      prioridade: 'O que se deve a quem morreu',
      risco: 'Nenhum. Deixar para depois é que pesa',
      preco: 'Umas horas, e a voz de quem falar primeiro',
      outcome: `${cap} chama todo mundo, e ninguém pergunta para quê.`,
      engineAction: { type: 'crew_funeral' }
    });
    if (jail) {
      options.length = 0;
      options.push(...buildJailOptions(jail, { cap, sceneNumber }));
    }

    if (fightOn) {
      options.length = 0;
      const boss = state.enginesV6.arc1 && state.enginesV6.arc1.antagonist;
      const isBoss = Boolean(boss && String(boss.npcId).toUpperCase() === String(fight.leadId || fight.defenderId).toUpperCase());
      options.push(...buildFightOptions(fight, { cap, sceneNumber, bribe: isBoss && arcBeats ? arcBeats.bribe : null }));
    }

    // Quem lutou nesta rodada agiu ali; quem não lutou seguiu a própria vontade.
    const crewActs = fight && fight.crewActs ? fight.crewActs : crewActsForScene(sceneNumber);
    const autonomousActions = fightOn ? crewActs : moment ? [
      { who: sideCrew ? sideCrew.name : cap, role: sideCrew ? sideCrew.role : 'Capitão', action: moment.crew, cost: 'Ninguém dorme hoje.', link: 'Tripulação/Navio' },
      { who: 'Marinha', role: 'no cerco', action: moment.place, cost: 'A saída fica mais estreita.', link: 'Mundo Vivo' }
    ] : [
      ...crewActs,
      {
        who: leadNpc ? leadNpc.name : (topFac ? topFac.name : 'Movimento Marítimo'),
        role: leadNpc ? ((window.UVP_NPC_ENGINE && window.UVP_NPC_ENGINE.presenceLabel(leadNpc.id)) || leadNpc.faction || 'gente do lugar') : (topFac ? topFac.culture : 'o mar'),
        action: leadNpc
          ? (voyageActive ? 'Cruza a mesma rota e não muda de rumo.' : `Segue a própria vida em ${loc}.`)
          : (topFac ? topFac.lastAction : 'Saveiros pesqueiros e lanchas de ronda manobram ao longe.'),
        link: 'Mundo Vivo'
      }
    ];

    // O título diz o que o capitão acabou de fazer, e onde. Antes era um de cinco começos sorteados
    // ("Maré Agitada em", "Passos Firmes em"...) que não tinham nada a ver com a cena.
    const doneTitle = sceneTitleFromChoice(label, loc, (DAY_PARTS[part.id] || {}).label);
    const derivedTitle = arcMoment === 'crise' ? (arcsBeats.far ? `O jornal chega a ${loc}` : `A queda de ${loc}`) : arcMoment === 'fuga' ? `Fora de ${loc}` : fight ? fightTitle(fight, cap) : jail ? `Na cela em ${jail.place}` : talk ? `Conversa com ${talk.name}` : voyageActive ? `Mar aberto, rumo a ${placeNameForProse(liveCtx.voyage.toLocId)}` : skipReport ? skipReport.title : doneTitle;

    return {
      id: sceneNumber,
      title: derivedTitle.slice(0, 52),
      chapter: state.meta.chapter || 1,
      arcPoint: (state.arc && state.arc.activePoint) || 1,
      premise: sanitizeNarrativeOutput(outcome),
      spoken: talk && talk.say ? `O capitão disse: "${talk.say}" ${talk.name} respondeu: "${talk.answer}"` : '',
      paragraphs,
      ambientLeft: talk ? 0 : Math.max(0, 2 - extras),
      autonomousActions,
      crewAction: moment ? '' : crewActs.map(a => a.who + ': ' + a.action).join(' '),
      options,
      readSnapshot: snap,
      directorBeat,
      dayPart: part.id,
      arcMoment,
      liveContext: liveCtx ? {
        currentLocId: liveCtx.currentLocId,
        directorBeat,
        liveNpcIds: liveNpcs.map(n => n.id),
        voyageActive,
        injuriesCount: activeInjuries.length,
        localReputation: localRep,
        activeMysteryId: activeMystery ? activeMystery.id : null
      } : null,
      closeUp: fightOn || Boolean(jail),
      combatState: fight ? Object.assign({}, fight, { active: fightOn, crewActs: undefined }) : Object.assign({}, NO_FIGHT)
    };
  }

  /** Tamanho máximo de cada texto da IA (os mesmos limites do servidor, src/server/narrativeService.ts). */
  const AI_PROSE_MAX = Object.freeze({ atmosphericParagraph: 520, captainLine: 260, worldHook: 280, sceneParagraph: 600, memoryNote: 200 });
  /** Cartas que o narrador deixa ao fim das cenas (a história que cresce). As mais velhas saem primeiro. */
  const NARRATOR_CARDS_MAX = 30;

  // ---- 0.23.0: o que o narrador por IA recebe da campanha (só texto, nada de número nem segredo) ----

  /** Dia de hoje em UTC, como o servidor conta o limite do dia. */
  function narratorUtcDay() { return new Date().toISOString().slice(0, 10); }

  /** Cartas da história: as regras do mundo e as que cresceram nas cenas, as novas primeiro. */
  function storyCardsForNarration(s) {
    const cards = Array.isArray(s && s.storyCards) ? s.storyCards : [];
    const fixas = cards.filter(c => c && c.source !== 'narrador');
    const novas = cards.filter(c => c && c.source === 'narrador').slice(-5).reverse();
    return [...novas, ...fixas].slice(0, 8)
      .map(c => sanitizeNarrativeOutput(`${c.title || ''}: ${c.text || ''}`).slice(0, 220)).filter(Boolean);
  }

  /** Resumo da saga a partir do diário (as decisões e o que veio delas), do mais antigo ao mais novo. */
  function sagaSummaryForNarration(s) {
    const j = Array.isArray(s && s.journal) ? s.journal.slice(0, 12).reverse() : [];
    const partes = j.map(e => e && (e.decision ? `${e.decision}: ${e.consequence || ''}` : e.text)).filter(Boolean);
    let txt = sanitizeNarrativeOutput(partes.join(' · '));
    if (txt.length > 700) txt = '…' + txt.slice(txt.length - 699);
    return txt;
  }

  /** Escolhas lembradas (melhoria 40): as últimas decisões do capitão e o que veio delas. */
  function pastChoicesForNarration(s) {
    const j = Array.isArray(s && s.journal) ? s.journal : [];
    return j.filter(e => e && e.decision).slice(0, 5)
      .map(e => sanitizeNarrativeOutput(`${e.decision}: ${e.consequence || ''}`).slice(0, 200)).filter(Boolean);
  }

  /** Lembranças da memória do jogo ligadas à cena (nunca a camada do mestre). */
  function memoriesForNarration(s) {
    const vm = typeof window !== 'undefined' ? window.UVP_VECTOR_MEMORY : null;
    if (!vm || typeof vm.retrieveContextForScene !== 'function') return [];
    try {
      return vm.retrieveContextForScene({ state: s, topK: 5 })
        .filter(h => h && h.visibility !== 'gm_only')
        .map(h => sanitizeNarrativeOutput(`${h.title || ''}: ${h.text || ''}`).slice(0, 240)).filter(Boolean);
    } catch (err) { return []; }
  }

  /** O narrador está parado hoje porque o limite do dia acabou. */
  function narratorPausedToday(s) {
    return !!(s && s.meta && s.meta.narratorPausedDay === narratorUtcDay());
  }

  /** Texto da IA limpo e cortado; o que não for texto vira vazio. */
  function aiProse(raw, max) {
    return typeof raw === 'string' ? sanitizeNarrativeOutput(raw).slice(0, max).trim() : '';
  }

  /** Identidade da cena atual: muda quando a cena avança ou quando outra partida é carregada. */
  function sceneKey() {
    const m = (state && state.meta) || {};
    return [m.campaignSeed || '', m.captainName || '', m.sceneNumber, state && state.currentScene ? state.currentScene.id : ''].join('|');
  }

  /**
   * Único ponto em que a resposta da IA toca o jogo: troca textos de scene.paragraphs e marca
   * scene._aiEnriched. Transação derivada: não conta como jogada.
   */
  function writeAiProse(scene, prose, captainName) {
    const apply = () => {
      const ps = Array.isArray(scene.paragraphs) ? scene.paragraphs : (scene.paragraphs = []);
      if (prose.atmosphericParagraph && ps.length > 0) ps[0] = { speaker: 'Narrador', emotion: 'Prosa Literária Enriquecida', text: prose.atmosphericParagraph };
      // Na conversa, a fala é a que o jogador escolheu: a IA não a troca.
      if (prose.captainLine && ps.length > 1 && !scene.spoken) ps[1] = { speaker: ps[1].speaker || captainName, emotion: 'Firme e determinado', text: `"${prose.captainLine}"` };
      // Cena inteira (0.23.0): os parágrafos do narrador entram no lugar do primeiro, um depois do outro.
      if (Array.isArray(prose.sceneParagraphs) && prose.sceneParagraphs.length > 1 && ps.length > 0) {
        const extra = prose.sceneParagraphs.slice(1).map(t => ({ speaker: 'Narrador', emotion: 'Cena do Narrador', text: t }));
        ps.splice(1, 0, ...extra);
      }
      if (prose.worldHook) {
        const hook = { speaker: 'Narrador', emotion: 'Gancho Vivo', text: prose.worldHook };
        const idx = ps.findIndex(p => p && p.emotion === 'Gancho Vivo');
        if (idx >= 0) ps[idx] = hook;
        else ps.push(hook);
      }
      scene._aiEnriched = true;
      // A história que cresce: a nota da cena vira uma carta (texto só; o motor não lê número dela).
      if (prose.memoryNote && typeof state !== 'undefined' && state && Array.isArray(state.storyCards)) {
        const id = 'sc-n-' + String(scene.id || (state.meta && state.meta.sceneNumber) || Date.now());
        if (!state.storyCards.some(c => c && c.id === id)) {
          state.storyCards.push({ id, source: 'narrador', title: sanitizeNarrativeOutput(scene.title || 'Cena').slice(0, 80), keys: sanitizeNarrativeOutput((state.currentIsland && state.currentIsland.name) || '').slice(0, 80), text: prose.memoryNote });
          const doNarrador = state.storyCards.filter(c => c && c.source === 'narrador');
          if (doNarrador.length > NARRATOR_CARDS_MAX) {
            const sai = new Set(doNarrador.slice(0, doNarrador.length - NARRATOR_CARDS_MAX).map(c => c.id));
            state.storyCards = state.storyCards.filter(c => !(c && sai.has(c.id)));
          }
        }
      }
      return { ok: true };
    };
    const txEng = typeof window !== 'undefined' ? window.UVP_TRANSACTION_ENGINE : null;
    if (!txEng || typeof txEng.run !== 'function') return apply();
    const res = txEng.run({ name: 'Prosa da IA', engines: ['UVP_NARRATOR'], derived: true, execute: apply });
    return res.ok ? { ok: true } : { ok: false, code: 'WRITE_FAILED', error: res.error || 'A prosa não pôde ser gravada.' };
  }

  async function requestAiEnrichment(sceneObj, opts) {
    const target = sceneObj || (typeof state !== 'undefined' && state ? state.currentScene : null);
    if (!target || typeof fetch !== 'function') {
      return { ok: false, code: 'UNAVAILABLE', error: 'Cena ou fetch indisponível neste ambiente.' };
    }
    const fromCampaign = target === state.currentScene;
    const askedFor = sceneKey();
    if (narratorPausedToday(state)) {
      return { ok: false, code: 'DAILY_LIMIT', error: 'O narrador por IA já chegou ao limite de hoje; a cena segue com a narração do jogo até amanhã.' };
    }
    // A enciclopédia só é baixada por quem pede a prosa da IA. Se ela não chegar, a cena vai sem os trechos.
    if (typeof window !== 'undefined' && window.UVP_CODEX_UNICO) await window.UVP_CODEX_UNICO.carregar();
    const liveCtx = buildLiveNarrativeContext(typeof state !== 'undefined' ? state : null);
    if (!liveCtx) return { ok: false, code: 'NO_STATE', error: 'Estado da campanha indisponível.' };

    // Códex único: trechos de lore ligados à cena (cultura e mar da ilha).
    let codexLore = [];
    if (typeof window !== 'undefined' && window.UVP_CODEX_UNICO) {
      try { codexLore = window.UVP_CODEX_UNICO.trechosParaCena(state, 4).map(sanitizeNarrativeOutput).filter(Boolean); }
      catch (err) { console.warn('[UVP] Falha ao ler trechosParaCena:', err && err.message ? err.message : err); codexLore = []; }
    }
    if (typeof window !== 'undefined' && window.UVP_LORE_MOTOR && typeof window.UVP_LORE_MOTOR.narratorCardsFor === 'function') {
      const cards = window.UVP_LORE_MOTOR.narratorCardsFor({
        sea: liveCtx.sea || (state.meta && state.meta.startingSea) || '',
        region: regionForProse(state),
        culture: (state.currentIsland && state.currentIsland.culture) || '',
        beat: liveCtx.director ? liveCtx.director.beat : 'exploracao'
      });
      if (Array.isArray(cards) && cards.length) {
        const cardLine = sanitizeNarrativeOutput(cards.slice(0, 2).map(c => (c && (c.text || c.note || c.title)) || '').filter(Boolean).join(' ')).slice(0, 600);
        if (cardLine) codexLore = [cardLine, ...codexLore].slice(0, 4);
      }
    }

    // A técnica da cultura que entrou nesta cena vai na frente, com o que se vê e o que ela faz.
    const said = [opts && opts.actionLabel, opts && opts.actionOutcome, target.title, target.premise].filter(Boolean).join(' ');
    const last = liveCtx.captain.lastTechnique && window.UVP_POWER_ENGINE.getPowerSheet().lastTechnique;
    const lore = last && said.includes(last.name) ? window.UVP_POWER_ENGINE.techniqueLore(last.id) : null;
    if (lore) codexLore = [sanitizeNarrativeOutput(`${lore.name}: ${lore.sign} ${lore.effect}`).slice(0, 600), ...codexLore].slice(0, 4);

    const payload = {
      captainName: liveCtx.captain.name,
      affinity: liveCtx.captain.affinity,
      // Raça e corpo do capitão: só para a prosa não o descrever errado.
      captainLook: liveCtx.captain.look,
      powers: (liveCtx.captain.powers || []).slice(0, 3),
      crew: (typeof window !== 'undefined' && window.UVP_CREW_ENGINE)
        ? window.UVP_CREW_ENGINE.describeForNarration().members.slice(0, 11).map(m => sanitizeNarrativeOutput(m.name + ' (' + m.crewClass + ')'))
        : [],
      // Equipamento do capitão: só nome e estado (a IA descreve, não mexe em itens nem números).
      gear: (typeof window !== 'undefined' && window.UVP_EQUIPMENT_ENGINE)
        ? window.UVP_EQUIPMENT_ENGINE.narrationList().slice(0, 3).map(sanitizeNarrativeOutput)
        : [],
      location: liveCtx.locationName,
      sea: liveCtx.startingSea,
      worldDay: liveCtx.worldDay,
      sceneNumber: target.id || liveCtx.sceneNumber,
      weather: liveCtx.weather,
      actionLabel: sanitizeNarrativeOutput((opts && opts.actionLabel) || target.title || ''),
      actionOutcome: sanitizeNarrativeOutput([(opts && opts.actionOutcome) || target.premise, target.spoken].filter(Boolean).join(' ')),
      directorBeat: liveCtx.director ? liveCtx.director.beat : 'exploracao',
      liveNpcNames: liveCtx.liveNpcs.map(n => n.name).slice(0, 4),
      // Quem está na cena, pelo ofício ou jeito de lutar e pela tradição (sem rank nem números).
      npcProfiles: (typeof window !== 'undefined' && window.UVP_NPC_ENGINE)
        ? window.UVP_NPC_ENGINE.narrationProfiles(liveCtx.liveNpcs.map(n => n.id)).slice(0, 4).map(sanitizeNarrativeOutput)
        : [],
      publicHeadlines: liveCtx.headlines.slice(0, 2),
      publicMysteries: liveCtx.publicMysteries.map(m => m.title).slice(0, 2),
      // Mundo vivo em texto (até 6 linhas): a IA usa como cenário, não muda nada.
      livingWorld: (liveCtx.livingWorld || []).slice(0, 6),
      // Lore do códex único (só texto público; o servidor limita a 4 trechos de 600).
      codexLore,
      localReputation: liveCtx.reputation.local,
      injuries: liveCtx.injuries.slice(0, 3),
      hull: liveCtx.ship.hull,
      supplies: liveCtx.ship.supplies,
      // 0.23.0: a IA escreve a cena inteira, com a história até aqui; o motor segue decidindo tudo.
      mode: (opts && opts.mode === 'prosa') ? 'prosa' : 'cena',
      storyCards: storyCardsForNarration(state),
      sagaSummary: sagaSummaryForNarration(state),
      memories: memoriesForNarration(state),
      pastChoices: pastChoicesForNarration(state)
    };

    try {
      const resp = await fetch('/api/narrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await resp.json().catch(() => ({ ok: false, error: 'Resposta inválida do servidor.' }));
      if (!resp.ok || !data || !data.ok || !data.narration) {
        // Sem saldo do dia: o jogo para de pedir até amanhã e segue com a narração do motor.
        if (data && data.code === 'DAILY_LIMIT' && state && state.meta) state.meta.narratorPausedDay = narratorUtcDay();
        return {
          ok: false,
          status: resp.status,
          code: (data && data.code) || 'AI_ERROR',
          error: (data && data.error) || 'Não foi possível enriquecer a prosa via IA.'
        };
      }
      // Só estes três textos são lidos da resposta; qualquer outra chave é ignorada.
      const cenaToda = Array.isArray(data.narration.sceneParagraphs)
        ? data.narration.sceneParagraphs.slice(0, 5).map(t => aiProse(t, AI_PROSE_MAX.sceneParagraph)).filter(Boolean)
        : [];
      const prose = {
        atmosphericParagraph: cenaToda[0] || aiProse(data.narration.atmosphericParagraph, AI_PROSE_MAX.atmosphericParagraph),
        captainLine: aiProse(data.narration.captainLine, AI_PROSE_MAX.captainLine).replace(/^["“]+|["”]+$/g, ''),
        worldHook: aiProse(data.narration.worldHook, AI_PROSE_MAX.worldHook),
        sceneParagraphs: cenaToda.length > 1 ? cenaToda : undefined,
        memoryNote: aiProse(data.narration.memoryNote, AI_PROSE_MAX.memoryNote) || undefined
      };
      if (!prose.atmosphericParagraph && !prose.captainLine && !prose.worldHook) {
        return { ok: false, code: 'EMPTY_PROSE', error: 'A IA não devolveu texto para esta cena.' };
      }
      // O jogador pode ter seguido em frente enquanto a IA escrevia: prosa atrasada não entra em outra cena.
      if (fromCampaign && sceneKey() !== askedFor) {
        return { ok: false, code: 'STALE_SCENE', error: 'A cena já mudou; a prosa que chegou atrasada foi descartada.' };
      }
      const written = writeAiProse(fromCampaign ? state.currentScene : target, prose, liveCtx.captain.name);
      if (!written.ok) return written;
      return { ok: true, model: data.model || 'gemini-helium', narration: prose };
    } catch (err) {
      return { ok: false, code: 'NETWORK_ERROR', error: (err && err.message) ? err.message : 'Falha de rede ao consultar /api/narrate.' };
    }
  }

  // ---- Ação livre: o que o capitão escreve vira uma ação de verdade, ou uma pergunta honesta ----

  /** Texto sem acento e em minúsculas, para comparar. */
  function plainText(t) {
    return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /** Palavras que não ajudam a reconhecer uma opção ou uma ilha. */
  const WEAK_WORDS = new Set('para pelo pela pelos pelas com sem uma umas uns dos das que quem este esta esse essa isso aqui ali todo toda mais menos como onde quando ainda agora entao meu minha seu sua nosso nossa ilha ilhas porto baia enseada cais mar grande nova novo cidade capitao bando navio barco'.split(' '));
  const wordsOf = (t) => plainText(t).split(' ').filter(w => w.length >= 4 && !WEAK_WORDS.has(w));

  /** Intenções na ordem em que são conferidas. O verbo decide; o nome escolhe o alvo. */
  const FREE_INTENTS = [
    ['saquear', /\b(saque|pilh|abord)\w*|\b(atac|roub|tom|assalt)\w*\b.*\b(mercante|cargueiro)\b/],
    ['barco', /\b(compr|arranj|arrum|consegu|adquir)\w*\b.*\b(barco|navio|bote|veleiro|embarcacao)\b/],
    ['navegacao', /\b(Ponteiro de Rota|Agulha Eterna|Agulha Eterna|revest\w*|agulha)\b/],
    ['parte', /\b(ruinas?|gruta|caverna|vila escondida|aldeia escondida)\b/],
    ['mantimentos', /\babastec\w*|\b(compr|encher|encho|repor)\w*\b.*\b(comida|agua|mantimento|viveres|provis|racao|racoes|despensa)/],
    ['mare', /\besper\w*\b.*\bmare\b/],
    ['tesouro', /\b(cofre|tesouro)\b/],
    ['viajar', /\b(zarp|naveg|velej|viaj|embarc)\w*|\b(ir|vou|vamos|partir|parto|seguir|sigo|rumar|rumo|voltar|volto|fugir|fujo)\b.*\b(para|pra|ate|a|ao)\b/],
    ['treinar', /\b(trein|pratic|medit)\w*/],
    ['descansar', /\b(descans|dorm|durm|repous|cochil|respiro)\w*|\b(tratar|trato|cuidar|cuido)\b.*\b(ferid|feriment|corte)/],
    ['recrutar', /\b(recrut|convid)\w*|\bcham\w*\b.*\b(bando|tripulacao)\b|\b(procur|busc|ach)\w*\b.*\b(gente|alguem|tripula\w*|companheir\w*|companhia|aliad\w*)\b/],
    ['lutar', /\b(atac|lut|brig|enfrent|encar|golpe|soc|chut|mat|duel|desafi|derrot|espanc|esfaque|bater|bato|bate|avanc)\w*/],
    ['investigar', /\b(investig|pista|misterio|vasculh|examin|espion|espi|boato|rumor|taverna|descobr)\w*/],
    ['conversar', /\b(convers|fal|pergunt|negoci|cumpriment|elogi|ajud|agradec|pec|pedir|ouvir|ouco|pag)\w*/],
    ['explorar', /\b(explor|andar|ando|caminh|passe|trilha|subir|subo|reconhec|mapear)\w*/]
  ];
  const INTENT_TYPES = {
    saquear: ['raid_merchant'], barco: ['buy_boat'], navegacao: ['buy_nav_gear'], parte: ['explore_part'], mantimentos: ['provisions'], mare: ['arc_wait_tide'], tesouro: ['arc_treasure'],
    treinar: ['train_power'], descansar: ['rest_respiro'], recrutar: ['recruit', 'seek_companion'], lutar: ['combat'],
    investigar: ['clue'], conversar: ['social', 'recruit', 'mentor_civil', 'give_word'], explorar: ['scout_place']
  };

  /** Quantas palavras fortes do texto aparecem na opção. */
  function optionHits(option, words) {
    const have = wordsOf(option.label);
    return words.filter(w => have.some(h => h === w || (w.length >= 5 && h.length >= 5 && h.slice(0, 5) === w.slice(0, 5)))).length;
  }

  /** Ilha citada no texto: a que casa mais palavras fortes do nome; no empate, a mais perto. */
  function islandInText(text, near) {
    const said = new Set(plainText(text).split(' '));
    let best = null;
    ALL_ISLANDS.forEach(isl => {
      const full = plainText(isl.name);
      const whole = ` ${plainText(text)} `.includes(` ${full} `);
      const hits = wordsOf(isl.name).filter(w => said.has(w)).length;
      if (!whole && (!hits || isl.rumorOnly)) return;
      const score = (whole ? 100 : 0) + hits * 10 + (near.some(d => d.code === isl.code) ? 5 : 0);
      if (!best || score > best.score) best = { isl, score };
    });
    return best ? best.isl : null;
  }

  /** Tira do texto o que o capitão disse que NÃO quer fazer ("sem lutar", "não vou atacar ninguém"). */
  function withoutDenied(text) {
    return text.replace(/\b(nao|nunca|sem|evitar|evito)\b\s+((quero|vou|queria|pretendo|me|precisar|precisamos)\s+)*\w+/g, ' ');
  }

  /** O que se pode tentar numa briga sem ser golpe, conversa nem fuga. O corpo decide, na ordem conferida. */
  const FIGHT_TRIES = [
    ['esquiva', /\b(esquiv|desvi|me abaix|me escond)\w*/],
    ['engano', /\b(fin[gj]|engan|distrai|distra|blef|finta|truque|disfarc)\w*/],
    ['ambiente', /\b(areia|terra|barril|barris|caixas?|caixote|cordas?|redes?|lampiao|lampioes|lanternas?|mesas?|bancos?|cadeiras?|garrafas?|pedras?|oleo|baldes?|cortinas?|escadas?|telhado|mastro|varal|carroca|joga|jogo|jogar|arremess\w*|atir[ao]r? (?:um|uma|o|a)|empurr\w*|rasteira|tropec\w*|pul[ao]r?|salt[ao]r?|escal\w*)\b/]
  ];
  /** Defesa parada, golpe com tudo e leitura do inimigo, na frase do capitão. */
  const GUARD_WORDS = /\b(bloque\w*|apar(?:o|ar|ando)|defend\w*|defes\w*|me protej\w*|me proteg\w*|(?:levant|ergu|erg|fech|sub)\w* a guarda|guarda alta|aguent\w* o golpe)\b/;
  const HEAVY_WORDS = /\b(golpe forte|golpe pesado|soco forte|com tudo|toda (?:a )?(?:minha )?forca|bem forte|com forca)\b/;
  const WATCH_WORDS = /\b(observ\w*|estud\w*|analis\w*|repar\w*|ponto fraco|prest\w* atencao|(?:leio|ler) (?:o|os|a) (?:golpe|movimento|jeito|luta)\w*)\b/;
  /** Como a frase cita o objetivo da luta. */
  const GOAL_WORDS = {
    salvar: /\b(salv|resgat|socorr)\w*|\b(?:tir|pux|lev|busc|alcanc)\w* .*\b(?:daqui|dali|pra fora|para fora|da briga)\b/,
    carga: /\b(carga|mercadoria|encomenda)\b/,
    porta: /\b(porta|passagem)\b|\bsegur\w* (?:a|o) (?:saida|rua|caminho|cais)\b/,
    lider: /\b(?:abr\w*|limp\w*) caminho\b|\b(capangas?|comparsas?|gente del[ea]|homens del[ea])\b/
  };
  const ORDER_WORDS = [
    ['recuar', /\b(recu|afast|volt|sai|fuj|fug|corr|escond)\w*/],
    ['proteger', /\b(proteg|protej|cobr|cubr|defend|escud|segur|fech)\w*/],
    ['avancar', /\b(atac|ataqu|avanc|bat|cerc|ajud|junt|cima|lut)\w*/]
  ];

  /**
   * A frase do capitão no meio da luta. Ordem de leitura: mandar no bando, falar com o inimigo, usar item,
   * fugir, a escolha pronta que a frase cita, tentar outra coisa, bater. O que não casa é tempo perdido.
   */
  function readFightMove(said, x) {
    const { fight, options, words, typeOf, best, act, cap, quote } = x;
    // Em grupo, o nome escrito escolhe em quem o capitão vai; sem nome, segue quem já está de frente.
    const byName = fight.round > 0 ? (fight.enemies || []).filter(x => !x.how && x.id !== fight.defenderId)
      .map(x => ({ x, hits: wordsOf(x.name).filter(w => words.includes(w)).length })).sort((a, b) => b.hits - a.hits)[0] : null;
    const other = byName && byName.hits && !wordsOf(fight.enemy).some(w => words.includes(w)) ? byName.x : null;
    const foe = { defenderId: other ? other.id : fight.defenderId, defenderName: other ? other.name : fight.enemy };
    const viaOption = (o) => { const r = x.viaOption(o); if (other && r.meta && r.meta.engineAction && r.meta.engineAction.defenderId) { r.meta.engineAction = Object.assign({}, r.meta.engineAction, foe); r.outcome = String(r.outcome).split(fight.enemy).join(other.name); } return r; };
    const c = window.UVP_COMBAT_RESOLVER.roundChoices(foe.defenderId);
    const does = (type, extra) => act(`${cap} tenta: "${quote}".`, Object.assign({ type }, foe, extra));
    const attack = FREE_INTENTS.find(i => i[0] === 'lutar')[1].test(said);

    const names = (state.crew || []).flatMap(m => wordsOf(m.name));
    const crewWord = new RegExp('\\b(' + ['bando', 'tripula\\w*', 'pessoal', 'turma', 'voces', 'todo mundo', 'companheir\\w*'].concat(names).join('|') + ')\\b');
    const called = said.search(crewWord);
    if (called >= 0 && (called === 0 || /\b(mand|orden|grit|berr|pec|pedir|dig|diz|cham)\w*/.test(said))) {
      const order = ORDER_WORDS.find(o => o[1].test(said.slice(called)));
      if (order) return c.crew ? does('combat_talk', { talk: 'ordem', order: order[0] }) : { ok: false, ask: 'Não há ninguém do bando de pé nesta luta para ouvir a ordem.' };
    }
    const givesUp = /\b(me rend|nos rend|rendo)\w*/.test(said);
    if (!givesUp && /\b(rend\w*|desist\w*|(larg|solt|baix|abaix)\w* (?:a|as|essa|sua) (?:arma|armas|espada|faca))\b/.test(said)) return does('combat_talk', { talk: 'render' });
    if (/\b(negoci\w*|acordo|suborn\w*|oferec\w*|pago|pagar|dinheiro|moedas|tregua)\b/.test(said)) {
      const deal = options.find(o => typeOf(o) === 'arc_antagonist');
      if (deal) return viaOption(deal);
      const price = c.boss ? ARC1_RULES.antagonist.ways.acordo.price : c.price;
      if (c.boss || !c.canPay) return { ok: false, ask: `${c.voice} quer ${formatBerries(price)} para parar, e a bolsa tem ${formatBerries(state.meta.berries)}.` };
      return does('combat_talk', { talk: 'negociar' });
    }
    if (/\b(provoc|xing|insult|zomb|deboch|ofend|irrit|desafi|cacoo|cacoar)\w*/.test(said)) return does('combat_talk', { talk: 'provocar' });
    if (c.dying && (wordsOf(c.dying.name).some(w => words.includes(w)) || GOAL_WORDS.salvar.test(said))) return viaOption(options.find(o => typeOf(o) === 'combat_save') || { outcome: `${cap} corre até ${c.dying.name}.`, engineAction: Object.assign({ type: 'combat_save' }, foe) });
    const goalNamed = c.goal && c.goal.who && wordsOf(c.goal.who.name).some(w => words.includes(w));
    if (c.canPursueGoal && (goalNamed || GOAL_WORDS[c.goal.id].test(said))) return viaOption(options.find(o => typeOf(o) === 'combat_goal') || { outcome: `${cap} tenta: "${quote}".`, engineAction: Object.assign({ type: 'combat_goal' }, foe) });
    if (WATCH_WORDS.test(said)) return does('combat_watch');
    const item = c.items.map(i => ({ i, hits: optionHits({ label: i.name }, words) })).sort((a, b) => b.hits - a.hits)[0];
    const wantsItem = /\b(item|pocao|remedio|tonico|curativo|bandagem|frasco|bebo|beber)\b/.test(said);
    if (wantsItem || (item && item.hits && /\b(us|tom|com|beb|abr)\w*/.test(said))) return item ? does('combat_item', { instId: item.i.instId }) : { ok: false, ask: 'O baú não tem nada que sirva no meio de uma briga.' };

    // A coisa citada vale pelo que ela é neste lugar; o que não existe aqui vira uma tentativa comum.
    const prop = c.props.find(x => x.re.test(said));
    const attempt = prop ? ['ambiente'] : FIGHT_TRIES.find(i => i[1].test(said));
    const leaves = givesUp || /\b(recu|fug|fuj|escap|retir)\w*/.test(said) || (!attempt && !attack && /\b(corr|sair|saio)\w*/.test(said));
    if (leaves) return viaOption(options.find(o => typeOf(o) === 'combat_retreat'));
    if (!attempt && GUARD_WORDS.test(said)) return does('combat_guard');
    const heavy = HEAVY_WORDS.test(said) && options.find(o => o.engineAction && o.engineAction.heavy);
    if (heavy && !attempt) return viaOption(heavy);
    const named = best(options.filter(o => typeOf(o) !== 'combat_retreat' && !(o.engineAction && o.engineAction.heavy)));
    const power = options.find(o => o.engineAction && o.engineAction.powerTechniqueId);
    if (power && /\b(poder|tecnica|haki|fruta|jutsu)\b/.test(said)) return viaOption(power);
    const nameWords = wordsOf(fight.enemy).concat(other ? wordsOf(other.name) : []);
    if (named && optionHits(named.o, words.filter(w => !nameWords.includes(w))) >= 2) return viaOption(named.o);
    if (attempt) return does('combat_try', Object.assign({ tryKind: attempt[0], strike: attack && attempt[0] !== 'esquiva' }, prop ? { prop: prop.id } : null));
    if (attack) return viaOption(options.find(o => typeOf(o) === 'combat' && !o.engineAction.powerTechniqueId && !o.engineAction.heavy) || options[0]);
    return act(`${cap} tenta outra coisa no meio da briga: "${quote}". ${foe.defenderName} não espera.`, Object.assign({ type: 'combat_stall' }, foe));
  }

  /**
   * Lê a ação livre do capitão. Só lê estado: quem age é advanceScene com o que sai daqui.
   * @param {string} text
   * @returns {{ok: true, label: string, outcome: string, meta: object, understood: boolean} | {ok: false, ask: string}}
   *   ok:false = falta dizer alguma coisa, ou a regra não deixa: a cena não anda.
   */
  function readFreeMove(text) {
    const label = String(text || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 240);
    if (!label) return { ok: false, ask: 'Escreva o que o capitão faz.' };
    const scene = state.currentScene || {};
    const cap = state.meta.captainName || 'O capitão';
    const next = (Number(state.meta.sceneNumber) || 1) + 1;
    const options = Array.isArray(scene.options) ? scene.options : [];
    const said = withoutDenied(plainText(label));
    const words = said.split(' ').filter(w => w.length >= 4 && !WEAK_WORDS.has(w));
    const viaOption = (o) => ({ ok: true, understood: true, label, outcome: o.outcome, meta: Object.assign({}, o) });
    const act = (outcome, engineAction, extra) => ({ ok: true, understood: true, label, outcome, meta: Object.assign({ engineAction }, extra) });
    const typeOf = (o) => (o.engineAction ? o.engineAction.type : '');
    const best = (list) => list.map(o => ({ o, hits: optionHits(o, words) })).sort((a, b) => b.hits - a.hits)[0] || null;
    const quote = label.replace(/["“”]/g, "'").replace(/[.\s]+$/, '');

    // No meio da briga o inimigo não espera o capitão terminar a frase.
    const fight = scene.combatState && scene.combatState.active ? scene.combatState : null;
    if (fight) {
      return readFightMove(said, { fight, options, words, typeOf, best, viaOption, act, cap, quote });
    }

    const voyage = state.enginesV6 && state.enginesV6.voyage && state.enginesV6.voyage.active;
    const exact = best(options);
    if (exact && exact.hits >= 3) return viaOption(exact.o);
    const cell = window.UVP_LIVING_WORLD.jailView();
    if (cell) {
      const way = /\b(pag|suborn|compr|moeda|dinheiro)\w*/.test(said) ? 'pagar' : /\b(esper|descans|dorm|durm|aguard|aguent)\w*/.test(said) ? 'esperar'
        : /\b(fug|fuj|escap|sair|saio|plan|estud|observ|grade|porta|chave|cav|serr|guarda)\w*/.test(said) ? (cell.ready ? 'fugir' : 'plano') : null;
      const go = way && options.find(o => typeOf(o) === 'jail_act' && o.engineAction.choice === way);
      return go ? viaOption(go) : { ok: false, ask: 'De dentro da cela dá para planejar a fuga, pagar o carcereiro ou esperar.' };
    }
    // Meses e anos só passam pela escolha da cena: a duração escrita vale se for uma das oferecidas.
    const longTime = /\b(mes|meses|anos?)\b/.test(said) && /\b(pass|pul|fic|trein|esper|avanc|descans|sum)\w*/.test(said);
    if (longTime || /\b(time ?skip|salto (de|no) tempo|pul\w* (o |no )?tempo)\b/.test(said)) {
      const list = options.filter(o => typeOf(o) === 'time_skip');
      const named = TIME_SKIP.choices.find((c, i) => new RegExp('\\b(' + plainText(c.label) + '|' + (i + 1) + ' mes(es)?)\\b').test(said));
      const go = list.find(o => o.engineAction.choice === 'pensar') || (named && list.find(o => o.engineAction.choice === named.id));
      return go ? viaOption(go) : { ok: false, ask: list.length ? 'Por quanto tempo? Um mês, dois meses ou três meses.' : 'O tempo aqui passa um dia de cada vez. Parar por meses só no fim de uma história, com o bando inteiro em porto e nada pegando fogo, e a chance aparece nas escolhas.' };
    }
    const intents = FREE_INTENTS.filter(i => i[1].test(said)).map(i => i[0]);
    if (intents.includes('saquear')) {
      const raid = options.find(o => typeOf(o) === 'raid_merchant');
      return raid ? viaOption(raid) : { ok: false, ask: voyage ? 'Nenhum mercante à vista hoje. O mar é grande.' : 'Mercante se acha no mar, com navio próprio.' };
    }
    if (voyage) {
      if (intents.includes('viajar') || /\b(rumo|curso|leme|seguir|esperar|continu\w*)\b/.test(said)) {
        const dest = islandInText(said, []);
        if (dest && dest.code !== voyage.toCode) return { ok: false, ask: `O barco já está no mar, rumo a ${voyage.toName}. Dá para mudar de destino depois de chegar.` };
        const go = options.find(o => typeOf(o) === 'voyage_day');
        if (go) return viaOption(go);
      }
      const shore = { barco: 'comprar barco', mantimentos: 'abastecer', explorar: 'explorar a ilha', recrutar: 'procurar gente' };
      const landJob = intents.find(i => shore[i] && !options.some(o => (INTENT_TYPES[i] || []).includes(typeOf(o))));
      if (landJob) return { ok: false, ask: `No meio do mar não dá para ${shore[landJob]}. Falta chegar a ${voyage.toName}.` };
    }

    const people = buildLiveNarrativeContext(state).liveNpcs;
    const boss = state.enginesV6.arc1 && state.enginesV6.arc1.antagonist;
    const rival = state.rivalCrew;
    if (boss && !people.some(n => n.id === boss.npcId) && options.some(o => o.engineAction && o.engineAction.defenderId === boss.npcId)) people.push({ id: boss.npcId, name: boss.name });
    if (rival && rival.captainNpcId && options.some(o => ['arc_rival_act', 'rival_duel'].includes(typeOf(o))) && !people.some(n => n.id === rival.captainNpcId)) people.push({ id: rival.captainNpcId, name: rival.captainName });
    const namedPerson = people.map(n => ({ n, hits: wordsOf(n.name).filter(w => words.includes(w)).length })).filter(x => x.hits).sort((a, b) => b.hits - a.hits).map(x => x.n)[0] || null;

    for (const intent of intents) {
      const fits = options.filter(o => (INTENT_TYPES[intent] || []).includes(typeOf(o)));
      if (intent === 'lutar') {
        const F = window.UVP_COMBAT_RESOLVER;
        // Desafio que está na mesa: duelo pelo nome ou pela palavra, assento pelo nome de quem senta nele.
        const formal = options.find(o => ['rival_duel', 'seat_challenge'].includes(typeOf(o)) && (/\b(duel|desafi)\w*/.test(said) || wordsOf(o.engineAction.name).some(w => words.includes(w))));
        if (formal) return viaOption(formal);
        if (namedPerson && !F.canFace(namedPerson.id)) return { ok: false, ask: `${namedPerson.name} não está ali para brigar com o capitão. Dá para conversar, ou escolher outro adversário.` };
        const foe = namedPerson || people.find(n => F.canFace(n.id));
        if (!foe) return { ok: false, ask: 'Não há ninguém por perto para enfrentar. Dá para treinar, investigar ou procurar gente no porto.' };
        const ready = fits.filter(o => o.engineAction.defenderId === foe.id);
        const chosen = best(ready);
        if (chosen) return viaOption(chosen.hits > wordsOf(foe.name).length ? chosen.o : ready.find(o => !o.engineAction.powerTechniqueId) || chosen.o);
        return act(`${cap} vai até ${foe.name} sem dar bom-dia, e quem está em volta abre espaço.`, { type: 'combat', defenderId: foe.id, defenderName: foe.name, techniqueId: 'TEC-001' }, { suppliesDelta: -1 });
      }
      if (intent === 'viajar') {
        const V = window.UVP_VOYAGE_ENGINE;
        const near = V.suggestDestinations();
        const dest = /\binferno\b/.test(said) ? ALL_ISLANDS.find(i => i.sea === 'Inferno') : islandInText(said, near);
        const sails = /\b(zarp|naveg|velej|viaj|embarc)\w*/.test(said);
        if (!dest && !sails) continue;
        const opt = options.filter(o => /^(arc_voyage|arc_depart|arc_escape|arc_wait_tide)$/.test(typeOf(o)));
        const known = dest ? opt.find(o => o.engineAction.toCode === dest.code) : opt.find(o => typeOf(o) === 'arc_depart');
        if (known) return viaOption(known);
        if (scene.arcMoment) return { ok: false, ask: 'Com a ilha neste estado, só dá para sair pelas rotas que as escolhas mostram.' };
        if (!dest) {
          return { ok: false, ask: near.length ? `Zarpar para onde? Daqui dá para chegar a ${near.slice(0, 3).map(d => d.name).join(', ')}. Escreva o nome da ilha.` : 'Daqui não há para onde zarpar agora.' };
        }
        const plan = V.planVoyage(null, dest.code);
        if (!plan.ok) return { ok: false, ask: plan.msg };
        if (plan.block) return { ok: false, ask: plan.block.msg };
        return act(hasOwnShip() ? `${cap} aponta ${dest.name} na carta e manda preparar a saída.` : `${cap} pergunta no cais quem vai para ${dest.name}.`, { type: 'set_sail', toCode: dest.code });
      }
      if (fits.length && !(namedPerson && intent === 'recrutar' && !fits.some(o => optionHits(o, wordsOf(namedPerson.name))))) {
        const person = namedPerson && fits.find(o => optionHits(o, wordsOf(namedPerson.name)));
        if (intent !== 'conversar' || !namedPerson || person) return viaOption(person || best(fits).o);
      }
      if (scene.arcMoment) break;
      if (intent === 'barco') {
        if (hasOwnShip()) return { ok: false, ask: `O bando já tem navio: ${shipDisplayName()}.` };
        if (Number(state.meta.berries) < SHIP_RULES.boatPrice) return { ok: false, ask: `O barco mais barato do porto sai por ${formatBerries(SHIP_RULES.boatPrice)}, e a bolsa tem ${formatBerries(state.meta.berries)}. Até lá, dá para viajar de passagem dentro deste mar.` };
        const o = boatOption(cap, next);
        return viaOption(o);
      }
      if (intent === 'navegacao') {
        const shop = window.UVP_VOYAGE_ENGINE.navShop();
        const kind = /revest/.test(said) ? ['revestimento'] : /etern/.test(said) ? ['poseEterna', 'gravarPose'] : ['logPoseNovoMundo', 'logPose'];
        const stock = shop.filter(g => kind.includes(g.kind));
        const g = stock.find(x => optionHits({ label: x.name.replace(/^Agulha Eterna de /, '') }, words) > 0) || stock[0];
        if (!g) return { ok: false, ask: hasOwnShip() ? 'Este porto não tem isso para vender ao bando.' : 'Sem navio próprio, não há onde usar isso. Primeiro o barco.' };
        if (Number(state.meta.berries) < g.price) return { ok: false, ask: `${g.name} custa ${formatBerries(g.price)}, e a bolsa tem ${formatBerries(state.meta.berries)}.` };
        return viaOption(navGearOption(g, cap, next));
      }
      if (intent === 'parte') {
        const kind = /ruina/.test(said) ? 'ruina' : /gruta|caverna/.test(said) ? 'gruta' : 'vila';
        const p = window.UVP_VOYAGE_ENGINE.partsHere().find(x => x.kind === kind);
        if (!p) return { ok: false, ask: 'Ninguém no cais ouviu falar de um lugar assim nesta ilha.' };
        if (p.exploredDay) return { ok: false, ask: `${p.name} já foi vista de ponta a ponta.` };
        return viaOption(islandPartOption(p, cap, state.meta.location || 'a ilha', next));
      }
      if (intent === 'mantimentos') return act(`${cap} acorda o dono do armazém.`, { type: 'provisions' });
      if (intent === 'treinar') {
        const sheet = window.UVP_POWER_ENGINE.getPowerSheet();
        if (sheet && sheet.affinityId) return act(`${cap} acha um canto vazio e repete o mesmo golpe até perder a conta.`, { type: 'train_power', systemId: sheet.affinityId });
      }
      if (intent === 'descansar') return act(`${cap} para, come alguma coisa e dorme com um olho aberto.`, { type: 'rest_respiro' }, { suppliesDelta: -4 });
      if (intent === 'recrutar' && !voyage) {
        if (namedPerson) return { ok: false, ask: `${namedPerson.name} não está procurando bando. Dá para conversar e ganhar confiança, ou procurar outra pessoa pelo porto.` };
        return act(`${cap} anda pelas oficinas e docas reparando em quem trabalha bem e em quem não tem para onde ir.`, { type: 'seek_companion' }, { suppliesDelta: -1 });
      }
      if (intent === 'investigar' && !voyage) return act(`${cap} faz perguntas pequenas a pessoas que ninguém costuma ouvir.`, { type: 'scout_place' });
      if (intent === 'conversar') {
        const who = namedPerson || (/\b(alguem|gente|pessoas?|morador\w*|pescador\w*|povo)\b/.test(said) ? people.find(n => window.UVP_COMBAT_RESOLVER.isBeaten(n.id) === false) : null);
        if (who) return act(`${cap} puxa conversa com ${who.name} e ouve mais do que fala.`, { type: 'social', kind: 'favor', actorId: who.id, actorName: who.name });
      }
      if (intent === 'explorar' && !voyage) return act(`${cap} deixa o porto para trás e sobe pela trilha que ninguém varre.`, { type: 'scout_place' });
    }
    if (exact && exact.hits >= 2) return viaOption(exact.o);

    // Não casou com nenhuma regra: vira história, e o registro diz que nenhum número mudou.
    const tail = freshLine((voyage
      ? ['Quem está no convés olha, dá de ombros e volta ao serviço.', 'O mar não responde, mas alguém ri baixo.']
      : ['Quem passa olha duas vezes e segue andando.', 'Não muda o rumo do dia, mas alguém vai contar isso no jantar.', 'Uma criança imita o gesto, e a mãe puxa pela mão.', 'Ninguém comenta. Todo mundo viu.']).map((t, i) => ({ key: 'livre|' + (voyage ? 'm' : 't') + i, text: t })), next, { always: true });
    return { ok: true, understood: false, label, outcome: `${cap} faz do próprio jeito: "${quote}". ${tail}`, meta: { freeText: true } };
  }

  window.UVP_NARRATIVE_ENGINE = Object.freeze({
    version: '5.0.0',
    sanitizeNarrativeOutput,
    freshLine,
    buildLiveNarrativeContext,
    placeNameForProse,
    mysteryTalk,
    readFreeMove,
    retarget,
    changeParty,
    generateScene,
    requestAiEnrichment,
    narrationContext: Object.freeze({ storyCardsForNarration, sagaSummaryForNarration, pastChoicesForNarration, memoriesForNarration, narratorPausedToday })
  });
})();
// === /UVP_NARRATIVE_ENGINE ===

/** Estágio e dom do capitão agora, para comparar antes e depois de uma ação. */
function powerMoment() {
  const pe = (typeof window !== 'undefined') ? window.UVP_POWER_ENGINE : null;
  const sheet = pe ? pe.getPowerSheet() : null;
  const sys = sheet ? sheet.systems.find(s => s.id === sheet.affinityId) : null;
  return sys ? { stage: sys.stage, name: sys.stageName, legend: sheet.birthright, learned: sys.techniques.filter(t => t.culture && t.unlocked) } : null;
}

/** Técnicas da cultura que o capitão aprendeu entre um momento e outro. */
function newlyLearned(before, after) {
  return before && after ? after.learned.filter(t => !before.learned.some(x => x.id === t.id)) : [];
}

/** Uma frase para a técnica da cultura que acabou de sair pela primeira vez ('' quando não houve). */
function learnedProse(list, scene) {
  if (!list.length) return '';
  const t = list[list.length - 1];
  const lines = [`Depois de tanto repetir o mesmo gesto, sai outro: ${t.name}.`, `Hoje, pela primeira vez, ${t.name} sai inteira.`, `Dezenas de tentativas tortas, e então uma certa: ${t.name}.`, `${t.name}: feio, torto, mas saiu.`];
  return ` ${window.UVP_NARRATIVE_ENGINE.freshLine(lines.map((text, i) => ({ key: 'tecnica-nova|' + i, text })), scene, { always: true })} ${t.note}`;
}

/** A primeira frase do que se vê quando a técnica da cultura acontece; descansa antes de voltar. */
function techniqueSignProse(techId, scene) {
  const lore = techId ? window.UVP_POWER_ENGINE.techniqueLore(techId) : null;
  return lore ? window.UVP_NARRATIVE_ENGINE.freshLine([lore.sign.split(/(?<=[.!?])\s+/)[0]], scene) : '';
}

/** O que a cena conta quando o domínio subiu de estágio ou o dom de nascença despertou. */
function powerRiseProse(before, after) {
  if (!before || !after) return '';
  const rise = after.stage > before.stage ? [
    ' Alguma coisa encaixa no corpo do capitão, e o que era esforço vira costume.',
    ' O golpe sai antes do pensamento, e o capitão percebe que passou de um ponto sem volta.',
    ' O cais inteiro sente, mesmo sem saber o quê: quem estava ali um minuto atrás não é mais o mesmo.',
    ' Os velhos do porto se levantam da mesa. Fazia muito tempo que não viam aquilo.'
  ][after.stage - 2] : '';
  const legend = after.legend && !before.legend ? ` E então acorda outra coisa, que treino nenhum explica. ${after.legend.summary}` : '';
  return rise + legend;
}

/** Uma frase sobre como o poder se comportou no golpe (sem número), sem repetir a de há pouco. */
function powerFightProse(r, foe, scene) {
  const it = r.powerInteraction;
  const lines = r.inWater ? [`Dentro d'água, ${foe} é só gente, e gente apanha.`, `${foe} procura o próprio poder e só acha água.`, `Com água acima do joelho, ${foe} luta como qualquer um, e pior.`]
    : it && it.cancelsDefenderPower ? [`O poder de ${foe} se cala no meio do movimento.`, `${foe} chama a própria força, e ela não responde.`, `Alguma coisa em ${foe} apaga, como vela em porta aberta.`]
      : it && !it.touches ? [`O golpe atravessa ${foe} e não encontra nada.`, `${foe} se desfaz onde o golpe passa e se junta de novo atrás dele.`, `É como bater em fumaça. ${foe} espera acabar.`]
        : r.opening > 1 ? [`${foe} ainda está com a guarda aberta, e o golpe entra inteiro.`, `A brecha de antes continua lá. O golpe acha o caminho sem pedir licença.`, `${foe} fecha a guarda tarde demais.`]
          : r.openedGuard ? [`A guarda de ${foe} abre por um instante.`, `${foe} dá um passo que não queria dar.`, `Por um segundo, ${foe} olha para o lado errado.`, `${foe} perde o pé, e todo mundo em volta vê.`, `O braço de ${foe} sobe tarde.`]
            : [];
  const line = window.UVP_NARRATIVE_ENGINE.freshLine(lines, scene);
  return line ? ' ' + line : '';
}

/** O que se vê quando um elemento encontra outro: 'ataque>alvo'. {foe} = inimigo. */
const ELEMENT_WIN_LINES = Object.freeze({
  'fogo>vento': ['O vento de {foe} só alimenta a chama, que volta maior.', 'A chama engole o sopro de {foe} e pede mais.'],
  'fogo>gelo': ['O gelo de {foe} estala, pinga e desiste.', 'A chama passa, e o que era gelo em {foe} vira poça.'],
  'agua>fogo': ['O fogo de {foe} chia e some em vapor.', 'A água fecha em cima de {foe}, e a chama se afoga.'],
  'gelo>agua': ['A água de {foe} para no meio do caminho, dura.', 'O frio sobe pela água de {foe} e prende o resto.'],
  'raio>terra': ['O raio racha a terra de {foe} de cima a baixo.', 'A descarga acha a rachadura na defesa de {foe} e entra por ela.'],
  'vento>raio': ['A rajada espalha a faísca de {foe} antes de ela chegar.', 'O vento leva a faísca de {foe} para o lado errado.'],
  'terra>agua': ['A terra bebe a água de {foe} e continua com sede.', 'A água de {foe} bate em barro, vira lama e para.'],
  'luz>sombra': ['A luz não deixa canto nenhum para a sombra de {foe}.', 'A sombra de {foe} encolhe até caber debaixo do pé.'],
  'sombra>luz': ['O escuro fecha em volta da luz de {foe} e aperta.', 'A luz de {foe} acende, e a sombra dela trabalha contra.']
});

/** O tempo ajudando ou atrapalhando um elemento, dos dois lados da briga: 'tempo:elemento'. */
const ELEMENT_SKY_LINES = Object.freeze({
  'chuva:fogo': 'A chuva come um pedaço da chama no caminho.', 'chuva:agua': 'A chuva entra na briga do lado da água.', 'chuva:raio': 'Molhado, tudo ali conduz.',
  'vento:vento': 'O vento já vinha soprando, e só precisou de um empurrão.', 'neblina:luz': 'A neblina bebe metade da luz.', 'neblina:agua': 'Tem água no ar, e ela obedece.',
  'frio:gelo': 'Com esse frio, o gelo se faz quase sozinho.', 'frio:fogo': 'A chama treme no ar gelado.', 'calor:fogo': 'O ar já estava quente, e pega fácil.',
  'calor:luz': 'O sol a pino empresta um pouco de si.', 'calor:gelo': 'O gelo já sai pingando.', 'calor:sombra': 'Quase não tem sombra para usar.', 'noite:sombra': 'De noite, sombra é o que não falta.'
});

/** O elemento do golpe do capitão ou do inimigo, em prosa; '' quando não pesou ou a frase ainda descansa. */
function elementProse(res, foe, cap, scene) {
  const el = res.element;
  if (!el) return '';
  const put = (list, key) => (list || []).map((t, i) => ({ key: key + i, text: t.replace(/\{foe\}/g, foe) }));
  const pair = el.edge > 1 ? put(ELEMENT_WIN_LINES[el.id + '>' + el.foe], 'elem|' + el.id + '>' + el.foe)
    : el.edge < 1 ? put(['O elemento de {foe} aguenta bem esse golpe, e só uma parte passa.', '{foe} nasceu para aguentar isso, e aguenta.', 'O golpe perde força perto de {foe}, como se tivesse lembrado de quem manda ali.'], 'elem-fraco|') : [];
  const sky = el.place === 1 ? [] : res.skies.filter(k => ELEMENT_SKY_LINES[k + ':' + el.id]).map(k => ({ key: 'elem-ceu|' + k + el.id, text: ELEMENT_SKY_LINES[k + ':' + el.id] }));
  return window.UVP_NARRATIVE_ENGINE.freshLine(pair.length ? pair : sky, scene);
}

/** O elemento do inimigo pegando no capitão mais ou menos do que pegaria em outra pessoa. */
function foeElementProse(res, foe, cap, scene) {
  const el = res.foeElement;
  if (!el || Math.abs(el.mult - 1) < 0.1) return '';
  const name = { fogo: 'O fogo', agua: 'A água', gelo: 'O gelo', raio: 'O raio', vento: 'O vento', terra: 'A terra', luz: 'A luz', sombra: 'A sombra' }[el.id];
  const lines = el.mult > 1 ? [`${name} de ${foe} acha em ${cap} o lugar certo para doer.`, `${name} de ${foe} pega em ${cap} mais do que devia.`, `${cap} já sabia que ${name.toLowerCase()} de ${foe} ia doer. Doeu mais.`]
    : [`${name} de ${foe} chega em ${cap} já sem metade da vontade.`, `${cap} aguenta ${name.toLowerCase()} de ${foe} melhor do que os outros aguentariam.`];
  return window.UVP_NARRATIVE_ENGINE.freshLine(lines.map((text, i) => ({ key: `elem-nele-${el.mult > 1 ? 'mais' : 'menos'}|` + i, text })), scene);
}

/** O elemento do inimigo aparecendo para quem parou para olhar. */
function elementSeenProse(sight, foe, scene) {
  const el = sight.element;
  if (!el || !el.id) return '';
  const lines = {
    fogo: [`O ar treme em volta das mãos de ${foe}, quente.`], agua: [`O chão em volta de ${foe} está molhado, e não devia.`], gelo: [`Sai fumaça da boca de ${foe}, e não é por causa do tempo.`],
    raio: [`Os pelos do braço ficam de pé perto de ${foe}.`], vento: [`A roupa de ${foe} se mexe antes de ${foe} se mexer.`], terra: [`O chão afunda um pouco onde ${foe} pisa, e volta.`],
    luz: [`Tem claridade demais em volta de ${foe}.`], sombra: [`A sombra de ${foe} chega um instante depois de ${foe}.`]
  }[el.id];
  return window.UVP_NARRATIVE_ENGINE.freshLine(lines.map((text, i) => ({ key: `elem-visto-${el.id}|` + i, text })), scene);
}

/** Cena sem briga em andamento. */
const NO_FIGHT = Object.freeze({ active: false, enemy: 'Nenhum', position: 'Livre', cover: 'Nenhuma', bodyCost: 'Nenhum', escapePrice: 'N/A' });

/** Um ato de tripulante na luta, no formato do cartão "A tripulação agiu por conta própria". */
function crewRoundCard(a, on) {
  const m = (state.crew || []).find(x => x.id === a.memberId);
  const result = a.damage ? `-${a.damage} de vida${on || ' no inimigo'}` : a.healed ? `+${a.healed} de vida no capitão` : '';
  return { who: a.who, role: window.UVP_CREW_ENGINE.crewClassText(m) || 'Tripulante', mark: CREW_ROUND_ACTS[a.act].mark, action: a.line.charAt(0).toUpperCase() + a.line.slice(1) + '.', why: a.why, result, cost: '', defies: a.defies, link: 'Tripulação/Navio' };
}

/** O que mais conta na rodada do bando, primeiro. Recuo calado não entra na prosa. */
const CREW_TELL_ORDER = Object.freeze(['fugir', 'cobrir', 'tratar', 'golpe', 'animar', 'distrair', 'hesitar']);

/** Item, tentativa ou conversa do capitão, em prosa sem número ('' quando ele só bateu, saiu ou perdeu a vez). */
function captainActProse(res, foe, cap, say, scene) {
  if (res.item) return say([`O gosto é ruim, e o efeito chega antes de ${foe}.`, `${cap} engole de uma vez e joga o vidro longe.`], { key: 'luta-item|' });
  if (res.act === 'salvar') return say([`${res.saved.name} pesa mais do que parece, mas sai. Alguém do bando aperta o pano no corte, e o sangue para.`, `${cap} arrasta ${res.saved.name} para longe da briga e só solta quando escuta um palavrão. Quem xinga está vivo.`, `Duas mãos no corte, dentes cerrados. ${res.saved.name} abre o olho e pergunta quem está ganhando.`], { key: 'luta-salva|' });
  if (res.act === 'guarda') {
    return res.broke.captain ? '' : say([`${cap} fecha a guarda e deixa o corpo descansar atrás dela.`, `De guarda alta, ${cap} respira pelo nariz e conta até o próximo golpe.`, `${cap} não bate: segura, e recupera o ar.`, `${cap} encolhe o corpo atrás dos braços e deixa o fôlego voltar.`, `Um passo curto para trás, os cotovelos juntos, e ${cap} espera.`], { key: 'luta-guarda|' });
  }
  if (res.act === 'observar') {
    const known = res.sight.weak ? say([`${cap} repara: ${foe} ${res.sight.weak}.`, `Agora dá para ver. ${foe} ${res.sight.weak}.`], { key: 'luta-fraqueza|' })
      : say([`${cap} pega o jeito: ${foe} ${res.sight.style}.`, `Tem um ritmo ali. ${foe} ${res.sight.style}.`, `Depois de um tempo, ${cap} já adivinha: ${foe} ${res.sight.style}.`], { key: 'luta-ritmo|' });
    if (res.sight.style) return [known, elementSeenProse(res.sight, foe, scene)].filter(Boolean).join(' ');
    return say([`${cap} olha com calma, mas quase nada se deixa ver.`, `Mal dá para ver a mão de ${foe}. ${cap} aperta os olhos e espera mais um pouco.`], { key: 'luta-olha|' });
  }
  if (res.attempt) {
    const { kind, ok, prop } = res.attempt;
    if (prop && ok) return BATTLE_GROUNDS[res.ground].props.find(x => x.id === prop).tell.replace(/\{foe\}/g, foe);
    const lines = {
      ambiente: { sim: [`Dá certo: ${foe} perde o rumo por um instante.`, `${foe} contava com um inimigo, não com o lugar inteiro.`], nao: [`Não dá certo. ${foe} já viu esse truque em outro lugar.`, `Passa longe, e ${foe} nem pisca.`] },
      engano: { sim: [`${foe} acredita, e olha para onde não devia.`, `${foe} fecha o lado errado.`], nao: [`${foe} não compra.`, `${foe} espera a mentira acabar e vem assim mesmo.`] },
      esquiva: { sim: [`${cap} lê o ombro de ${foe} e já está em outro lugar.`, `A maior parte do golpe encontra o ar.`], nao: [`${cap} escolhe o lado errado.`, `A guarda sobe tarde.`] }
    }[kind][ok ? 'sim' : 'nao'];
    return say(lines, { key: `luta-tenta-${kind}-${ok ? 's' : 'n'}|` });
  }
  if (!res.talk) return '';
  const { kind, ok, order } = res.talk;
  if (kind === 'ordem') {
    const deaf = res.talk.deaf.map(id => state.crew.find(m => m.id === id).name);
    const heard = { avancar: 'O bando avança junto.', proteger: 'O bando fecha em volta do capitão.', recuar: 'O bando sai do alcance e fica de olho.' }[order];
    return [ok ? heard : 'A ordem se perde no barulho.', deaf.length ? `${deaf[0]} ouviu e fez que não.` : ''].filter(Boolean).join(' ');
  }
  const lines = {
    provocar: { sim: [`${foe} fica da cor de camarão e esquece que tem mais gente na rua.`, `A piada acerta onde nenhum soco tinha acertado. ${foe} vem cego.`, `Alguém ri lá atrás. Foi o que faltava para ${foe} perder a cabeça.`, `${foe} abre a boca para responder, não acha a resposta e vem no lugar dela.`], nao: [`${foe} já ouviu coisa pior da própria mãe.`, `Ninguém ri. ${foe} muito menos.`] },
    render: { sim: [`${foe} olha a própria mão tremer, olha a saída, e larga a arma. O barulho dela no chão encerra o assunto.`, `Demora. Depois ${foe} abre os dedos, e a arma cai.`], nao: [`${foe} cospe no chão. É a resposta.`, `"Vem tomar", diz ${foe}, e firma o pé.`] },
    negociar: { sim: [`${foe} pesa a bolsa na mão, pesa a própria dor, e escolhe a bolsa.`, `${foe} conta as moedas duas vezes e vai embora sem olhar para trás.`], nao: [`${foe} olha a bolsa e balança a cabeça.`, `"Eu pego isso depois", diz ${foe}.`] }
  }[kind][ok ? 'sim' : 'nao'];
  return say(lines, { key: `luta-fala-${kind}-${ok ? 's' : 'n'}|` });
}

/** O que o capitão fez pelo objetivo da luta, e o que se perdeu dele. */
function goalProse(res, foe, cap, say) {
  const g = res.goal;
  const bits = [];
  const who = g && g.who ? g.who.name : '';
  if (g && res.round === 1 && !res.ended) {
    bits.push(...{
      salvar: [say([`${who} ficou no meio dos dois e não acha por onde sair.`, `Encolhido entre os dois lados, ${who} não consegue sair dali sem ajuda.`], { key: 'alvo-salvar|' })],
      carga: [say([`Atrás de ${foe}, a carga espera quem chegar primeiro.`, `${foe} briga de costas para a carga, e não é por acaso.`], { key: 'alvo-carga|' })],
      porta: [],
      lider: [say([`${foe} não veio sem companhia, e a companhia fica na frente.`, `Entre ${cap} e ${foe} tem gente demais, e toda ela olha para ${foe} antes de se mexer.`], { key: 'alvo-lider|' })]
    }[g.id]);
  }
  if (res.goalStep && !res.ended) {
    bits.push(say({
      salvar: [`${cap} alcança ${who} e se põe na frente.`, `${cap} segura ${who} pelo braço. Falta o caminho de volta.`],
      carga: [`${cap} já tem as mãos na carga. Falta sair com ela.`, `A carga é pesada, e ${cap} não larga.`],
      porta: [`A passagem aguenta, e mais alguém do bando sai por ela.`, `Ninguém passa por ${cap}.`],
      lider: [`A gente de ${foe} abre, e agora dá para ver ${foe} inteiro.`, `Um empurrão, um tropeço, e o caminho até ${foe} fica livre.`]
    }[g.id], { key: 'alvo-passo-' + g.id + '|' }));
  }
  if (res.goalEnd && !res.goalEnd.won && !res.ended) {
    bits.push(say(g.id === 'salvar' ? [`Tarde demais: ${who} leva a pancada que era de outra pessoa e sai dali se arrastando.`, `${who} não esperou ajuda. Tentou sair sozinho e pagou por isso.`] : [`Enquanto os dois brigavam, alguém levou a carga embora.`, `Quando ${cap} olha de novo, a carga não está mais lá.`], { key: 'alvo-perdido-' + g.id + '|' }));
  }
  return bits.filter(Boolean).join(' ');
}

/** O que o inimigo fez da vez dele quando não foi bater. */
function foeTurnProse(res, foe, cap, say) {
  if (res.foeTurn === 'chamar') return say([`${foe} enfia dois dedos na boca e assobia. De longe, alguém responde.`, `${foe} recua um passo e grita por ajuda.`], { key: 'inimigo-chama|' });
  if (res.foeTurn === 'fugir') return say([`${foe} olha para ${cap}, olha para a saída, e escolhe a saída.`, `${foe} joga o que tem na mão no rosto de ${cap} e corre.`], { key: 'inimigo-foge|' });
  if (res.foeTurn === 'render' && !res.talk) return say([`${foe} abre a mão antes de alguém pedir, e a arma cai.`, `"Chega", diz ${foe}, e se ajoelha devagar.`], { key: 'inimigo-rende|' });
  if (res.foeTurn === 'aberto' && !res.ended) return say([`${foe} tenta responder e não encontra o próprio equilíbrio.`, `A vez de ${foe} passa em branco.`, `${foe} ainda está se arrumando quando a chance já foi.`, `${foe} ergue a mão para bater e precisa dela para não cair.`, `Por um momento, ${foe} só consegue ficar de pé.`], { key: 'inimigo-aberto|' });
  return '';
}

/**
 * A cena final: como a luta terminou e o que ficou, contado só com fatos do motor e sem número.
 * @returns {string} '' enquanto a luta não acaba
 */
function closingScene(res, foe, cap, say) {
  if (!res.ended) return '';
  const near = BATTLE_GROUNDS[res.ground].near;
  const who = res.goalEnd && res.goalEnd.who ? res.goalEnd.who.name : '';
  const how = {
    vitoria: res.foes.length ? [`A briga acaba ${near}, com a gente de ${foe} pelo chão e ${cap} de pé no meio.`, `Quando o barulho para, ${near}, ninguém do outro lado levanta a mão.`] : res.finisher ? [`A briga acaba ${near}, com ${foe} no chão e ${res.finisher} ainda sem acreditar no próprio braço.`] : [`A briga acaba ${near}: ${foe} no chão, ${cap} de pé, e ninguém com pressa de falar.`, `Quando o barulho para, ${near}, quem está de pé é ${cap}.`],
    rendicao: res.foes.length ? [`As armas ficam onde caíram, ${near}. Ninguém volta para buscar.`, `Acaba sem último golpe. Saem em fila, de cabeça baixa, e ${cap} deixa sair.`] : [`A arma de ${foe} fica onde caiu, ${near}. ${foe} vai embora sem ela.`, `Acaba sem último golpe. ${foe} sai de cabeça baixa, e ${cap} deixa sair.`],
    acordo: [`Acaba em conta feita. ${foe} vai para um lado com a bolsa, ${cap} vai para o outro com os dentes.`, `Ninguém ganhou, e os dois sabem. ${foe} some primeiro, contando moeda.`],
    fuga_inimigo: res.foes.length ? [`Cada um corre para um lado, e ${near} sobra só a respiração de ${cap}.`, `A gente de ${foe} se espalha e some. ${cap} não vai atrás de nenhum.`] : [`O passo de ${foe} some ao longe, e ${near} sobra só a respiração de ${cap}.`, `${foe} não volta para buscar o que deixou cair. ${cap} espera mais um pouco, por via das dúvidas.`],
    objetivo: { salvar: [`${foe} ainda está de pé, e já não importa: ${who} está longe dali.`], carga: [`${foe} grita de longe. ${cap} não solta a carga nem para responder.`], porta: [`O último do bando passa. Só então ${cap} sai da frente, e ${foe} fica olhando uma passagem vazia.`], lider: [`${foe} dobra o joelho, e a gente dele larga tudo e se espalha. Ninguém queria brigar sem ter quem mandasse.`] }[res.goal && res.goal.id],
    recuo: [`Atrás de ${cap}, os passos diminuem até sobrar só um par, e depois nenhum.`, `${cap} só para quando não escuta mais ${foe}.`],
    derrota: [`${foe} venceu, e vai contar isso do jeito que quiser.`, `Ficou o gosto de ferro na boca, e o nome de ${foe}, que ${cap} não vai esquecer.`]
  }[res.ended];
  const goalWon = res.goalEnd && res.goalEnd.won && res.ended !== 'objetivo';
  const goal = !res.goalEnd ? '' : res.goalEnd.id === 'salvar'
    ? res.goalEnd.won ? say([`${who} volta só para apertar a mão de ${cap}, e não acha o que dizer.`, `${who} vai contar essa história por muito tempo, e vai contar direito.`], { key: 'fim-salvo|' }) : say([`${who} saiu machucado, e não olha para ${cap} quando passa.`], { key: 'fim-perdido|' })
    : res.goalEnd.id === 'carga' && goalWon ? 'A carga agora é do bando.' : '';
  const jailed = ((res.flight || res.fallen || {}).taken || {}).name;
  const hurt = res.hurtCrew.find(n => n !== jailed);
  const crew = hurt ? say([`${hurt} enrola um pano no corte e diz que não foi nada.`, `Alguém ajuda ${hurt} a sentar.`], { key: 'fim-bando|' }) : '';
  const breath = res.breath < COMBAT_ROUND.breath.shortAt + 15;
  const body = res.fallen ? '' : res.mark
    ? say([`A dor chega depois da briga, como sempre: ${res.mark.label.toLowerCase()}, e isso vai junto para amanhã.`, `Agora que parou, o corpo avisa: ${res.mark.label.toLowerCase()}.`], { key: 'fim-marca|' })
    : breath ? say([`O fôlego de ${cap} ainda não voltou, e vai demorar.`, `${cap} apoia as mãos nos joelhos e fica assim um tempo.`], { key: 'fim-folego|' }) : '';
  const sky = { chuva: 'A chuva já lava o chão.', neblina: 'A neblina fecha de novo onde os dois estavam.', noite: 'O escuro volta a ser só escuro.', vento: 'O vento leva o que sobrou do barulho.', calor: 'O calor continua, como se nada fosse.', frio: 'O frio volta a doer, agora que ninguém se mexe.' }[res.skies[0]] || '';
  return [say(how, { key: 'fim-' + res.ended + '|' }), goal, crew, body, sky].filter(Boolean).join(' ');
}

/**
 * O que o placar mostra da luta além da vida: lugar, tempo, fôlego, guarda, objetivo, leitura do inimigo e ordem das vezes.
 * @param {object} x resultado da rodada (exchange) ou o que o capitão vê antes dela (roundChoices): os campos têm o mesmo nome
 * @param {string} foe nome do inimigo; @param {Array<object>} order as vezes da rodada que passou
 */
function fightView(x, foe, order) {
  const g = x.goal && !x.goal.lost ? x.goal : null;
  const put = (t) => t.replace(/\{who\}/g, g.who ? g.who.name : '').replace(/\{foe\}/g, foe);
  return {
    ground: x.ground, skies: x.skies.slice(), breath: Math.round(x.breath), guard: Math.max(0, Math.round(x.guard)), captainOpen: Boolean(x.captainOpen),
    goal: g ? { id: g.id, title: put(BATTLE_GOALS[g.id].title), who: g.who ? g.who.name : '', step: Math.min(g.step, g.need), need: g.need, left: g.limit ? Math.max(0, g.limit - (Number(x.round) || 0)) : 0, lose: put(BATTLE_GOALS[g.id].lose), done: Boolean(g.done) } : null,
    sight: Object.assign({}, x.sight), order
  };
}

/**
 * Conta uma rodada de luta (UVP_COMBAT_RESOLVER.exchange) como uma cena só: capitão, bando e inimigo no mesmo
 * parágrafo, sem número, na ordem em que agiram. As notas levam os números, e combatState leva a luta para a tela e a próxima cena.
 * Só lê o resultado.
 * @returns {{prose: string, notes: string[], combatState: object}}
 */
function tellFight(res, ea, scene) {
  const cap = state.meta.captainName || 'O capitão';
  // Em grupo há mais de um nome: quem levou o golpe do capitão, quem respondeu e quem puxou a briga. Contra um só, os três são a mesma pessoa.
  const group = res.foes.length > 0;
  const foe = group ? res.struck.name : ea.defenderName || String(ea.defenderId);
  const them = group ? res.main.name : foe;
  const chief = group ? res.foes.find(x => x.lead).name : foe;
  const aim = group ? res.aim : { id: ea.defenderId, name: ea.defenderName || ea.defenderId, hp: res.foe.hp, maxHp: res.foe.maxHp };
  const beaten = group && Boolean((res.foes.find(x => x.id === res.struck.id) || {}).how);
  // Só entra frase que cabe onde a luta está: ninguém cai no cais no meio da mata.
  const say = (list, opts) => {
    const all = list.map((text, i) => ({ key: opts.key + i, text }));
    const fits = all.filter(x => groundFits(x.text, res.ground));
    return window.UVP_NARRATIVE_ENGINE.freshLine(fits.length ? fits : all, scene, { always: true });
  };
  const r = res.result;
  const back = res.reply;
  const me = window.UVP_COMBAT_RESOLVER.getActorVitals('PLAYER');
  const other = res.foe;
  const retreat = res.act === 'fugir';
  const result = res.ended || 'luta';
  const won = result === 'vitoria';
  const capBits = [captainActProse(res, res.act === 'observar' ? aim.name : foe, cap, say, scene)];
  const foeBits = [];
  const endBits = [];
  const notes = [];
  if (res.talk && res.talk.kind === 'negociar') notes.push(res.talk.ok ? `Trégua com ${foe}: -${res.talk.price.toLocaleString('pt-BR')} B$.` : `${foe} recusou ${res.talk.price.toLocaleString('pt-BR')} B$.`);
  if (res.talk && res.talk.kind !== 'ordem') notes.push(`Conversa: força ${res.talk.force} de ${COMBAT_ROUND.needs} pedidos.`);
  if (res.attempt) notes.push(`Tentativa: força ${res.attempt.force} de ${COMBAT_ROUND.needs} pedidos${res.attempt.damage ? `; ${res.attempt.damage} de impacto em ${foe}` : ''}.`);
  if (res.item) notes.push(`Item usado: +${res.item.restored} de ${{ hp: 'vida', stamina: 'fôlego' }[res.item.restores] || 'energia'}.`);
  if (r) {
    const dealt = Number(r.totalDamage) || 0;
    const sign = techniqueSignProse(ea.powerTechniqueId, scene);
    if (sign) capBits.push(sign);
    notes.push(`Combate: ${dealt} de impacto em ${foe}; HP restante ${r.defenderHpAfter}/${r.defenderMaxHp}; fadiga ${r.playerFatigueAfter}%.`);
    if (res.habit.mult < 1) notes.push(`${foe} já conhece esse golpe: rende ${Math.round(res.habit.mult * 100)}%.`);
    const power = powerFightProse(r, foe, scene).trim();
    if (power) capBits.push(power);
    const element = elementProse(res, foe, cap, scene);
    if (element) capBits.push(element);
    if (res.element && res.element.edge !== 1) notes.push(`${ELEMENT_TABLE[res.element.id].label} contra ${ELEMENT_TABLE[res.element.foe].label.toLowerCase()}: o golpe rende ${res.element.edge > 1 ? 'mais' : 'menos'}.`);
    if (res.element && res.element.place !== 1) notes.push(`${ELEMENT_TABLE[res.element.id].label}: lugar e tempo ${res.element.place > 1 ? 'ajudam' : 'atrapalham'}.`);
    if (res.outOfBreath) capBits.push(say([`${cap} quer bater com tudo, mas o ar não vem, e sai um golpe comum.`, `O braço de ${cap} sobe pesado e desce leve.`], { key: 'luta-sem-ar|' }));
    if (!r.defenderDefeated && !power) {
      capBits.push(res.broke.foe && res.heavy ? say([`O golpe vem com o corpo inteiro atrás e passa por dentro da guarda de ${foe}.`, `${foe} defende. Não adianta: a guarda se parte no meio.`], { key: 'luta-quebra|' })
        : res.habit.mult < 1 ? say([`${foe} já conhece esse golpe e tira metade dele no caminho.`, `De novo o mesmo golpe, e dessa vez ${foe} estava esperando.`, `${foe} apara quase sem olhar. Já decorou.`], { key: 'luta-habito|' })
          : dealt >= r.defenderMaxHp * 0.15
            ? say([`O golpe entra, e ${foe} dá dois passos para trás.`, `A guarda de ${foe} cede um palmo, e é por ali que o golpe passa.`, `${foe} sente, e quem está em volta também.`, `O golpe pega em cheio, e ${foe} cospe um dente no chão.`], { key: 'luta-forte|' })
            : say([`O golpe pega ${foe} de raspão.`, `${foe} apara com o antebraço e range os dentes.`, `Os dois se chocam, e ${foe} cede só meio passo.`, `Entra, mas fraco. ${foe} já viu coisa pior.`], { key: 'luta-fraco|' }));
    }
    if (res.shortBreath && !res.outOfBreath) notes.push('Sem fôlego: o golpe perde força até descansar.');
  }
  // Peça que mudou de estado nesta rodada: o aviso vem antes de ela quebrar.
  [r, back].forEach(x => Object.values((x && x.gear && x.gear.wear) || {}).filter(w => w && w.warn).forEach(w => {
    notes.unshift(w.warn === 'quebrada' ? `${w.name} quebrou. Sem conserto, não serve para nada.` : `${w.name} está ${w.warn}: ${w.durability} de ${w.maxDurability}. Conserte no Porão, na aba Bando.`);
    (w.slot === 'arma' ? capBits : foeBits).push(w.warn === 'quebrada' ? say([`${w.name} se parte, e um pedaço vai longe.`, `Um estalo seco, e ${w.name} vira duas coisas inúteis.`], { key: 'peca-quebrou|' })
      : w.warn === 'gasta' ? say([`${w.name} já não responde como antes: lascou.`, `${w.name} range. Já viu dias melhores.`], { key: 'peca-gasta|' })
        : say([`${w.name} estala feio. Não aguenta muito mais.`, `Uma trinca corre por ${w.name}, de ponta a ponta.`], { key: 'peca-fio|' }));
  }));
  if (res.broke.foe) notes.push(`Guarda de ${foe} quebrada: o próximo golpe entra melhor.`);
  const goal = goalProse(res, foe, cap, say);
  if (goal) capBits.push(goal);
  // O bando: os dois atos que mais contam. Os outros ficam no cartão da tripulação.
  const seen = res.crew.filter(a => CREW_TELL_ORDER.includes(a.act)).sort((a, b) => CREW_TELL_ORDER.indexOf(a.act) - CREW_TELL_ORDER.indexOf(b.act)).slice(0, 2);
  const crewLine = (list) => !list.length ? '' : list.length === 1 ? `${list[0].who} ${list[0].line}.` : `${list[0].who} ${list[0].line}. Ao mesmo tempo, ${list[1].who} ${list[1].line}.`;
  const on = (a) => (group && a.target ? ' em ' + (res.foes.find(x => x.id === a.target) || { name: foe }).name : '');
  const counted = res.crew.filter(a => a.damage || a.healed).map(a => `${a.who} ${a.damage ? 'bateu ' + a.damage + on(a) : 'curou ' + a.healed}`);
  if (counted.length) notes.push(group ? `Bando: ${counted.join(', ')}.` : `Bando: ${counted.join(', ')}; HP de ${foe} ${other.hp}/${other.maxHp}.`);
  if (won && group) {
    endBits.push(say([`Quando ${cap} procura o próximo, não tem próximo.`, `De repente só se ouve gente respirando. Do outro lado, ninguém de pé.`, `${cap} conta os do chão, conta os seus, e a conta fecha.`], { key: 'grupo-vitoria|' }));
    const boss = state.enginesV6.arc1 && state.enginesV6.arc1.antagonist;
    const first = res.foes.find(x => x.lead);
    if (boss && first.how === 'vitoria' && !ea.lethal && String(boss.npcId).toUpperCase() === first.id) endBits.push(`Antes da noite, um bote leva ${chief} para longe. O cofre ficou.`);
    notes.push(`Vitória sobre ${chief} e ${res.foes.length - 1 === 1 ? 'mais 1' : `mais ${res.foes.length - 1}`}.`);
  } else if (won) {
    const boss = state.enginesV6.arc1 && state.enginesV6.arc1.antagonist;
    endBits.push(res.finisher ? say([`O último golpe é de ${res.finisher}. ${foe} cai, e ninguém corre para ajudar.`, `Quem termina é ${res.finisher}. ${foe} vai ao chão ainda procurando de onde veio.`], { key: 'luta-bando-vence|' })
      : ea.lethal
        ? say([`${foe} cai e não levanta mais. O cais fica quieto do jeito errado.`, `Acaba ali. Alguém tira o chapéu, e ninguém olha ${cap} nos olhos.`], { key: 'luta-morte|' })
        : say([`${foe} procura apoio no ar, não acha e cai. Dessa vez não levanta.`, `O último golpe resolve a conversa. ${foe} fica no chão, e o cais solta o ar que prendia.`, `${foe} cai de joelhos, depois de lado. ${cap} continua de pé, e isso basta.`], { key: 'luta-vitoria|' }));
    if (boss && !ea.lethal && String(boss.npcId).toUpperCase() === String(ea.defenderId).toUpperCase()) endBits.push(`Antes da noite, um bote leva ${foe} para longe. O cofre ficou.`);
    notes.push(`Vitória sobre ${foe}${res.finisher ? ', pela mão de ' + res.finisher : ''}.`);
  }
  if (result === 'rendicao' && !group) notes.push(`${foe} se rendeu.`);
  if (result === 'fuga_inimigo' && !group) notes.push(`${foe} fugiu da luta.`);
  if (res.goalEnd) {
    const done = { salvar: `${res.goalEnd.who ? res.goalEnd.who.name : ''} a salvo`, carga: `carga tomada${res.goalEnd.berries ? `, +${res.goalEnd.berries.toLocaleString('pt-BR')} B$` : ''}`, porta: 'o bando saiu', lider: 'a gente dele largou a luta' }[res.goalEnd.id];
    const lost = { salvar: `${res.goalEnd.who ? res.goalEnd.who.name : ''} saiu com ferida`, carga: 'a carga se foi', porta: 'a passagem ficou para trás', lider: 'a gente dele continua de pé' }[res.goalEnd.id];
    notes.push(`Objetivo ${res.goalEnd.won ? 'cumprido: ' + done : 'perdido: ' + lost}.`);
  }
  if (res.loot && res.loot.name) notes.push(`${res.loot.returned ? 'De volta das mãos de' : 'Tomado de'} ${chief}: ${res.loot.name}.`);
  if (res.purse) notes.push(`No bolso de quem caiu: +${res.purse.toLocaleString('pt-BR')} B$.`);
  const turned = foeTurnProse(res, them, cap, say);
  if (turned && !(group && ['fugir', 'render'].includes(res.foeTurn))) foeBits.push(turned);
  if (back) {
    notes.push(`Revide de ${them}: ${back.totalDamage} de impacto; vida de ${cap} ${res.fallen ? 0 : me.hp}/${me.maxHp}.`);
    foeBits.push(retreat
      ? say([`${them} ainda acerta um golpe de despedida.`, `${cap} sai, mas leva um golpe nas costelas pelo caminho.`, `${them} alcança uma vez antes de a rua ficar comprida demais.`], { key: 'luta-saida|' })
      : res.broke.captain ? say([`${cap} defende mais um, e a guarda não aguenta: os braços abrem, e o peito fica à mostra.`, `De tanto apanhar no mesmo lugar, a guarda de ${cap} se desmancha.`], { key: 'luta-guarda-quebra|' })
        : res.act === 'guarda' || (res.act === 'objetivo' && res.goal.id === 'porta') ? say([`O golpe de ${them} morre quase todo na guarda.`, `${them} bate, e o som é de quem bateu em porta fechada.`, `${them} acha braço onde queria achar costela.`, `O golpe de ${them} para no antebraço de ${cap} e não passa dali.`, `${cap} engole o golpe de ${them} com os ombros e continua de pé.`], { key: 'luta-segura|' })
          : res.foeTurn === 'forte' ? say([`${them} junta força desde o calcanhar, e o golpe tira ${cap} do chão.`, `O golpe de ${them} vem de longe e chega inteiro.`, `${them} põe tudo num golpe só, e ${cap} sente até o dente.`], { key: 'luta-revide-forte|' })
            : res.foeTurn === 'guarda' ? say([`${them} fecha a guarda e só estica o braço para manter distância.`, `De guarda fechada, ${them} devolve um golpe curto.`, `${them} encolhe os ombros, cobre o rosto e cutuca de longe.`, `${them} se fecha e gira devagar, sem dar o lado.`, `${them} não arrisca: guarda alta, e um golpe só para constar.`], { key: 'luta-revide-guarda|' })
              : say([`${them} devolve na mesma moeda, e ${cap} sente gosto de ferro na boca.`, `A resposta de ${them} vem rápida e acha as costelas de ${cap}.`, `${them} gira o corpo e acerta o ombro de ${cap}.`, `Um chute de ${them} tira o ar de ${cap}.`, `${them} não espera a vez: o golpe já estava a caminho.`, `${cap} vê a mão de ${them} chegar e não dá tempo de sair.`], { key: 'luta-revide|' }));
    const burned = res.fallen ? '' : foeElementProse(res, them, cap, scene);
    if (burned) foeBits.push(burned);
    if (res.broke.captain) notes.push(`Guarda de ${cap} quebrada: na próxima rodada, o golpe entra inteiro.`);
  } else if (retreat) {
    foeBits.push(`${them} fica para trás, gritando alguma coisa que ninguém para para ouvir.`);
  }
  if (group && res.crewHit && !res.wounded) foeBits.push(say([`${them} bate, e quem recebe é ${res.crewHit.name}, que balança e fica.`, `O golpe de ${them} acha o braço de ${res.crewHit.name}.`], { key: 'bando-segura|' }));
  (group ? res.wounds : res.wounded ? [res.wounded] : []).forEach(w => {
    notes.push(`${w.name}: ferida ${w.bad ? 'grave' : 'moderada'} (${w.part}), ${w.days} dias${w.bad ? '; fora desta luta' : ''}.`);
    if (!w.told) foeBits.push(w.bad
      ? say([`O golpe de ${them} acha ${w.name}, que vai ao chão e fica.`, `${w.name} leva o que era para outra pessoa e não consegue mais ficar de pé.`], { key: 'bando-caido|' })
      : say([`${them} muda de alvo no meio do caminho, e ${w.name} aperta o corte com a mão.`, `Sobra para ${w.name}, que range os dentes e continua ali.`], { key: 'bando-corte|' }));
  });
  if (res.danger) {
    const d = res.danger;
    endBits.push(d.fresh ? say([`${d.name} não se mexe, e a mancha no chão cresce. Sem ajuda, não passa de hoje.`, `Alguém grita o nome de ${d.name}. A resposta é um fio de voz. Isso não espera a briga acabar.`], { key: 'bando-morrendo|' })
      : say([`${d.name} respira cada vez mais curto.`, `A mão de ${d.name}, que segurava o corte, já não segura.`, `${d.name} chama por ${cap}, bem baixo.`], { key: 'bando-morrendo-mais|' }));
    notes.push(`Risco de morte: ${d.name}. Restam ${d.left} rodada(s) para tirar daqui ou acabar a luta de pé.`);
  }
  if (res.saved && res.act !== 'salvar') endBits.push(res.saved.by === 'medico' ? `Quem cuida dos feridos chega a tempo: ${res.saved.name} fica.` : say([`Acabou a tempo. ${res.saved.name} ainda respira, e agora tem quem ajude.`, `O bando corre até ${res.saved.name}. O peito sobe. Sobe de novo.`], { key: 'bando-viveu|' }));
  if (res.saved) notes.push(`${res.saved.name} fora de perigo.`);
  const before = state.currentScene && state.currentScene.combatState;
  const told = {};
  (res.growth || []).forEach(g => {
    notes.push(g.note);
    const n = told[g.key] = (told[g.key] || 0) + 1;
    // Rodada cheia não vira lista: dos golpes de lado, a cena conta dois. Quantos eram, ela diz uma vez só.
    if (g.minor) { told.minor = (told.minor || 0) + 1; if (told.minor > 2) return; }
    if (g.key === 'grupo-open|' && before && before.active && before.enemies) return;
    const at = (n - 1) % g.lines.length;
    endBits.push(say(g.lines.slice(at).concat(g.lines.slice(0, at)), { key: g.key || 'bando-cresce|' }));
  });
  if (res.helpCame) {
    endBits.push(say([`O reforço de ${foe} chega correndo, e agora são mais mãos do mesmo lado.`, `Quem ${foe} chamou acaba de chegar, e não veio olhar.`], { key: 'inimigo-reforco|' }));
    notes.push(`Reforço de ${foe}: os golpes dele batem mais forte.`);
  }
  if (res.flight) {
    const f = res.flight;
    if (f.taken) { endBits.push(say([`${f.taken.name} não levanta a tempo. Da esquina ainda dá para ver as algemas.`, `${f.taken.name} não levanta a tempo, e as algemas fecham antes de alguém voltar.`], { key: 'fuga-preso|' })); notes.push(`Preso na fuga: ${f.taken.name}, levado para ${f.taken.place}. Dá para resgatar.`); }
    if (f.berriesLost) { endBits.push(say([`A bolsa arrebenta no caminho, e ${cap} não volta para catar as moedas.`, `${cap} joga um punhado de moedas para trás, e metade da rua se abaixa na frente de ${f.foeName}.`], { key: 'fuga-bolsa|' })); notes.push(`Fuga: -${f.berriesLost.toLocaleString('pt-BR')} B$.`); }
    if (f.gearLost) { endBits.push(`${f.gearLost.name} fica no chão, do lado de ${f.foeName}. ${cap} olha uma vez e continua correndo.`); notes.push(`${f.foeName} ficou com: ${f.gearLost.name}. Volta para o baú se ${cap} vencer essa pessoa.`); }
    if (f.fame) { endBits.push(say([`Antes da noite, o porto já conta a história do jeito pior.`, `No mural, alguém corrige o preço de ${cap}. Para menos.`], { key: 'fuga-fama|' })); notes.push(`Cartaz de ${cap}: de ${f.fame.from.toLocaleString('pt-BR')} para ${f.fame.to.toLocaleString('pt-BR')} B$.`); }
  }
  if (res.mark) notes.push(`Marca da luta: ${res.mark.label.toLowerCase()} (${res.mark.severity}), ${res.mark.days} dia(s).`);
  if (res.fallen) {
    const f = res.fallen;
    const by = group ? f.foeName : foe;
    notes.push(`Derrota: ${f.berriesLost ? '-' + f.berriesLost.toLocaleString('pt-BR') + ' B$, ' : ''}${f.wound.label.toLowerCase()} por ${f.wound.days} dias, ${f.hours} horas desacordado; vida ${f.hpAfter}/${f.maxHp}.`);
    if (f.gearLost) notes.push(`${by} levou: ${f.gearLost.name}. Volta para o baú se ${cap} vencer essa pessoa.`);
    if (f.taken) notes.push(`Preso: ${f.taken.name}, levado para ${f.taken.place}. Dá para resgatar.`);
    if (f.fame) notes.push(`Cartaz de ${cap}: de ${f.fame.from.toLocaleString('pt-BR')} para ${f.fame.to.toLocaleString('pt-BR')} B$.`);
    endBits.push(say([`As pernas de ${cap} param de obedecer, e a última coisa que dá para ver é ${by} de pé.`, `O chão chega antes da mão. ${by} olha de cima e vai embora sem pressa.`], { key: 'luta-queda|' }));
    endBits.push(`Horas depois, ${cap} abre um olho só, ${res.ground === 'porto' ? 'atrás de uma pilha de redes' : 'no mesmo lugar em que caiu'}, com o corpo inteiro reclamando${f.berriesLost ? ' e a bolsa mais leve' : ''}.`);
    endBits.push(f.wound.part === 'braço'
      ? say([`O braço não obedece. Alguém arranja uma tala e um pano, e ${cap} aprende a fazer tudo com a outra mão.`, `${cap} tenta fechar a mão e não consegue. Isso não passa com uma noite de sono.`], { key: 'queda-braco|' })
      : say([`Respirar fundo dói. Rir dói mais. Quem enfaixa ${cap} avisa que isso leva tempo.`, `Uma costela saiu do lugar, e ${cap} descobre que até amarrar a bota virou serviço.`], { key: 'queda-costela|' }));
    if (f.gearLost) endBits.push(say([`No lugar de ${f.gearLost.name}, só ficou a marca da correia. ${by} levou.`, `${cap} procura ${f.gearLost.name} no escuro e não acha. ${by} saiu daqui com o que não era de lá.`], { key: 'queda-peca|' }));
    if (f.taken) endBits.push(say([`Falta gente na conta. ${f.taken.name} ficou para segurar a rua e saiu dela de algemas, a caminho de ${f.taken.place}.`, `Ninguém quer ser o primeiro a contar: levaram ${f.taken.name} para ${f.taken.place}.`], { key: 'queda-preso|' }));
    if (f.debt) { endBits.push(f.debt.left ? `A parte de ${f.debt.lender} já foi. O resto da conta continua.` : `A conta com ${f.debt.lender} acabou ali, do pior jeito.`); notes.push(f.debt.left ? `Dívida com ${f.debt.lender}: faltam ${f.debt.left.toLocaleString('pt-BR')} B$.` : `Dívida com ${f.debt.lender} quitada.`); }
    if (f.big) {
      const b = f.big;
      if (b.kind === 'prisao') { endBits.push(say([`O teto não é o mesmo de antes. Tem grade na janela, e ${cap} entende antes de perguntar: é uma cela em ${b.place}.`, `Quando ${cap} tenta levantar, uma corrente responde. Do outro lado da grade, ${b.place} segue a vida.`], { key: 'queda-prisao|' })); notes.push(`Prisão em ${b.place}. Saídas: fuga planejada, resgate do bando ou ${b.fine.toLocaleString('pt-BR')} B$ para o carcereiro.`); }
      if (b.kind === 'navio') { endBits.push(b.atSea ? say([`O ${b.ship} some no horizonte com outra gente no leme. Um pesqueiro puxa o bando da água, e quem quiser comer vai ajudar com a rede.`, `De cima de uma tábua, ${cap} vê o ${b.ship} ir embora. Horas depois, um pesqueiro joga uma corda.`], { key: 'queda-navio-mar|' }) : say([`No cais, só sobrou a corda. O ${b.ship} foi com ${by}.`, `Onde estava o ${b.ship}, tem água. ${by} não deixou nem a âncora.`], { key: 'queda-navio|' })); notes.push(`Navio ${b.how}: ${b.ship}. Volta se ${cap} vencer ${by}.`); }
      if (b.kind === 'saque') { endBits.push(say([`A despensa está aberta e quase vazia. ${by} levou o que dava para carregar.`, `Sobrou um saco de farinha rasgado. O resto da carga foi com ${by}.`], { key: 'queda-saque|' })); notes.push(`Carga levada: -${b.supplies}% de mantimentos${b.berries ? ` e -${b.berries.toLocaleString('pt-BR')} B$` : ''}.`); }
    }
    if (f.fame) endBits.push(say([`No mural do porto, alguém já riscou o preço de ${cap} e escreveu outro, menor.`, `O cais inteiro viu, e o nome de ${cap} pesa menos na boca dos outros.`, `A notícia da queda anda mais depressa que ${cap}, e o nome volta menor.`], { key: 'queda-fama|' }));
  } else if (result === 'luta' && me.hp < me.maxHp * 0.35) {
    endBits.push(say([`${cap} já respira pela boca e pisa torto.`, `O sangue entra no olho de ${cap}, e o cais fica meio vermelho.`, `As mãos de ${cap} tremem. ${aim.name} reparou.`], { key: 'luta-mal|' }));
  } else if (result === 'luta' && !beaten && other.hp < other.maxHp * 0.35) {
    endBits.push(say([`${foe} está de pé por teimosia.`, `${foe} troca a mão da arma. A outra já não fecha.`, `${foe} olha para a saída, e todo mundo vê.`, `${foe} ri, mas a risada sai molhada.`, `${foe} procura apoio com a mão e só acha ar.`], { key: 'luta-quase|' }));
  }
  if (res.dead) {
    endBits.push(say([`${res.dead.name} não levanta mais. O bando fica em volta, e ninguém sabe o que fazer com as mãos.`, `Quando alguém chega até ${res.dead.name}, já não há pressa. ${res.dead.name} morreu ali.`, `${res.dead.name} morreu olhando para o bando. Alguém tira o casaco e cobre o rosto, devagar.`], { key: 'bando-morte|' }));
    notes.push(`${res.dead.name}, ${res.dead.role}, morreu. O bando está de luto e espera um funeral.`);
  }
  if (res.accounts) {
    const a = res.accounts;
    if (a.debt === 'paga') { endBits.push(say([`O caderno de ${a.lender} perde uma linha.`, `${chief} risca um nome da lista e guarda o lápis.`], { key: 'divida-paga|' })); notes.push(`Dívida com ${a.lender} quitada.`); }
    if (a.debt === 'perdoada') { endBits.push(`${chief} não vai mais cobrar. Também não vai esquecer.`); notes.push(`Dívida com ${a.lender} encerrada na briga. ${a.lender} agora é inimigo do capitão.`); }
    if (a.debt === 'continua') { endBits.push(say([`${a.lender} vai saber disso ainda hoje, e vai mandar alguém maior.`, `Bater em quem cobra não apaga a conta. ${a.lender} só vai cobrar mais alto.`], { key: 'divida-continua|' })); notes.push(`A dívida com ${a.lender} continua.`); }
    if (a.raid && a.raid.won) { endBits.push(say([`Os marinheiros do ${a.raid.ship} abrem o porão sem olhar para ninguém. O bando passa a tarde carregando caixa.`, `O porão do ${a.raid.ship} muda de dono, caixa por caixa. Um grumete decora o rosto de cada um.`], { key: 'saque-porao|' })); notes.push(`Saque do ${a.raid.ship}: +${a.raid.berries.toLocaleString('pt-BR')} B$ e +${a.raid.supplies}% de mantimentos.`); }
    if (a.raid && !a.raid.won) { endBits.push(say([`O ${a.raid.ship} segue viagem com a carga e com a história.`, `Do convés do ${a.raid.ship}, alguém acena com o chapéu. Não é gentileza.`, `O ${a.raid.ship} vai ficando pequeno, com o porão cheio.`], { key: 'saque-perdido|' })); notes.push(`Saque do ${a.raid.ship}: nada no porão, e a fama ficou.`); }
    if (a.duel) {
      const d = a.duel;
      endBits.push(!d.honored ? say([`Os dois bandos veem ${cap} sair do círculo. Ninguém diz nada, e isso é o pior.`, `${d.name} fica sozinho no meio da roda, olhando as costas de ${cap}.`], { key: 'duelo-largado|' })
        : d.won ? say([`${d.name} ri no chão, com a mão nas costelas. "Da próxima vez sou eu."`, `${cap} estende a mão, e ${d.name} aceita. O cais aplaude os dois.`], { key: 'duelo-ganho|' })
          : say([`${d.name} limpa a boca e ajuda ${cap} a sentar. "Você ficou. Pouca gente fica."`, `O bando de ${d.name} não comemora. Um deles traz água para ${cap}.`], { key: 'duelo-perdido|' }));
      notes.push(`Duelo ${d.honored ? 'honrado' : 'abandonado'}. Bando rival: ${d.estado === 'inimiga' ? 'inimigo declarado' : d.estado === 'aliada' ? 'aliado' : 'rival'} (nota ${d.nota >= 0 ? '+' : ''}${d.nota}).`);
    }
    if (a.ship) { endBits.push(a.ship.sold ? `O ${a.ship.name} volta para o bando, que já tem outro convés. Alguém no cais compra o velho.` : `O ${a.ship.name} balança no fim do cais, com a corda dos outros. ${cap} corta a corda.`); notes.push(a.ship.sold ? `${a.ship.name} recuperado e vendido: +${a.ship.sold.toLocaleString('pt-BR')} B$.` : `Navio de volta: ${a.ship.name}.`); }
  }
  // Quem é mais rápido aparece primeiro, como aconteceu.
  const at = (kind) => res.order.findIndex(t => t.kind === kind && (!group || kind !== 'inimigo' || t.foeId === res.main.id));
  const foeFirst = foeBits.length > 0 && !retreat && at('inimigo') < at('capitao');
  if (foeFirst && back) foeBits.unshift(say([`${them} é mais rápido.`, `${them} chega antes.`, `Antes de ${cap} se mexer, ${them} já se mexeu.`], { key: 'luta-antes|' }));
  // Quem do bando agiu antes do inimigo aparece antes dele: ninguém cai e depois corre.
  const beforeFoe = (a) => res.order.findIndex(t => t.kind === 'bando' && t.who === a.who) < at('inimigo');
  const bits = foeFirst ? [crewLine(seen.filter(beforeFoe)), ...foeBits, ...capBits, crewLine(seen.filter(a => !beforeFoe(a))), ...endBits]
    : won ? [...capBits, ...foeBits, crewLine(seen), ...endBits] : [...capBits, crewLine(seen), ...foeBits, ...endBits];
  const same = Boolean(before && before.active && String(before.leadId || before.defenderId || '').toUpperCase() === String(group ? res.lead : ea.defenderId).toUpperCase());
  const newInjury = (back && back.newInjury) || (r && r.newInjury) || '';
  const view = fightView(res, aim.name, res.order);
  return {
    prose: ' ' + bits.filter(Boolean).join(' '),
    notes,
    combatState: Object.assign({
      active: result === 'luta',
      result,
      defenderId: aim.id,
      enemy: aim.name,
      round: same ? (Number(before.round) || 0) + 1 : 1,
      foeHp: aim.hp, foeMaxHp: aim.maxHp, captainHp: me.hp, captainMaxHp: me.maxHp,
      dealt: res.foeLost, taken: back ? Number(back.totalDamage) || 0 : 0,
      openedGuard: res.opened,
      crew: res.crewState, crewActs: res.crew.map(a => crewRoundCard(a, on(a))),
      closing: closingScene(res, res.fallen && group ? res.fallen.foeName : chief, cap, say),
      position: won ? 'Alvo derrotado' : result === 'luta' ? 'Em engajamento direto' : 'Fora de alcance',
      cover: BATTLE_GROUNDS[res.ground].near,
      bodyCost: `Fadiga ${state.enginesV6.combat.playerFatigue}%${newInjury ? ' · Ferimento: ' + newInjury : ''}`,
      escapePrice: 'Um golpe na saída e algo para trás'
    }, view, group ? { leadId: res.lead, enemies: enemyBars(res.foes, before && before.active ? before.enemies : null) } : null)
  };
}

/** Os inimigos de uma luta de grupo para o placar, com o que cada um perdeu desde a cena anterior. */
function enemyBars(foes, before) {
  return foes.map(x => {
    const was = (before || []).find(b => b.id === x.id);
    return Object.assign({}, x, { lost: was ? Math.max(0, was.hp - x.hp) : Math.max(0, x.maxHp - x.hp) });
  });
}

/** Alguém chega atrás do cartaz: a cena abre a luta com quem veio, e a primeira escolha é do capitão. */
function tellPursuit(arrival, scene) {
  const cap = state.meta.captainName || 'O capitão';
  const foe = arrival.npc.name;
  const role = arrival.npc.role.charAt(0).toLowerCase() + arrival.npc.role.slice(1);
  const say = (list, key) => window.UVP_NARRATIVE_ENGINE.freshLine(list.map((text, i) => ({ key: key + i, text })), scene, { always: true, rest: 6 });
  const heavy = rankIndex(arrival.npc.rank) >= rankIndex('B');
  const prose = arrival.facId === 'fac-hun'
    ? heavy
      ? say([`A rua esvazia sem ninguém mandar. ${foe}, ${role}, desdobra o cartaz com o rosto de ${cap}, confere e guarda no bolso.`, `${foe} estava ali fazia dois dias, comendo devagar e olhando a porta. É ${role}, e acabou de achar ${cap}.`], 'cartaz-cacador-forte|')
      : say([`Alguém segura um cartaz ao lado do rosto de ${cap} e compara. ${foe}, ${role}, gostou do que viu.`, `${foe} atravessa a rua com uma corda no ombro. É ${role}, e já escolheu o que comprar com o dinheiro.`, `Um assobio curto, e ${foe} fecha a saída do beco. É ${role}, e o cartaz de ${cap} aparece dobrado no cinto.`], 'cartaz-cacador|')
    : heavy
      ? say([`Um navio de vela branca fundeia sem salvas. ${foe}, ${role}, desce por último e anda direto até ${cap}.`, `Os sinos do porto param no meio. ${foe}, ${role}, deixa a tropa no cais e vem sem escolta.`], 'cartaz-marinha-forte|')
      : say([`Botas em passo certo na madeira do cais. ${foe}, ${role}, aponta para ${cap} e manda a patrulha fechar a rua.`, `${foe}, ${role}, lê o nome de ${cap} em voz alta, para o porto inteiro ouvir. Depois tira o casaco.`, `Um apito, depois outro, mais perto. ${foe}, ${role}, dobra a esquina com o cartaz de ${cap} na mão.`], 'cartaz-marinha|');
  const fight = faceOff(arrival.npc, arrival.vitals);
  const door = fight.goal && fight.goal.id === 'porta'
    ? ' ' + say([`Atrás de ${cap}, o bando procura a saída. Alguém precisa segurar a passagem.`, `A saída é estreita, e o bando ainda não passou. ${cap} fica na frente dela.`], 'cartaz-porta|') : '';
  return {
    prose: ' ' + prose + comesWith(fight, foe, say) + door + stepsUp(fight, say),
    note: `Atrás do cartaz de ${cap} (bando vale ${arrival.total.toLocaleString('pt-BR')} B$): ${foe}, ${role}, rank ${arrival.npc.rank}.`,
    combatState: fight
  };
}

/** Quem chega com gente junto: a cena diz quantos são antes do primeiro golpe ('' quando veio só). */
function comesWith(fight, foe, say) {
  const n = (fight.enemies || []).length;
  return n > 1 ? ' ' + say(GROUP_LINES.open.map(x => x.split('{foe}').join(foe).split('{n}').join(COUNT_WORDS[n] || String(n))), 'chega-grupo|') : '';
}

/** Alguém do bando quer ir: a cena mostra antes de o capitão responder ('' quando ninguém se ofereceu). */
function stepsUp(fight, say) {
  const v = window.UVP_COMBAT_RESOLVER.volunteers(fight.defenderId)[0];
  return v ? ' ' + say(VOLUNTEER_STEPS.map(x => x.split('{who}').join(v.name).split('{cap}').join(state.meta.captainName || 'O capitão')), 'voluntario|') : '';
}

/** Alguém vem cobrar a dívida vencida ou a palavra quebrada: a cena abre a luta, e pagar ainda resolve. */
function tellCollector(arrival, scene) {
  const cap = state.meta.captainName || 'O capitão';
  const foe = arrival.npc.name;
  const owner = arrival.owner;
  const say = (list, key) => window.UVP_NARRATIVE_ENGINE.freshLine(list.map((text, i) => ({ key: key + i, text })), scene, { always: true, rest: 6 });
  const prose = arrival.kind === 'divida'
    ? arrival.self ? say([`${owner} cansou de mandar recado. Veio sem caderno, porque a conta está na cabeça, e tira o anel antes de fechar a mão.`, `A porta abre, e a sala inteira arruma o que fazer lá fora. ${owner} veio buscar o dinheiro em pessoa.`], 'cobra-dono|')
      : say([`${foe} senta na mesa de ${cap} sem pedir licença e põe um papel em cima do prato. É a letra de ${owner}, e o prazo já passou.`, `"${owner} manda lembrança", diz ${foe}, e estala os dedos um por um. Falta o dinheiro.`, `${foe} pergunta por ${cap} de porta em porta desde cedo, com educação. Acha, e a educação acaba: ${owner} quer o que emprestou.`], 'cobra-divida|')
    : arrival.self ? say([`${owner} esperou, e ninguém voltou. Agora está no meio da rua, e não veio conversar.`, `"Você me deu a palavra", diz ${owner}. Não é pergunta.`], 'cobra-palavra-dono|')
      : say([`${foe} confere um nome num papel e olha para ${cap}. Quem pagou foi ${owner}, que ficou esperando uma promessa.`, `${foe} não tem nada contra ${cap}, e diz isso. ${owner} tem, e pagou adiantado.`], 'cobra-palavra|');
  const fight = faceOff(arrival.npc, arrival.vitals);
  return {
    prose: ' ' + prose + comesWith(fight, foe, say) + stepsUp(fight, say),
    note: arrival.kind === 'divida' ? `Cobrança de ${owner}: ${arrival.amount.toLocaleString('pt-BR')} B$. ${foe}, rank ${arrival.npc.rank}. Pagar na conversa fecha a dívida.` : `Promessa quebrada com ${owner}: ${foe}, rank ${arrival.npc.rank}.`,
    combatState: fight
  };
}

/** Placar de uma luta que acaba de começar, antes do primeiro golpe. */
function faceOff(npc, vitals) {
  const me = window.UVP_COMBAT_RESOLVER.getActorVitals('PLAYER');
  const choices = window.UVP_COMBAT_RESOLVER.roundChoices(npc.id);
  const foes = choices.foes.map(x => Object.assign({}, x, { lost: 0 }));
  return Object.assign({
    active: true, result: 'luta', defenderId: npc.id, enemy: npc.name, round: 0,
    foeHp: vitals.hp, foeMaxHp: vitals.maxHp, captainHp: me.hp, captainMaxHp: me.maxHp,
    dealt: 0, taken: 0, openedGuard: false,
    ...fightView(choices, npc.name, []),
    position: 'Frente a frente', cover: BATTLE_GROUNDS[choices.ground].near,
    bodyCost: `Fadiga ${state.enginesV6.combat.playerFatigue}%`, escapePrice: 'Um golpe na saída'
  }, foes.length ? { leadId: foes.find(x => x.lead).id, enemies: foes } : null);
}

/** Como o capitão saiu da cela sem abrir a porta com a própria mão. */
function tellFreedom(freed, scene) {
  const cap = state.meta.captainName || 'O capitão';
  if (freed.how === 'confusao') return { prose: ` No meio do barulho lá fora, alguém abre as celas de ${freed.place} e corre. ${cap} sai com os outros.`, note: 'A confusão na ilha abriu a cela.' };
  if (freed.how === 'pena') return { prose: ` A porta abre sem cerimônia. Ninguém pagou pela cabeça de ${cap}, e comida de preso custa caro. A rua de ${freed.place} parece mais larga.`, note: 'Pena cumprida.' };
  return {
    prose: ' ' + window.UVP_NARRATIVE_ENGINE.freshLine([`Uma parede de ${freed.place} vira poeira, e no meio da poeira está o bando. ${freed.hurt} sangra e ri ao mesmo tempo: "Demorou, né?"`, `As luzes do corredor apagam uma por uma. Quando a porta abre, quem segura a chave é ${freed.hurt}, com um corte no braço e o bando atrás.`], scene, { always: true }),
    note: `Resgate pelo bando. ${freed.hurt}: corte no braço, ${freed.days} dias.`
  };
}

/** Um passo no mistério da ilha: ouvir a próxima pista do códex ou, com todas na mão, ir ver a resposta. */
function followMystery(ea, scene) {
  const M = window.UVP_MYSTERY_ENGINE;
  const say = (list) => window.UVP_NARRATIVE_ENGINE.freshLine(list, scene, { always: true });
  const title = ea.title || 'o que se conta aqui';
  const step = M.nextStep(ea.mysteryId);
  if (step && step.clue) {
    // Pela corrente de causas: a pista fica ligada ao que veio antes e ao ritmo do diretor.
    const r = window.UVP_CAUSALITY_ENGINE.executeSecretDiscovery({ mysId: ea.mysteryId, clueText: step.clue, source: 'Cena ' + scene });
    if (!r || !r.ok) return { prose: 'Ninguém quer falar disso hoje.', note: (r && r.msg) || 'Sem pista nova.' };
    const prose = step.step === 0 ? say(['Primeiro vem o que todo mundo repete:', 'A resposta pronta do cais é uma só:', 'Quem responde depressa responde igual:']) + ` "${step.clue}"`
      : say(['Só que uma pessoa espera os outros saírem e diz que não foi assim. Ela viu, e aponta o lado.', 'Uma voz no fundo discorda de todas as outras, e a mão dela treme quando desenha o caminho na mesa.', 'A última pessoa não responde. Só olha para um canto da ilha tempo demais, e isso já é resposta.']);
    return { prose, note: `Mistério "${title}": pista ${Math.min(step.need, step.step + 1)} de ${step.need}.` };
  }
  const end = M.solveMystery(ea.mysteryId, 'Cena ' + scene);
  if (!end.ok) return { prose: 'O rastro já esfriou.', note: end.msg };
  return { prose: `${say(['E está lá.', 'A resposta é menor do que a história, e mais estranha.', 'Ninguém fala por um tempo.'])} ${end.truth}`, note: `Mistério resolvido: "${end.question}" A ilha vai lembrar disso.`, hours: 6 };
}

/** Procurar gente e não achar também é história. */
const SEEK_MISSES = Object.freeze([
  'Quem trabalha bem já tem patrão, e quem não tem olha para a bandeira e muda de assunto.',
  'Dois estivadores ouvem até o fim, agradecem e voltam para a carga. Têm filho pequeno em casa.',
  'Aparece um sujeito disposto a tudo. O dono da taverna faz que não com a cabeça, atrás dele, e o capitão entende.',
  'Todo mundo conhece alguém perfeito para o bando. Esse alguém sempre embarcou na semana passada.',
  'A única pessoa que aceita na hora quer fugir de uma dívida, e a dívida vem dobrando a esquina.',
  'O porto escuta com educação. Ninguém larga a vida por um navio que acabou de conhecer.'
]);

/** A chegada a cada tipo de lugar da ilha (PLACE_ROLE_IDS). */
const PLACE_ARRIVALS = Object.freeze({
  porto: ['O cais trabalha sem olhar para quem chega. Corda, grito, peixe.', 'Um barco descarrega sal, outro espera a vez. Ninguém tem pressa de ser educado.', 'Entre uma carga e outra, sobra gente encostada nos barris com tempo para falar.'],
  comercio: ['As bancas ficam tão juntas que o preço de uma é ouvido na outra.', 'Uma balança range, duas mulheres discutem um troco, e um cachorro dorme no meio de tudo.', 'Quem vende grita o preço. Quem compra finge que já ia embora.'],
  taverna: ['A conversa baixa um pouco quando a porta abre, depois volta ao tamanho de antes.', 'O chão gruda na bota, e a melhor mesa já tem dono desde cedo.', 'Alguém canta mal no fundo, e ninguém manda parar.'],
  autoridade: ['Na entrada, alguém anota quem passa e não levanta os olhos do papel.', 'O corredor é limpo demais para uma ilha de porto. Os passos fazem eco.', 'Há uma fila na porta, e a fila anda conforme o sobrenome.'],
  oficio: ['O martelo não para para receber visita.', 'Cheira a breu quente e serragem, e o chão é um tapete de lascas.', 'Três aprendizes carregam uma tábua. Um quarto só dá opinião.'],
  misterio: ['O barulho da vila some antes da última curva.', 'A pedra está gasta onde muita mão encostou, e ninguém sabe dizer por quê.', 'Há vela queimada no chão, e a cera ainda está mole.'],
  beco: ['A rua estreita, e as janelas daqui fecham quando alguém passa.', 'Um assobio curto corre na frente do capitão, de esquina em esquina.', 'Ninguém pergunta o nome de ninguém. É a única gentileza do lugar.']
});

/** Ofício de alguém no meio da frase: só o nome do ofício, sem a explicação da ficha, no gênero da pessoa. */
function jobInProse(npc) {
  const job = classWordFor(String(npc.role || 'gente do lugar').split(/[;,(]/)[0].split('/').pop(), npc.gender).replace(/[.\s]+$/, '');
  return job.charAt(0).toLowerCase() + job.slice(1);
}

/** O que o lugar contou (news de UVP_VOYAGE_ENGINE.visitPlace), em prosa. `voice` diz quem fala. */
function placeNewsProse(r, voice, say) {
  const n = r.news;
  if (!n) return say(['Nada mudou desde a última vez.', 'O lugar já disse o que tinha para dizer hoje.', 'São as mesmas caras e a mesma conversa.']);
  const talk = (text) => (text ? ` ${voice} "${text}"` : '');
  if (n.kind === 'tempo') return n.text ? `${voice} "Amanhã vem ${n.text.charAt(0).toLowerCase() + n.text.slice(1)}. Meu joelho não erra."` : 'Ninguém no cais arrisca dizer como amanhece.';
  if (n.kind === 'preco') return ({ caro: 'Está tudo caro, e quem vende já decorou a desculpa.', barato: 'Os preços estão baixos, e isso deixa todo mundo desconfiado.', comum: 'Os preços são os de sempre.' })[n.level] + talk(n.text);
  if (n.kind === 'boato') return n.text ? `${voice} "${n.text}"` : 'Hoje a mesa só fala do tempo.';
  if (n.kind === 'poder') return (n.text ? n.text + ' ' : '') + (n.seen ? 'Um guarda compara o rosto do capitão com um papel e demora demais. É hora de sair andando, sem correr.' : '');
  if (n.kind === 'oficio') return n.hull === null ? `${voice} "Sem navio? Então vieram só olhar. Olhar é de graça."` : n.hull >= 90 ? `${voice} "Aquele casco no cais é seu? Está inteiro. Alguém a bordo tem cuidado."` : n.hull >= 50 ? `${voice} "Vi seu casco do cais. Aguenta mais uma viagem. Duas, eu não prometo."` : `${voice} "Com aquele casco eu não atravessava nem o porto."`;
  if (n.kind === 'historia') return n.text + (n.item ? ` Debaixo de uma lona podre aparece coisa boa: ${midSentence(n.item.name.replace(/\s*\([^)]*\)/g, ''))}.` : '');
  return (n.lost ? 'Um esbarrão, um pedido de desculpa, e a bolsa fica mais leve. Quando o capitão se vira, a rua já está vazia.' : 'Alguém mede o capitão da cabeça aos pés e decide que não vale a pena.') + talk(n.text);
}

/** Ações de cena com gente do mundo (UVP_NPC_ENGINE). Todas devolvem {ok, prose, note, msg}. */
const WORLD_SCENE_ACTIONS = {
  arc_antagonist: (ea) => window.UVP_ARC1.dealWithAntagonist(ea.way),
  rare_meet: () => window.UVP_NPC_ENGINE.actOnRare(),
  rival_duel: (ea, scene) => {
    const r = window.UVP_ARC1.openDuel();
    if (!r.ok) return r;
    const line = [`${r.npc.name} tira o casaco e entrega a um dos seus. "Ninguém entra", diz, e os dois bandos sentam nos barris.`, `Alguém risca um círculo no chão com carvão. ${r.npc.name} pisa dentro primeiro.`, `${r.npc.name} faz uma reverência torta e sobe a guarda. O cais para de vender peixe.`];
    return { ok: true, prose: window.UVP_NARRATIVE_ENGINE.freshLine(line, scene, { always: true }), note: `Duelo com ${r.npc.name}, rank ${r.npc.rank}: só os dois capitães, até alguém cair.`, combatState: faceOff(r.npc, r.vitals) };
  },
  seat_challenge: (ea, scene) => {
    const r = window.UVP_LIVING_WORLD.challengeSeat();
    if (!r.ok) return r;
    const line = [`${r.npc.name} termina de beber antes de levantar. A rua já está vazia quando o copo toca a mesa.`, `"Você veio até aqui para isso?" ${r.npc.name} parece gostar da ideia, e isso é pior.`, `Os homens de ${r.npc.name} recuam sem ordem nenhuma. Eles sabem quanto espaço essa luta pede.`];
    return { ok: true, prose: window.UVP_NARRATIVE_ENGINE.freshLine(line, scene, { always: true }), note: `Desafio por assento: ${r.npc.name}, ${r.seat.title}, rank ${r.npc.rank}.`, combatState: faceOff(r.npc, r.vitals) };
  },
  crew_act: (ea, scene) => {
    const r = window.UVP_CREW_ENGINE.act(ea);
    return r.ok ? { ok: true, prose: window.UVP_NARRATIVE_ENGINE.freshLine(r.lines, scene, { always: true }), note: r.note, hours: r.hours } : r;
  },
  port_act: (ea, scene) => {
    const r = window.UVP_CRAFT_ENGINE.portAct(ea);
    return r.ok ? { ok: true, prose: window.UVP_NARRATIVE_ENGINE.freshLine(r.lines, scene, { always: true }), note: r.note, hours: r.hours, combatState: r.npc ? faceOff(r.npc, r.vitals) : null } : r;
  },
  tavern_round: () => {
    const r = window.UVP_NPC_ENGINE.tavernRound();
    return r.ok ? { ok: true, prose: `Lá pela terceira história, alguém baixa a voz e fala de ${r.npc.name}, que anda por estes mares.`, note: `Boato novo no dossiê: ${r.npc.name}.` }
      : { ok: true, prose: 'A mesa ri, bebe e não conta nada que o cais já não soubesse.', note: 'Nenhum nome novo esta noite.' };
  },
  straw_hat: (ea) => window.UVP_NPC_ENGINE.actWithStrawHat(ea.choice),
  culture_act: (ea) => window.UVP_CULTURE_ENGINE.act(ea.choice),
  culture_event: (ea) => window.UVP_CULTURE_ENGINE.actOnEvent(ea.choice),
  mentor_civil: (ea) => window.UVP_NPC_ENGINE.mentorCivil(ea.npcId),
  give_word: (ea) => window.UVP_NPC_ENGINE.giveWord(ea.choice),
  talk: (ea, scene) => {
    if (ea.reply) return window.UVP_NPC_ENGINE.replyTalk(scene, ea.reply, ea.say);
    const t = window.UVP_NPC_ENGINE.openTalk(scene, { ids: [ea.npcId], mystery: ea.mystery, asked: true });
    return t ? { ok: true } : { ok: false, msg: 'Essa pessoa já foi embora.' };
  },
  island_trouble: (ea) => {
    const r = window.UVP_LIVING_WORLD.troubleAct(ea.choice);
    return r.ok && r.npc ? Object.assign({}, r, { combatState: faceOff(r.npc, r.vitals) }) : r;
  },
  zone_containment: (ea) => {
    if (!window.UVP_LIVING_WORLD || typeof window.UVP_LIVING_WORLD.adjustZoneContainment !== 'function') return { ok: false, msg: 'Sem controle de contenção nesta zona.' };
    const r = window.UVP_LIVING_WORLD.adjustZoneContainment(ea.zoneCode, Number(ea.delta) || 12, 'Contenção reforçada pelo bando em cena.');
    const res = r && r.value ? r.value : r;
    if (!res || !res.ok) return { ok: false, msg: (res && res.msg) || 'Não foi possível reforçar a contenção.' };
    const lv = res.containment ? res.containment.level : 0;
    const st = res.containment ? res.containment.status : 'estavel';
    return {
      ok: true,
      hours: 4,
      prose: 'Os selos voltam a segurar a borda da fenda. O ar ainda vibra, mas ninguém precisa recuar do cais hoje.',
      note: `Contenção reforçada: ${lv}/100 (${st}).`
    };
  },
  zone_breach_fight: (ea) => {
    if (!window.UVP_HIGH_RISK_ZONES || !window.UVP_LIVING_WORLD) return { ok: false, msg: 'Fenda indisponível agora.' };
    const zone = window.UVP_LIVING_WORLD.highRiskZone(ea.zoneCode);
    if (!zone) return { ok: false, msg: 'Zona de alto risco não encontrada.' };
    const beasts = window.UVP_HIGH_RISK_ZONES.nativeBestiary(zone.id || zone.code);
    const foeDef = beasts && beasts.length ? beasts[0] : { id: 'FOE-FENDA-' + zone.code, name: ea.threatName || 'Ameaça da Fenda', tier: zone.minRank || 'S', culture: zone.culture };
    window.UVP_LIVING_WORLD.adjustZoneContainment(zone.code, 8, 'Bando enfrentou a brecha diretamente.');
    const npc = { id: foeDef.id, name: foeDef.name, role: zone.specialZone || 'Ameaça da Fenda', rank: foeDef.tier || zone.minRank || 'S', culture: foeDef.culture || zone.culture };
    return {
      ok: true,
      hours: 2,
      prose: `${npc.name} atravessa a rachadura e cai de frente para o bando. Não sobra espaço para conversa.`,
      note: `Brecha enfrentada em ${zone.name}: ${npc.name} (rank ${npc.rank}). Contenção +8.`,
      combatState: faceOff(npc, { hp: 100, maxHp: 100 })
    };
  },
  culture_mechanic: (ea) => {
    const PE = window.UVP_POWER_ENGINE;
    if (!PE) return { ok: false, msg: 'Motor de poderes indisponível.' };
    if (ea.action === 'green_seed') {
      const r = PE.useGreenSeed();
      return r && r.ok ? { ok: true, prose: 'O gosto amargo some antes do fôlego voltar inteiro aos pulmões.', note: `Semente Verde usada (${r.remaining} restante${r.remaining === 1 ? '' : 's'}).` } : { ok: false, msg: (r && r.msg) || 'Sem Semente Verde disponível.' };
    }
    if (ea.action === 'dial') {
      const r = PE.useDial(ea.dialType || 'impacto');
      return r && r.ok ? { ok: true, prose: 'O estalo da concha ecoa no cais e o recuo castiga o pulso na mesma medida.', note: `Dial ${ea.dialType || 'impacto'} disparado (${r.remaining} carga${r.remaining === 1 ? '' : 's'} restante${r.remaining === 1 ? '' : 's'}).` } : { ok: false, msg: (r && r.msg) || 'Dial sem cargas.' };
    }
    if (ea.action === 'nen_vow') {
      const r = PE.breakNenVow('Quebra em aperto durante a cena.');
      return r && r.ok ? { ok: true, prose: 'A aura explode fora da medida combinada e, no segundo seguinte, cobra caro no peito.', note: 'Voto de Aura quebrado: trava técnica ativa.' } : { ok: false, msg: (r && r.msg) || 'Não foi possível alterar o voto.' };
    }
    if (ea.action === 'bankai_break') {
      const r = PE.breakBankai('Quebra em combate.');
      return r && r.ok ? { ok: true, prose: 'Um estalo seco corre pela lâmina espiritual; nada volta exatamente ao que era.', note: 'Bankai partida registrada.' } : { ok: false, msg: (r && r.msg) || 'Sem Bankai ativa.' };
    }
    if (ea.action === 'darkin_push') {
      const r = PE.advanceDarkinCorruption(Number(ea.delta) || 20, 'Pressão da arma em cena.');
      return r && r.ok ? { ok: true, prose: 'A empunhadura pulsa quente contra os dedos e uma voz baixa mede o fôlego do capitão.', note: `Pressão Darkin: ${r.level}/100 (${r.state}).` } : { ok: false, msg: (r && r.msg) || 'Sem arma Darkin.' };
    }
    return { ok: false, msg: 'Ação de mecânica de cultura desconhecida.' };
  },
  warlord_pact: (ea) => window.UVP_LIVING_WORLD.answerWarlord(ea.choice),
  second_path: (ea) => {
    const r = window.UVP_POWER_ENGINE.chooseSecondPath(ea.pathId);
    return r.ok ? { ok: true, prose: 'O primeiro dia é humilhante. O segundo é só ruim. No terceiro, alguma coisa responde.', note: `Segundo caminho: ${r.path.name}.` } : r;
  },
  master_lesson: (ea) => {
    const r = window.UVP_TECNICAS_MESTRE ? window.UVP_TECNICAS_MESTRE.lesson(ea.techId) : { ok: false, msg: 'Ninguém ensina isso aqui.' };
    if (!r.ok) return r;
    const quem = r.master.name || 'O mestre';
    const prose = r.learned ? `${quem} não diz nada quando a técnica sai certa. Só para de corrigir, e isso basta.` : `${quem} mostra de novo, devagar, e manda repetir até o fim da tarde.`;
    return { ok: true, prose, note: r.learned ? `Técnica aprendida: ${r.tech.name} (${r.tech.school}, estágio ${r.tech.stage}).` : `Aula ${r.done} de ${r.of}: ${r.tech.name}.` };
  },
  seal_pact: (ea) => {
    const r = window.UVP_POWER_ENGINE.sealPact(ea.scene);
    return r.ok ? { ok: true, prose: r.sealed, note: `Pacto selado: ${r.name}.` } : r;
  },
  heal_power: (ea) => {
    const r = window.UVP_POWER_ENGINE.healWithTechnique(ea.techniqueId);
    return r.ok ? { ok: true, prose: 'A dor não vai embora, mas aprende a falar mais baixo.', note: `${r.name}: faltam ${r.injuryDays} dia(s) para o ferimento fechar.` } : r;
  },
  train_power: (ea, scene) => {
    const r = window.UVP_POWER_ENGINE.trainSystem(ea.systemId, 'Treino em cena');
    if (!r.ok) return r;
    const sys = window.UVP_POWER_ENGINE.getPowerSheet().systems.find(s => s.id === r.systemId);
    // O que nasceu com o capitão aparece no treino, uma vez cada sinal.
    const sign = window.UVP_NARRATIVE_ENGINE.freshLine(window.UVP_POWER_ENGINE.birthSigns(), scene, { once: true });
    const prose = r.wall && !r.master ? 'O golpe sai certo todas as vezes, e isso é o problema: ele não melhora mais sozinho. ' + r.wall.text
      : r.master && r.master.name ? `${r.master.name} corrige um pé, um cotovelo e uma ideia, nessa ordem.`
        : 'No fim o corpo treme inteiro, mas o último golpe sai do jeito certo.';
    return { ok: true, prose: prose + (sign ? ' ' + sign : ''), note: `Treino de ${sys.label}: estágio ${sys.stageName}, domínio ${sys.xp}${sys.nextStageXp ? ' de ' + sys.nextStageXp : ''}.${r.wall ? ` No topo do estágio: ${r.wall.lessons} de ${r.wall.lessonsNeeded} dias de aula.` : ''}` };
  },
  raid_merchant: (ea, scene) => {
    const r = window.UVP_LIVING_WORLD.raidMerchant(scene);
    if (!r.ok) return r;
    const m = r.merchant;
    const line = window.UVP_NARRATIVE_ENGINE.freshLine([`Os ganchos pegam na borda, e ${r.npc.name} já espera do outro lado, de arma na mão.`, `A tripulação do ${m.name} larga os remos e levanta as mãos. ${r.npc.name}, que recebe para isso, não levanta.`, `O convés do ${m.name} esvazia num instante. Só ${r.npc.name} anda para a frente.`], scene, { always: true });
    return { ok: true, prose: line, note: `Saque do ${m.name}, de ${m.homeName}: ${r.npc.name}, rank ${r.npc.rank}, defende a carga. ${m.homeName} já sabe, e a Marinha também.`, combatState: faceOff(r.npc, r.vitals) };
  },
  jail_act: (ea, scene) => {
    const r = window.UVP_LIVING_WORLD.jailAct(ea.choice);
    if (!r.ok || !r.freed) return r;
    const line = ea.choice === 'pagar' ? ['A chave cai no chão sozinha, e o carcereiro vai ver se está chovendo.', 'O carcereiro conta, confere e descobre uma vontade enorme de ir ao banheiro.']
      : ['O sino toca quando a primeira rua já ficou para trás.', 'Do outro lado do muro tem barulho de feira, e feira é bom lugar para sumir.', 'O último guarda dorme com a boca aberta. A chave estava no lugar de sempre.'];
    return Object.assign({}, r, { prose: window.UVP_NARRATIVE_ENGINE.freshLine(line, scene, { always: true }) });
  },
  crew_funeral: (ea, scene) => {
    const r = window.UVP_LIVING_WORLD.crewFuneral();
    if (!r.ok) return r;
    const line = r.atSea ? [`Enrolam ${r.name} na melhor vela que sobrou. A água fecha, e o barco fica parado mais um pouco, sem ninguém mandar.`, `Cada um joga uma coisa na água depois de ${r.name}: uma moeda, um botão, uma carta que ninguém leu.`]
      : [`Escolhem um lugar de onde dá para ver o mar. ${r.name} fica ali, e cada um põe uma pedra em cima.`, `Ninguém sabe direito o que dizer, então contam as histórias de ${r.name}. Riem na terceira. Choram na quarta.`];
    return { ok: true, prose: window.UVP_NARRATIVE_ENGINE.freshLine(line, scene, { always: true }), note: `Funeral de ${r.name}: moral +${r.morale}, lealdade +${r.loyalty}.` };
  },
  collect_material: (ea) => {
    const r = window.UVP_CRAFT_ENGINE.collectMaterial(ea.matId);
    return r.ok ? { ok: true, prose: CRAFT_MATERIALS.items[r.matId].after, note: `${r.name}: ${r.qty} no porão.` } : r;
  },
  buy_boat: () => window.UVP_VOYAGE_ENGINE.buyBoat(),
  buy_nav_gear: (ea) => window.UVP_VOYAGE_ENGINE.buyNavGear(ea.gearId),
  visit_place: (ea, scene) => {
    const r = window.UVP_VOYAGE_ENGINE.visitPlace(ea.placeId);
    if (!r.ok) return r;
    const say = (list) => window.UVP_NARRATIVE_ENGINE.freshLine(list, scene, { always: true });
    const who = r.who;
    const voice = who ? say([`${who.name}, ${jobInProse(who)}, fala sem parar o que faz:`, `Quem puxa conversa é ${who.name}, ${jobInProse(who)}:`, `${who.name} se apresenta primeiro, ${jobInProse(who)}, e só depois diz:`])
      : say(['Uma voz conhecida dali responde antes da pergunta:', 'Alguém encostado na parede resolve falar:', 'Uma pessoa mais velha chama de lado:']);
    const n = r.news || {};
    const spoke = n.text && !['poder', 'historia'].includes(n.kind) || n.kind === 'oficio';
    return {
      ok: true, hours: r.hours,
      prose: [say(PLACE_ARRIVALS[r.role]), placeNewsProse(r, voice, say), who && !spoke ? `Ali o bando conhece ${who.name}, ${jobInProse(who)}.` : ''].filter(Boolean).join(' '),
      note: [`${r.place}: ${r.hours} h.`, who ? `Conheceu ${who.name}, ${jobInProse(who)}.` : '', n.lost ? `Roubo: -${formatBerries(n.lost)}.` : '', n.item ? `No baú: ${n.item.name}, rank ${n.item.tier}.` : '', n.seen ? 'A ilha reparou no bando procurado.' : ''].filter(Boolean).join(' ')
    };
  },
  explore_part: (ea) => window.UVP_VOYAGE_ENGINE.explorePart(ea.partId, { inScene: true }),
  set_sail: (ea) => {
    const r = window.UVP_VOYAGE_ENGINE.startVoyage(null, ea.toCode, false, { route: ea.route });
    if (!r.ok) return r;
    const p = r.voyage.passage;
    const to = r.voyage.toName;
    return {
      ok: true,
      prose: !p ? `As amarras caem na água, e a proa vira para ${to}.` : p.work ? `Dinheiro não tem, braço tem: o capitão embarca para ${to} esfregando o chão dos outros.` : `Um barco de carga cobra a passagem adiantada, e ${to} fica no fim da linha.`,
      note: `Viagem para ${to}: ${r.voyage.totalDays} dia(s)${!p ? '' : p.work ? ', passagem paga com trabalho' : ', passagem de ' + formatBerries(p.price)}.`
    };
  },
  provisions: () => {
    const r = window.UVP_ECON_ENGINE.buyProvisions(['water', 'supplies'], false);
    return r.ok ? { ok: true, prose: 'Os barris voltam cheios, e o vendedor conta as moedas duas vezes.', note: r.msg } : r;
  },
  scout_place: (ea, scene) => {
    const r = window.UVP_PROCEDURAL_ENGINE.scoutIsland({ salt: String(scene) });
    if (!r.ok) return { ok: false, msg: r.reason || r.msg };
    return {
      ok: true,
      prose: r.hook.text + (r.item ? ` No caminho de volta, debaixo de uma lona podre, aparece coisa boa: ${r.item.name.replace(/\s*\([^)]*\)/g, '').toLowerCase()}.` : ''),
      note: r.item ? `No baú: ${r.item.name}, rank ${r.item.tier}.` : 'Nada para o baú desta vez; a história do lugar ficou no Local.'
    };
  }
};

/** Ação tipada de cena de cada passo dos arcos 2 a 5. Todas devolvem {ok, prose, note, msg}. */
const ARCS_SCENE_ACTIONS = {
  arc_voyage: (A, ea) => A.voyage(ea.toCode),
  arc_contract: (A, ea) => A.contract(ea.choice),
  arc_member_deed: (A, ea) => A.memberDeed(ea.memberId),
  arc_prep: (A, ea) => A.prepare(ea.prepId),
  arc_climax: (A, ea) => A.climax(ea.actId),
  arc_hold: (A) => A.holdStill(),
  arc_hide: (A) => A.hide(),
  arc_third: (A, ea) => A.chooseThird(ea.memberId),
  arc_escape: (A, ea) => A.escape(ea.toCode),
  arc_rescue: (A) => A.rescue(),
  arc_truth: (A) => A.seekTruth(),
  time_skip: (A, ea) => A.timeSkip(ea.choice)
};

/** Tipo da ação de cena → o que o capitão faz na rodada (UVP_COMBAT_RESOLVER.exchange). */
const ROUND_ACTS = Object.freeze({ combat: 'golpe', combat_retreat: 'fugir', combat_stall: 'parado', combat_talk: 'falar', combat_try: 'tentar', combat_guard: 'guarda', combat_watch: 'observar', combat_goal: 'objetivo', combat_item: 'item', combat_save: 'salvar' });

function advanceScene(label, outcome, meta = {}) {
  // Guarda contra clique em cena obsoleta (double-click / race de UI)
  if (meta && typeof meta.expectedSceneNumber === 'number' && state && state.meta && state.meta.sceneNumber !== meta.expectedSceneNumber) {
    return { ok: false, duplicate: true, staleScene: true, sceneNumber: state.meta.sceneNumber };
  }

  // 0. CAMADA DE REGRAS VALIDA ANTES DA NARRATIVA (UVP_RULES_AUTHORITY)
  if (typeof window !== 'undefined' && window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.validateActionBeforeNarrative === 'function') {
    const gate = window.UVP_RULES_AUTHORITY.validateActionBeforeNarrative({ label, outcome, meta, state });
    if (!gate.ok) {
      const reason = gate.violations.map(v => v.msg).join(' ');
      if (typeof showToast === 'function') showToast('Regra Canônica bloqueou: ' + reason, 'err');
      if (typeof saveState === 'function') saveState();
      return { ok: false, blockedByRules: true, gate };
    }
    if (gate.adjustedMeta) meta = gate.adjustedMeta;
    if (gate.warnings && gate.warnings.length && typeof showToast === 'function') {
      showToast(gate.warnings[0].msg, 'info');
    }
  }

  const runSceneBody = (tx) => {
    // 1. FULL READ OF EVERY TAB & SUB-TAB BEFORE GENERATING THE SCENE
    const snap = collectFullContextSnapshot();
    const nextScene = state.meta.sceneNumber + 1;
    state.meta.sceneNumber = nextScene;
    tickInjuriesOnScene();
    processDelayedConsequences();

    // Archive previous scene in sceneHistory (#43) & update scene time (#3)
    if (state.currentScene) {
      if (!Array.isArray(state.sceneHistory)) state.sceneHistory = [];
      state.sceneHistory.unshift({ id: state.currentScene.id, title: state.currentScene.title, premise: state.currentScene.premise, day: state.worldDay });
      if (state.sceneHistory.length > 40) state.sceneHistory.length = 40;
    }

    // 2. APPLY IMMEDIATE COSTS / REWARDS
    if (meta.suppliesDelta) state.meta.supplies = Math.max(5, Math.min(100, state.meta.supplies + meta.suppliesDelta));
    if (meta.berriesDelta) state.meta.berries = Math.max(0, state.meta.berries + meta.berriesDelta);
    if (meta.hullDelta && hasOwnShip()) {
      state.meta.hull = Math.max(10, Math.min(100, state.meta.hull + meta.hullDelta));
    }

    // 2B. EXECUÇÃO REAL DE AÇÃO TIPADA DE MOTOR DENTRO DA MESMA TRANSAÇÃO ATÔMICA
    let resolvedOutcome = String(outcome || '');
    // Resultado mecânico (dano, pista, reputação) vai para o registro da cena, não para a prosa:
    // o narrador não fala número nem nome de sistema (docs/lore/codex/guias/narrador-tom-e-falas.md).
    const mechNotes = [];
    // Preço em tempo: a ação que toma o dia inteiro diz quantas horas levou.
    let actionHours = null;
    let actionCombatState = null;
    if (meta && meta.freeText) mechNotes.push('Ação livre contada só na história: passou o tempo, e nenhum outro número mudou.');
    const powerBefore = powerMoment();
    if (meta && meta.engineAction && typeof window !== 'undefined') {
      const ea = meta.engineAction;
      if (ROUND_ACTS[ea.type] && ea.defenderId) {
        // A força pode ter acabado entre a oferta e o golpe: a briga segue no braço.
        const powerFails = Boolean(ea.powerTechniqueId) && !window.UVP_POWER_ENGINE.checkTechnique(ea.powerTechniqueId, { overexert: Boolean(ea.overexert) }).ok;
        if (powerFails) resolvedOutcome += ' Mas o poder não vem, e sobra o braço.';
        const played = Object.assign({}, ea, { act: ROUND_ACTS[ea.type], techniqueId: ea.techniqueId || 'TEC-001', powerTechniqueId: powerFails ? null : ea.powerTechniqueId || null });
        const cRes = window.UVP_COMBAT_RESOLVER.exchange(played);
        if (cRes && cRes.ok) {
          const told = tellFight(cRes, played, nextScene);
          resolvedOutcome += told.prose;
          mechNotes.push(...told.notes);
          actionCombatState = told.combatState;
          if (cRes.fallen) actionHours = cRes.fallen.hours;
        } else if (cRes) {
          mechNotes.push(`Ação contida pela regra: ${cRes.msg || cRes.blockedByRule}.`);
        }
      } else if (ea.type === 'clue' && ea.mysteryId && window.UVP_CAUSALITY_ENGINE) {
        const found = followMystery(ea, nextScene);
        resolvedOutcome += ' ' + found.prose;
        mechNotes.push(found.note);
        if (found.hours) actionHours = found.hours;
      } else if (ea.type === 'voyage_day' && window.UVP_VOYAGE_ENGINE && typeof window.UVP_VOYAGE_ENGINE.advanceVoyageDay === 'function') {
        const vRes = window.UVP_VOYAGE_ENGINE.advanceVoyageDay();
        if (vRes && vRes.ok) {
          if (state.enginesV6 && state.enginesV6.voyage) state.enginesV6.voyage._lastSceneAdvanced = nextScene;
          if (vRes.msg) mechNotes.push(String(vRes.msg));
          // Quem chegou não ganha mais um dia de mar.
          if (vRes.arrived) resolvedOutcome = `${window.UVP_NARRATIVE_ENGINE.placeNameForProse(state.islandCode)} aparece na proa, e antes de a maré virar ${state.meta.captainName || 'o capitão'} já pisa no cais.`;
          else if (vRes.diverted) resolvedOutcome = `O porto de destino não recebe ninguém. O barco dá meia-volta, e ${state.meta.captainName || 'o capitão'} desce onde tinha embarcado.`;
        }
      } else if (ea.type === 'social' && ea.actorId && window.UVP_SOCIAL_MEMORY && typeof window.UVP_SOCIAL_MEMORY.logSocialEvent === 'function') {
        const sRes = window.UVP_SOCIAL_MEMORY.logSocialEvent({
          kind: ea.kind || 'favor',
          actorId: ea.actorId,
          locationId: ea.locationId || (state.enginesV6 && state.enginesV6.voyage && state.enginesV6.voyage.currentLocId) || 'LOC-001',
          witnessed: true,
          weight: 8,
          note: `Interação na Cena ${nextScene} com ${ea.actorName || ea.actorId}`
        });
        if (sRes && sRes.ok) {
          mechNotes.push(`Reputação local: ${sRes.localRep >= 0 ? '+' : ''}${sRes.localRep}.`);
          if (sRes.relation) {
            const who = ea.actorName || ea.actorId;
            mechNotes.push(`Relação com ${who}: ${sRes.relation.relation} (${sRes.relation.score >= 0 ? '+' : ''}${sRes.relation.score}).`);
            // Quem recebeu o favor devolve com um nome da região.
            const told = window.UVP_NPC_ENGINE.rumorFrom(ea.actorId);
            if (told.ok) {
              resolvedOutcome += ` Antes de ir, ${who} fala baixo de ${told.npc.name}, que anda por estes mares.`;
              mechNotes.push(`Boato novo no dossiê: ${told.npc.name}.`);
            }
          }
        }
      } else if (ea.type === 'rest_respiro' && window.UVP_COMBAT_RESOLVER && typeof window.UVP_COMBAT_RESOLVER.restPlayer === 'function') {
        window.UVP_COMBAT_RESOLVER.restPlayer();
      } else if (ea.type === 'seek_companion') {
        // Andar pelo cais às vezes apresenta alguém capaz; entrar no bando é outra cena.
        const gRes = window.UVP_CREW_ENGINE.seekCompanion('cena-' + nextScene);
        if (gRes && gRes.ok && gRes.candidate) {
          const c = gRes.candidate;
          const fn = window.UVP_CREW_ENGINE ? window.UVP_CREW_ENGINE.crewClassText(c) : c.role;
          mechNotes.push(`Encontro: ${c.name}, ${fn}, ${c.age} anos — ${String(c.bgHook || c.loreSummary || 'procura um rumo').replace(/[.\s]+$/, '')}.`);
          resolvedOutcome += c.rare
            ? ` No fim do cais, o barulho some em volta de ${c.name}. Gente assim o capitão ouve falar uma vez na vida, e quase nunca encontra.`
            : ` No caminho, ${c.name} chama atenção pelo jeito de trabalhar.`;
          if (c.rare) mechNotes.push('Gente rara.');
        } else if (gRes && gRes.ok) {
          resolvedOutcome += ' ' + window.UVP_NARRATIVE_ENGINE.freshLine(SEEK_MISSES, nextScene, { always: true });
          mechNotes.push('Ninguém para o bando hoje.');
        } else if (gRes && gRes.reason) {
          mechNotes.push(String(gRes.reason));
        }
      } else if (ea.type === 'recruit' && ea.candidateId && window.UVP_CREW_ENGINE && typeof window.UVP_CREW_ENGINE.recruitCandidate === 'function') {
        const rRes = window.UVP_CREW_ENGINE.recruitCandidate(ea.candidateId, { source: 'Cena ' + nextScene });
        if (rRes && rRes.ok) {
          resolvedOutcome += hasOwnShip() ? ` ${rRes.member.name} aceita e sobe a bordo com a trouxa nas costas.` : ` ${rRes.member.name} aceita, busca a trouxa em casa e volta antes que alguém mude de ideia.`;
          mechNotes.push(`${rRes.member.name} entrou no bando como ${rRes.crewClass}.`);
        } else {
          const no = ea.candidateName || 'A pessoa';
          resolvedOutcome += ' ' + window.UVP_NARRATIVE_ENGINE.freshLine((rRes && rRes.lines) || [`${no} não aceita agora.`, `${no} ouve até o fim, agradece e fica onde está.`, `${no} coça a nuca e diz que hoje não.`, `${no} olha o barco, olha o cais e escolhe o cais.`], nextScene, { always: true });
          mechNotes.push(rRes && rRes.trial ? rRes.msg : `${ea.candidateName || 'A pessoa'} não entra no bando agora: ${(rRes && rRes.msg) || 'algo impediu'}.`);
        }
      } else if (ea.type === 'arc_rival_act' && window.UVP_ARC1) {
        const aRes = window.UVP_ARC1.rivalAct(ea.actId, ea.reason || label);
        if (aRes && aRes.ok) {
          mechNotes.push(`Bando rival: ${aRes.estado === 'inimiga' ? 'inimigo declarado' : aRes.estado === 'aliada' ? 'aliado' : 'rival'} (nota ${aRes.nota >= 0 ? '+' : ''}${aRes.nota}).`);
          if (aRes.declared) resolvedOutcome += ' Do outro lado do cais, alguém cospe no chão e promete que isso não fica assim.';
          if (aRes.allied) resolvedOutcome += ' O capitão rival estende a mão, e dessa vez não é para medir força.';
        } else if (aRes && aRes.msg) {
          mechNotes.push(String(aRes.msg));
        }
      } else if (ea.type === 'arc_treasure' && window.UVP_ARC1) {
        const tRes = window.UVP_ARC1.claimTreasure();
        if (tRes && tRes.ok) {
          mechNotes.push(tRes.kind === 'fruta' ? `Fruta do Diabo comida: ${tRes.text}.` : `Tesouro guardado no baú: ${tRes.text}.`);
          resolvedOutcome += tRes.kind === 'fruta'
            ? ' No fundo do cofre, uma fruta de casca estranha. O gosto é horrível; o corpo nunca mais é o mesmo.'
            : ` No fundo do cofre, ${tRes.text}, como se esperasse a mão certa.`;
          if (tRes.ship) {
            resolvedOutcome += ` Atrás do armazém, o barco dele também ficou sem dono. Alguém já pinta o nome novo na popa: ${tRes.ship}.`;
            mechNotes.push(`Navio: ${tRes.ship}, casco ${state.meta.hull}%.`);
          }
        } else if (tRes && tRes.msg) {
          mechNotes.push(String(tRes.msg));
        }
      } else if (ea.type === 'arc_wait_tide' && window.UVP_ARC1) {
        const wRes = window.UVP_ARC1.waitTide();
        if (wRes && wRes.ok) {
          resolvedOutcome += ' As horas passam no cais até a água subir nos esteios.';
          if (!wRes.already) mechNotes.push(`Maré cheia às ${wRes.hour}.`);
        } else if (wRes && wRes.msg) {
          mechNotes.push(String(wRes.msg));
        }
      } else if (WORLD_SCENE_ACTIONS[ea.type] || (ARCS_SCENE_ACTIONS[ea.type] && window.UVP_ARCS)) {
        const gRes = WORLD_SCENE_ACTIONS[ea.type] ? WORLD_SCENE_ACTIONS[ea.type](ea, nextScene) : ARCS_SCENE_ACTIONS[ea.type](window.UVP_ARCS, ea);
        if (gRes && gRes.ok) {
          if (gRes.hours) actionHours = gRes.hours;
          if (gRes.combatState) actionCombatState = gRes.combatState;
          if (gRes.prose) resolvedOutcome += ' ' + gRes.prose;
          if (gRes.note) mechNotes.push(String(gRes.note));
        } else {
          // O motivo vai junto; se ele tem número, a conta fica só no registro.
          const why = String((gRes && gRes.msg) || 'Não foi possível agora.');
          resolvedOutcome += /\d|[A-Z]{2,}/.test(why) ? ' Não dá certo desta vez.' : ` Não dá certo: ${midSentence(why).replace(/[.\s]+$/, '')}.`;
          mechNotes.push(why);
        }
      } else if (ea.type === 'faction_step' && ea.actorId && window.UVP_LIVING_WORLD && typeof window.UVP_LIVING_WORLD.interveneInStep === 'function') {
        const fRes = window.UVP_LIVING_WORLD.interveneInStep(ea.actorId, ea.choice);
        if (fRes && fRes.ok) {
          mechNotes.push(fRes.text + (fRes.profit ? ` +${fRes.profit.toLocaleString('pt-BR')} B$.` : '') + (fRes.rep ? ` Nota com ${ea.actorName || ea.actorId}: ${fRes.rep.after >= 0 ? '+' : ''}${fRes.rep.after}.` : ''));
          resolvedOutcome += ea.choice === 'ajudar' ? ` O trabalho de ${fRes.name} sai mais rápido com o bando no meio.`
            : ea.choice === 'atrapalhar' ? ` O plano de ${fRes.name} emperra, e alguém vai querer saber por quê.`
              : ' No meio da confusão, umas moedas trocam de mão sem ninguém perguntar de onde vieram.';
        } else if (fRes && fRes.msg) {
          mechNotes.push(String(fRes.msg));
        }
      } else if (ea.type === 'arc_depart' && window.UVP_ARC1) {
        const dRes = window.UVP_ARC1.depart();
        if (dRes && dRes.ok) {
          mechNotes.push(`Arco 1 concluído. Novo rumo: ${dRes.destination}.`);
          resolvedOutcome += ` As amarras caem na água, a vela enche e o porto fica pequeno na popa. Adiante, o caminho da ${dRes.destination}.`;
        } else if (dRes && dRes.msg) {
          mechNotes.push(String(dRes.msg));
        }
      }
    }

    // Virada de poder e dom que desperta entram na prosa da própria cena.
    const powerAfter = powerMoment();
    resolvedOutcome += powerRiseProse(powerBefore, powerAfter);
    const learnedNow = newlyLearned(powerBefore, powerAfter);
    resolvedOutcome += learnedProse(learnedNow, nextScene);
    learnedNow.forEach(t => mechNotes.push(`Técnica nova: ${t.name} (rank ${t.rank}).`));

    // O tempo da cena anda no relógio único: cada tipo de ação gasta horas (ARC1_RULES.hoursByAction);
    // passar da meia-noite vira o dia com todos os passos do mundo. Esperar a maré já andou o relógio.
    const eaType = meta && meta.engineAction ? meta.engineAction.type : '';
    const hourTable = (typeof ARC1_RULES !== 'undefined') ? ARC1_RULES.hoursByAction : { default: 3 };
    const sceneHours = eaType === 'arc_wait_tide' ? 0.25 : actionHours || (Number(meta && meta.hours) || hourTable[eaType] || hourTable.default);
    if (typeof window !== 'undefined' && window.UVP_WORLD_SIM && typeof window.UVP_WORLD_SIM.advanceHours === 'function') {
      const hRes = window.UVP_WORLD_SIM.advanceHours(sceneHours, 'cena ' + nextScene, { skipVoyageIfSceneAdvanced: true });
      if (!hRes || !hRes.ok) throw new Error((hRes && hRes.msg) || 'O relógio da cena não andou.');
    }

    // Diretor do arco 1: rival, antagonista e companheiros aparecem no ritmo combinado.
    if (typeof window !== 'undefined' && window.UVP_ARC1) {
      const arcNotes = window.UVP_ARC1.tick(nextScene, tx);
      if (arcNotes.length) resolvedOutcome += ' ' + arcNotes.join(' ');
    }
    // Diretor dos arcos 2 a 5: sementes, sinais, catástrofe e eco (nunca troca a escolha feita).
    if (typeof window !== 'undefined' && window.UVP_ARCS) {
      const arcsNotes = window.UVP_ARCS.tick(nextScene, tx);
      if (arcsNotes.length) resolvedOutcome += ' ' + arcsNotes.join(' ');
    }
    // Gente de passagem: começa ou encerra uma aparição rara.
    if (typeof window !== 'undefined' && window.UVP_NPC_ENGINE) window.UVP_NPC_ENGINE.sceneTick(nextScene);
    // O problema da ilha: começa a contar quando o bando pisa nela, e a briga vencida por causa dele muda a ilha.
    if (typeof window !== 'undefined' && window.UVP_LIVING_WORLD) {
      const changed = window.UVP_LIVING_WORLD.troubleSceneTick(actionCombatState && actionCombatState.active ? actionCombatState.leadId || actionCombatState.defenderId : null);
      if (changed) resolvedOutcome += ' ' + changed;
    }
    // As culturas: evento de porto ou festa que começa ou termina.
    if (typeof window !== 'undefined' && window.UVP_CULTURE_ENGINE) window.UVP_CULTURE_ENGINE.sceneTick(nextScene);
    // O cartaz traz gente: caçador ou Marinha alcança o capitão, se a cena não foi já uma luta.
    // Na cena da volta de um salto de tempo ninguém chega atirando: ela é para contar o que mudou.
    if (typeof window !== 'undefined' && window.UVP_LIVING_WORLD && !actionCombatState && eaType !== 'time_skip') {
      // Quem está preso: o bando chega, a pena acaba ou a crise abre a porta.
      const freed = window.UVP_LIVING_WORLD.jailTick();
      if (freed) {
        const out = tellFreedom(freed, nextScene);
        resolvedOutcome += out.prose;
        mechNotes.push(out.note);
      }
      const arrival = window.UVP_LIVING_WORLD.pursuitArrival(nextScene);
      const claim = arrival ? null : window.UVP_LIVING_WORLD.collectorArrival(nextScene);
      if (arrival || claim) {
        const told = arrival ? tellPursuit(arrival, nextScene) : tellCollector(claim, nextScene);
        resolvedOutcome += told.prose;
        mechNotes.unshift(told.note);
        actionCombatState = told.combatState;
      }
    }

    // O tempo da cena é a frente do dia na região do navio (weatherViewFor, Pacote V): a cena não o troca.
    if (state.survivalState) {
      state.survivalState.water = Math.max(0, (state.survivalState.water || 85) - 3);
      state.survivalState.rations = Math.max(0, (state.survivalState.rations || 80) - 3);
    }
    // Quem passou a cena lutando não teve tempo de cozinhar nem de pescar.
    if (!(actionCombatState && actionCombatState.crewActs)) advanceCrewStaminaAndFreeWill(nextScene);
    if (state.crewMorale) {
      state.crewMorale.fatigue = Math.min(100, (state.crewMorale.fatigue || 15) + 3);
      state.crewMorale.mutinyRisk = (state.crewMorale.morale < 30 || state.crewMorale.loyalty < 30) ? 'Crítico' : (state.crewMorale.morale < 50 || state.crewMorale.fatigue > 75) ? 'Alto' : (state.crewMorale.morale < 70 || state.crewMorale.fatigue > 45) ? 'Moderado' : 'Baixo';
    }

    // Update reputation slightly in current sea
    const reg = state.regionReputations.find(r => r.region === state.meta.startingSea);
    // score é espelho da reputação do motor social; a postura sai da nota (UVP_SLICES).
    if (reg) reg.score += 1;

    // Crew life / routine evolves automatically
    const cap = state.meta.captainName || 'Capitão';
    const sideCrew = state.crew.length > 1 ? state.crew[(nextScene % (state.crew.length - 1)) + 1] : null;
    if (sideCrew) {
      state.crewLife.unshift({ stage: 'combinado', detail: `${sideCrew.name} (${sideCrew.role}) reagiu à decisão do capitão do próprio jeito.` });
      if (state.crewLife.length > 20) state.crewLife.length = 20;
    } else {
      state.crewRoutines.unshift({ day: state.worldDay, text: `Cena ${nextScene}: ${cap} ${hasOwnShip() ? 'revisou o navio e manteve' : 'conferiu a mochila e fez'} vigília por conta própria.` });
      if (state.crewRoutines.length > 20) state.crewRoutines.length = 20;
    }

    // Record decision in Diary & full-read audit in Ledger
    state.journal.unshift({ scene: nextScene, decision: label, consequence: [resolvedOutcome, ...mechNotes].join(' ') });
    addLedger('LEITURA', `Narrador leu todas as abas antes da Cena ${nextScene} (${snap.crewCount} trip., ${snap.factionsCount} facções, ${snap.fruitsCount} frutas, ${snap.rumorsCount} boatos, ${snap.storyCardsCount} cards, ${snap.locksActive} travas).`);
    addLedger('CENA', `Cena ${nextScene}: "${label}" — todas as abas sincronizadas.`);

    // Wear on ship parts during active navigation
    if (state.shipParts && hasOwnShip()) {
      if (nextScene % 3 === 0) state.shipParts.mastro = Math.max(20, state.shipParts.mastro - 1);
      if (nextScene % 4 === 0) state.shipParts.leme = Math.max(20, state.shipParts.leme - 1);
    }

    // Automatic 10-scene Timeline Audit Snapshot
    if (nextScene % 10 === 0) {
      if (!Array.isArray(state.timelineSnapshots)) state.timelineSnapshots = [];
      state.timelineSnapshots.unshift({
        scene: nextScene,
        day: state.worldDay,
        summary: `Cena ${nextScene} (Dia ${state.worldDay}): ${state.crew.length} trip., ${state.meta.berries} B$, casco ${state.meta.hull}%, ${(state.injuries || []).length} ferimento(s), ${(state.secrets || []).filter(x => x.leaked).length} segredo(s) vazado(s), ${state.morgansNews.length} notícias.`
      });
      addLedger('AUDITORIA', `Snapshot automático da Cena ${nextScene} salvo na Linha do Tempo.`);
    }

    // 3. GENERATE LITERARY SCENE VIA UVP_NARRATIVE_ENGINE
    if (typeof window !== 'undefined' && window.UVP_NARRATIVE_ENGINE && typeof window.UVP_NARRATIVE_ENGINE.generateScene === 'function') {
      state.currentScene = window.UVP_NARRATIVE_ENGINE.generateScene({
        sceneNumber: nextScene,
        worldDay: state.worldDay,
        label,
        outcome: resolvedOutcome,
        state,
        cap,
        sideCrew,
        snap,
        actionType: eaType,
        fight: actionCombatState
      });
      if (state.currentScene) state.currentScene.mechanicalNotes = mechNotes.slice(0, 12);
    } else {
      const paragraphs = [
        { speaker: 'Narrador', emotion: 'calma', text: `${state.meta.weather} sobre ${state.meta.location}. ${resolvedOutcome}` },
        { speaker: cap, emotion: 'firme', text: `"Olho no casco e no céu."` }
      ];
      if (sideCrew) {
        paragraphs.push({ speaker: sideCrew.name, emotion: 'alerta', text: `"Fiquei com a vigia. A maré lá fora não espera."` });
      }
      const options = [
        { id: 'opt-a-' + nextScene, label: `Avançar na exploração das docas e ancoradouros`, rumo: 'Exploração', prioridade: 'Rotas & Pistas', risco: 'Atenção de guardas portuários', preco: 'Tempo e cautela', outcome: `${cap} avança pelas docas mapeando a saída da enseada.`, suppliesDelta: -2 },
        { id: 'opt-b-' + nextScene, label: 'Revisar equipamentos e manter vigília com a tripulação', rumo: 'Preparo', prioridade: 'Sobrevivência', risco: 'Tempo decorrido no porto', preco: 'Consumo moderado de víveres', outcome: `O grupo revisa as amarras e garante prontidão para zarpar.`, hullDelta: 3, suppliesDelta: -3 }
      ];
      state.currentScene = {
        id: nextScene,
        title: label.slice(0, 48),
        chapter: state.meta.chapter,
        arcPoint: (state.arc && state.arc.activePoint) || 1,
        premise: resolvedOutcome,
        paragraphs,
        mechanicalNotes: mechNotes.slice(0, 12),
        autonomousActions: crewActsForScene(nextScene),
        crewAction: crewActionLine(nextScene),
        options,
        readSnapshot: snap,
        combatState: actionCombatState || Object.assign({}, NO_FIGHT)
      };
    }

    // Gravar cena completa + escolhas disponíveis + escolha feita na aba Cenas do Códex
    if (!Array.isArray(state.sceneArchive)) state.sceneArchive = [];
    const prevSceneObj = state.currentScene || {};
    state.sceneArchive.unshift({
      id: `CENA-${String(nextScene).padStart(3, '0')}`,
      sceneNumber: nextScene,
      day: state.worldDay || 1,
      location: state.meta.location || 'Mar do Leste',
      weather: state.meta.weather || 'Céu aberto',
      title: prevSceneObj.title || `Cena ${nextScene}`,
      premise: prevSceneObj.premise || 'Continuação orgânica da narrativa.',
      optionsAvailable: Array.isArray(prevSceneObj.options) ? prevSceneObj.options.map(o => o.label || String(o)) : [],
      chosenOption: label || 'Continuação narrativa',
      outcome: outcome || 'Cena avançada conforme a história.',
      trackedQuestId: state.trackedQuestId || null
    });

    // Progresso da missão seguida (a missão vem da narração; não há missão principal fixa)
    const trackedQ = (state.quests || []).find(q => q.id === state.trackedQuestId && q.status === 'ativa')
      || (state.quests || []).find(q => q.isMain && q.status === 'ativa');
    if (trackedQ) {
      const cur = Number(trackedQ.progressPct || 0);
      const nextPct = Math.min(100, cur + 12);
      trackedQ.progressPct = nextPct;
      trackedQ.arcPhase = nextPct >= 100 ? 'Fim' : nextPct >= 67 ? 'Fim' : nextPct >= 34 ? 'Meio' : 'Começo';
      if (!Array.isArray(trackedQ.progressLog)) trackedQ.progressLog = [];
      trackedQ.progressLog.unshift({ day: state.worldDay || 1, text: `Cena ${nextScene}: "${label || 'Escolha de diálogo'}" avançou o arco para ${nextPct}% (${trackedQ.arcPhase}).` });
      if (nextPct >= 100) {
        trackedQ.status = 'concluída';
        addLedger('ARCO', `Arco concluído: ${trackedQ.title} (100%).`);
      }
    }

    // Bateria automática de testes a cada 10 cenas na Mesa Mestre
    if (nextScene > 0 && nextScene % 10 === 0) {
      run10SceneAuditBattery('automática 10 cenas');
    }

    // Integração direta dos motores sistêmicos, Mega, V3, Lore e Expansão (dentro da mesma transação)
    const sceneCorrId = 'SCENE-' + nextScene + '-D' + (state.worldDay || 1);
    if (typeof window !== 'undefined') {
      if (window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.stepOnScene === 'function') {
        window.UVP_SYSTEMIC_ENGINES.stepOnScene(nextScene, label, meta);
      }
      if (window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.stepOnScene === 'function') {
        window.UVP_ENGINES_V6.stepOnScene(nextScene, label, meta);
      }
      // Passo do mundo V3 da cena: roda como ouvinte de SCENE_ADVANCED no UVP_EVENT_BUS (módulo 09).
      if (state.currentScene) window.UVP_NARRATOR_V3.enrichScene();
      if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.revealByContext === 'function') {
        window.UVP_LORE_ATLAS.revealByContext({ discoverEra: (nextScene % 5 === 0), advanceMystery: true, source: 'Cena ' + nextScene });
        if (state.currentScene && !state.currentScene._loreEcoAdded && ambientRoom(state.currentScene) && !state.currentScene.arcMoment && !state.currentScene.closeUp && !(state.currentScene.liveContext && state.currentScene.liveContext.voyageActive) && state.currentIsland && typeof window.UVP_LORE_ATLAS.getIslandLore === 'function') {
          const il = window.UVP_LORE_ATLAS.getIslandLore(state.currentIsland);
          if (il && il.localBeast && typeof window.UVP_LORE_ATLAS.getPublicView === 'function') {
            const bpv = window.UVP_LORE_ATLAS.getPublicView(il.localBeast);
            // A história do bicho da ilha é contada uma vez por visita longa, não em toda cena.
            const teller = window.UVP_NARRATIVE_ENGINE;
            const tale = teller.freshLine([{ key: 'bicho|' + il.localBeast.id + '|' + bpv.summary, text: teller.sanitizeNarrativeOutput(`Os velhos de ${il.name} ainda falam de ${bpv.title}. ${bpv.summary}`) }], nextScene, { once: true });
            if (tale) addAmbient(state.currentScene, 'Conversa de velho', tale);
            state.currentScene._loreEcoAdded = true;
          }
        }
      }
      if (window.UVP_EXPANSAO_COLOSSAL) {
        const sea = (state.currentIsland && state.currentIsland.sea) || 'Mar do Leste';
        window.UVP_EXPANSAO_COLOSSAL.revealByWorldContext('Cena ' + nextScene, sea);
        // A nota de contexto da Expansão é para o narrador (com códigos LOC/EVT); não vira prosa.
        if (state.currentScene) state.currentScene._expansaoEcoAdded = true;
      }
      if (window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
        window.UVP_CAUSALITY_ENGINE.recordCause({
          type: 'SCENE_ADVANCED',
          label: `Cena ${nextScene}: ${String(label || '').slice(0, 64)}`,
          worldDay: state.worldDay || 1,
          entities: [state.meta.location || 'Mar do Leste'],
          engines: ['UVP_NARRATOR', 'UVP_SYSTEMIC_ENGINES', 'UVP_ENGINES_V6', 'UVP_WORLD_SYNC']
        });
      }
    }

    // Quem entrou na cena já sai dela com voz própria, sem repetir a de ninguém.
    if (typeof ensureVoicePriorityCasting === 'function') ensureVoicePriorityCasting(false);
    if (typeof enforceLockedAges === 'function') enforceLockedAges();

    if (tx) {
      tx.queueEvent('SCENE_ADVANCED', { sceneNumber: nextScene, day: state.worldDay || 1, label: String(label || '') }, { sourceEngine: 'UVP_NARRATOR', correlationId: sceneCorrId });
    } else {
      if (typeof window !== 'undefined' && window.UVP_EVENT_BUS && typeof window.UVP_EVENT_BUS.emit === 'function') {
        window.UVP_EVENT_BUS.emit('SCENE_ADVANCED', { sceneNumber: nextScene, day: state.worldDay || 1, label: String(label || '') }, { sourceEngine: 'UVP_NARRATOR', correlationId: sceneCorrId });
      }
      if (typeof saveState === 'function') saveState();
    }
    return { ok: true, sceneNumber: nextScene, day: state.worldDay || 1 };
  };

  let res;
  if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
    const txRes = window.UVP_TRANSACTION_ENGINE.run({
      name: 'Avanço de cena ' + ((state && state.meta ? state.meta.sceneNumber : 0) + 1),
      idempotencyKey: (meta && meta.idempotencyKey) ? String(meta.idempotencyKey) : null,
      engines: ['UVP_NARRATOR', 'UVP_SYSTEMIC_ENGINES', 'UVP_ENGINES_V6', 'UVP_WORLD_SIM', 'UVP_WORLD_SYNC'],
      resources: ['campaign:scene'],
      execute: runSceneBody
    });
    if (txRes.duplicate) return { ok: true, duplicate: true, sceneNumber: state.meta.sceneNumber };
    if (!txRes.ok) {
      if (typeof showToast === 'function') showToast('Cena revertida com segurança: ' + (txRes.error || 'erro interno'), 'err');
      return { ok: false, rolledBack: Boolean(txRes.rolledBack), error: txRes.error };
    }
    res = txRes.result || { ok: true, sceneNumber: state.meta.sceneNumber };
  } else {
    res = runSceneBody(null);
  }

  if (!meta || !meta.silentRender) {
    if (typeof updateHeader === 'function') updateHeader();
    if (typeof renderAll === 'function') renderAll();
  }
  return res;
}
