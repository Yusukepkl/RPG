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
    sea: (fromVisited && fromVisited.sea) || state.meta.startingSea || 'East Blue',
    culture: (fromVisited && fromVisited.culture) || 'Corsários (One Piece)',
    danger: (fromVisited && fromVisited.danger) || 1,
    stance: (fromVisited && fromVisited.stance) || 'neutra'
  };
}

function setCurrentIsland(islandObj) {
  if (!islandObj) return { ok: false, msg: 'Ilha inválida.' };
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
    state.currentIsland = { ...islandObj };
    state.meta.location = islandObj.name;
    state.meta.startingSea = islandObj.sea;
    if (!state.visitedIslands.some(v => v.name.toLowerCase() === islandObj.name.toLowerCase())) {
      state.visitedIslands.unshift({ code: islandObj.code, name: islandObj.name, sea: islandObj.sea, culture: islandObj.culture, danger: islandObj.danger, stance: islandObj.stance, note: `Visitada no Dia ${state.worldDay}.` });
    }
    state.meta.objective = `Explorar ${islandObj.name} (${islandObj.culture}) com risco ${islandObj.danger}/10.`;
    if (window.UVP_WORLD_SYNC && typeof window.UVP_WORLD_SYNC.syncLocationFromLegacy === 'function') {
      window.UVP_WORLD_SYNC.syncLocationFromLegacy(islandObj);
    }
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
  const startIsl = (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0]) ? ALL_ISLANDS[0] : { name: 'Enseada da Bruma Serena', sea: 'East Blue', culture: 'Portuária', danger: 2, stance: 'Neutra' };
  const islName = startIsl.name || 'Enseada da Bruma Serena';
  const sea = startIsl.sea || 'East Blue';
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
      { who: 'Cais de ' + islName, role: 'Mundo Vivo', action: 'Estivadores apressam o descarregamento com medo de apreensões da guarda costeira.', cost: 'Vigilância redobrada nas tavernas.' },
      { who: 'Guarnição Costeira', role: 'Facção', action: 'Dois guardas inspecionam saveiros atrás de armas sem registro e forasteiros sem salvo-conduto.', cost: 'Risco de abordagem caso haja tumulto.' }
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

function getCharacterAvatarUri(name, seedExtra = '') {
  const s = String(name || 'Pirata') + '|' + String(seedExtra || '');
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  const palettes = [
    ['#1e293b', '#f5b942', '#38bdf8'],
    ['#1c1917', '#fb7185', '#fde68a'],
    ['#0f172a', '#34d399', '#a78bfa'],
    ['#172554', '#f97316', '#e2e8f0'],
    ['#27272a', '#2dd4bf', '#facc15'],
    ['#1e1b4b', '#60a5fa', '#f472b6']
  ];
  const [bg, primary, accent] = palettes[Math.abs(h) % palettes.length];
  const initials = String(name || 'P').trim().split(/\s+/).slice(0, 2).map(w => w[0] || '').join('').toUpperCase() || 'P';
  const ring = Math.abs(h >> 3) % 3;
  const hatShape = ring === 0
    ? `<path d="M18 32 Q40 16 62 32 Z" fill="${primary}" opacity="0.9"/><rect x="14" y="30" width="52" height="5" rx="2.5" fill="${accent}"/>`
    : ring === 1
      ? `<circle cx="40" cy="24" r="14" fill="${primary}" opacity="0.35"/><path d="M24 30 Q40 12 56 30" stroke="${accent}" stroke-width="3" fill="none"/>`
      : `<polygon points="40,12 56,30 24,30" fill="${primary}" opacity="0.8"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="14" fill="${bg}"/><circle cx="40" cy="44" r="18" fill="#0f172a" stroke="${accent}" stroke-width="2"/>${hatShape}<text x="40" y="51" font-family="Inter,Arial,sans-serif" font-size="18" font-weight="700" fill="#f8fafc" text-anchor="middle">${initials}</text></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

function buildNarrativeBubbleHtml(speaker, line, roleTag = '') {
  const av = getCharacterAvatarUri(speaker, roleTag);
  return `
    <div class="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-950/90 border border-slate-800/90">
      <img src="${av}" alt="${esc(speaker)}" class="w-10 h-10 rounded-lg border border-amber-400/35 shrink-0 object-cover" decoding="async" loading="lazy">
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

  const CAP_VOICES = {
    combat: [
      "Mantenham a guarda alta e o sangue fervendo! Se eles acham que a gente vai recuar de um combate limpo, estão prestes a aprender da pior maneira!",
      "Ninguém dá as costas agora! O mar só respeita quem encara o perigo nos olhos. Vamos mostrar do que nossos punhos são capazes!",
      "Sentiram a pressão do ar? É exatamente aí que o combate começa. Firmeza nos pés e olho no líder deles!"
    ],
    investigate: [
      "Tem cheiro de armadilha no ar, mas também tem rastro de ouro e aço bom. Quem caminha no porto sem olhar as sombras morre antes do meio-dia. Vamos cavar mais fundo.",
      "O mar não mente pra quem sabe ouvir os pescadores velhos. Guardem as mãos nos cintos, finjam distração e filtrem tudo o que falarem no balcão.",
      "Cada tábua desse cais guarda um segredo. Vamos juntar essas pistas com calma antes que a guarnição perceba o que estamos procurando."
    ],
    nautical: [
      "Um capitão que não cuida do leme e das amarras naufraga na primeira ressaca. Olho vivo no casco e no cordame, pessoal!",
      "O vento tá virando a noroeste. Quero cada barril trancado e a comida racionada com cuidado. A gente ainda tem um mar inteiro pra cruzar!",
      "Respira esse ar salgado. É o mar chamando a gente. Quem tiver cansaço nas pernas que sacuda a poeira, porque a próxima maré não espera ninguém!"
    ],
    diplomatic: [
      "Nem tudo se resolve no soco. Quem sabe negociar compra a rota inteira sem gastar pólvora. Deixem que eu falo primeiro.",
      "Mantenham a postura ereta. Eles precisam entender que a gente cumpre palavra de marinheiro, mas não aceita trapaça de ninguém.",
      "Uma boa aliança nas docas vale mais do que dez canhões enferrujados. Vamos ouvir a proposta deles com atenção redobrada."
    ],
    bold: [
      "É disso que eu tô falando! Se fosse pra navegar em água morna eu tinha ficado na praia. Solta as amarras que o horizonte é nosso!",
      "Disseram que era impossível? Ótimo, então vai ter graça! A gente vai escrever o próprio nome na história desses mares!",
      "Quem tiver medo de tempestade que procure um abrigo de pescador. Aqui a gente vai até o fim do mundo se for preciso!"
    ]
  };

  const CREW_PERSONAS = {
    Espadachim: {
      classes: ['combatente'], match: /espad|combat|lutad/i,
      dialogues: [
        "A lâmina só corta o que o olho enxerga com clareza, Capitão. Se vierem de frente, eu abro o caminho antes que alcancem o convés.",
        "O aço da minha espada tá inquieto com essa névoa. Deixa os batedores avançarem; no primeiro movimento falso, eu respondo.",
        "Vento de popa e terreno aberto. É tudo o que um espadachim precisa pra não deixar ninguém passar da nossa linha de guarda."
      ]
    },
    Atirador: {
      classes: [], match: /atirad|franco|arqueir/i,
      dialogues: [
        "Pólvora seca e linha de visada limpa. Já marquei três pontos de fuga caso a patrulha decida cercar o beco do mercado.",
        "Se qualquer sentinela da torre piscar torto na nossa direção, o projétil chega antes do grito de alarme, Capitão.",
        "O vento tá com desvio de três nós pra bombordo. Minha mira compensa a maresia, mas não fiquem na minha linha de tiro!"
      ]
    },
    Artilheiro: {
      classes: ['artilheiro'], match: /artilh|canh|p[oó]lvora|sabotad/i,
      dialogues: [
        "Canhões de bombordo carregados e pavio seco. Se aquele casco virar a proa pra cá, a primeira salva acerta a linha d'água.",
        "Guardei a pólvora boa no porão de baixo, longe da maresia. Uma faísca errada e quem afunda somos nós, Capitão.",
        "Dá pra derrubar o mastro deles sem tocar na carga. Só preciso de dois minutos de rumo firme e ninguém na frente da boca do canhão."
      ]
    },
    Navegador: {
      classes: ['navegador'], match: /naveg/i,
      dialogues: [
        "A pressão barométrica despencou nos últimos minutos e a correnteza lateral tá puxando pro recife submerso. Ouçam a maré antes de dar essa ordem!",
        "Esse canal não tá em nenhuma carta náutica comum da Marinha. Se seguirmos pela fenda entre as falésias, cortamos metade da distância.",
        "As gaivotas tão voando baixo demais. Vem borrasca pesada antes do anoitecer. Precisamos de fondeadouro seguro agora!"
      ]
    },
    Apoio: {
      classes: ['timoneiro', 'carpinteiro', 'vigia'], match: /timone|carpint|apoio|vigia|marinheir/i,
      dialogues: [
        "Leme alinhado e rota firme, Capitão. Enquanto o senhor mantiver os olhos no horizonte, eu garanto que esse barco não sai do curso.",
        "Conferi as amarras e a escora mestra. O casco aguenta a ressaca se mantivermos a proa apontada pro canal largo.",
        "O mar do leste tem dentes afiados, mas a gente tá pronto pro que der e vier. Dê a ordem e eu executo na hora."
      ]
    }
  };

  function getCaptainMotto(scene) {
    const mottos = [
      "O mar pertence aos que têm coragem de içar velas na tempestade.",
      "Nenhuma correnteza segura a vontade de quem nasceu pra ser livre.",
      "Quem navega comigo não recua diante de cartaz nem de armada naval.",
      "Cada ilha é um desafio novo; cada aliado, um irmão de convés.",
      "Enquanto houver vento soprando e horizonte à frente, a gente avança."
    ];
    const sId = (scene && scene.id) || 1;
    return mottos[sId % mottos.length];
  }

  function sanitizeNarrativeOutput(t) {
    if (!t || typeof t !== 'string') return '';
    return sanitizeLiteraryText(t)
      .replace(/<[^>]*>/g, '')
      .replace(/authorTruth/gi, '')
      .replace(/trueVersion/gi, '')
      .replace(/\bEXCL-\d+\b/gi, '')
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
    let presenceMode = (s.meta && s.meta.mode === 'sea') || Boolean(voyage && voyage.active) ? 'sea' : 'docked';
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

    const publicMysteries = (w.UVP_MYSTERY_ENGINE && typeof w.UVP_MYSTERY_ENGINE.listPublicMysteries === 'function')
      ? w.UVP_MYSTERY_ENGINE.listPublicMysteries()
          .filter(m => m && !m.crossReferenced)
          .slice(0, 4)
          .map(m => ({
            id: m.id,
            title: sanitizeNarrativeOutput(m.question || m.title || m.id),
            publicPrompt: sanitizeNarrativeOutput(m.publicKnowledge || m.publicPrompt || ''),
            cluesFound: Array.isArray(m.discoveredClues) ? m.discoveredClues.length : Number(m.cluesFound || 0),
            cluesNeeded: Number(m.cluesNeeded || 3)
          }))
      : [];

    const headlines = (w.UVP_WORLD_SIM && typeof w.UVP_WORLD_SIM.getHeadlines === 'function')
      ? w.UVP_WORLD_SIM.getHeadlines()
          .slice(0, 3)
          .map(h => sanitizeNarrativeOutput(typeof h === 'string' ? h : (h.text || h.headline || h.title || '')))
          .filter(Boolean)
      : [];

    const startingSea = (s.meta && s.meta.startingSea) || (s.currentIsland && s.currentIsland.sea) || 'East Blue';
    const reputation = (w.UVP_SOCIAL_MEMORY && typeof w.UVP_SOCIAL_MEMORY.getReputationView === 'function')
      ? w.UVP_SOCIAL_MEMORY.getReputationView(currentLocId, startingSea)
      : { locationId: currentLocId, sea: startingSea, local: 0, global: 0, worldAwarenessPct: 0 };

    const legacyInjuries = Array.isArray(s.injuries)
      ? s.injuries.map(i => {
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
      seaCondition: sanitizeNarrativeOutput((s.meta && s.meta.sea) || 'Mar calmo'),
      captain: {
        name: sanitizeNarrativeOutput((s.meta && s.meta.captainName) || 'Capitão'),
        affinity: sanitizeNarrativeOutput((s.captainCanon && s.captainCanon.affinity) || 'Haki'),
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
        daysRemaining: Number(activeVoyageObj.daysRemaining || 0),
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
      combatFatigue
    };
  }

  function generateScene({ sceneNumber, worldDay, label, outcome, state, cap, sideCrew, snap }) {
    const liveCtx = buildLiveNarrativeContext(state);
    const loc = liveCtx ? liveCtx.locationName : sanitizeLiteraryText(state.meta.location || 'Enseada da Bruma Serena');
    const weather = state.meta.weather || 'Brisa salgada, névoa baixa';
    const sea = state.meta.sea || 'Mar calmo';
    const topFac = state.factions ? state.factions[sceneNumber % state.factions.length] : null;
    const topFruit = (state.fruits && state.fruits.length) ? state.fruits[sceneNumber % state.fruits.length] : null;
    const activeDC = (state.delayedConsequences || []).find(d => d.status === 'ativa');
    const sysBrief = (typeof window !== 'undefined' && window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.getCompactBrief === 'function')
      ? window.UVP_SYSTEMIC_ENGINES.getCompactBrief()
      : null;
    const latestRumor = (state.rumors && state.rumors[0]) ? state.rumors[0] : null;

    const directorBeat = (liveCtx && liveCtx.director && liveCtx.director.beat) || 'exploracao';
    const liveNpcs = (liveCtx && liveCtx.liveNpcs) || [];
    const leadNpc = liveNpcs.length ? liveNpcs[sceneNumber % liveNpcs.length] : null;
    const altNpc = liveNpcs.length > 1 ? liveNpcs[(sceneNumber + 1) % liveNpcs.length] : leadNpc;
    const activeMystery = (liveCtx && liveCtx.publicMysteries && liveCtx.publicMysteries.length)
      ? liveCtx.publicMysteries[sceneNumber % liveCtx.publicMysteries.length]
      : null;
    const voyageActive = Boolean(liveCtx && liveCtx.voyage && liveCtx.voyage.active);
    const activeInjuries = (liveCtx && liveCtx.injuries) || [];
    const leadHeadline = (liveCtx && liveCtx.headlines && liveCtx.headlines[0]) || '';
    const localRep = (liveCtx && liveCtx.reputation) ? liveCtx.reputation.local : 0;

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

    const capLines = CAP_VOICES[tone] || CAP_VOICES.bold;
    const capSpeech = capLines[sceneNumber % capLines.length];

    const openingText = voyageActive
      ? `${weather} em mar aberto a caminho de ${liveCtx.voyage.toLocId} (${liveCtx.voyage.daysRemaining}d restantes · água ${liveCtx.voyage.water}% · rações ${liveCtx.voyage.food}%). ${sanitizeNarrativeOutput(outcome)} As correntes de ${sea.toLowerCase()} empurram o convés no Dia ${worldDay}${sysBrief ? ` com ventos a ${sysBrief.windKnots} nós (${sysBrief.weatherHpa} hPa · risco ${sysBrief.hazardLevel})` : ''}.`
      : `${weather} sobre as águas de ${loc}. ${sanitizeNarrativeOutput(outcome)} As correntes de ${sea.toLowerCase()} impulsionam a maré do Dia ${worldDay}${sysBrief ? ` com ventos a ${sysBrief.windKnots} nós (${sysBrief.weatherHpa} hPa · risco ${sysBrief.hazardLevel})` : ''}, enquanto o cheiro denso de sal e piche lembra que o oceano não perdoa hesitações.`;

    const paragraphs = [
      {
        speaker: 'Narrador',
        emotion: voyageActive ? 'Travessia em Curso' : 'Atmosférico & Vivo',
        text: openingText
      },
      {
        speaker: cap,
        emotion: 'Firme e determinado',
        text: `"${capSpeech}"`
      }
    ];

    if (sideCrew) {
      // Falas por função (classe), nunca por nome fixo: qualquer tripulante que a narração trouxer serve.
      const sideClass = (typeof window !== 'undefined' && window.UVP_CREW_ENGINE) ? window.UVP_CREW_ENGINE.memberClass(sideCrew) : null;
      // A subclasse decide primeiro (Combatente/Atirador fala como atirador), depois a classe e a função escrita.
      const pData = (sideClass && sideClass.subclass && Object.values(CREW_PERSONAS).find(pp => pp.match.test(sideClass.subclass)))
        || (sideClass && Object.values(CREW_PERSONAS).find(pp => pp.classes.includes(sideClass.classId)))
        || Object.values(CREW_PERSONAS).find(pp => pp.match.test(String(sideCrew.role || '')));
      const sideLabel = sideClass ? (sideClass.classLabel + (sideClass.subclass ? '/' + sideClass.subclass : '')) : sideCrew.role;
      if (pData) {
        const line = pData.dialogues[sceneNumber % pData.dialogues.length];
        paragraphs.push({
          speaker: `${sideCrew.name} (${sideLabel})`,
          emotion: 'Alerta e leal',
          text: `"${line}"`
        });
      } else {
        paragraphs.push({
          speaker: `${sideCrew.name} (${sideLabel})`,
          emotion: 'Iniciativa própria',
          text: `"Minha vigília tá garantida, Capitão. Só não podemos esquecer que a maré e as patrulhas lá fora não vão esperar a gente relaxar."`
        });
      }
    }

    // Presença viva real de agentes do UVP_NPC_BRAIN (mortos são estritamente excluídos)
    if (!voyageActive && leadNpc) {
      const repNote = localRep <= -10
        ? 'olhares desconfiados acompanham cada passo do seu bando'
        : localRep >= 10
          ? 'o nome do grupo já circula com respeito discreto entre os marinheiros'
          : 'ninguém subestima desconhecidos que chegam com postura firme';
      paragraphs.push({
        speaker: 'Narrador',
        emotion: 'Presença Viva no Local',
        // Pessoa conhecida aparece pelo ofício ou pelo jeito de lutar, nunca por facção ou objetivo cru.
        text: (() => {
          const who = (typeof window !== 'undefined' && window.UVP_NPC_ENGINE) ? window.UVP_NPC_ENGINE.presenceLabel(leadNpc.id) : '';
          return `Nas docas de ${loc}, ${leadNpc.name}${who ? `, ${sanitizeNarrativeOutput(who)},` : ''} cuida da própria vida sem tirar o olho de quem desce do barco. Pelo cais, ${repNote}.`;
        })()
      });
    }

    // Consequência física real de ferimentos permanentes ativos (UVP_DIRECTOR_ENGINE.respectInjuries)
    if (activeInjuries.length > 0) {
      paragraphs.push({
        speaker: 'Narrador',
        emotion: 'Custo Corporal Real',
        text: `O peso físico das batalhas não desaparece: ${activeInjuries.slice(0, 2).join(' e ')} ainda cobra cada movimento brusco, exigindo disciplina tática (ritmo sugerido: ${directorBeat}).`
      });
    }

    if (activeDC) {
      paragraphs.push({
        speaker: 'Narrador',
        emotion: 'Tensão de Continuidade',
        text: `As consequências de escolhas anteriores cobram seu preço: ${sanitizeNarrativeOutput(activeDC.title)} reverbera diretamente sobre a posição do grupo, exigindo manobras cuidadosas para evitar um cerco repentino.`
      });
    }

    if (leadHeadline) {
      paragraphs.push({
        speaker: 'Narrador',
        emotion: 'Eco do Mundo Vivo',
        text: `Nas gazetas molhadas de maresia trazidas pelos barcos correios, lê-se a manchete recente: "${leadHeadline}"${activeMystery ? ` — enquanto sussurros no porto ligam o clima tenso ao enigma: ${activeMystery.title}.` : '.'}`
      });
    } else if (latestRumor) {
      paragraphs.push({
        speaker: 'Narrador',
        emotion: 'Murmúrios do Cais',
        text: `Entre os barris de cerveja da orla, corre o boato sussurrado: "${sanitizeNarrativeOutput(latestRumor.spreadVersion)}"${topFruit ? ` — acompanhado de relatos de luzes anômalas sobre as águas de ${topFruit.name}.` : '.'}`
      });
    }

    const options = [];

    // Opção A: Ação contextual conectada ao motor real (Viagem ativa OU Confronto com NPC vivo OU Reconhecimento)
    if (voyageActive) {
      options.push({
        id: `opt-${sceneNumber}-a`,
        label: `Manter curso firme e avançar 1 dia de travessia rumo a ${liveCtx.voyage.toLocId}`,
        rumo: 'Navegação Real',
        prioridade: `Chegada (${liveCtx.voyage.daysRemaining}d restantes)`,
        risco: 'Consumo de água, rações e incidentes climáticos em alto-mar',
        preco: 'Fadiga de convés e suprimentos diários',
        outcome: `${cap} orienta o leme através da arrebentação rumo a ${liveCtx.voyage.toLocId}, avançando a travessia sob controle real do motor náutico.`,
        engineAction: { type: 'voyage_day' }
      });
    } else if (leadNpc && (directorBeat === 'combate' || activeInjuries.length === 0)) {
      options.push({
        id: `opt-${sceneNumber}-a`,
        label: `Encarar ${leadNpc.name} em confronto direto nas docas de ${loc}`,
        rumo: 'Combate Real',
        prioridade: `Confronto com ${leadNpc.name}`,
        risco: 'Fadiga física, dano real e escalada de reputação local',
        preco: 'Desgaste corporal e atenção da guarnição',
        outcome: `${cap} avança contra ${leadNpc.name} sem recuar, trocando golpes decisivos sob o olhar tenso do cais.`,
        suppliesDelta: -1,
        engineAction: { type: 'combat', defenderId: leadNpc.id, defenderName: leadNpc.name, techniqueId: 'TEC-001' }
      });
    } else {
      options.push({
        id: `opt-${sceneNumber}-a`,
        label: `Avançar com ousadia e investigar o ancoradouro de ${topFac ? topFac.name : 'marujos forasteiros'}`,
        rumo: 'Avanço Tático',
        prioridade: 'Reconhecimento & Pistas',
        risco: 'Atenção redobrada de batedores e sentinelas costeiras',
        preco: 'Tempo da manhã e possíveis moedas com informantes',
        outcome: `${cap} move-se com agilidade pelas docas de ${loc}, mapeando a rota dos marinheiros e confirmando pistas essenciais sobre a enseada.`,
        berriesDelta: -1500,
        suppliesDelta: -2
      });
    }

    // Opção B: Marinharia, reparo sincronizado de casco ou respiro tático (respeita ferimentos/fadiga)
    const needsRespiro = directorBeat === 'respiro' || (liveCtx && liveCtx.combatFatigue >= 35) || activeInjuries.length > 0;
    options.push({
      id: `opt-${sceneNumber}-b`,
      label: needsRespiro
        ? `Dar respiro tático ao grupo, tratar fadiga e reforçar o casco (${state.meta.hull}%)`
        : 'Consolidar provisões, reforçar o cordame e coordenar a vigília do grupo',
      rumo: needsRespiro ? 'Respiro & Reparo' : 'Marinharia & Sobrevivência',
      prioridade: needsRespiro ? 'Recuperar fôlego sem apagar cicatrizes' : 'Preparo sem concessões',
      risco: 'O tempo passa enquanto rivais se movimentam nas outras ilhas',
      preco: 'Consumo racionado de víveres e manutenção física',
      outcome: `A tripulação inspeciona cada detalhe das amarras, reforça a estabilidade do casco (+4%) e recupera fôlego com turnos firmes de sentinela.`,
      hullDelta: 4,
      suppliesDelta: -4,
      engineAction: { type: 'rest_respiro' }
    });

    // Opção C: Investigação conectada ao UVP_MYSTERY_ENGINE (zero spoiler / apenas pista pública)
    if (activeMystery) {
      options.push({
        id: `opt-${sceneNumber}-c`,
        label: `Investigar pistas públicas sobre "${activeMystery.title}" (${activeMystery.cluesFound}/${activeMystery.cluesNeeded})`,
        rumo: 'Investigação & Mistério',
        prioridade: 'Coletar pista real sem atalhos',
        risco: 'Despertar atenção de quem protege o segredo no porto',
        preco: '1.000 B$ em subornos discretos e 2% de suprimentos',
        outcome: `${cap} cruza testemunhos e marcas de carga nas docas, levantando uma nova pista concreta sobre ${activeMystery.title}.`,
        berriesDelta: -1000,
        suppliesDelta: -2,
        engineAction: { type: 'clue', mysteryId: activeMystery.id, title: activeMystery.title }
      });
    } else {
      options.push({
        id: `opt-${sceneNumber}-c`,
        label: `Rastrear os sussurros marítimos sobre as correntes de ${topFruit ? topFruit.name : 'uma enseada oculta'}`,
        rumo: 'Exploração & Lendas',
        prioridade: 'Poder & Segredos Navais',
        risco: 'Correntes violentas e possibilidade de emboscada costeira',
        preco: 'Desgaste de velas e cansaço dos remadores',
        outcome: `O grupo segue os reflexos das águas rumo aos recifes rasos, confrontando a arrebentação para checar a autenticidade dos rumores do porto.`,
        hullDelta: -2,
        suppliesDelta: -3
      });
    }

    // Opção D: Diplomacia / Memória Social conectada a NPC vivo presente (ou aliança portuária)
    if (!voyageActive && altNpc) {
      options.push({
        id: `opt-${sceneNumber}-d`,
        label: `Firmar favor tático e ouvir informações de ${altNpc.name} em ${loc}`,
        rumo: 'Diplomacia & Memória Social',
        prioridade: `Reputação local (${localRep >= 0 ? '+' : ''}${localRep})`,
        risco: 'Compromisso testemunhado que pode gerar cobrança futura',
        preco: 'Palavra empenhada perante testemunhas do cais',
        outcome: `${cap} negocia com franqueza ao lado de ${altNpc.name}, conquistando respeito local e construindo memória social real em ${loc}.`,
        suppliesDelta: -1,
        engineAction: {
          type: 'social',
          kind: 'favor',
          actorId: altNpc.id,
          actorName: altNpc.name,
          locationId: liveCtx ? liveCtx.currentLocId : 'LOC-001'
        }
      });
    } else if (sceneNumber % 2 === 0) {
      options.push({
        id: `opt-${sceneNumber}-d`,
        label: 'Intervir na contenda dos armazéns portuários e conquistar o respeito dos estivadores',
        rumo: 'Aliança & Presença',
        prioridade: 'Conexões no submundo',
        risco: 'Desafiar a autoridade dos contrabandistas locais',
        preco: 'Exposição direta em praça aberta',
        outcome: `${cap} interfere com firmeza na discussão das docas, impondo respeito e ganhando a lealdade de trabalhadores que conhecem todas as saídas secretas da baía.`,
        berriesDelta: 2500,
        suppliesDelta: -1
      });
    }

    // Opção E: tripulação pela narração — convidar quem o capitão já conheceu aqui, ou procurar gente capaz.
    const crewEngine = (typeof window !== 'undefined') ? window.UVP_CREW_ENGINE : null;
    const crewFull = (state.crew || []).length >= 11;
    if (!voyageActive && crewEngine && !crewFull) {
      const met = crewEngine.candidatesHere()[0];
      if (met) {
        const fn = crewEngine.crewClassText(met);
        const cost = Number(met.cost) || 0;
        options.push({
          id: `opt-${sceneNumber}-e`,
          label: `Convidar ${met.name} (${fn}) para o bando`,
          rumo: 'Tripulação',
          prioridade: `Uma nova função a bordo: ${fn}`,
          risco: 'Cada pessoa traz o próprio passado e as próprias dívidas',
          preco: cost > 0 ? `${cost.toLocaleString('pt-BR')} B$ para acertar as pendências dela` : 'A palavra do capitão',
          outcome: `${cap} faz o convite a ${met.name} sem promessas fáceis e espera a resposta.`,
          engineAction: { type: 'recruit', candidateId: met.id, candidateName: met.name }
        });
      } else if (sceneNumber % 3 === 0) {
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

    const autonomousActions = [
      {
        who: sideCrew ? sideCrew.name : cap,
        role: sideCrew ? sideCrew.role : 'Capitão',
        action: `Inspecionou o material de bordo, o estado do casco (${state.meta.hull}%) e os barris de provisões (${state.meta.supplies}%).`,
        cost: 'Vigília sem trégua contra contrabandistas.',
        link: 'Tripulação/Navio'
      },
      {
        who: leadNpc ? leadNpc.name : (topFac ? topFac.name : 'Movimento Marítimo'),
        role: leadNpc ? (leadNpc.faction || 'Agente Vivo') : (topFac ? topFac.culture : 'Mundo Vivo'),
        action: leadNpc
          ? (`Permanece ativo em ${loc}${leadNpc.goal ? ' · objetivo: ' + leadNpc.goal : ''}.`)
          : (topFac ? topFac.lastAction : 'Saveiros pesqueiros e lanchas de ronda manobram na foz da enseada.'),
        cost: 'Preços oscilam no mercado e patrulhas intensificam revistas.',
        link: 'Mundo Vivo'
      }
    ];

    const titlePrefixes = ['O Confronto em', 'Os Segredos de', 'A Névoa Sobre', 'Maré Agitada em', 'Passos Firmes em', 'Entre o Aço e a Salmoura em'];
    const pfx = titlePrefixes[sceneNumber % titlePrefixes.length];
    const derivedTitle = `${pfx} ${loc.split(' ')[0] || 'Docas'}`;

    return {
      id: sceneNumber,
      title: derivedTitle.slice(0, 52),
      chapter: state.meta.chapter || 1,
      arcPoint: (state.arc && state.arc.activePoint) || 1,
      premise: sanitizeNarrativeOutput(outcome),
      paragraphs,
      autonomousActions,
      options,
      readSnapshot: snap,
      directorBeat,
      liveContext: liveCtx ? {
        currentLocId: liveCtx.currentLocId,
        directorBeat,
        liveNpcIds: liveNpcs.map(n => n.id),
        voyageActive,
        injuriesCount: activeInjuries.length,
        localReputation: localRep,
        activeMysteryId: activeMystery ? activeMystery.id : null
      } : null,
      combatState: (state.currentScene && state.currentScene.combatState)
        ? state.currentScene.combatState
        : { active: false, enemy: 'Nenhum', position: 'Livre', cover: 'Nenhuma', bodyCost: 'Nenhum', escapePrice: 'N/A' }
    };
  }

  async function requestAiEnrichment(sceneObj, opts) {
    const target = sceneObj || (typeof state !== 'undefined' && state ? state.currentScene : null);
    if (!target || typeof fetch !== 'function') {
      return { ok: false, code: 'UNAVAILABLE', error: 'Cena ou fetch indisponível neste ambiente.' };
    }
    const liveCtx = buildLiveNarrativeContext(typeof state !== 'undefined' ? state : null);
    if (!liveCtx) return { ok: false, code: 'NO_STATE', error: 'Estado da campanha indisponível.' };

    const payload = {
      captainName: liveCtx.captain.name,
      affinity: liveCtx.captain.affinity,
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
      actionOutcome: sanitizeNarrativeOutput((opts && opts.actionOutcome) || target.premise || ''),
      directorBeat: liveCtx.director ? liveCtx.director.beat : 'exploracao',
      liveNpcNames: liveCtx.liveNpcs.map(n => n.name).slice(0, 4),
      // Quem está na cena, pelo ofício ou jeito de lutar e pela tradição (sem rank nem números).
      npcProfiles: (typeof window !== 'undefined' && window.UVP_NPC_ENGINE)
        ? window.UVP_NPC_ENGINE.narrationProfiles(liveCtx.liveNpcs.map(n => n.id)).slice(0, 4).map(sanitizeNarrativeOutput)
        : [],
      publicHeadlines: liveCtx.headlines.slice(0, 2),
      publicMysteries: liveCtx.publicMysteries.map(m => m.title).slice(0, 2),
      localReputation: liveCtx.reputation.local,
      injuries: liveCtx.injuries.slice(0, 3),
      hull: liveCtx.ship.hull,
      supplies: liveCtx.ship.supplies
    };

    try {
      const resp = await fetch('/api/narrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await resp.json().catch(() => ({ ok: false, error: 'Resposta inválida do servidor.' }));
      if (!resp.ok || !data || !data.ok || !data.narration) {
        return {
          ok: false,
          status: resp.status,
          code: (data && data.code) || 'AI_ERROR',
          error: (data && data.error) || 'Não foi possível enriquecer a prosa via IA.'
        };
      }
      const atmospheric = sanitizeNarrativeOutput(data.narration.atmosphericParagraph || '');
      const capLine = sanitizeNarrativeOutput(data.narration.captainLine || '');
      const hook = sanitizeNarrativeOutput(data.narration.worldHook || '');

      // Aplica SOMENTE prosa literária na cena atual — NUNCA altera berries, HP, mortes, travas ou inventário
      if (Array.isArray(target.paragraphs) && target.paragraphs.length > 0 && atmospheric) {
        target.paragraphs[0] = {
          speaker: 'Narrador',
          emotion: 'Prosa Literária Enriquecida',
          text: atmospheric
        };
      }
      if (Array.isArray(target.paragraphs) && target.paragraphs.length > 1 && capLine) {
        const cleanCap = capLine.replace(/^["“]+|["”]+$/g, '');
        target.paragraphs[1] = {
          speaker: target.paragraphs[1].speaker || liveCtx.captain.name,
          emotion: 'Firme e determinado',
          text: `"${cleanCap}"`
        };
      }
      if (hook && Array.isArray(target.paragraphs)) {
        const idx = target.paragraphs.findIndex(p => p && p.emotion === 'Gancho Vivo');
        const hookObj = { speaker: 'Narrador', emotion: 'Gancho Vivo', text: hook };
        if (idx >= 0) target.paragraphs[idx] = hookObj;
        else target.paragraphs.push(hookObj);
      }
      target._aiEnriched = true;
      return { ok: true, model: data.model || 'gemini-helium', narration: { atmosphericParagraph: atmospheric, captainLine: capLine, worldHook: hook } };
    } catch (err) {
      return { ok: false, code: 'NETWORK_ERROR', error: (err && err.message) ? err.message : 'Falha de rede ao consultar /api/narrate.' };
    }
  }

  window.UVP_NARRATIVE_ENGINE = Object.freeze({
    version: '5.0.0',
    sanitizeLiteraryText,
    sanitizeNarrativeOutput,
    buildLiveNarrativeContext,
    getCaptainMotto,
    generateScene,
    requestAiEnrichment
  });
})();
// === /UVP_NARRATIVE_ENGINE ===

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
    const hours = ['06:00', '09:30', '13:00', '16:30', '19:45', '23:10'];
    state.sceneTimeHour = hours[nextScene % hours.length];

    // 2. APPLY IMMEDIATE COSTS / REWARDS
    if (meta.suppliesDelta) state.meta.supplies = Math.max(5, Math.min(100, state.meta.supplies + meta.suppliesDelta));
    if (meta.berriesDelta) state.meta.berries = Math.max(0, state.meta.berries + meta.berriesDelta);
    if (meta.hullDelta) {
      state.meta.hull = Math.max(10, Math.min(100, state.meta.hull + meta.hullDelta));
      if (typeof window !== 'undefined' && window.UVP_WORLD_SYNC && typeof window.UVP_WORLD_SYNC.syncShipHull === 'function') {
        window.UVP_WORLD_SYNC.syncShipHull('meta');
      }
    }

    // 2B. EXECUÇÃO REAL DE AÇÃO TIPADA DE MOTOR DENTRO DA MESMA TRANSAÇÃO ATÔMICA
    let resolvedOutcome = String(outcome || '');
    let actionCombatState = null;
    if (meta && meta.engineAction && typeof window !== 'undefined') {
      const ea = meta.engineAction;
      if (ea.type === 'combat' && ea.defenderId && window.UVP_COMBAT_RESOLVER && typeof window.UVP_COMBAT_RESOLVER.resolveTurn === 'function') {
        const cRes = window.UVP_COMBAT_RESOLVER.resolveTurn({
          attackerId: 'PLAYER',
          defenderId: ea.defenderId,
          techniqueId: ea.techniqueId || 'TEC-001',
          lethal: Boolean(ea.lethal)
        });
        if (cRes && cRes.ok && cRes.result) {
          const r = cRes.result;
          resolvedOutcome += ` [Combate real: ${r.damage || r.physicalDamageApplied || 0} de impacto em ${ea.defenderName || ea.defenderId}; HP restante ${r.defenderHpAfter}/${r.defenderMaxHp}; fadiga ${r.playerFatigueAfter}%.]`;
          actionCombatState = {
            active: !r.defenderDefeated,
            enemy: ea.defenderName || ea.defenderId,
            position: r.defenderDefeated ? 'Alvo derrotado' : 'Em engajamento direto',
            cover: 'Docas e barricadas',
            bodyCost: `Fadiga ${r.playerFatigueAfter}%${r.newInjury ? ' · Ferimento: ' + r.newInjury : ''}`,
            escapePrice: 'Recuo sob pressão'
          };
        } else if (cRes && cRes.blockedByRule) {
          resolvedOutcome += ` [Ação contida pela regra: ${cRes.msg || cRes.blockedByRule}.]`;
        }
      } else if (ea.type === 'clue' && ea.mysteryId && window.UVP_MYSTERY_ENGINE && typeof window.UVP_MYSTERY_ENGINE.collectClue === 'function') {
        const mRes = window.UVP_MYSTERY_ENGINE.collectClue(
          ea.mysteryId,
          `Pista levantada na Cena ${nextScene} em ${state.meta.location || 'porto'}`,
          'Cena ' + nextScene
        );
        if (mRes && mRes.ok) {
          resolvedOutcome += ` [Mistério atualizado: ${ea.title || ea.mysteryId} — ${mRes.cluesCount || 1} pista(s) registrada(s).]`;
        }
      } else if (ea.type === 'voyage_day' && window.UVP_VOYAGE_ENGINE && typeof window.UVP_VOYAGE_ENGINE.advanceVoyageDay === 'function') {
        const vRes = window.UVP_VOYAGE_ENGINE.advanceVoyageDay();
        if (vRes && vRes.ok) {
          if (state.enginesV6 && state.enginesV6.voyage) state.enginesV6.voyage._lastSceneAdvanced = nextScene;
          if (vRes.msg) resolvedOutcome += ` [${vRes.msg}]`;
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
          resolvedOutcome += ` [Memória Social: reputação local ajustada para ${sRes.localRep >= 0 ? '+' : ''}${sRes.localRep}.]`;
        }
      } else if (ea.type === 'rest_respiro' && window.UVP_COMBAT_RESOLVER && typeof window.UVP_COMBAT_RESOLVER.restPlayer === 'function') {
        window.UVP_COMBAT_RESOLVER.restPlayer();
      } else if (ea.type === 'seek_companion' && window.UVP_PROCEDURAL_ENGINE && typeof window.UVP_PROCEDURAL_ENGINE.generateCrewCandidate === 'function') {
        // Andar pelo cais faz o mundo apresentar alguém capaz; entrar no bando é outra cena.
        const gRes = window.UVP_PROCEDURAL_ENGINE.generateCrewCandidate({ salt: 'cena-' + nextScene });
        if (gRes && gRes.ok && gRes.candidate) {
          const c = gRes.candidate;
          const fn = window.UVP_CREW_ENGINE ? window.UVP_CREW_ENGINE.crewClassText(c) : c.role;
          resolvedOutcome += ` [Encontro: ${c.name}, ${fn}, ${c.age} anos — ${c.bgHook || c.loreSummary || 'procura um rumo'}.]`;
        } else if (gRes && gRes.reason) {
          resolvedOutcome += ` [${gRes.reason}]`;
        }
      } else if (ea.type === 'recruit' && ea.candidateId && window.UVP_CREW_ENGINE && typeof window.UVP_CREW_ENGINE.recruitCandidate === 'function') {
        const rRes = window.UVP_CREW_ENGINE.recruitCandidate(ea.candidateId, { source: 'Cena ' + nextScene });
        resolvedOutcome += rRes && rRes.ok
          ? ` [${rRes.member.name} aceita e entra no bando como ${rRes.crewClass}.]`
          : ` [${ea.candidateName || 'A pessoa'} não entra no bando agora: ${(rRes && rRes.msg) || 'algo impediu'}.]`;
      }
    }

    // Weather & sea shift naturally
    const weathers = ['Brisa salgada, névoa baixa', 'Céu aberto e vento firme', 'Nuvens pesadas no horizonte', 'Chuva fina e maresia'];
    const seas = ['Mar calmo', 'Maré enchendo', 'Ondulação moderada', 'Correnteza lateral'];
    state.meta.weather = weathers[nextScene % weathers.length];
    if (state.survivalState) {
      state.survivalState.weather = state.meta.weather;
      state.survivalState.water = Math.max(0, (state.survivalState.water || 85) - 3);
      state.survivalState.rations = Math.max(0, (state.survivalState.rations || 80) - 3);
    }
    advanceCrewStaminaAndFreeWill();
    if (state.crewMorale) {
      state.crewMorale.fatigue = Math.min(100, (state.crewMorale.fatigue || 15) + 3);
      state.crewMorale.mutinyRisk = (state.crewMorale.morale < 30 || state.crewMorale.loyalty < 30) ? 'Crítico' : (state.crewMorale.morale < 50 || state.crewMorale.fatigue > 75) ? 'Alto' : (state.crewMorale.morale < 70 || state.crewMorale.fatigue > 45) ? 'Moderado' : 'Baixo';
    }
    state.meta.sea = seas[(nextScene + state.worldDay) % seas.length];

    // Update reputation slightly in current sea
    const reg = state.regionReputations.find(r => r.region === state.meta.startingSea);
    if (reg) {
      reg.score += 1;
      reg.stance = reg.score >= 5 ? 'Observado' : reg.score >= 2 ? 'Comentado' : 'Desconhecido';
    }

    // Crew life / routine evolves automatically
    const cap = state.meta.captainName || 'Capitão';
    const sideCrew = state.crew.length > 1 ? state.crew[(nextScene % (state.crew.length - 1)) + 1] : null;
    if (sideCrew) {
      state.crewLife.unshift({ stage: 'combinado', detail: `Cena ${nextScene}: ${sideCrew.name} (${sideCrew.role}) reagiu à decisão com iniciativa própria.` });
      if (state.crewLife.length > 20) state.crewLife.length = 20;
    } else {
      state.crewRoutines.unshift({ day: state.worldDay, text: `Cena ${nextScene}: ${cap} revisou o navio e manteve vigília sozinho.` });
      if (state.crewRoutines.length > 20) state.crewRoutines.length = 20;
    }

    // Record decision in Diary & full-read audit in Ledger
    state.journal.unshift({ scene: nextScene, decision: label, consequence: resolvedOutcome });
    addLedger('LEITURA', `Narrador leu todas as abas antes da Cena ${nextScene} (${snap.crewCount} trip., ${snap.factionsCount} facções, ${snap.fruitsCount} frutas, ${snap.rumorsCount} boatos, ${snap.storyCardsCount} cards, ${snap.locksActive} travas).`);
    addLedger('CENA', `Cena ${nextScene}: "${label}" — todas as abas sincronizadas.`);

    // Wear on ship parts during active navigation
    if (state.shipParts) {
      state.shipParts.casco = state.meta.hull;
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
        snap
      });
      if (actionCombatState && state.currentScene) {
        state.currentScene.combatState = actionCombatState;
      }
    } else {
      const paragraphs = [
        { speaker: 'Narrador', emotion: 'calma', text: `${state.meta.weather} sobre as águas de ${state.meta.location}. ${resolvedOutcome} O mar segue em movimento no Dia ${state.worldDay}.` },
        { speaker: cap, emotion: 'firme', text: `"O vento sopra a nosso favor. Mantenham os olhos bem abertos e as mãos firmes no leme!"` }
      ];
      if (sideCrew) {
        paragraphs.push({ speaker: sideCrew.name, emotion: 'alerta', text: `"Vigília conferida, Capitão. Estamos prontos para o próximo passo."` });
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
        autonomousActions: [
          { who: sideCrew ? sideCrew.name : cap, role: sideCrew ? sideCrew.role : 'Capitão', action: 'Inspecionou o convés e conferiu os mantimentos.', cost: 'Vigília contínua.' }
        ],
        options,
        readSnapshot: snap,
        combatState: actionCombatState || ((state.currentScene && state.currentScene.combatState) ? state.currentScene.combatState : { active: false, enemy: 'Nenhum', position: 'Livre', cover: 'Nenhuma', bodyCost: 'Nenhum', escapePrice: 'N/A' })
      };
    }

    // Gravar cena completa + escolhas disponíveis + escolha feita na aba Cenas do Códex
    if (!Array.isArray(state.sceneArchive)) state.sceneArchive = [];
    const prevSceneObj = state.currentScene || {};
    state.sceneArchive.unshift({
      id: `CENA-${String(nextScene).padStart(3, '0')}`,
      sceneNumber: nextScene,
      day: state.worldDay || 1,
      location: state.meta.location || 'East Blue',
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
      if (window.UVP_MEGA_UPGRADE) {
        if (typeof window.UVP_MEGA_UPGRADE.ensureMegaState === 'function') window.UVP_MEGA_UPGRADE.ensureMegaState();
        if (state.currentScene) {
          state.currentScene._megaEnriched = false;
          state.currentScene._megaEnrichedV2 = false;
          if (typeof window.UVP_MEGA_UPGRADE.enrichCurrentScene === 'function') window.UVP_MEGA_UPGRADE.enrichCurrentScene();
          if (window.UVP_MEGA_UPGRADE_V2 && typeof window.UVP_MEGA_UPGRADE_V2.enrichSceneDeepV2 === 'function') {
            window.UVP_MEGA_UPGRADE_V2.enrichSceneDeepV2();
          }
        }
      }
      // Passo do mundo V3 da cena: roda como ouvinte de SCENE_ADVANCED no UVP_EVENT_BUS (módulo 09).
      if (window.UVP_NARRATOR_V3 && state.currentScene) {
        state.currentScene._v3Enriched = false;
        if (typeof window.UVP_NARRATOR_V3.enrichSceneV3 === 'function') window.UVP_NARRATOR_V3.enrichSceneV3();
      }
      if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.revealByContext === 'function') {
        window.UVP_LORE_ATLAS.revealByContext({ discoverEra: (nextScene % 5 === 0), advanceMystery: true, source: 'Cena ' + nextScene });
        if (state.currentScene && !state.currentScene._loreEcoAdded && state.currentIsland && typeof window.UVP_LORE_ATLAS.getIslandLore === 'function') {
          const il = window.UVP_LORE_ATLAS.getIslandLore(state.currentIsland);
          if (il && il.localBeast && typeof window.UVP_LORE_ATLAS.getPublicView === 'function') {
            const bpv = window.UVP_LORE_ATLAS.getPublicView(il.localBeast);
            state.currentScene.paragraphs.push({
              speaker: 'Narrador',
              emotion: 'Lore do Único Oceano',
              text: `Eco histórico de ${il.name} (${il.foundingEra}): comenta-se sobre ${bpv.title} nestas águas — ${bpv.summary}`
            });
            state.currentScene._loreEcoAdded = true;
          }
        }
      }
      if (window.UVP_EXPANSAO_COLOSSAL) {
        const sea = (state.currentIsland && state.currentIsland.sea) || 'East Blue';
        window.UVP_EXPANSAO_COLOSSAL.revealByWorldContext('Cena ' + nextScene, sea);
        if (state.currentScene && !state.currentScene._expansaoEcoAdded && Array.isArray(state.currentScene.paragraphs)) {
          state.currentScene.paragraphs.push({
            speaker: 'Narrador',
            emotion: 'Era Única · tempo contínuo',
            text: window.UVP_EXPANSAO_COLOSSAL.buildNarratorContextNote()
          });
          state.currentScene._expansaoEcoAdded = true;
        }
      }
      if (window.UVP_CAUSALITY_ENGINE && typeof window.UVP_CAUSALITY_ENGINE.recordCause === 'function') {
        window.UVP_CAUSALITY_ENGINE.recordCause({
          type: 'SCENE_ADVANCED',
          label: `Cena ${nextScene}: ${String(label || '').slice(0, 64)}`,
          worldDay: state.worldDay || 1,
          entities: [state.meta.location || 'East Blue'],
          engines: ['UVP_NARRATOR', 'UVP_SYSTEMIC_ENGINES', 'UVP_ENGINES_V6', 'UVP_WORLD_SYNC']
        });
      }
    }

    pulseLivingWorld('cena ' + nextScene);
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
