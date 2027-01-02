// === UVP MODULE 08: RENDERIZADORES DE INTERFACE & PRESERVAÇÃO DE FOCO/DOM ===

/** Redesenha a tela e deixa o foco (e o cursor do texto) onde estava. */
function preserveFocusRefresh(fn) {
  if (typeof document === 'undefined') return fn();
  const restore = rememberFocus(document.activeElement);
  const res = fn();
  restore();
  return res;
}

/**
 * Cada clique, letra ou escolha pode redesenhar a tela inteira, e o elemento usado some com o foco.
 * Um guarda só, no documento, devolve o foco ao elemento equivalente em qualquer aba.
 */
function bindFocusKeeper() {
  ['click', 'input', 'change'].forEach((type) => {
    let restore = null;
    let used = null;
    document.addEventListener(type, () => { used = document.activeElement; restore = rememberFocus(used); }, true);
    window.addEventListener(type, () => {
      const lost = used && !used.isConnected && (!document.activeElement || document.activeElement === document.body);
      if (lost && restore) restore();
      restore = null;
      used = null;
    });
  });
}

function updateHeader() {
  document.getElementById('hdr-crew').textContent = state.meta.crewName || ((state.crew || []).length ? 'Bando sem nome' : 'Sem tripulação');
  document.getElementById('hdr-chapter').textContent = state.started ? `Cap. ${state.meta.chapter} · Cena ${state.meta.sceneNumber}` : 'Campanha do 0 · Cena 0';
  document.getElementById('hdr-day').textContent = state.worldDay;
  if (typeof window !== 'undefined') {
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.applyVisualAtmosphere === 'function') window.UVP_MEGA_UPGRADE.applyVisualAtmosphere();
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere === 'function') window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
  }
}

// =========================================================================
// TAB RENDERERS
// =========================================================================

/** Rascunho da criação de personagem (só tela; vira estado do jogo ao começar a campanha). */
function newCreationDraft() {
  const r = (typeof CREATION_RULES !== 'undefined') ? CREATION_RULES : { ageDefault: 18, paceDefault: 'lento' };
  return { name: '', age: r.ageDefault, description: '', race: RACES[0].id, classId: '', subclass: '', mode: 'fruta_e_afinidade', affinityId: '', path: '', fruit: '', pace: r.paceDefault, crewDeath: false, draw: null, pathDraw: null };
}
let uvpCreationDraft = newCreationDraft();

/** O que um caminho da criação ensina: as primeiras técnicas e, no escolhido, a primeira lição. Vazio até o pacote da cultura chegar. */
function pathTeachesHtml(pathId, picked) {
  const list = pathCultureTechniques(powerPathById(pathId));
  if (!list.length) return '';
  const first = list.slice(0, 4);
  const more = list.length - first.length;
  return `<strong>Ensina:</strong> ${esc(first.map(t => t.name).join(', '))}${more ? ` e mais ${more}` : ''}.${picked ? `<span class="block text-sky-200"><strong>Primeira lição:</strong> ${esc(list[0].name)}. ${esc(list[0].note)}</span>` : ''}`;
}

/** Baixa as técnicas da cultura que a criação está mostrando e completa os cartões dos caminhos, sem redesenhar a tela. */
function showPathTechniques() {
  UVP_PACOTES.pedir(cultureTechniquePack(uvpCreationDraft.affinityId)).then(ok => {
    if (ok) document.querySelectorAll('[data-path-teaches]').forEach(el => { el.innerHTML = pathTeachesHtml(el.dataset.pathTeaches, el.dataset.pathTeaches === uvpCreationDraft.path); });
  });
}

/**
 * Cartão do arco 1 na aba Jogar: os marcos (resultado fixo), quem é o antagonista, como está a
 * relação com o bando rival, a hora e a maré. Só leitura (UVP_ARC1.status).
 */
function renderArc1Card() {
  const A = (typeof window !== 'undefined') ? window.UVP_ARC1 : null;
  const st = A ? A.status() : null;
  if (!st) return '';
  const tideLabel = { cheia: 'Maré cheia', vazante: 'Maré vazando', baixa: 'Maré baixa', enchente: 'Maré enchendo' }[st.tide.state] || 'Maré';
  const nextFull = st.tide.full ? 'boa para zarpar' : ('cheia no dia ' + st.tide.nextFull.day + ' às ' + (window.UVP_CLOCK ? window.UVP_CLOCK.formatMinute(st.tide.nextFull.minute) : ''));
  const rivalLabel = st.rival ? ({ rival: 'bando rival', aliada: 'bando aliado', inimiga: 'inimigo declarado' }[st.rival.estado] || 'bando rival') : '';
  const done = st.milestones.filter(m => m.done).length;
  return `
    <div id="uvp-arc1-card" class="card p-3 space-y-2 text-xs border-emerald-500/30">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="font-display text-xs font-bold uppercase tracking-wider text-emerald-200">${st.status === 'concluido' ? 'Arco 1 concluído' : 'Arco 1 · o começo'} <span class="text-slate-400 font-normal normal-case">(${done}/${st.milestones.length})</span></span>
        <span class="pill bg-sky-500/15 text-sky-200 border-sky-400/35">Dia ${esc(String(st.day))} · ${esc(st.hour)} · ${esc(tideLabel)}, ${esc(nextFull)}</span>
      </div>
      <ul class="grid sm:grid-cols-2 gap-x-4 gap-y-1">
        ${st.milestones.map(m => `<li class="${m.done ? 'text-emerald-200' : 'text-slate-400'}">${m.done ? '✓' : '○'} ${esc(m.label)}${m.done && m.text ? ` <span class="text-slate-500">· ${esc(m.text)}</span>` : ''}</li>`).join('')}
      </ul>
      <div class="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-800/80 pt-1.5 text-[11px]">
        ${st.antagonist ? `<span><strong class="text-rose-300">Quem manda no cais:</strong> ${esc(st.antagonist.name)}${st.antagonist.beaten ? ` (${esc(st.antagonist.howLabel)})` : ''}</span>` : '<span class="text-slate-500">Ninguém mostrou a cara ainda no cais.</span>'}
        ${st.rival && st.rival.met ? `<span><strong class="text-amber-300">${esc(st.rival.name)}:</strong> ${esc(rivalLabel)}</span>` : '<span class="text-slate-500">O bando rival ainda não apareceu.</span>'}
      </div>
    </div>`;
}

/**
 * Cartão dos arcos 2 a 5 na aba Jogar: a pergunta do arco, o rumo, o serviço em aberto, quem está
 * preso e, depois da catástrofe, os marcos, a alcunha e os cartazes. A fama do bando sai do que ele fez. Só leitura (UVP_ARCS.status).
 */
function renderArcsCard() {
  const A = (typeof window !== 'undefined') ? window.UVP_ARCS : null;
  const st = A ? A.status() : null;
  if (!st || !st.current) return '';
  const num = { arc2: '2', arc3: '3', arc4: '4', arc5: '5' }[st.current] || '';
  const ended = st.arcs.some(a => a.id === 'arc5' && a.status === 'concluido');
  const alarm = st.phase === 'crise' || st.phase === 'fuga';
  const phaseLabel = st.far && st.phase === 'crise' ? 'O jornal culpa o bando' : { chegada: 'Algo está calmo demais', escalada: 'Sinais estranhos', crise: 'A ilha está caindo', fuga: 'O bando é caçado', eco: 'O jornal ainda não parou' }[st.phase] || '';
  const contractLabel = { oferecido: 'proposta na mesa', aceito: 'a caminho', entregue: 'entregue', recusado: 'recusado', ignorado: 'ficou sem resposta' };
  const done = st.milestones.filter(m => m.done).length;
  const facts = [`<span><strong class="text-amber-300">Fama do bando:</strong> ${esc(st.path.label)}</span>`];
  if (st.contract) facts.push(`<span><strong class="text-amber-300">Serviço:</strong> ${esc(st.contract.title)} (${esc(contractLabel[st.contract.status] || st.contract.status)}${st.contract.status === 'aceito' ? ', entrega em ' + esc(st.contract.toName) : ''})</span>`);
  if (st.captured && st.captured.status === 'preso') facts.push(`<span><strong class="text-rose-300">Preso:</strong> ${esc(st.captured.name)}, em ${esc(st.captured.place)}</span>`);
  if (st.short) facts.push('<span><strong class="text-amber-300">Bando:</strong> com menos de três a bordo, ninguém no Governo perde o sono</span>');
  if (st.truth.done) facts.push('<span><strong class="text-emerald-300">A verdade:</strong> provada pelo bando</span>');
  else if (st.truth.mysteryId && !alarm) facts.push(`<span><strong class="text-sky-300">A verdade:</strong> ${esc(String(st.truth.clues))} de ${esc(String(st.truth.needed))} pistas</span>`);
  return `
    <div id="uvp-arcs-card" class="card p-3 space-y-2 text-xs ${alarm ? 'border-rose-500/50' : 'border-emerald-500/30'}">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="font-display text-xs font-bold uppercase tracking-wider ${alarm ? 'text-rose-200' : 'text-emerald-200'}">Arco ${num} · ${esc(st.name)}${ended ? ' <span class="text-slate-300 font-normal normal-case">(concluído)</span>' : ''}</span>
        ${phaseLabel ? `<span class="pill ${alarm ? 'bg-rose-500/20 text-rose-100 border-rose-400/45' : 'bg-amber-500/15 text-amber-200 border-amber-400/35'}">${alarm ? '⚠ ' : ''}${esc(phaseLabel)}</span>` : ''}
      </div>
      ${st.question ? `<p class="text-slate-200 italic">${esc(st.question)}</p>` : ''}
      ${st.objective && !ended ? `<p class="text-slate-300"><strong class="text-slate-100">Rumo:</strong> ${esc(st.objective)}</p>` : ''}
      ${st.nickname ? `<p class="text-sm font-display text-amber-200 break-words">“${esc(st.nickname)}”</p>` : ''}
      ${st.supernovas.length ? `<ul class="grid sm:grid-cols-3 gap-1.5">${st.supernovas.map(s => `<li class="p-1.5 rounded bg-slate-950/75 border border-slate-800/80"><strong class="text-amber-100">${esc(s.name)}</strong><div class="text-[11px] text-slate-300">${esc(s.role)}</div><div class="text-amber-300 tabular-nums">${fmtBerries(s.bounty)}</div></li>`).join('')}</ul>` : ''}
      ${st.milestones.length ? `<details ${alarm ? 'open' : ''}><summary class="cursor-pointer text-slate-300">Marcos do arco (${done}/${st.milestones.length})</summary><ul class="grid sm:grid-cols-2 gap-x-4 gap-y-1 pt-1">${st.milestones.map(m => `<li class="${m.done ? 'text-emerald-200' : 'text-slate-400'}">${m.done ? '✓' : '○'} ${esc(m.label)}${m.done && m.text ? ` <span class="text-slate-400">· ${esc(m.text)}</span>` : ''}</li>`).join('')}</ul></details>` : ''}
      ${facts.length ? `<div class="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-800/80 pt-1.5 text-[11px] text-slate-200">${facts.join('')}</div>` : ''}
    </div>`;
}

/** Um bando da Pior Geração: navio, mar, lema e os nomes com cartaz. */
function worstGenerationCrewHtml(sc, mine) {
  return `
    <div class="dossier-card p-3 space-y-1.5 ${mine ? 'border-amber-400/60 md:col-span-2' : ''}">
      ${illustrationThumb('bandeira', { id: sc.id, name: sc.name, look: sc.motto })}
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <strong class="text-amber-100 text-sm">${esc(sc.name)}</strong>${mine ? ' <span class="pill !py-0 !px-1.5 !text-[10px] bg-amber-500/20 text-amber-100">seu bando</span>' : ''}
          <div class="text-[11px] text-slate-300">${esc(sc.sea)} · Navio: ${esc(sc.ship)} · ${sc.hasFruit ? 'Possui Fruta do Diabo' : 'Sem Fruta do Diabo'}</div>
        </div>
        <span class="pill !py-0 !px-1.5 !text-[10px] bg-violet-500/20 text-violet-200 tabular-nums shrink-0">${sc.supernovas.length} ${sc.supernovas.length === 1 ? 'nome' : 'nomes'}${mine ? '' : ' · ' + sc.progressPct + '%'}</span>
      </div>
      ${mine ? '' : `<div class="h-1.5 rounded-full bg-slate-950 overflow-hidden"><div class="h-full bg-gradient-to-r from-violet-400 to-amber-400" style="width:${sc.progressPct}%"></div></div>`}
      <p class="text-[11px] text-slate-300 leading-snug"><em>"${esc(sc.motto)}"</em> ${esc(sc.background)}</p>
      <div class="space-y-1 pt-1">
        ${sc.supernovas.map(sn => `<div class="p-1.5 rounded bg-slate-950/75 border border-slate-800/80 flex justify-between gap-2 text-[11px]"><span><strong class="text-emerald-200">${esc(sn.name)}</strong> (${sn.age}a) · ${esc(sn.role)}${sn.style && sn.style !== sn.role ? ' · ' + esc(sn.style) : ''}</span><span class="text-amber-300 shrink-0 tabular-nums">${fmtBerries(sn.bounty)}</span></div>`).join('')}
      </div>
    </div>`;
}

/** A Pior Geração: o bando do capitão (quando entra), os bandos jovens e os nomes já famosos no mundo. */
/** Nomes de elementos em minúscula, para o meio da frase: "água e vento". */
function elementNames(ids) {
  const names = ids.map(id => ELEMENT_TABLE[id].label.toLowerCase());
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' e ' + names[names.length - 1] : names[0] || 'nenhum';
}

/** A tabela de elementos: contra cada um, o que fere mais e o que fere menos. Mesma tabela na luta e em Quem afeta quem. */
function elementTableHtml() {
  const rows = window.UVP_POWER_ENGINE.describeInteractionRules().elements;
  return `<table class="w-full text-left text-xs text-slate-300">
      <caption class="text-left pb-1">Fere mais: ×${fmtDecimal(ELEMENT_RULES.strong)}. Fere menos: ×${fmtDecimal(ELEMENT_RULES.weak)}. Nenhum elemento zera o outro.</caption>
      <thead><tr class="text-slate-200"><th scope="col">Contra</th><th scope="col">Fere mais</th><th scope="col">Fere menos</th></tr></thead>
      <tbody>${rows.map(e => `<tr class="border-t border-slate-800"><th scope="row" class="text-slate-100">${esc(e.label)}</th><td>${esc(elementNames(e.weakTo))}</td><td>${esc(elementNames(e.resists))}</td></tr>`).join('')}</tbody>
    </table>`;
}

/** Primeira letra em maiúscula, para começar uma linha. */
function upFirst(text) { return text.charAt(0).toUpperCase() + text.slice(1); }

/** 1.25 → "1,25". */
function fmtDecimal(n) { return String(n).replace('.', ','); }

/**
 * Quem afeta quem, na ficha de poderes, no códex e no registro: a mesma regra que o combate aplica
 * (UVP_POWER_ENGINE.describeInteractionRules). Só texto; os valores ficam no motor.
 */
function interactionRulesHtml() {
  const rules = window.UVP_POWER_ENGINE.describeInteractionRules();
  const card = (title, lines) => `
    <div class="dossier-card p-3 space-y-1">
      <strong class="text-amber-200">${esc(title)}</strong>
      ${lines.map(l => `<div class="text-[11px] text-slate-300">${l[0] ? `<strong class="text-slate-200">${esc(l[0])}:</strong> ` : ''}${esc(l[1])}</div>`).join('')}
    </div>`;
  return `
    <div class="regras-de-interacao space-y-3 text-xs">
      <div>
        <h3 class="font-display text-base font-bold text-slate-100">Quem afeta quem</h3>
        <p class="text-[11px] text-slate-400">${esc(rules.principle)}</p>
      </div>
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-2">
        ${rules.rows.map(r => card(r.system, [['Natureza', r.nature], ['Não toca', r.doesNotAffect], ['Fraqueza', r.weakness]])).join('')}
      </div>
      <details class="dossier-card p-3">
        <summary class="cursor-pointer text-slate-200">Elementos: o que fere mais e o que fere menos</summary>
        <div class="pt-2">${elementTableHtml()}</div>
      </details>
      <details class="dossier-card p-3">
        <summary class="cursor-pointer text-slate-200">Corpos especiais e o que corta cada poder</summary>
        <div class="grid md:grid-cols-2 gap-2 pt-2">
          ${Object.keys(rules.bodies).map(k => card(rules.bodies[k].label, [['', rules.bodies[k].note]])).join('')}
          ${Object.keys(rules.nullifiers).map(k => card(rules.nullifiers[k].label, [['', rules.nullifiers[k].note]])).join('')}
        </div>
      </details>
    </div>`;
}

function renderWorstGenerationCard() {
  const wg = window.UVP_ARCS.worstGeneration();
  const total = wg.crews.length + (wg.player ? 1 : 0);
  return `
    <div id="uvp-worst-generation" class="card p-4 space-y-3 border-amber-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <h3 class="font-display text-base font-bold text-amber-200">A Pior Geração</h3>
          <p class="text-[11px] text-slate-300">${wg.player ? 'O Governo pôs o seu bando nesta lista.' : 'Ninguém começa aqui. Um bando entra pelo que faz contra o Governo Mundial.'}</p>
        </div>
        <span class="pill bg-amber-500/20 text-amber-200">${total} tripulações</span>
      </div>
      ${wg.canon.length ? `<p class="text-[11px] text-slate-300"><strong class="text-slate-100">Também na lista:</strong> ${wg.canon.map(n => esc(n.name)).join(', ')}</p>` : ''}
      <div class="grid md:grid-cols-2 gap-2.5 text-xs max-h-[420px] overflow-y-auto scroll-thin pr-1" tabindex="0" role="region" aria-label="A Pior Geração">
        ${wg.player ? worstGenerationCrewHtml(wg.player, true) : ''}
        ${wg.crews.map(sc => worstGenerationCrewHtml(sc, false)).join('')}
      </div>
    </div>`;
}

/** Leva a tela para o começo da cena aberta, logo abaixo do cabeçalho fixo. */
function scrollToCurrentScene() {
  const narr = document.getElementById('cena-narracao');
  const dec = document.getElementById('cena-decisao');
  if (narr) narr.scrollTop = 0;
  if (dec) dec.scrollTop = 0;
  const scene = document.getElementById('cena-atual');
  if (!scene || typeof scene.scrollIntoView !== 'function') return;
  const header = document.querySelector('.app-header');
  // Do cabeçalho, conta só o que fica grudado: no celular a linha da marca sai com a rolagem (top negativo)
  // e na tela deitada ele não gruda.
  const style = header ? getComputedStyle(header) : null;
  const stuck = style && style.position === 'sticky' ? header.offsetHeight + (parseFloat(style.top) || 0) : 0;
  scene.style.scrollMarginTop = stuck + 8 + 'px';
  // Uma rolagem suave ainda em curso (Tab até a escolha, por exemplo) seguiria por cima desta e largaria a tela
  // no meio da cena nova. Ir a outro ponto primeiro encerra a rolagem antiga mesmo se a cena já está no lugar.
  if (typeof window.scrollTo === 'function') window.scrollTo({ top: window.scrollY > 0 ? 0 : 1, behavior: 'instant' });
  scene.scrollIntoView({ block: 'start', behavior: 'instant' });
}

/** Joga a escolha do capitão e, se a história andou, mostra a cena nova desde o começo. */
function playAndShowScene(label, outcome, meta) {
  const before = state.meta.sceneNumber;
  advanceScene(label, outcome, meta);
  if (state.meta.sceneNumber === before) return;
  scrollToCurrentScene();
  // O botão da escolha sumiu com a cena velha: o foco segue para o título da nova.
  const title = document.getElementById('cena-titulo');
  if (title) title.focus({ preventScroll: true });
}

/** O que está aberto na Aventura (luta, cela) vem antes de qualquer viagem pedida no mapa. */
function sceneHoldsCaptain() {
  if (!state.currentScene || !state.currentScene.closeUp) return false;
  showToast('Resolva primeiro o que está acontecendo na Aventura.', 'err');
  return true;
}
/**
 * Zarpar pelo mapa é uma cena como as outras: a do porto fecha, e a do mar abre na Aventura.
 * @param {string} toCode @param {string} [route]
 */
function sailByScene(toCode, route) {
  if (sceneHoldsCaptain()) return;
  const E = window.UVP_VOYAGE_ENGINE;
  const plan = E.planVoyage(null, toCode, { route });
  const no = E.getState().active ? 'O bando já está no mar.' : !plan.ok ? plan.msg : plan.block ? plan.block.msg : '';
  if (no) return showToast(no, 'err');
  playAndShowScene(`Zarpar para ${plan.toName}`, '', { engineAction: { type: 'set_sail', toCode: plan.toCode, route } });
  jumpToTab('jogar');
}
/** O que se faz andando pela ilha vira cena da Aventura: gasta horas e o mundo anda junto. */
function walkByScene(label, outcome, engineAction) {
  if (sceneHoldsCaptain()) return;
  playAndShowScene(label, outcome, { engineAction });
  jumpToTab('jogar');
}
/** Um dia de mar pedido no mapa: a mesma escolha da Aventura, sem sair da carta. @returns {boolean} o dia passou */
function seaDayByScene() {
  if (sceneHoldsCaptain()) return false;
  const before = state.worldDay;
  const o = state.currentScene.options.find(x => x.engineAction && x.engineAction.type === 'voyage_day');
  advanceScene(o ? o.label : 'Seguir viagem', o ? o.outcome : '', o || { engineAction: { type: 'voyage_day' } });
  showToast((state.currentScene.mechanicalNotes || [])[0] || `Dia ${state.worldDay} no mar.`, 'ok');
  return state.worldDay !== before;
}

/** Escolhas à vista de uma vez; o resto abre em "Mais escolhas". Na luta quem decide é a própria escolha (fold). */
const OPTIONS_AT_ONCE = 5;

/** O servidor do jogo tem o narrador por IA? Sem resposta, o botão de reescrever não aparece. */
let aiNarratorOnline = false;
/** @returns {Promise<boolean>} */
async function checkAiNarrator() {
  try {
    const r = await fetch('/api/narrate/status');
    const data = r.ok ? await r.json() : null;
    aiNarratorOnline = Boolean(data && data.ok && data.available);
  } catch (e) { aiNarratorOnline = false; }
  const btn = document.getElementById('btn-ai-enrich-scene');
  if (btn) btn.hidden = !aiNarratorOnline;
  return aiNarratorOnline;
}

/**
 * O que pesa na luta além da vida: fôlego e guarda, objetivo, lugar e tempo, leitura do inimigo e a ordem das vezes.
 * Placar de save antigo não tem estes campos e fica só com a vida.
 */
function fightDetailsHtml(f) {
  const ground = BATTLE_GROUNDS[f.ground];
  if (!ground) return '';
  const low = f.breath < COMBAT_ROUND.breath.shortAt;
  const cracked = f.captainOpen || f.guard <= COMBAT_ROUND.guard.onCaptain.golpe;
  const chip = (label, value, bad) => `<li>${label} <strong class="${bad ? 'text-rose-200' : 'text-emerald-200'}">${value}</strong></li>`;
  const live = f.active ? `<ul id="cena-luta-corpo" aria-label="Fôlego e guarda do capitão" class="uvp-arena-chips">${chip('Fôlego', `${Number(f.breath)}%`, low)}${chip('Guarda', f.captainOpen ? 'aberta' : `${Number(f.guard)}%`, cracked)}</ul>` : '';
  const g = f.goal;
  const goal = g ? `<p id="cena-luta-objetivo" class="text-xs text-amber-200"><strong>Objetivo:</strong> ${esc(g.title)}${f.active ? ` (${Number(g.step)} de ${Number(g.need)})${g.left ? `. <span class="text-slate-300">${g.left === 1 ? 'Falta 1 rodada' : `Faltam ${Number(g.left)} rodadas`}; o risco é ${esc(g.lose)}.</span>` : ''}` : g.done ? ': cumprido' : ''}</p>` : '';
  const sight = f.sight || {};
  const seen = f.active ? [`Ânimo de ${f.enemy}: ${sight.mood || 'firme'}`,
    sight.helped ? 'com reforço ao lado' : sight.call ? `reforço em ${sight.call === 1 ? '1 rodada' : sight.call + ' rodadas'}` : '',
    sight.next ? 'na próxima rodada, ' + FOE_TURN_TEXT[sight.next] : '', sight.weak ? `${sight.weak} (${sight.gain})` : ''].filter(Boolean).join('; ') + '.' : '';
  // O elemento só aparece depois de observar; o que o lugar faz com cada um, qualquer um vê.
  const el = f.active ? sight.element : null;
  const foeElement = !el ? '' : !el.id ? `<p id="cena-luta-elemento" class="text-xs text-slate-300">Elemento de ${esc(f.enemy)}: <strong class="text-slate-100">nenhum</strong>.</p>` : `<details id="cena-luta-elemento" class="uvp-fold text-xs"><summary><span class="text-slate-300">Elemento de ${esc(f.enemy)}: <strong class="text-slate-100">${esc(elementNames([el.id]))}</strong>. Fere mais: <strong class="text-emerald-200">${esc(elementNames(el.weakTo))}</strong>. Fere menos: <strong class="text-rose-200">${esc(elementNames(el.resists))}</strong>.${el.onMe > 1 ? ' No capitão, dói mais.' : el.onMe < 1 ? ' No capitão, dói menos.' : ''}</span></summary><div class="pt-1">${elementTableHtml()}</div></details>`;
  const here = sight.here || {};
  const up = Object.keys(here).filter(id => here[id] > 1), down = Object.keys(here).filter(id => here[id] < 1);
  const hereText = [up.length ? 'mais força para ' + elementNames(up) : '', down.length ? 'menos força para ' + elementNames(down) : ''].filter(Boolean).join('; ');
  const skies = (f.skies || []).map(id => BATTLE_SKIES[id]).filter(Boolean);
  const place = `<details class="uvp-fold text-xs"><summary><span id="cena-luta-lugar" class="text-slate-300">Lugar: <strong class="text-slate-100">${esc([ground.label].concat(skies.map(x => x.label.toLowerCase())).join(', '))}</strong></span></summary><ul class="space-y-0.5 pt-1 text-slate-300">${[ground].concat(skies).map(x => `<li><strong class="text-slate-100">${esc(x.label)}.</strong> ${esc(x.hint.charAt(0).toUpperCase() + x.hint.slice(1))}.</li>`).join('')}${hereText ? `<li id="cena-luta-lugar-elementos"><strong class="text-slate-100">Elementos aqui.</strong> ${esc(upFirst(hereText))}.</li>` : ''}</ul></details>`;
  const many = Array.isArray(f.order) && f.order.length > 6;
  const order = Array.isArray(f.order) && f.order.length ? `${many ? '<details class="uvp-fold text-xs"><summary><span class="text-slate-300">Ordem desta rodada, pela velocidade</span></summary>' : '<div class="text-xs text-slate-300">Ordem desta rodada, pela velocidade:'}<ol id="cena-luta-ordem" class="flex flex-wrap gap-1.5">${f.order.map((t, i) => `<li class="${t.acted ? 'text-slate-200' : 'text-slate-400'}">${i + 1}. ${esc(t.who)} <strong class="tabular-nums">${t.first ? 'na frente' : Number(t.speed)}</strong>${t.acted ? '' : ' (não agiu)'}${i < f.order.length - 1 ? ',' : ''}</li>`).join('')}</ol>${many ? '</details>' : '</div>'}` : '';
  return `<div class="uvp-arena-meta">${live}${goal}${seen ? `<p id="cena-luta-leitura" class="text-xs text-slate-300">${esc(seen)}</p>` : ''}${foeElement}${order}${place}</div>`;
}

/** Botão de uma ordem da luta (sendFightOrder). */
function fightOrderBtn(cmd, label) { return `<button type="button" data-fight-order="${cmd}" class="uvp-arena-order-btn">${label}</button>`; }

/** Luta com um chefe: o jeito dele agora e, com o golpe forte anunciado, no que daria cada resposta. */
function chiefHtml(f, live) {
  const c = live ? window.UVP_COMBAT_RESOLVER.chiefView(live.foeId) : null;
  if (!c) return '';
  const now = c.mode ? `<p id="cena-luta-fase" class="text-xs text-amber-200"><strong>${esc(f.enemy)} mudou de jeito:</strong> ${esc(c.mode)}.</p>` : '';
  const next = c.next ? `<p id="cena-luta-fase-seguinte" class="text-xs text-slate-300">Se perder mais sangue, ${esc(c.next)}.</p>` : '';
  if (!c.big) return now + next;
  const meet = { win: 'passa por cima', draw: 'os dois param', lose: 'leva a pior' };
  return `${now}${next}<div id="cena-luta-aviso" class="p-2 rounded-lg bg-slate-950/80 border border-rose-500/40 space-y-1.5 text-xs text-slate-300">
      <p class="font-bold text-rose-200">Golpe forte de ${esc(f.enemy)} a caminho</p>
      <p>Defender segura a maior parte e gasta a guarda.</p>
      <p>Sair da frente: força ${c.dodge.force} de ${c.needs}, ${c.dodge.ok ? 'dá certo' : 'não dá certo'}.</p>
      ${c.clash ? `<p>Bater forte junto: ${c.clash.mine} contra ${c.clash.his}, ${meet[c.clash.how]}.</p>` : '<p>Bater forte junto: falta fôlego.</p>'}
      <div class="uvp-arena-orders">${fightOrderBtn('defender', 'Defender')}${fightOrderBtn('esquivar', 'Sair da frente')}${c.clash ? fightOrderBtn('choque', 'Bater forte junto') : ''}</div>
    </div>`;
}

/** Os dois navios lado a lado e o que o capitão pode mandar além do próprio golpe: um duelo, ou os canhões. */
function fightOrdersHtml(f, live) {
  if (!live) return '';
  const E = window.UVP_COMBAT_RESOLVER;
  const sea = live.sea;
  const wear = state.enginesV6.craft.wear;
  const btn = fightOrderBtn;
  const parts = (hull, sails, guns) => `casco <strong class="${hull < 30 ? 'text-rose-200' : 'text-slate-100'}">${Math.round(hull)}%</strong>, velas <strong class="${sails < 30 ? 'text-rose-200' : 'text-slate-100'}">${Math.round(sails)}%</strong>, canhões <strong class="${guns < 30 ? 'text-rose-200' : 'text-slate-100'}">${Math.round(guns)}%</strong>`;
  const ask = E.duelAsk(live.foeId);
  const seaHtml = sea ? `<div id="cena-luta-navios" class="text-xs text-slate-300 space-y-1.5">
      <p>${esc(state.meta.shipName)}: ${parts(wear.hull, wear.rigging, wear.weapons)}.</p>
      <p>Navio de ${esc(f.enemy)}: ${parts(sea.hull / sea.maxHull * 100, sea.sails, sea.guns)}.</p>
      <p>Gastar a vez do capitão nos canhões. Mirar em:</p>
      <div class="uvp-arena-orders">${btn('casco', 'Casco')}${btn('velas', 'Velas')}${btn('canhoes', 'Canhões')}</div>
    </div>` : '';
  const duel = ask.why ? '' : `<div class="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">${btn('duelo', 'Propor um duelo')}<span id="cena-luta-duelo">Força ${ask.force} de ${COMBAT_ROUND.needs}: ${ask.ok ? 'vai aceitar' : 'vai recusar'}.</span></div>`;
  const eyes = live.crowd === undefined ? '' : `<p id="cena-luta-olhares" class="text-xs text-slate-300">Quem olha: ${esc(WITNESS_RULES.labels[live.crowd])}.</p>`;
  return eyes + seaHtml + duel;
}

/** O capitão responde ao golpe anunciado, manda nos canhões ou propõe o duelo: é a vez dele na rodada, como qualquer outra escolha. */
function sendFightOrder(cmd) {
  const live = state.enginesV6.combat.fight;
  const shown = state.currentScene;
  if (!live || !shown) return;
  const cap = state.meta.captainName || 'O capitão';
  const foe = (shown.combatState && shown.combatState.enemy) || 'o inimigo';
  const num = state.meta.sceneNumber;
  const duel = cmd === 'duelo';
  // As três respostas ao golpe anunciado de um chefe são as mesmas ações da lista de escolhas.
  const answer = {
    defender: ['Defender o golpe de ' + foe, cap + ' firma os pés e fecha os braços.', { type: 'combat_guard' }],
    esquivar: ['Sair da frente do golpe de ' + foe, cap + ' espera até o último instante.', { type: 'combat_try', tryKind: 'esquiva', strike: false }],
    choque: ['Bater forte junto com ' + foe, cap + ' não sai do lugar e puxa o braço.', { type: 'combat', techniqueId: 'TEC-001', heavy: true }]
  }[cmd];
  if (answer) {
    playAndShowScene(answer[0], answer[1], { engineAction: Object.assign({ defenderId: live.foeId, defenderName: foe }, answer[2]), expectedSceneNumber: num, idempotencyKey: 'ui-fight-' + num + '-' + cmd });
    return;
  }
  const where = { casco: 'no casco', velas: 'nas velas', canhoes: 'nos canhões' }[cmd];
  playAndShowScene(duel ? 'Propor um duelo a ' + foe : 'Mandar os canhões ' + where, duel ? cap + ' levanta a mão e pede espaço.' : cap + ' corre até a bateria e aponta com o braço.', {
    engineAction: { type: 'combat_talk', talk: duel ? 'duelo' : 'canhoes', aim: duel ? undefined : cmd, defenderId: live.foeId, defenderName: foe },
    expectedSceneNumber: num, idempotencyKey: 'ui-fight-' + num + '-' + cmd
  });
}

/** Ramo selecionado no menu de golpes da arena (só tela, ADR 0007). */
let fightMoveTabId = '';

/**
 * O menu de golpes (ADR 0037): todos os golpes que o capitão aprendeu, por ramo em abas compactas, com fôlego, acerto, elemento e efeito;
 * a barra do especial e como cada ponta está (status e atributos). Sem limite de quantidade.
 */
function fightMovesHtml(f, live) {
  if (!live || !f.active) return '';
  const menu = window.UVP_COMBAT_RESOLVER.moveMenu(live.foeId);
  const v = menu.view;
  const sideText = (s) => s.fx.map(x => `${x.label} (${x.left})`).concat(s.st.map(x => `${x.label} ${x.step > 0 ? '+' : '−'}${Math.abs(x.step)}`)).join(', ');
  const who = [[state.meta.captainName || 'Capitão', v.cap], [f.enemy, v.foe]].filter(x => sideText(x[1])).map(x => `<p class="text-xs text-slate-300"><strong class="text-slate-100">${esc(x[0])}:</strong> ${esc(sideText(x[1]))}</p>`).join('');
  const pct = Math.round(v.gauge / Math.max(1, v.gaugeMax) * 100);
  const gauge = `<div><div class="uvp-arena-bar-row"><strong class="text-amber-200">Especial</strong><span class="tabular-nums text-slate-300">${v.gauge}/${v.gaugeMax}</span></div>
    <div class="uvp-arena-meter" role="meter" aria-label="Barra do golpe especial" aria-valuemin="0" aria-valuemax="${v.gaugeMax}" aria-valuenow="${v.gauge}"><div class="h-full bg-amber-500" style="width:${pct}%"></div></div></div>`;
  const detail = (m) => [`fôlego ${m.cost}`, m.acc === null ? '' : m.grazes ? `acerto ${m.acc}, vai roçar` : `acerto ${m.acc}`,
    m.element ? ELEMENT_TABLE[m.element].label + (m.edge > 1 ? ', fere mais' : m.edge < 1 ? ', fere menos' : '') : '', m.status || '', m.stat || '', m.overexert ? 'passa do limite' : ''].filter(Boolean).join(' · ');
  const btn = (m) => `<button type="button" data-fight-move="${esc(m.id)}" data-fight-tech="${m.tech ? '1' : ''}" data-fight-over="${m.overexert ? '1' : ''}" ${m.ready ? '' : 'disabled'} title="${esc(m.why || m.note || '')}"
    class="uvp-move-btn"><strong class="block">${esc(m.name)}</strong><span class="block">${esc(m.ready ? detail(m) : m.why)}</span></button>`;
  const activeId = menu.groups.some(g => g.id === fightMoveTabId) ? fightMoveTabId : (menu.groups[0] ? menu.groups[0].id : '');
  const tabs = `<div class="uvp-move-tabs" role="tablist" aria-label="Ramos de golpes">${menu.groups.map(g => {
    const on = g.id === activeId;
    return `<button type="button" role="tab" data-move-tab="${esc(g.id)}" aria-selected="${on ? 'true' : 'false'}" class="uvp-move-tab${on ? ' is-on' : ''}">${esc(g.label)} (${g.moves.length})</button>`;
  }).join('')}</div>`;
  const panels = menu.groups.map(g => {
    const on = g.id === activeId;
    return `<div role="tabpanel" data-move-panel="${esc(g.id)}" class="uvp-move-grid"${on ? '' : ' hidden'}>${g.moves.map(btn).join('')}</div>`;
  }).join('');
  return `<div id="cena-luta-golpes" class="space-y-1.5">${gauge}${who}${tabs}${panels}</div>`;
}

/** O capitão usa um golpe do menu: é a vez dele na rodada, pela mesma ação de golpe da lista de escolhas. */
function sendFightMove(id, tech, over) {
  const live = state.enginesV6.combat.fight;
  const shown = state.currentScene;
  if (!live || !shown) return;
  const foe = (shown.combatState && shown.combatState.enemy) || 'o inimigo';
  const num = state.meta.sceneNumber;
  const all = window.UVP_COMBAT_RESOLVER.moveMenu(live.foeId).groups.flatMap(g => g.moves);
  const m = all.find(x => x.id === id);
  if (!m || !m.ready) return;
  const cap = state.meta.captainName || 'O capitão';
  const engineAction = Object.assign({ type: 'combat', defenderId: live.foeId, defenderName: foe, techniqueId: 'TEC-001' }, tech ? { powerTechniqueId: id, overexert: Boolean(over) } : { moveId: id });
  playAndShowScene(`Usar ${m.name} em ${foe}`, `${cap} escolhe o momento e usa ${m.name}.`, { engineAction, expectedSceneNumber: num, idempotencyKey: 'ui-move-' + num + '-' + id });
}

/** Inimigo que saiu da luta: o que aparece no lugar da vida dele. */
const FOE_OUT = Object.freeze({ vitoria: 'caiu', rendicao: 'largou a arma', fuga_inimigo: 'fugiu', acordo: 'foi embora', objetivo: 'ficou para trás' });

/** Os inimigos do placar. Com a luta de grupo em andamento, cada um é um botão: tocar escolhe em quem o capitão vai bater. */
function fightFoesHtml(f, foes, live, bar) {
  const aims = Boolean(live && live.band && f.active && f.round);
  const rows = foes.map(x => {
    if (x.how) return `<div class="uvp-arena-foe is-out"><div class="uvp-arena-bar-row"><span>${esc(x.name)}</span><span>${FOE_OUT[x.how] || 'saiu'}</span></div></div>`;
    const on = x.id && x.id === f.defenderId;
    // Antes do primeiro golpe ninguém sabe quanto cada um aguenta: dá para ver quem é e de que porte.
    if (x.id && f.active && !f.round) return `<div class="uvp-arena-foe is-ahead"><div class="uvp-arena-bar-row"><strong class="text-slate-100">${esc(x.name)}</strong><span class="text-slate-300">rank ${esc(x.rank)}</span></div>${x.lead ? '<span class="uvp-arena-foe-tag">Quem manda</span>' : ''}</div>`;
    if (!aims) return `<div class="uvp-arena-foe">${bar(x.name, x.hp, x.maxHp, x.lost, 'bg-rose-500')}</div>`;
    return `<button type="button" data-foe-target="${esc(x.id)}" aria-pressed="${on ? 'true' : 'false'}" class="uvp-arena-foe is-aim${on ? ' is-on' : ''}">${bar(x.name, x.hp, x.maxHp, x.lost, 'bg-rose-500')}${on || x.lead ? `<span class="uvp-arena-foe-tag">${[on ? 'Na mira' : '', x.lead ? 'Quem manda' : ''].filter(Boolean).join(' · ')}</span>` : ''}</button>`;
  }).join('');
  const hint = aims && foes.filter(x => !x.how).length > 1 ? '<p class="text-xs text-slate-300">Toque em quem o capitão vai atacar.</p>' : '';
  return `${hint}<div class="uvp-arena-foes" data-foes="${foes.length}"${aims ? ' role="group" aria-label="Em quem o capitão bate"' : ''}>${rows}</div>`;
}

/** O capitão muda de alvo: não gasta a vez, e as escolhas da cena passam a falar da pessoa certa. */
function aimAtFoe(id) {
  const r = window.UVP_NARRATIVE_ENGINE.retarget(id);
  if (!r.ok) { showToast(r.msg || r.blockedByRule || 'Não dá para mirar nessa pessoa agora.', 'warn'); return; }
  renderJogar();
  if (window.lucide) lucide.createIcons();
  const btn = /** @type {HTMLElement|null} */ (document.querySelector(`[data-foe-target="${id}"]`));
  if (btn) btn.focus({ preventScroll: true });
}

/** A folha de quem luta ao lado do capitão está aberta? (só tela) */
let fightPartyOpen = false;

/** Quem vai com o capitão: escolhido antes da luta, até cinco. Cada lugar da tela em que aparece usa um id. '' sem bando. */
function fightPartyHtml(id) {
  const v = window.UVP_COMBAT_RESOLVER.partyView();
  if (!v.members.length) return '';
  const go = v.members.filter(m => m.goes);
  const rows = v.members.map(m => `<button type="button" role="checkbox" aria-checked="${m.goes ? 'true' : 'false'}" data-party-member="${esc(m.id)}" data-party-goes="${m.goes ? '' : '1'}" ${v.locked || (!m.goes && (!m.able || go.length >= v.max)) ? 'disabled' : ''} class="uvp-party-row${m.goes ? ' is-on' : ''}">
      <span class="uvp-party-mark" aria-hidden="true">${m.goes ? '✓' : ''}</span>
      <span class="min-w-0"><strong class="block">${esc(m.name)}</strong><span class="block">${esc(m.role)}, rank ${esc(m.rank)}${!m.able ? '. Sem condição de lutar' : m.hurt ? '. Com ferida' : ''}${m.offered ? '. Se ofereceu' : ''}</span></span>
    </button>`).join('');
  return `<details id="${id}" class="uvp-fold uvp-party" data-no-fold="1"${fightPartyOpen ? ' open' : ''}>
    <summary><span><strong>Ao seu lado na luta (${go.length} de ${v.max})</strong><span class="block text-xs">${go.length ? esc(go.map(m => m.name).join(', ')) : 'Ninguém. O capitão vai só.'}</span></span></summary>
    ${sheetHtml(id, 'Quem luta com o capitão', `<p class="text-xs">${v.locked ? 'A luta já começou: o grupo de hoje está fechado.' : `Até ${v.max} pessoas. Na luta, cada uma decide sozinha o que fazer. Quanto maior o grupo, mais gente o outro lado traz.`}</p>
      <div class="uvp-party-list">${rows}</div>
      ${v.auto || v.locked ? '' : '<button type="button" data-party-auto="1" class="uvp-btn-line">Deixar o bando se organizar</button>'}`)}
  </details>`;
}
/** Quem do bando se ofereceu para esta luta, uma pessoa por vez, para as escolhas não saírem da tela ('' quando ninguém). */
function volunteersHtml(foeId) {
  const list = foeId ? window.UVP_COMBAT_RESOLVER.volunteers(foeId).slice(0, 1) : [];
  if (!list.length) return '';
  return `<section id="cena-voluntarios" class="uvp-offers" aria-label="Quem se ofereceu para a luta" data-offer-foe="${esc(foeId)}">${list.map(v => `<div class="uvp-offer">
      <p><strong>${esc(v.name)}</strong> quer ir: “${esc(v.line)}”</p>
      <p class="uvp-offer-note">${esc(v.role)}${v.hurt ? '. Com ferida' : ''}${v.swap ? `. Vai no lugar de ${esc(v.swap)}` : ''}</p>
      <div class="uvp-offer-btns"><button type="button" class="uvp-btn-line" data-offer-member="${esc(v.id)}" data-offer-yes="1" aria-label="Levar ${esc(v.name)}">Vem comigo</button><button type="button" class="uvp-btn-line" data-offer-member="${esc(v.id)}" aria-label="Deixar ${esc(v.name)} de fora hoje">Hoje você fica</button></div>
    </div>`).join('')}</section>`;
}
/** Liga as respostas a quem se ofereceu. */
function bindVolunteers(el) {
  const box = el.querySelector('#cena-voluntarios');
  if (!box) return;
  box.querySelectorAll('[data-offer-member]').forEach(b => b.addEventListener('click', () => {
    const r = window.UVP_NARRATIVE_ENGINE.changeParty(F => F.answerVolunteer(b.dataset.offerMember, box.dataset.offerFoe, b.dataset.offerYes === '1'));
    if (!r.ok) { showToast(r.msg || r.blockedByRule || 'Não deu para responder agora.', 'warn'); return; }
    renderJogar();
    if (window.lucide) lucide.createIcons();
    showToast(r.note, 'ok');
    const next = /** @type {HTMLElement|null} */ (document.querySelector('[data-offer-member], #jogar-grupo > summary'));
    if (next) next.focus({ preventScroll: true });
  }));
}

/** Liga a folha do grupo já desenhada em `el`; `redraw` refaz a aba depois de cada mudança. */
function bindFightParty(el, id, redraw) {
  const fold = el.querySelector('#' + id);
  if (!fold) return;
  bindSheet(fold, (open) => { fightPartyOpen = open; });
  const set = (memberId, goes) => {
    const r = window.UVP_NARRATIVE_ENGINE.changeParty(F => F.setParty(memberId, goes));
    if (!r.ok) { showToast(r.msg || r.blockedByRule || 'O grupo não mudou.', 'warn'); return; }
    redraw();
    if (window.lucide) lucide.createIcons();
    const again = memberId ? /** @type {HTMLElement|null} */ (document.querySelector(`[data-party-member="${memberId}"]`)) : null;
    if (again) again.focus({ preventScroll: true });
  };
  fold.querySelectorAll('[data-party-member]').forEach(b => b.addEventListener('click', () => set(b.dataset.partyMember, b.dataset.partyGoes === '1')));
  fold.querySelectorAll('[data-party-auto]').forEach(b => b.addEventListener('click', () => set(null, true)));
}

/** Placar da luta (Arena): vida do capitão e de 1 a 6 inimigos, bando somente leitura, detalhes, ordens e golpes por ramo. */
function fightCardHtml(f) {
  const bar = (name, hp, max, lost, color) => {
    const pct = Math.max(0, Math.min(100, Math.round((Number(hp) / Math.max(1, Number(max))) * 100)));
    return `<div><div class="uvp-arena-bar-row"><strong class="text-slate-100">${esc(name)}</strong><span class="tabular-nums text-slate-300">${Number(hp)}/${Number(max)}${lost > 0 ? ` <span class="text-rose-300">−${Number(lost)}</span>` : ''}</span></div>
      <div class="uvp-arena-meter" role="meter" aria-label="Vida de ${esc(name)}" aria-valuemin="0" aria-valuemax="${Number(max)}" aria-valuenow="${Number(hp)}"><div class="h-full ${color}" style="width:${pct}%"></div></div></div>`;
  };
  const RESULTS = { vitoria: 'Vitória', derrota: 'O capitão caiu', recuo: 'O capitão recuou', rendicao: 'O inimigo se rendeu', acordo: 'Trégua paga', fuga_inimigo: 'O inimigo fugiu', objetivo: 'Objetivo cumprido' };
  const RESULTS_GROUP = { rendicao: 'O outro lado se rendeu', fuga_inimigo: 'O outro lado fugiu' };
  const HOW = { luta: ['na luta', 'text-emerald-200'], longe: ['longe', 'text-slate-300'], medo: ['com medo', 'text-amber-200'], ferido: ['com ferida', 'text-amber-200'], caido: ['no chão', 'text-rose-200'], fugiu: ['fugiu', 'text-rose-200'], preso: ['preso', 'text-rose-200'] };
  const crew = Array.isArray(f.crew) ? f.crew : [];
  const live = f.active && state.enginesV6 && state.enginesV6.combat ? state.enginesV6.combat.fight : null;
  const dying = live && live.dying ? live.dying : null;
  const foes = Array.isArray(f.enemies) && f.enemies.length
    ? f.enemies.slice(0, 6)
    : [{ name: f.enemy, hp: f.foeHp, maxHp: f.foeMaxHp, lost: f.dealt }];
  return `<div id="cena-luta" class="uvp-arena">
    <div class="uvp-arena-head">${esc(f.active ? (f.round ? `Luta, rodada ${f.round}` : 'Luta à vista') : (foes.length > 1 && RESULTS_GROUP[f.result]) || RESULTS[f.result] || 'Fim da luta')}</div>
    <div class="uvp-arena-bars">
      ${bar(state.meta.captainName || 'Capitão', f.captainHp, f.captainMaxHp, f.taken, 'bg-emerald-500')}
      ${fightFoesHtml(f, foes, live, bar)}
    </div>
    ${crew.length ? `<ul id="cena-luta-bando" aria-label="O bando na luta" class="uvp-arena-crew">${crew.map(m => `<li>${esc(m.name)}: <strong class="${(HOW[m.how] || HOW.luta)[1]}">${(HOW[m.how] || HOW.luta)[0]}</strong>${f.active && Number.isFinite(m.grit) && ['luta', 'medo', 'ferido'].includes(m.how) ? `${m.holds ? `, segura ${esc(m.holds)}` : ''}${m.grit < 100 ? ` <span class="text-slate-300">(firmeza ${Number(m.grit)}%)</span>` : ''}` : ''}</li>`).join('')}</ul>` : ''}
    ${dying ? `<div id="cena-luta-risco" class="text-xs font-bold text-rose-200">${esc(dying.name)} pode morrer aqui. ${dying.left > 1 ? `Dá tempo de tirar dali: ${dying.left} rodadas.` : 'É agora ou nunca.'}</div>` : ''}
    ${chiefHtml(f, live)}
    ${fightDetailsHtml(f)}
    ${fightOrdersHtml(f, live)}
    ${fightMovesHtml(f, live)}
  </div>`;
}

/**
 * Ícone e cor de uma escolha da cena (redesign de 30/12). O ícone vem das palavras da escolha; a cor, da palavra
 * do risco: coral para risco alto, maré para risco baixo e dourado para o resto. Só aparência: a regra não muda.
 */
const CHOICE_LOOKS = Object.freeze([
  { test: /lut|atac|golpe|duel|briga|enfrent|bater/i, icon: 'swords' },
  { test: /trein|poder|técnic|tecnic|medit/i, icon: 'zap' },
  { test: /\bfug|escap|escond|correr|sair de/i, icon: 'footprints' },
  { test: /tavern|beb|boato|ouvir/i, icon: 'beer' },
  { test: /convid|recrut|tripul|gente|bando|companheir/i, icon: 'users' },
  { test: /olh|observ|vigi|espi|telhado|mapear/i, icon: 'eye' },
  { test: /zarp|naveg|viaj|barco|navio|velej|mar aberto/i, icon: 'sailboat' },
  { test: /convers|fal|pergunt|negoci|propor|pedir/i, icon: 'message-circle' },
  { test: /compr|vend|dinheiro|pag|merc|loja/i, icon: 'coins' },
  { test: /investig|pista|segred|mistér|procur/i, icon: 'search' },
  { test: /descans|dorm|cur|comer/i, icon: 'heart' },
  { test: /.*/, icon: 'compass' }
]);
function choiceLook(o) {
  const look = CHOICE_LOOKS.find(l => l.test.test(String(o.label || ''))) || CHOICE_LOOKS[CHOICE_LOOKS.length - 1];
  const risk = String(o.risco || '');
  const tone = /alt|grave|mort|letal|perig|muito/i.test(risk) ? 'coral' : /baix|nenhum|sem risco|pouco|mínim/i.test(risk) ? 'tide' : 'sun';
  return { icon: look.icon, tone };
}

/** Botão de uma escolha: o mesmo cartão na Aventura e na aba A ilha. */
function choiceHtml(o, cls) {
  const look = choiceLook(o);
  return `
            <button type="button" data-opt="${esc(o.id)}" class="${cls} uvp-choice uvp-tone-${look.tone}">
              <span class="uvp-choice-icon"><i data-lucide="${look.icon}" aria-hidden="true"></i></span>
              <span class="uvp-choice-text">
                <div class="uvp-choice-label">${esc(o.label)}</div>
                <div class="uvp-choice-meta"><span>Risco:</span> ${esc(o.risco)} · <span>Preço:</span> ${esc(o.preco)}</div>
              </span>
            </button>`;
}

/** Joga uma escolha da cena aberta, venha o toque de onde vier. */
function playOption(id, btn) {
  const curNum = state.meta.sceneNumber;
  const opt = ((state.currentScene && state.currentScene.options) || []).find(x => x.id === id);
  if (!opt) return;
  const play = () => playAndShowScene(opt.label, opt.outcome, Object.assign({}, opt, { expectedSceneNumber: curNum, idempotencyKey: 'ui-scene-' + curNum + '-' + String(opt.id || 'opt') }));
  if (!opt.playerTimeOrder || !btn) { play(); return; }
  // Meses de mundo levam uns segundos no celular: a tela avisa antes de começar.
  document.querySelectorAll('#tab-jogar .opt-btn').forEach(b => { b.disabled = true; });
  btn.querySelector('.uvp-choice-label').textContent = 'O tempo passa...';
  setTimeout(() => { play(); if (state.meta.sceneNumber === curNum) renderAll(); }, 60);
}

/** O bloco "Mais desta cena" da Aventura fica aberto se o jogador abriu (só tela). */
let playMoreOpen = false;
let playMoreScene = null;
/** Resumo ao abrir (0.22.0): aparece uma vez por abertura do jogo, na primeira cena de uma campanha que já andou. */
let openingRecapShown = false;
/** Modo leitura: a última cena lida em voz alta, para não ler de novo quando a tela só se redesenha. */
let readingSpokenScene = null;
function renderJogar() {
  const el = document.getElementById('tab-jogar');
  if (!state.started) {
    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.remove('uvp-tab-jogar', 'uvp-in-combat');
    }
    // Campanha nova: nada a resumir nesta abertura.
    openingRecapShown = true;
    const CC = window.UVP_CHARACTER_CREATION;
    const rules = CC.rules();
    if (!uvpCreationDraft.draw) uvpCreationDraft.draw = CC.drawFruitOptions();
    const draft = uvpCreationDraft;
    const affinities = CC.listAffinities();
    if (!draft.affinityId) draft.affinityId = affinities[0] ? affinities[0].id : 'haki';
    if (!draft.pathDraw) draft.pathDraw = CC.drawPathOptions();
    const paths = draft.pathDraw[draft.affinityId] || [];
    if (!paths.some(p => p.id === draft.path)) draft.path = paths[0] ? paths[0].id : '';
    const pathRarity = { comum: 'Comum', incomum: 'Incomum', rara: 'Rara' };
    const classes = CC.listClasses();
    if (!draft.classId) draft.classId = classes[0] ? classes[0].id : '';
    const races = CC.listRaces();
    const pickedRace = races.find(x => x.id === draft.race) || races[0];
    const pickedClass = classes.find(c => c.id === draft.classId) || null;
    if (pickedClass && draft.subclass && !pickedClass.subclasses.includes(draft.subclass)) draft.subclass = '';
    if (pickedClass && pickedClass.subclassRequired && !draft.subclass) draft.subclass = pickedClass.subclasses[0];
    const withFruit = rules.powerModes[draft.mode] && rules.powerModes[draft.mode].fruit;
    if (withFruit && !draft.fruit) draft.fruit = draft.draw.Paramecia && draft.draw.Paramecia[0] ? draft.draw.Paramecia[0].value : '';
    const affinity = affinities.find(a => a.id === draft.affinityId) || null;
    const pickedPath = paths.find(p => p.id === draft.path) || null;
    const pickedFruit = rules.fruitTypes.flatMap(type => draft.draw[type] || []).find(fr => fr.value === draft.fruit) || null;
    /** Bloco que fecha: no celular a criação cabe em poucas telas, e a escolha de agora aparece no título. */
    const fold = (key, title, picked, body) => `
        <details class="uvp-fold" data-fold="${key}" ${draft.open && draft.open[key] ? 'open' : ''}>
          <summary><span><span class="text-[11px] font-bold uppercase text-amber-200">${title}</span><strong class="block text-sm text-slate-100">${esc(picked)}</strong></span></summary>
          <div class="space-y-2 pt-2">${body}</div>
        </details>`;
    const step = Math.min(4, Math.max(1, Number(draft.step) || 1));
    draft.step = step;
    const STEPS = ['Quem é você', 'Como você é', 'O que faz a bordo', 'Seu poder'];
    el.innerHTML = `
      <div class="card uvp-create" data-step-now="${step}">
        <div class="uvp-create-head">
          <h1 class="uvp-create-title">Seu capitão</h1>
          <p class="uvp-create-sub">Bando, navio e tripulação vêm da história.</p>
          <ol class="uvp-steps" aria-label="Passos da criação">
            ${STEPS.map((t, i) => `<li data-step-dot="${i + 1}" class="${i + 1 === step ? 'is-now' : i + 1 < step ? 'is-done' : ''}"${i + 1 === step ? ' aria-current="step"' : ''}><span class="uvp-step-n">${i + 1}</span><span class="uvp-step-name">${t}</span></li>`).join('')}
          </ol>
        </div>
        <p id="init-errors" role="alert" class="uvp-create-errors empty:hidden"></p>

        <section class="uvp-step" data-step="1" ${step === 1 ? '' : 'hidden'}>
          <h2 class="uvp-step-title">Quem é você</h2>
          <div>
            <label for="init-cap-only" class="uvp-field-label">Nome</label>
            <input id="init-cap-only" type="text" maxlength="${rules.nameMax}" value="${esc(draft.name)}" placeholder="Nome do capitão" class="uvp-input">
          </div>
          <div>
            <label for="init-age" class="uvp-field-label">Idade (${rules.ageMin} a ${rules.ageMax})</label>
            <input id="init-age" type="number" inputmode="numeric" min="${rules.ageMin}" max="${rules.ageMax}" value="${esc(String(draft.age))}" class="uvp-input uvp-input-short">
          </div>
        ${fold('raca', 'Raça', pickedRace.name, `
          <p class="text-slate-400">Raça é corpo, não destino: muda pouco na luta e muda como o mundo olha.</p>
          <div role="radiogroup" aria-label="Raça" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${races.map((x, i) => `${x.culture && x.culture !== (races[i - 1] || {}).culture ? `
              <div class="sm:col-span-2 lg:col-span-3 pt-2 text-[11px] font-bold text-amber-200">${esc(x.culture)}</div>` : ''}
              <label class="p-2.5 rounded-lg bg-slate-950/80 border ${pickedRace.id === x.id ? 'border-emerald-400/70' : 'border-slate-800'} hover:border-emerald-400/50 cursor-pointer flex items-start gap-2">
                <input type="radio" name="init-race" value="${esc(x.id)}" ${pickedRace.id === x.id ? 'checked' : ''} class="mt-0.5">
                <div class="min-w-0">
                  <strong class="text-slate-100">${esc(x.name)}</strong>
                  <div class="text-[10px] text-slate-400 leading-snug">${esc(upFirst(x.look))}</div>
                  ${raceTraitsHtml(x)}
                </div>
              </label>`).join('')}
          </div>`)}
        </section>

        <section class="uvp-step" data-step="2" ${step === 2 ? '' : 'hidden'}>
          <h2 class="uvp-step-title">Como você é</h2>
          <label for="init-desc" class="uvp-field-label">Aparência, jeito, de onde vem</label>
          <textarea id="init-desc" rows="4" maxlength="${rules.descriptionMax}" placeholder="Ex.: Pescadora de olhar duro, cicatriz no queixo, fala pouco e não foge de briga." class="uvp-input">${esc(draft.description)}</textarea>
          <p class="uvp-hint">Pode deixar em branco. A história usa o que você escrever.</p>

        </section>

        <section class="uvp-step" data-step="3" ${step === 3 ? '' : 'hidden'}>
          <h2 class="uvp-step-title">O que faz a bordo</h2>

          <p class="text-slate-400">O capitão é o cargo; a classe é o que ele faz a bordo.</p>
          <div role="radiogroup" aria-label="Classe" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${classes.map(c => `
              <label class="p-2.5 rounded-lg bg-slate-950/80 border ${draft.classId === c.id ? 'border-emerald-400/70' : 'border-slate-800'} hover:border-emerald-400/50 cursor-pointer flex items-start gap-2">
                <input type="radio" name="init-class" value="${esc(c.id)}" ${draft.classId === c.id ? 'checked' : ''} class="mt-0.5">
                <div>
                  <strong class="text-slate-100">${esc(c.label)}</strong>
                  <div class="text-[10px] text-slate-400 leading-snug">${esc(c.duty)}</div>
                </div>
              </label>`).join('')}
          </div>
          ${pickedClass ? `
          <div class="flex flex-wrap items-center gap-2">
            <label for="init-subclass" class="text-[11px] text-emerald-200">Subclasse${pickedClass.subclassRequired ? '' : ' (opcional)'}:</label>
            <select id="init-subclass" class="px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 text-xs">
              ${pickedClass.subclassRequired ? '' : `<option value="" ${draft.subclass ? '' : 'selected'}>Nenhuma</option>`}
              ${pickedClass.subclasses.map(sub => `<option value="${esc(sub)}" ${draft.subclass === sub ? 'selected' : ''}>${esc(sub)}</option>`).join('')}
            </select>
          </div>` : ''}
        </section>

        <section class="uvp-step" data-step="4" ${step === 4 ? '' : 'hidden'}>
          <h2 class="uvp-step-title">Seu poder</h2>
        <fieldset class="space-y-2">
          <legend class="uvp-field-label">Como o poder começa</legend>
          <div class="flex flex-wrap gap-2">
            ${Object.entries(rules.powerModes).map(([k, m]) => `
              <label class="px-3 py-1.5 rounded-lg border cursor-pointer ${draft.mode === k ? 'bg-violet-500/25 border-violet-400 text-violet-100 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300'}">
                <input type="radio" name="init-power-mode" value="${esc(k)}" ${draft.mode === k ? 'checked' : ''} class="mr-1">${esc(m.label)}
              </label>`).join('')}
          </div>
        </fieldset>

        ${withFruit ? `
        ${fold('fruta', 'Fruta do Diabo', pickedFruit ? pickedFruit.name : 'Escolha uma', `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-slate-400">O capitão só a encontra no fim do primeiro arco. Até lá, luta com a afinidade.</p>
            <button id="btn-reroll-mythic" type="button" class="px-2.5 py-1 rounded-lg bg-violet-500/20 border border-violet-400/50 text-violet-200 text-[10px] font-semibold">↻ Sortear de novo</button>
          </div>
          <div class="grid md:grid-cols-3 gap-2.5">
            ${rules.fruitTypes.map(type => `
              <div class="p-3 rounded-xl bg-slate-950/75 border border-slate-800 space-y-2">
                <div class="text-[11px] font-bold text-amber-300 uppercase">${esc(type)}</div>
                ${(draft.draw[type] || []).map(fr => `
                  <label class="block p-2 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-amber-400/50 cursor-pointer">
                    <div class="flex items-start gap-2">
                      <input type="radio" name="init-fruit" value="${esc(fr.value)}" ${draft.fruit === fr.value ? 'checked' : ''} class="mt-0.5">
                      <div>
                        <strong class="text-slate-100 text-[11px]">${esc(fr.name)}</strong>${fr.rank ? ` <span class="pill !py-0 !px-1 !text-[9px] ${getTierBadge(fr.rank)}">Rank ${esc(fr.rank)}</span>` : ''}
                        <div class="text-[10px] text-slate-400 leading-snug">${esc(fr.desc)}</div>
                      </div>
                    </div>
                  </label>`).join('')}
              </div>`).join('')}
          </div>`)}` : ''}

        ${fold('afinidade', 'Afinidade de poder', affinity ? affinity.label : 'Escolha uma', `
          <div role="radiogroup" aria-label="Afinidade de poder" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${affinities.map(af => `
              <label class="p-2.5 rounded-lg bg-slate-950/80 border ${draft.affinityId === af.id ? 'border-sky-400/70' : 'border-slate-800'} hover:border-sky-400/50 cursor-pointer flex items-start gap-2">
                <input type="radio" name="init-affinity" value="${esc(af.id)}" ${draft.affinityId === af.id ? 'checked' : ''} class="mt-0.5">
                ${illustrationImg('poder', affinityPicture(af).data, 'w-12 h-12 rounded-md border border-slate-700 object-cover shrink-0')}
                <div class="min-w-0">
                  <strong class="text-slate-100">${esc(af.label)}</strong>
                  <div class="text-[10px] text-slate-400 leading-snug">${esc(af.summary)}</div>
                </div>
              </label>`).join('')}
          </div>`)}

        ${fold('caminho', 'Caminho do poder', pickedPath ? pickedPath.name : 'Escolha um', `
          <p class="text-slate-400">Três caminhos sorteados para esta afinidade. Ninguém nasce com todos.</p>
          <div id="init-paths" role="radiogroup" aria-label="Caminho do poder" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${paths.map(p => `
              <label class="p-2.5 rounded-lg bg-slate-950/80 border ${draft.path === p.id ? 'border-sky-400/70' : 'border-slate-800'} hover:border-sky-400/50 cursor-pointer flex items-start gap-2">
                <input type="radio" name="init-path" value="${esc(p.id)}" ${draft.path === p.id ? 'checked' : ''} class="mt-0.5">
                ${illustrationImg('poder', { id: p.id, name: p.name, look: p.summary }, 'w-12 h-12 rounded-md border border-slate-700 object-cover shrink-0')}
                <div class="min-w-0">
                  <strong class="text-slate-100">${esc(p.name)}</strong> <span class="text-[10px] ${p.rarity === 'comum' ? 'text-slate-400' : 'text-amber-300'}">${esc(pathRarity[p.rarity])}</span>
                  <div class="text-[10px] text-slate-300 leading-snug">${esc(p.summary)}</div>
                  <div class="text-[10px] text-slate-400 leading-snug"><strong>Limite:</strong> ${esc(p.limit)}</div>
                  <div class="text-[10px] text-slate-300 leading-snug" data-path-teaches="${esc(p.id)}">${pathTeachesHtml(p.id, draft.path === p.id)}</div>
                </div>
              </label>`).join('')}
          </div>`)}

        ${fold('ritmo', 'Ritmo e risco', PACE_RULES[draft.pace].label + (draft.crewDeath ? ', tripulante pode morrer' : ', ninguém do bando morre'), `
          <div role="radiogroup" aria-label="Ritmo" class="grid sm:grid-cols-2 gap-2">
            ${Object.entries(PACE_RULES).map(([k, x]) => `
              <label class="p-2.5 rounded-lg bg-slate-950/80 border ${draft.pace === k ? 'border-emerald-400/70' : 'border-slate-800'} hover:border-emerald-400/50 cursor-pointer flex items-start gap-2">
                <input type="radio" name="init-pace" value="${esc(k)}" ${draft.pace === k ? 'checked' : ''} class="mt-0.5">
                <div>
                  <strong class="text-slate-100">${esc(x.label)}</strong>
                  <div class="text-[10px] text-slate-400 leading-snug">${esc(x.desc)}</div>
                </div>
              </label>`).join('')}
          </div>
          <label class="p-2.5 rounded-lg bg-slate-950/80 border ${draft.crewDeath ? 'border-emerald-400/70' : 'border-slate-800'} cursor-pointer flex items-start gap-2">
            <input id="init-crew-death" type="checkbox" ${draft.crewDeath ? 'checked' : ''} class="mt-0.5">
            <div>
              <strong class="text-slate-100">Tripulante pode morrer</strong>
              <div class="text-[10px] text-slate-400 leading-snug">Só em risco claro, e a cena avisa antes. Quem morre não volta.</div>
            </div>
          </label>
          <p class="text-slate-400">As duas escolhas valem até o fim da campanha.</p>`)}

        </section>

        <div class="uvp-create-nav">
          <button type="button" id="btn-step-back" class="uvp-btn-line" ${step === 1 ? 'hidden' : ''}>Voltar</button>
          <button type="button" id="btn-step-next" class="uvp-btn-main" ${step === 4 ? 'hidden' : ''}>Próximo</button>
          <button id="btn-start-campaign" type="button" class="uvp-btn-main uvp-btn-cta" ${step === 4 ? '' : 'hidden'}>Começar a aventura</button>
        </div>
      </div>
    `;

    /** Mostra um passo da criação sem desenhar a tela de novo: o que foi digitado fica onde está. */
    const showStep = (n) => {
      draft.step = Math.min(4, Math.max(1, Number(n) || 1));
      el.querySelectorAll('.uvp-step').forEach(sec => { sec.hidden = Number(sec.dataset.step) !== draft.step; });
      el.querySelectorAll('[data-step-dot]').forEach(li => {
        const k = Number(li.dataset.stepDot);
        li.className = k === draft.step ? 'is-now' : k < draft.step ? 'is-done' : '';
        if (k === draft.step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      });
      document.getElementById('btn-step-back').hidden = draft.step === 1;
      document.getElementById('btn-step-next').hidden = draft.step === 4;
      document.getElementById('btn-start-campaign').hidden = draft.step !== 4;
      const box = el.querySelector('.uvp-create');
      if (box) box.dataset.stepNow = String(draft.step);
    };
    const readDraft = () => {
      draft.open = Object.fromEntries([...el.querySelectorAll('details[data-fold]')].map(d => [d.dataset.fold, d.open]));
      const g = (id) => document.getElementById(id);
      draft.name = (g('init-cap-only') && g('init-cap-only').value) || '';
      draft.age = (g('init-age') && g('init-age').value) || draft.age;
      draft.description = (g('init-desc') && g('init-desc').value) || '';
      const race = document.querySelector('input[name="init-race"]:checked');
      if (race) draft.race = race.value;
      const m = document.querySelector('input[name="init-power-mode"]:checked');
      if (m) draft.mode = m.value;
      const a = document.querySelector('input[name="init-affinity"]:checked');
      if (a) draft.affinityId = a.value;
      const w = document.querySelector('input[name="init-path"]:checked');
      if (w) draft.path = w.value;
      const pace = document.querySelector('input[name="init-pace"]:checked');
      if (pace) draft.pace = pace.value;
      const death = g('init-crew-death');
      if (death) draft.crewDeath = death.checked;
      const f = document.querySelector('input[name="init-fruit"]:checked');
      draft.fruit = f ? f.value : (rules.powerModes[draft.mode].fruit ? draft.fruit : '');
      const c = document.querySelector('input[name="init-class"]:checked');
      if (c && c.value !== draft.classId) { draft.classId = c.value; draft.subclass = ''; }
      else {
        const sub = document.getElementById('init-subclass');
        if (sub) draft.subclass = sub.value;
      }
    };
    // As técnicas da cultura só são baixadas quando a pessoa olha a afinidade ou o caminho.
    el.querySelectorAll('details[data-fold="afinidade"], details[data-fold="caminho"]').forEach(d => {
      if (d.open) showPathTechniques();
      else d.addEventListener('toggle', () => { if (d.open) showPathTechniques(); }, { once: true });
    });
    el.querySelectorAll('input[name="init-power-mode"]').forEach(r => r.addEventListener('change', () => { readDraft(); renderJogar(); }));
    // O caminho depende da afinidade: a lista muda, e o foco volta para a opção tocada.
    ['init-race', 'init-class', 'init-affinity', 'init-path', 'init-pace'].forEach(name => el.querySelectorAll(`input[name="${name}"]`).forEach(r => r.addEventListener('change', () => {
      readDraft(); renderJogar();
      const again = document.querySelector(`input[name="${name}"]:checked`);
      if (again) again.focus({ preventScroll: true });
    })));
    el.querySelectorAll('input[name="init-fruit"], #init-subclass, #init-crew-death').forEach(r => r.addEventListener('change', () => {
      readDraft(); renderJogar();
      const again = r.id ? document.getElementById(r.id) : document.querySelector('input[name="init-fruit"]:checked');
      if (again) again.focus({ preventScroll: true });
    }));
    document.getElementById('btn-step-back').onclick = () => { showStep(draft.step - 1); el.scrollIntoView({ block: 'start', behavior: 'instant' }); };
    document.getElementById('btn-step-next').onclick = () => {
      // O primeiro passo só segue com nome e idade válidos; o resto sempre tem uma escolha marcada.
      if (draft.step === 1) {
        const nameInput = document.getElementById('init-cap-only');
        const ageNum = Number(document.getElementById('init-age').value);
        const errEl = document.getElementById('init-errors');
        if (!nameInput.value.trim()) { errEl.textContent = 'Dê um nome ao capitão.'; nameInput.setAttribute('aria-invalid', 'true'); nameInput.focus(); return; }
        if (!Number.isInteger(ageNum) || ageNum < rules.ageMin || ageNum > rules.ageMax) { errEl.textContent = `A idade vai de ${rules.ageMin} a ${rules.ageMax}.`; document.getElementById('init-age').focus(); return; }
        errEl.textContent = '';
        nameInput.removeAttribute('aria-invalid');
      }
      readDraft();
      showStep(draft.step + 1);
      el.scrollIntoView({ block: 'start', behavior: 'instant' });
    };
    const btnReroll = document.getElementById('btn-reroll-mythic');
    if (btnReroll) btnReroll.onclick = () => { readDraft(); draft.draw = CC.drawFruitOptions(); draft.fruit = ''; renderJogar(); };
    document.getElementById('btn-start-campaign').onclick = () => {
      readDraft();
      const res = CC.startCampaign({ name: draft.name, age: draft.age, description: draft.description, race: draft.race, classId: draft.classId, subclass: draft.subclass, mode: draft.mode, affinityId: draft.affinityId, path: draft.path, fruit: draft.fruit, pace: draft.pace, crewDeath: draft.crewDeath }, draft.draw, draft.pathDraw);
      if (!res.ok) {
        const errEl = document.getElementById('init-errors');
        if (errEl) errEl.textContent = (res.errors || [res.msg]).join(' ');
        // O capitão cai direto no campo que falta, em vez de só ler o aviso.
        const age = Number(draft.age);
        const field = !String(draft.name).trim() ? 'init-cap-only' : (!Number.isInteger(age) || age < rules.ageMin || age > rules.ageMax) ? 'init-age' : '';
        if (field) {
          showStep(1);
          const input = document.getElementById(field);
          input.setAttribute('aria-invalid', 'true');
          input.scrollIntoView({ block: 'center', behavior: 'instant' });
          input.focus();
        }
        return showToast(res.msg, 'err');
      }
      if (res.duplicate) return;
      UVP_PACOTES.pedir(cultureTechniquePack(draft.affinityId));
      uvpCreationDraft = newCreationDraft();
      updateHeader(); renderAll();
      scrollToCurrentScene();
      showToast(`${res.data.name} começou a jornada!`, 'ok');
    };
    return;
  }

  if (!hasPlayableScene()) {
    el.innerHTML = '<div class="card p-4 text-sm text-slate-300">A cena atual não abriu. Abra Opções e carregue uma campanha salva.</div>';
    return;
  }
  const s = state.currentScene;
  const jq = (state.quests || []).find(q => q.id === state.trackedQuestId) || (state.quests || []).find(q => q.isMain);
  const curIslandForSea = (typeof getCurrentIslandInfo === 'function') ? getCurrentIslandInfo() : null;
  const currentSeaLabel = (curIslandForSea && curIslandForSea.sea)
    || (state.currentIsland && state.currentIsland.sea)
    || (state.meta && (state.meta.sea || state.meta.startingSea))
    || 'Mar do Leste';
  // O que cada um do bando fez por último. Sem bando, o cartão não aparece.
  const crewNow = (state.crew || []).filter(m => m.alive !== false && m.lastActivity).slice(0, 3);
  const crewCard = crewNow.length ? `
    <div class="card p-4 space-y-2">
      <h2 class="text-xs font-bold uppercase tracking-wider text-amber-300">O bando agora</h2>
      ${crewNow.map(m => buildNarrativeBubbleHtml(m.name, m.lastActivity, m.role)).join('')}
    </div>` : '';
  const arcCard = renderArcsCard() || renderArc1Card();
  const rumoCard = `
    <div class="card p-3 border-amber-500/35 space-y-2 text-xs">
      <div><strong class="text-amber-300">Rumo:</strong> <span class="text-slate-100">${esc(state.meta.objective)}</span></div>
      ${jq ? `<div><strong class="text-amber-300">Missão seguida:</strong> <span class="text-slate-100">${esc(jq.title)}</span></div>` : ''}
      <div class="flex flex-wrap items-center gap-1.5">
        <span id="jogar-current-sea-label" class="pill bg-sky-500/15 text-sky-200 border-sky-400/35">${esc(currentSeaLabel)}</span>
        <button id="btn-prev-scenes" type="button" class="pill bg-slate-800 border-slate-600 text-slate-200 cursor-pointer">Cenas anteriores (${(state.sceneHistory || []).length})</button>
        <button id="btn-ai-enrich-scene" type="button" ${aiNarratorOnline ? '' : 'hidden'} class="pill bg-violet-500/15 border-violet-400/40 text-violet-200 cursor-pointer">${s._aiEnriched ? 'Texto reescrito' : 'Reescrever o texto com IA'}</button>
      </div>
    </div>`;
  // Em mar aberto não há ilha para mostrar: o topo fica com o mar.
  const sceneIsland = state.meta.mode === 'sea' ? null : curIslandForSea;
  const cast = sceneIllustrationCast(s);
  const castStrip = sceneIsland || cast.length ? `
          <div id="cena-imagens" class="card p-3 space-y-1.5">
            <h2 class="text-xs font-bold uppercase tracking-wider text-amber-300">Nesta cena</h2>
            <div class="flex gap-3 overflow-x-auto scroll-thin pb-1" tabindex="0" role="region" aria-label="Imagens desta cena">
              ${sceneIsland ? `<div class="shrink-0 w-32 text-[11px] text-slate-300">${illustrationButton('ilha', sceneIsland, 'w-32 h-20 rounded-lg border border-amber-400/35 object-cover')}<span class="block mt-1 leading-snug">${esc(sceneIsland.name)}</span></div>` : ''}
              ${cast.map(c => `<div class="shrink-0 w-20 text-[11px] text-slate-300">${illustrationButton(c.kind, c.data, 'w-20 h-20 rounded-lg border border-amber-400/35 object-cover')}<span class="block mt-1 leading-snug">${esc(illustrationPlainName(c.data.name))}</span></div>`).join('')}
            </div>
          </div>` : '';
  // No celular a premissa não aparece duas vezes seguidas: se a narração já a conta, o topo só mostra o título.
  const whenAndWhere = [`Cena ${s.id}`, `dia ${state.worldDay}`, `${dayPartOf(UVP_CLOCK.getMinute()).label.toLowerCase()}, ${state.sceneTimeHour || '06:00'}`, sceneIsland ? sceneIsland.name : 'em alto-mar'].join(' · ');
  // Quem não tem navio não tem casco nem porão para vigiar.
  const statusChips = [['Caixa', fmtBerries(state.meta.berries)]]
    .concat(hasOwnShip() ? [['Casco', `${state.meta.hull}%`], ['Comida', `${state.meta.supplies}%`]] : []);
  // Peça do capitão que está para quebrar, com quanto falta: à vista antes da próxima briga.
  const gear = window.UVP_EQUIPMENT_ENGINE ? window.UVP_EQUIPMENT_ENGINE.listInventory().filter(e => e.equipped) : [];
  gear.forEach(e => {
    const wear = gearWearLabel(e.durability, e.maxDurability);
    if (wear) statusChips.push([e.title || e.item.name, `${wear}, ${e.durability} de ${e.maxDurability}`]);
  });
  const notes = Array.isArray(s.mechanicalNotes) ? s.mechanicalNotes : [];
  const fight = s.combatState && (s.combatState.round || s.combatState.active) ? s.combatState : null;
  // Fora da luta, o que ela deixou no corpo continua à vista: fôlego curto e feridas do capitão.
  if (!fight || !fight.active) {
    const breath = Number(((state.enginesV6 || {}).combat || {}).playerStamina);
    if (Number.isFinite(breath) && breath < COMBAT_ROUND.breath.shortAt * 2) statusChips.push(['Fôlego', `${Math.round(breath)}%`]);
    (state.injuries || []).filter(i => i && i.target === 'Capitão').slice(0, 3).forEach(i => statusChips.push([i.label || i.name, i.permanent || !(i.daysRemaining > 0) ? 'para sempre' : i.daysRemaining === 1 ? '1 dia' : `${i.daysRemaining} dias`]));
  }
  const shownOptions = fight && fight.active ? s.options.filter(o => !o.fold) : s.options.slice(0, OPTIONS_AT_ONCE);
  const moreOptions = s.options.filter(o => !shownOptions.includes(o));
  const optionHtml = (o) => choiceHtml(o, 'opt-btn');
  const premiseInNarration = !!s.premise && s.paragraphs.some(p => String(p.text || '').includes(s.premise));
  // Ordem da tela: a cena, a narração e a decisão primeiro; o resto apoia a história, embaixo.
  // Só o cartão de um momento de arco (crise, fuga) sobe acima da cena.
  // Texto longo: os primeiros parágrafos ficam à vista e o resto abre em "Ler a cena inteira".
  const paraHtml = (p) => p.speaker === 'Narrador'
    ? `<p class="uvp-narration prose-narrative">${esc(p.text)}</p>`
    : `<div class="uvp-speech"><div class="uvp-speech-who">${esc(p.speaker)}</div><p class="uvp-line">${esc(p.text)}</p></div>`;
  let shownChars = 0;
  const cut = s.paragraphs.findIndex((p, i) => { shownChars += String(p.text || '').length; return i >= 1 && shownChars > 520; });
  const reading = Boolean(window.UVP_A11Y && window.UVP_A11Y.readingModeOn && window.UVP_A11Y.readingModeOn());
  // No modo leitura a cena vem inteira: quem lê com letra grande não precisa caçar o "Ler a cena inteira".
  const longScene = !reading && cut > 0 && cut < s.paragraphs.length - 1;
  const firstParas = longScene ? s.paragraphs.slice(0, cut + 1) : s.paragraphs;
  const restParas = longScene ? s.paragraphs.slice(cut + 1) : [];
  const dayLine = [`Dia ${state.worldDay}`, `${dayPartOf(UVP_CLOCK.getMinute()).label.toLowerCase()}, ${state.sceneTimeHour || '06:00'}`].join(' · ');
  const placeLine = [`Cena ${s.id}`, sceneIsland ? sceneIsland.name : 'em alto-mar'].join(' · ');
  // Ordem da tela: a cena, a narração e a decisão primeiro; o resto apoia a história, embaixo.
  // Só o cartão de um momento de arco (crise, fuga) sobe acima da cena.
  const recap = !openingRecapShown && Number(state.meta.sceneNumber) > 1 && window.UVP_ARCS && typeof window.UVP_ARCS.recap === 'function' ? window.UVP_ARCS.recap() : null;
  // Uma vez só: na próxima cena ele some, tocando em Seguir ou não.
  if (state.started) openingRecapShown = true;
  const recapHtml = recap && recap.paragraphs.length ? `
    <section id="resumo-ao-abrir" class="card uvp-paper space-y-2" aria-labelledby="resumo-titulo">
      <h2 id="resumo-titulo" class="font-display text-base font-bold text-amber-200">${esc(recap.title)}</h2>
      ${recap.paragraphs.map(p => `<p class="uvp-narration">${esc(p)}</p>`).join('')}
      <button id="resumo-seguir" type="button" class="uvp-btn-line">Seguir</button>
    </section>` : '';
  // Cena nova no celular começa sem a folha por cima; na tela larga a dobra segue como o jogador deixou.
  if (playMoreScene !== s.id && usesSheets()) playMoreOpen = false;
  playMoreScene = s.id;
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('uvp-tab-jogar', _uvpGetActiveTab() === 'jogar' && Boolean(state.started));
    document.body.classList.toggle('uvp-in-combat', Boolean(fight && fight.active));
  }
  el.innerHTML = `
    ${recapHtml}
    <div id="cena-atual" class="card uvp-hero" data-when="${esc(whenAndWhere)}">
      ${sceneIsland ? illustrationButton('ilha', sceneIsland, 'uvp-hero-img', { placeholder: HERO_BANNER_URI, box: 'uvp-hero-art' }) : `<img src="${HERO_BANNER_URI}" alt="" class="uvp-hero-img" decoding="async" loading="lazy">`}
      <div class="uvp-hero-shade" aria-hidden="true"></div>
      <div class="uvp-hero-top">
      <div class="uvp-hero-captain">
        <span class="uvp-captain-badge uvp-captain-badge-sm" aria-hidden="true">${esc(String(captainDisplayName()).trim().charAt(0).toUpperCase())}</span>
        <span class="min-w-0"><span class="uvp-hero-captain-name">${esc(captainDisplayName())}</span><span class="uvp-hero-captain-bounty">Recompensa ${esc(fmtBerries(state.meta.totalBounty || 0))}</span></span>
      </div>
      <div class="uvp-hero-stats">
        ${statusChips.map(([k, v]) => `<span class="uvp-stat">${esc(k)} <strong>${esc(v)}</strong></span>`).join('')}
      </div>
      </div>
      <div class="uvp-hero-body">
        <span class="uvp-hero-when">${esc(dayLine)}</span>
        <h1 id="cena-titulo" tabindex="-1" class="uvp-hero-title">${esc(s.title)}</h1>
        <div class="uvp-hero-foot">
          <span class="uvp-hero-place">${esc(placeLine)}</span>
        </div>
      </div>
    </div>

    <div class="uvp-play-grid">
        <div id="cena-narracao" class="card uvp-paper">
          <h2 class="sr-only">Narração</h2>
          <div class="uvp-reading-bar">
            <button type="button" id="btn-modo-leitura" class="uvp-reading-toggle" aria-pressed="${reading ? 'true' : 'false'}">${reading ? 'Modo leitura ligado' : 'Modo leitura'}</button>
          </div>
          ${s.arcMoment ? arcCard : ''}
          ${fight ? `<div class="uvp-fight">${fightCardHtml(fight)}</div>` : ''}
          ${premiseInNarration ? '' : `<p class="uvp-premise">${esc(s.premise)}</p>`}
          <div class="uvp-paper-text">
            ${firstParas.map(paraHtml).join('')}
            ${restParas.length ? `<details class="uvp-readmore"><summary>Ler a cena inteira</summary><div class="uvp-paper-text">${restParas.map(paraHtml).join('')}</div></details>` : ''}
          </div>
          ${notes.length ? `<details class="uvp-fold uvp-logbook text-xs"><summary><span class="uvp-logbook-title">Diário de bordo: ${notes.length === 1 ? '1 anotação' : notes.length + ' anotações'}</span></summary><div class="space-y-0.5 pt-1">${notes.map(n => `<div>${esc(n)}</div>`).join('')}</div></details>` : ''}
        </div>

      <div id="cena-decisao" class="uvp-decide">
        <h2 class="uvp-decide-title">${fight && fight.active ? 'Sua jogada' : 'O que você faz?'}</h2>
        ${(fight && fight.active ? !fight.round : s.options.some(o => o.engineAction && o.engineAction.type === 'combat')) ? volunteersHtml(fight && fight.active ? fight.defenderId : s.options.find(o => o.engineAction && o.engineAction.type === 'combat').engineAction.defenderId) + fightPartyHtml('jogar-grupo') : ''}
        <div class="uvp-choices">
          ${shownOptions.map(optionHtml).join('')}
          ${moreOptions.length ? `<details class="uvp-fold uvp-more-choices"><summary><span>Mais escolhas (${moreOptions.length})</span></summary><div class="uvp-choices">${moreOptions.map(optionHtml).join('')}</div></details>` : ''}
        </div>
        <details class="uvp-free" ${fight && fight.active ? 'open' : ''}>
          <summary class="uvp-free-open"><i data-lucide="pencil" aria-hidden="true"></i> Fazer outra coisa</summary>
          <div class="uvp-free-body">
            <label for="free-move-input" class="uvp-free-label">Escreva o que o capitão faz</label>
            <textarea id="free-move-input" maxlength="240" rows="${fight && fight.active ? '1' : '2'}" aria-describedby="free-move-ask" placeholder="${fight && fight.active ? 'Ex.: jogo areia nos olhos dele e bato' : 'Ex.: pergunto ao estivador sobre o farol'}" class="uvp-input"></textarea>
            <p id="free-move-ask" role="status" class="uvp-free-ask empty:hidden"></p>
            <button type="button" id="btn-submit-free-move" class="uvp-btn-main">Fazer isso</button>
          </div>
        </details>
      </div>
        <div id="jogar-apoio" class="space-y-4 min-w-0 lg:col-span-2">
          <details id="jogar-mais" class="uvp-fold uvp-play-more" data-no-fold="1"${playMoreOpen ? ' open' : ''}>
          <summary id="jogar-mais-abrir"><span class="text-sm font-bold">Mais desta cena: rumo, bando, arco, imagens e voz</span></summary>
          ${sheetHtml('jogar-mais', 'Mais desta cena', `
          ${rumoCard}
          ${crewActsCardHtml(s)}
          ${s.arcMoment ? '' : arcCard}
          ${castStrip}
          <div class="card p-3 space-y-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <strong class="text-xs text-amber-200">Ouvir a cena</strong>
              <button id="btn-voice-play" class="px-3 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-semibold">Ouvir</button>
              <button id="btn-voice-pause" class="px-3 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs">Pausar</button>
              <button id="btn-voice-resume" class="px-3 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs">Continuar</button>
              <button id="btn-voice-stop" class="px-3 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs">Parar</button>
            </div>
            <p id="voice-status" class="text-xs text-slate-400">${esc(voiceReadyLabel())}</p>
            <details class="uvp-fold"><summary><span class="text-xs text-slate-300">Mais controles de voz</span></summary>
              <div class="flex flex-wrap items-center gap-1.5 pt-2">
                <button id="btn-voice-title" class="px-3 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs">Ouvir o título</button>
                <button id="btn-voice-play-queue" class="px-3 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs">Uma voz para cada pessoa</button>
                <button id="btn-voice-skip" class="px-3 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs">Pular fala</button>
                <select id="voice-rate" aria-label="Velocidade da narração" class="px-1.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs"><option value="1">1×</option><option value="1.25">1,25×</option><option value="1.5">1,5×</option></select>
              </div>
            </details>
          </div>
          ${crewCard}`)}
          </details>
          <div id="jogar-tempo" class="gm-only"></div>
        </div>
    </div>
  `;

  const histBtn = document.getElementById('btn-prev-scenes');
  if (histBtn) histBtn.onclick = () => {
    const hs = state.sceneHistory || [];
    openModal('Cenas anteriores', hs.length ? hs.map(h => `<div class="p-2.5 rounded bg-slate-900 border border-slate-800 text-xs"><strong>Cena ${h.id} (Dia ${h.day}) — ${esc(h.title)}</strong><div class="text-slate-300 mt-0.5">${esc(h.premise)}</div></div>`).join('') : '<div class="text-xs text-slate-400">Nenhuma cena anterior ainda.</div>');
  };
  const aiEnrichBtn = document.getElementById('btn-ai-enrich-scene');
  if (aiEnrichBtn) aiEnrichBtn.onclick = async () => {
    if (aiEnrichBtn.disabled) return;
    if (!(typeof window !== 'undefined' && window.UVP_NARRATIVE_ENGINE && typeof window.UVP_NARRATIVE_ENGINE.requestAiEnrichment === 'function')) {
      return showToast('O texto não pôde ser reescrito agora.', 'info');
    }
    const prevLabel = aiEnrichBtn.textContent;
    aiEnrichBtn.disabled = true;
    aiEnrichBtn.textContent = 'Narrando...';
    try {
      const res = await window.UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene);
      if (!res || !res.ok) {
        showToast((res && res.error) || 'O texto não pôde ser reescrito agora.', 'info');
        return;
      }
      if (typeof saveState === 'function') saveState();
      renderJogar();
      showToast('Texto da cena reescrito. Nada mais mudou.', 'ok');
    } finally {
      if (document.body && document.body.contains(aiEnrichBtn)) {
        aiEnrichBtn.disabled = false;
        aiEnrichBtn.textContent = (state.currentScene && state.currentScene._aiEnriched) ? 'Texto reescrito' : prevLabel;
      }
    }
  };
  const btnTitleV = document.getElementById('btn-voice-title');
  if (btnTitleV) btnTitleV.onclick = () => {
    const chTxt = `Capítulo ${state.meta.chapter || 1}. Cena ${s.id || 1}. ${s.title || ''}`;
    const nv = (typeof getNarratorVoice === 'function') ? getNarratorVoice() : null;
    if (typeof speakPtBr === 'function') speakPtBr(chTxt, nv, 'seria', { silentToast: false });
    const st = document.getElementById('voice-status');
    if (st && nv) st.textContent = `Título · ${nv.name}`;
  };
  document.getElementById('btn-voice-play').onclick = () => {
    const titleChunk = { speaker: 'Narrador (Reservado)', emotion: 'seria', text: `${s.title || ''}.` };
    speechSynthState.chunks = [titleChunk, ...(state.currentScene.paragraphs || [])];
    speechSynthState.rate = Number(document.getElementById('voice-rate').value || 1);
    speechSynthState.playing = true; speechSynthState.paused = false; speechSynthState.index = 0;
    if (typeof stopActiveTtsAudio === 'function') stopActiveTtsAudio();
    speakNextChunk();
  };
  document.getElementById('btn-voice-pause').onclick = () => {
    speechSynthState.paused = true;
    if (typeof sceneAudioQueueState !== 'undefined') sceneAudioQueueState.paused = true;
    pauseVoicePlayback();
    const st = document.getElementById('voice-status'); if (st) st.textContent = 'Pausado';
  };
  document.getElementById('btn-voice-resume').onclick = () => {
    speechSynthState.paused = false;
    if (typeof sceneAudioQueueState !== 'undefined') sceneAudioQueueState.paused = false;
    if (resumeVoicePlayback()) return;
    if (typeof sceneAudioQueueState !== 'undefined' && sceneAudioQueueState.playing) playNextSceneQueueItem();
    else speakNextChunk();
  };
  const btnSkipV = document.getElementById('btn-voice-skip');
  if (btnSkipV) btnSkipV.onclick = skipSceneAudioItem;
  const btnQueueV = document.getElementById('btn-voice-play-queue');
  if (btnQueueV) btnQueueV.onclick = () => { const n = playSceneAudioQueue(); showToast(`Lendo ${n} falas, uma voz para cada pessoa.`, 'ok'); };
  document.getElementById('btn-voice-stop').onclick = () => { stopVoice(); stopSceneAudioQueue(); };
  el.querySelectorAll('.opt-btn').forEach(btn => {
    btn.addEventListener('click', () => playOption(btn.dataset.opt, btn));
  });
  el.querySelectorAll('[data-foe-target]').forEach(b => b.addEventListener('click', () => { if (b.getAttribute('aria-pressed') !== 'true') aimAtFoe(b.dataset.foeTarget); }));
  bindVolunteers(el);
  bindFightParty(el, 'jogar-grupo', renderJogar);
  el.querySelectorAll('[data-fight-order]').forEach(b => b.addEventListener('click', () => sendFightOrder(b.dataset.fightOrder)));
  el.querySelectorAll('[data-fight-move]').forEach(b => b.addEventListener('click', () => sendFightMove(b.dataset.fightMove, b.dataset.fightTech === '1', b.dataset.fightOver === '1')));
  el.querySelectorAll('[data-move-tab]').forEach(tabBtn => tabBtn.addEventListener('click', () => {
    const id = tabBtn.dataset.moveTab || '';
    fightMoveTabId = id;
    const host = document.getElementById('cena-luta-golpes');
    if (!host) return;
    host.querySelectorAll('[data-move-tab]').forEach(t => {
      const on = t.dataset.moveTab === id;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    host.querySelectorAll('[data-move-panel]').forEach(p => {
      p.hidden = p.dataset.movePanel !== id;
    });
  }));
  document.getElementById('btn-submit-free-move').onclick = () => {
    const input = document.getElementById('free-move-input');
    const move = window.UVP_NARRATIVE_ENGINE.readFreeMove(input.value);
    // Falta dizer alguma coisa, ou a regra não deixa: a pergunta fica ao lado do campo e a cena não anda.
    if (!move.ok) {
      document.getElementById('free-move-ask').textContent = move.ask;
      input.focus();
      return;
    }
    const curNum = state.meta.sceneNumber;
    playAndShowScene(move.label, move.outcome, Object.assign({}, move.meta, {
      expectedSceneNumber: curNum,
      idempotencyKey: 'ui-free-' + curNum + '-' + move.label.slice(0, 32)
    }));
  };
  const timeHost = document.getElementById('jogar-tempo');
  const playMore = document.getElementById('jogar-mais');
  if (playMore) bindSheet(playMore, (open) => { playMoreOpen = open; });
  const recapGo = document.getElementById('resumo-seguir');
  if (recapGo) recapGo.onclick = () => { const box = document.getElementById('resumo-ao-abrir'); if (box && box.remove) box.remove(); };
  const readBtn = document.getElementById('btn-modo-leitura');
  if (readBtn) readBtn.onclick = () => {
    const on = window.UVP_A11Y.setReadingMode(!window.UVP_A11Y.readingModeOn());
    // Ligar é o toque que o iPhone pede para soltar a voz: a cena de agora já começa a ser lida.
    readingSpokenScene = on ? null : readingSpokenScene;
    if (!on && typeof stopSceneAudioQueue === 'function') stopSceneAudioQueue();
    if (typeof showToast === 'function') showToast(on ? 'Modo leitura: letra maior e a cena lida em voz alta.' : 'Modo leitura desligado.', 'info');
    renderJogar();
  };
  // Modo leitura: cada cena nova é lida uma vez, com a voz do narrador.
  if (reading && readingSpokenScene !== s.id && typeof playSceneAudioQueue === 'function') {
    readingSpokenScene = s.id;
    try { playSceneAudioQueue(); } catch (err) { /* sem voz no aparelho: a leitura segue só com a letra maior */ }
  }
  renderJogarExperienceOverlay(playMore && playMore.querySelector('.uvp-sheet-body'));
  if (typeof window !== 'undefined' && state.started) {
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar === 'function') {
      window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar(timeHost, 'uvp-time-control-jogar');
    }
    if (window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.renderJogarV6Strip === 'function') {
      window.UVP_ENGINES_V6.renderJogarV6Strip(timeHost);
    }
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.applyVisualAtmosphere === 'function') window.UVP_MEGA_UPGRADE.applyVisualAtmosphere();
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere === 'function') window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
  }
}

let missoesFilter = { status: 'Todas', q: '' };

let missoesConseqOpen = false, missoesFiosOpen = false, missoesInvasoesOpen = false;
function renderMissoes() {
  const el = document.getElementById('tab-missoes');
  if (!el) return;

  const activeCount = state.quests.filter(q => q.status === 'ativa').length;
  const doneCount = state.quests.filter(q => q.status === 'concluída' || q.status === 'concluida').length;
  const failedCount = state.quests.filter(q => q.status === 'falhada' || q.status === 'expirada').length;
  const dcWaiting = state.delayedConsequences.filter(d => d.status !== 'ativa').length;
  const dcActive = state.delayedConsequences.filter(d => d.status === 'ativa').length;

  const activeBounties = (state.bountyBoard || []).filter(b => b.status !== 'capturado');
  const activeDebts = (state.debts || []).filter(d => (d.amount || 0) > 0);
  const recentRumors = (state.rumors || []).slice(0, 4);
  const totalThreads = activeBounties.length + activeDebts.length + (state.mysteries || []).length + (state.deadlines || []).length;

  const qSearch = missoesFilter.q.trim().toLowerCase();
  const filteredQuests = state.quests.map(questView).filter(q => {
    const st = (q.status || 'ativa').toLowerCase();
    if (missoesFilter.status === 'Ativas' && st !== 'ativa') return false;
    if (missoesFilter.status === 'Concluídas' && st !== 'concluída' && st !== 'concluida') return false;
    if (missoesFilter.status === 'Falhadas' && st !== 'falhada' && st !== 'expirada') return false;
    if (!qSearch) return true;
    const blob = `${q.title} ${q.nextStep} ${q.island} ${q.origin} ${q.linkedNpc} ${q.linkedItem} ${q.linkedFaction} ${q.category}`.toLowerCase();
    return blob.includes(qSearch);
  });

  const statusBadge = (st) => {
    const s = (st || 'ativa').toLowerCase();
    if (s === 'concluída' || s === 'concluida') return 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40';
    if (s === 'falhada' || s === 'expirada') return 'bg-rose-500/20 text-rose-200 border-rose-500/40';
    return 'bg-amber-500/20 text-amber-200 border-amber-500/40';
  };

  const sevBadge = (sev) => {
    if (sev === 'Crítica') return 'bg-rose-500/25 text-rose-100 border-rose-400/50';
    if (sev === 'Alta') return 'bg-orange-500/20 text-orange-200 border-orange-400/40';
    return 'bg-sky-500/20 text-sky-200 border-sky-400/40';
  };

  el.innerHTML = `
    <!-- Diário de bordo (redesign de 30/12): título e três números grandes, sem painel de controle. -->
    <div class="card uvp-page-head space-y-4">
      <div>
        <h2 class="uvp-page-title">Diário de bordo</h2>
        <p class="uvp-page-sub">O que o bando aceitou, o que deve e o que ainda vem cobrar.</p>
      </div>
      <div class="uvp-tiles">
        <div class="uvp-tile uvp-tile-sun">
          <div class="uvp-tile-num">${activeCount}<span> de ${state.arc.activeMissionCap}</span></div>
          <div class="uvp-tile-label">Missões em curso</div>
          <div class="uvp-tile-note">${doneCount} feitas · ${failedCount} perdidas</div>
        </div>
        <div class="uvp-tile uvp-tile-coral">
          <div class="uvp-tile-num">${state.delayedConsequences.length}</div>
          <div class="uvp-tile-label">Consequências</div>
          <div class="uvp-tile-note">${dcWaiting} a caminho</div>
        </div>
        <div class="uvp-tile uvp-tile-tide">
          <div class="uvp-tile-num">${totalThreads}</div>
          <div class="uvp-tile-label">Cartazes e dívidas</div>
          <div class="uvp-tile-note">${activeBounties.length} cartazes · ${activeDebts.length} dívidas</div>
        </div>
      </div>

      ${(() => {
        const tracked = state.quests.find(x => x.id === state.trackedQuestId) || state.quests.find(x => x.isMain) || state.quests[0];
        if (!tracked) return '';
        const pct = Math.max(0, Math.min(100, Number(tracked.progressPct ?? (tracked.status === 'concluída' ? 100 : 20))));
        return `
        <div class="p-3.5 rounded-xl bg-gradient-to-r from-amber-500/12 via-slate-900/90 to-sky-500/10 border border-amber-400/40 space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-2">
              <span class="pill !py-0 !px-2 bg-amber-500/25 text-amber-100 border-amber-400/50">Seguindo agora</span>
              <strong class="text-amber-100 text-sm">${esc(tracked.title)}</strong>
              <span class="pill !py-0 !px-1.5 !text-[10px] bg-violet-500/20 text-violet-200 border-violet-400/40">Fase: ${esc(tracked.arcPhase || 'Começo')}</span>
            </div>
            <strong class="text-amber-300 tabular-nums">${pct}%</strong>
          </div>
          <div class="h-2 rounded-full bg-slate-950 border border-slate-800 overflow-hidden"><div class="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 transition-all" style="width:${pct}%"></div></div>
          <div class="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
            <span><strong class="text-emerald-300">Foco do Arco:</strong> ${esc(tracked.focusCrew || 'Desenvolvimento em grupo')}</span>
            
          </div>
        </div>`;
      })()}

      <div class="flex flex-wrap items-center gap-1.5 pt-1">
        ${['Todas', 'Ativas', 'Concluídas', 'Falhadas'].map(st => `<button data-mst="${st}" class="ms-filter-btn px-2.5 py-1 rounded-full text-[11px] border ${missoesFilter.status === st ? 'bg-amber-500/25 border-amber-400/60 text-amber-100 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${st}</button>`).join('')}
        <input id="ms-search" type="text" value="${esc(missoesFilter.q)}" aria-label="Filtrar por missão, ilha, pessoa ou item" placeholder="Filtrar por missão, ilha, pessoa ou item..." class="ml-auto px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 min-w-[220px]">
      </div>
    </div>

    ${(() => {
      const chapters = window.UVP_ARCS && typeof window.UVP_ARCS.diary === 'function' ? window.UVP_ARCS.diary() : [];
      if (!chapters.length) return '';
      const when = (c) => c.to === null ? `desde o dia ${c.from}` : `dias ${c.from} a ${c.to}`;
      return `
    <section id="diario-capitao" class="card p-4 space-y-2" aria-labelledby="diario-capitao-titulo">
      <h3 id="diario-capitao-titulo" class="font-display text-base font-bold text-amber-200">Diário do capitão</h3>
      <p class="text-[11px] text-slate-400">Cada capítulo da viagem: o que o bando fez, quem perdeu, o que passou a dever e as promessas.</p>
      ${chapters.map((c, i) => `
      <details class="uvp-fold uvp-chapter" data-chapter="${esc(c.id)}"${i === 0 ? ' open' : ''}>
        <summary><span><strong class="text-sm text-slate-100">${esc(c.title)}</strong><span class="block text-[11px] text-slate-400">${esc([c.place, when(c)].filter(Boolean).join(' · '))}</span></span></summary>
        <div class="space-y-1 pt-2 text-[12px] text-slate-200">
          ${c.ending ? `<p class="text-amber-100">${esc(c.ending)}</p>` : ''}
          ${c.lines.map(l => `<p>${esc(l)}</p>`).join('')}
        </div>
      </details>`).join('')}
    </section>`;
    })()}

    <div class="grid lg:grid-cols-3 gap-4 text-xs">
      <!-- Coluna 1 & 2: Missões da História -->
      <div class="lg:col-span-2 card p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-base font-bold text-amber-200">Registro de Missões (${filteredQuests.length})</h3>
        </div>
        <div class="space-y-2.5 max-h-[520px] overflow-y-auto scroll-thin pr-1">
          ${filteredQuests.length ? filteredQuests.map(q => `
            <div class="dossier-card p-3.5 space-y-2">
              ${illustrationThumb('cena', { name: q.title, look: [q.nextStep, q.impact].filter(Boolean).join(' ') })}
              <div class="flex flex-wrap items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <strong class="text-sm text-slate-100">${esc(q.title)}</strong>
                    <span class="pill !py-0 !px-1.5 !text-[9px] bg-violet-500/20 text-violet-200 border-violet-500/30">${esc(q.category)}</span>
                    <span class="pill !py-0 !px-1.5 !text-[9px] ${statusBadge(q.status)}">${esc((q.status || 'ativa').toUpperCase())}</span>
                  </div>
                  <div class="text-[10px] text-slate-400 mt-0.5">Ilha: <span class="text-slate-200">${esc(q.island)}</span> · Origem: <span class="text-slate-200">${esc(q.origin)}</span></div>
                </div>
                <div class="flex items-center gap-1.5">
                  <span class="pill !py-0 !px-1.5 !text-[9px] bg-slate-800 text-amber-200">${esc(q.arcPhase || (q.status === 'concluída' ? 'Fim' : 'Começo'))} · ${Math.max(0, Math.min(100, Number(q.progressPct ?? (q.status === 'concluída' ? 100 : 20))))}%</span>
                  <button data-track-qid="${esc(q.id)}" class="ms-track-btn px-2 py-0.5 rounded text-[10px] font-semibold border ${state.trackedQuestId === q.id ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-900 text-amber-200 border-amber-400/40'}">${state.trackedQuestId === q.id ? 'Seguindo' : 'Seguir'}</button>
                </div>
              </div>
              <div class="h-1.5 rounded-full bg-slate-950 overflow-hidden"><div class="h-full bg-gradient-to-r from-amber-400 to-emerald-400" style="width:${Math.max(0, Math.min(100, Number(q.progressPct ?? (q.status === 'concluída' ? 100 : 20))))}%"></div></div>
              ${q.focusCrew ? `<div class="text-[10px] text-violet-200"><strong>Foco de desenvolvimento:</strong> ${esc(q.focusCrew)} (todos participam)</div>` : ''}
              <div class="text-[11px] text-emerald-200/95"><strong>Próximo passo conhecido:</strong> ${esc(q.nextStep)}</div>
              <div class="text-[11px] text-slate-300"><strong>Impacto no mundo:</strong> ${esc(q.impact)}</div>
              <div class="grid sm:grid-cols-3 gap-1.5 pt-1 text-[10px]">
                <div class="p-1.5 rounded bg-slate-950/70 border border-slate-800/80"><span class="text-emerald-300">NPC:</span> ${esc(q.linkedNpc)}</div>
                <div class="p-1.5 rounded bg-slate-950/70 border border-slate-800/80"><span class="text-amber-300">Item:</span> ${esc(q.linkedItem)}</div>
                <div class="p-1.5 rounded bg-slate-950/70 border border-slate-800/80"><span class="text-sky-300">Facção:</span> ${esc(q.linkedFaction)}</div>
              </div>
              ${(q.progressLog || []).length ? `<div class="pt-1.5 border-t border-slate-800/70 space-y-0.5">${q.progressLog.slice(0, 3).map(pl => `<div class="text-[10px] text-slate-400"><span class="text-amber-200/90">[Dia ${pl.day}]</span> ${esc(pl.text)}</div>`).join('')}</div>` : ''}
            </div>
          `).join('') : '<div class="p-4 rounded-lg bg-slate-900/70 border border-slate-800 text-slate-400">Nenhuma missão corresponde ao filtro atual. Novas missões surgem apenas conforme os acontecimentos da história.</div>'}
        </div>
      </div>

      <!-- Coluna 3: Consequências Atrasadas (Read-Only) em folha -->
      <details id="missoes-conseq-fold" class="uvp-fold uvp-play-more" data-no-fold="1"${missoesConseqOpen ? ' open' : ''}>
        <summary id="missoes-conseq-btn"><span class="text-sm font-bold text-rose-200">Consequências da História (${state.delayedConsequences.length})</span></summary>
        ${sheetHtml('missoes-conseq', 'Consequências da História', `
          <p class="text-xs text-slate-400">O que o bando fez e ainda não voltou para cobrar.</p>
          <div class="space-y-2 text-xs">
            ${state.delayedConsequences.length ? state.delayedConsequences.map(dc => `
              <div class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
                <div class="flex items-start justify-between gap-2">
                  <strong class="text-slate-100 leading-snug">${esc(dc.title)}</strong>
                  <span class="pill shrink-0 !py-0 !px-1.5 text-xs ${dc.status === 'ativa' ? 'bg-rose-500/25 text-rose-100 border-rose-400/50' : 'bg-amber-500/20 text-amber-200 border-amber-400/40'}">${dc.status === 'ativa' ? 'ATIVA' : `em ${dc.turnsLeft}d`}</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                  <span class="pill !py-0 !px-1 text-xs ${sevBadge(dc.severity || 'Média')}">${esc(dc.severity || 'Média')}</span>
                  <span>${esc(dc.origin || dc.linkedSystem || 'Evento do mundo vivo')}</span>
                </div>
              </div>
            `).join('') : '<div class="text-slate-400">Nada a caminho, que se saiba.</div>'}
          </div>
        `)}
      </details>
    </div>

    <details id="missoes-fios-fold" class="uvp-fold uvp-play-more" data-no-fold="1"${missoesFiosOpen ? ' open' : ''}>
      <summary id="missoes-fios-btn"><span class="text-sm font-bold text-amber-200">Cartazes (${activeBounties.length}), dívidas (${activeDebts.length}) e rumores (${recentRumors.length})</span></summary>
      ${sheetHtml('missoes-fios', 'Cartazes, dívidas e rumores', `
        <div class="grid md:grid-cols-3 gap-3 text-xs">
          <div class="space-y-1.5">
            <h3 class="font-bold uppercase text-amber-300 text-xs">Cartazes de Recompensa (${activeBounties.length})</h3>
            ${activeBounties.length ? activeBounties.map(b => `<div class="p-2 rounded bg-slate-950/70 border border-slate-800 flex justify-between gap-2"><span class="truncate"><strong>${esc(b.target)}</strong> · ${esc(b.sea)}</span><span class="text-amber-300 shrink-0">${esc(b.status)}</span></div>`).join('') : '<div class="text-slate-400">Nenhum cartaz ativo.</div>'}
          </div>
          <div class="space-y-1.5">
            <h3 class="font-bold uppercase text-rose-300 text-xs">Dívidas (${activeDebts.length})</h3>
            ${activeDebts.length ? activeDebts.map(d => `<div class="p-2 rounded bg-slate-950/70 border border-slate-800 flex justify-between gap-2"><span class="truncate">${esc(d.title)}</span><strong class="text-rose-200 shrink-0">${fmtBerries(d.amount)}</strong></div>`).join('') : '<div class="text-slate-400">Nenhuma dívida em aberto.</div>'}
          </div>
          <div class="space-y-1.5">
            <h3 class="font-bold uppercase text-sky-300 text-xs">Rumores Recentes (${recentRumors.length})</h3>
            ${recentRumors.length ? recentRumors.map(r => `<div class="p-2 rounded bg-slate-950/70 border border-slate-800"><div class="text-xs text-sky-300 font-semibold">${esc(r.source)} · Dia ${r.day}</div><div class="text-xs text-slate-300">${esc(r.spreadVersion || r.trueVersion)}</div></div>`).join('') : '<div class="text-slate-400">Sem rumores em circulação.</div>'}
          </div>
        </div>
      `)}
    </details>

    ${(() => {
      const invData = (window.UVP_LIVING_WORLD && typeof window.UVP_LIVING_WORLD.recentInvasions === 'function')
        ? window.UVP_LIVING_WORLD.recentInvasions(10)
        : { moves: [], breaches: [], totalZones: 0 };
      const invCount = invData.moves.length + invData.breaches.length;
      return `
      <details id="missoes-invasoes-fold" class="uvp-fold uvp-play-more" data-no-fold="1"${missoesInvasoesOpen ? ' open' : ''}>
        <summary id="missoes-invasoes-btn"><span class="text-sm font-bold text-violet-200">Invasões e Alertas das Fendas (${invCount})</span></summary>
        ${sheetHtml('missoes-invasoes', 'Invasões e Alertas das Fendas', `
          <p class="text-xs text-slate-400">Portal do Vazio, Zonas Perigosas e Fenda Rubra (${invData.totalZones} zonas vigiadas).</p>
          <div class="space-y-2 text-xs">
            ${invData.moves.length ? invData.moves.map(mv => `
              <div class="p-2.5 rounded-lg bg-slate-950/80 border border-violet-500/35 space-y-1">
                <div class="flex items-center justify-between gap-2">
                  <strong class="text-violet-200">${esc(mv.name || mv.id)}</strong>
                  <span class="pill !py-0 !px-1.5 text-xs bg-rose-500/20 text-rose-200 border-rose-400/40">Dia ${mv.day} · ${esc(mv.sea || '')}</span>
                </div>
                <p class="text-slate-300">${esc(mv.text)}</p>
              </div>
            `).join('') : '<div class="text-slate-400">Nenhuma invasão recente registrada nos mares.</div>'}
            ${invData.breaches.length ? `
              <div class="pt-1 space-y-1">
                <h3 class="font-bold uppercase text-rose-300 text-xs">Zonas em Brecha ou Colapso (${invData.breaches.length})</h3>
                ${invData.breaches.slice(0, 6).map(z => `<div class="p-2 rounded bg-slate-950/80 border border-rose-500/35 flex items-center justify-between gap-2"><span class="truncate"><strong>${esc(z.name)}</strong> · ${esc(z.specialZone)} (${esc(z.sea)})</span><span class="text-rose-200 shrink-0 tabular-nums">${z.containment.level}/100 · ${esc(z.containment.status)}</span></div>`).join('')}
              </div>` : ''}
          </div>
        `)}
      </details>`;
    })()}
  `;

  const cFold = el.querySelector('#missoes-conseq-fold');
  if (cFold) bindSheet(cFold, (open) => { missoesConseqOpen = open; });
  const fFold = el.querySelector('#missoes-fios-fold');
  if (fFold) bindSheet(fFold, (open) => { missoesFiosOpen = open; });
  const iFold = el.querySelector('#missoes-invasoes-fold');
  if (iFold) bindSheet(iFold, (open) => { missoesInvasoesOpen = open; });
  el.querySelectorAll('.ms-filter-btn').forEach(b => b.onclick = () => { missoesFilter.status = b.dataset.mst; renderMissoes(); });
  el.querySelectorAll('.ms-track-btn').forEach(b => b.onclick = () => {
    state.trackedQuestId = b.dataset.trackQid;
    saveState(); renderMissoes();
    showToast('Missão ativa selecionada para acompanhamento!', 'ok');
  });
  const msInput = document.getElementById('ms-search');
  if (msInput) msInput.oninput = e => { missoesFilter.q = e.target.value; renderMissoes(); };
}

/** Calor de facção em palavras para a tela (o número vai junto, em cinza). */
function livingHeatWord(h) {
  const n = Number(h) || 0;
  return n >= 4 ? 'Em alerta' : n >= 2 ? 'Agindo' : 'De olho';
}

/** Como a tela chama cada relação com o bando do Chapéu de Palha e cada escolha num marco dele. */
const STRAW_HAT_UI = Object.freeze({
  relation: Object.freeze({ inimigo: 'Inimigos', rival: 'Rivais', neutro: 'Desconhecidos', amizade: 'Amigos', aliado: 'Aliados' }),
  tone: Object.freeze({ inimigo: 'bg-rose-500/20 text-rose-200', rival: 'bg-amber-500/20 text-amber-200', neutro: 'bg-slate-800 text-slate-200', amizade: 'bg-sky-500/20 text-sky-200', aliado: 'bg-emerald-500/20 text-emerald-200' }),
  choice: Object.freeze({ ajudar: 'o bando ajudou', atrapalhar: 'o bando atrapalhou', lucrar: 'o bando lucrou', assistir: 'o bando assistiu', entregar: 'o bando contou à Marinha' })
});

/** Cartão do bando do Chapéu de Palha na aba Mundo. Só leitura de factionsView().strawHat. */
function strawHatPanelHtml() {
  const LW = window.UVP_LIVING_WORLD;
  if (!LW || typeof LW.factionsView !== 'function') return '';
  const s = LW.factionsView().strawHat;
  return `
    <div id="mundo-chapeu-de-palha" class="card p-4 space-y-2 text-xs">
      ${illustrationThumb('bandeira', { name: 'Bando do Chapéu de Palha', look: 'liberdade, aventura e um chapéu de palha' })}
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">Bando do Chapéu de Palha</h3>
        <span class="pill ${STRAW_HAT_UI.tone[s.relation] || STRAW_HAT_UI.tone.neutro}">Com o bando: ${esc(STRAW_HAT_UI.relation[s.relation] || s.relation)}</span>
      </div>
      ${s.last ? `<div class="text-slate-300"><strong class="text-slate-400">Última notícia:</strong> ${esc(s.last.title)}, em ${esc(s.last.islandName)} (dia ${s.last.day})${STRAW_HAT_UI.choice[s.last.player] ? `. <span class="text-amber-200">Lá, ${esc(STRAW_HAT_UI.choice[s.last.player])}.</span>` : ''}</div>` : '<div class="text-slate-400">Nenhuma notícia deles por enquanto.</div>'}
      ${s.next ? `<div class="text-sky-200"><strong class="text-slate-400">Vistos a caminho de:</strong> ${esc(s.next.islandName)} (${esc(s.next.region)}), ${s.next.days ? `em ${s.next.days} dia${s.next.days === 1 ? '' : 's'}` : 'hoje'}.</div>` : ''}
    </div>`;
}

/** Cor do laço com uma cultura (CULTURE_BONDS) e o que o bando fez num marco dela. */
const CULTURE_UI = Object.freeze({
  tone: (bond) => bond >= 3 ? 'bg-emerald-500/20 text-emerald-200' : bond > 0 ? 'bg-sky-500/20 text-sky-200' : bond <= -3 ? 'bg-rose-500/20 text-rose-200' : bond < 0 ? 'bg-amber-500/20 text-amber-200' : 'bg-slate-800 text-slate-200',
  days: (n) => n ? `em ${n} dia${n === 1 ? '' : 's'}` : 'hoje'
});

/** Cartão das culturas na aba Mundo: só as que já deram o que falar. Só leitura de UVP_CULTURE_ENGINE.view(). */
function culturesPanelHtml() {
  const CE = window.UVP_CULTURE_ENGINE;
  if (!CE) return '';
  // Corsários têm o cartão do Chapéu de Palha; aqui entram só pelo laço.
  const all = CE.view().map(c => Object.assign({}, c, { last: c.index ? c.milestones[0] : null }));
  const rows = all.filter(c => c.bond || c.last || c.next);
  const quiet = all.length - rows.length;
  return `
    <div id="mundo-culturas" class="card p-4 space-y-2 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">As culturas do mar</h3>
        <span class="text-slate-400">História completa no Códex</span>
      </div>
      ${rows.map(c => `
        <div class="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1">
          ${c.last ? illustrationThumb('cena', { name: c.last.title, look: c.last.text }) : ''}
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100">${esc(c.name)}</strong>
            <span class="pill ${CULTURE_UI.tone(c.bond)}">${esc(c.bondLabel)}</span>
          </div>
          ${c.last ? `<div class="text-slate-300"><strong class="text-slate-400">Última notícia:</strong> ${esc(c.last.title)}, em ${esc(c.last.islandName)} (dia ${c.last.day})${STRAW_HAT_UI.choice[c.last.act] ? `. <span class="text-amber-200">Lá, ${esc(STRAW_HAT_UI.choice[c.last.act])}.</span>` : ''}</div>` : ''}
          ${c.next ? `<div class="text-sky-200"><strong class="text-slate-400">Falam de:</strong> ${esc(c.next.islandName)} (${esc(c.next.region)}), ${CULTURE_UI.days(c.next.days)}.</div>` : ''}
        </div>`).join('')}
      ${quiet ? `<div class="text-slate-400">${rows.length ? `Das outras ${quiet}, nada chegou ao navio ainda.` : 'Nada chegou ao navio ainda. O mundo anda mesmo assim.'}</div>` : ''}
    </div>`;
}

/** Situação do capitão com os assentos do mundo: convite, pacto e ordem, ou trono. Só leitura. */
function playerSeatHtml() {
  const LW = window.UVP_LIVING_WORLD;
  if (!LW || typeof LW.factionsView !== 'function') return '';
  const s = LW.factionsView().seats;
  const days = (n) => n === 0 ? 'hoje' : `${n} dia${n === 1 ? '' : 's'}`;
  let text = '';
  if (s.emperorSeat) text = 'O capitão é um dos quatro Imperadores.';
  else if (s.status === 'convite') text = `O Governo ofereceu o assento ${s.seat}. A carta espera resposta em qualquer porto do Governo (${days(s.offerDays)}).`;
  else if (s.status === 'pacto') text = s.order ? `Ordem do Governo: caçar ${s.order.name}, ${s.order.region} (${days(s.order.days)}).` : 'Pacto em vigor. Os cartazes do bando estão suspensos, e nenhuma ordem chegou.';
  else if (s.burned) text = 'O pacto com o Governo acabou, e ele não oferece duas vezes.';
  return text ? `<div id="mundo-assento-do-capitao" class="p-2 rounded bg-sky-950/40 border border-sky-500/35 text-[11px] text-sky-100">${esc(text)}</div>` : '';
}

/**
 * Painel das facções do mundo vivo (Pacote V): meta, próximo passo, calor, como veem o bando e o último
 * movimento. Só leitura de UVP_LIVING_WORLD.
 */
function livingFactionsPanelHtml() {
  const LW = window.UVP_LIVING_WORLD;
  if (!LW || typeof LW.factionsView !== 'function') return '<div class="text-slate-400 text-xs">Mundo vivo indisponível.</div>';
  const v = LW.factionsView();
  const stepText = (t) => (typeof FACTION_STEP_SCENE_TEXT !== 'undefined' && FACTION_STEP_SCENE_TEXT[t]) || String(t || '').toLowerCase();
  const standingCls = { hostil: 'bg-rose-500/20 text-rose-200', desconfiada: 'bg-amber-500/20 text-amber-200', neutra: 'bg-slate-800 text-slate-200', respeitada: 'bg-sky-500/20 text-sky-200', aliada: 'bg-emerald-500/20 text-emerald-200' };
  const hunts = v.hunts.filter(h => h.target === 'crew:PLAYER');
  return `
    <div id="mundo-faccoes" class="space-y-2">
      ${v.blockades.length || hunts.length ? `<div class="p-2 rounded bg-rose-950/40 border border-rose-500/35 text-[11px] text-rose-100 space-y-0.5">
        ${v.blockades.map(b => `<div>Bloqueio ${esc(b.region)} (${esc((state.factions.find(f => f.id === b.fac) || {}).name || b.fac)}) até o dia ${b.untilDay}.</div>`).join('')}
        ${hunts.map(h => `<div>Caçada ao bando ${esc(h.region)} (${esc((state.factions.find(f => f.id === h.fac) || {}).name || h.fac)}) até o dia ${h.untilDay}.</div>`).join('')}
      </div>` : ''}
      ${v.factions.map(f => {
        const sd = LW.standingWith(f.id);
        return `
        <div class="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs space-y-1" data-faction="${esc(f.id)}">
          ${illustrationThumb('bandeira', { id: f.id, name: f.name, look: f.meta })}
          <div class="flex flex-wrap items-center justify-between gap-1">
            <span class="font-bold text-slate-100">${esc(f.name)}</span>
            <span class="flex flex-wrap gap-1">
              <span class="pill ${f.heat >= 4 ? 'bg-rose-500/20 text-rose-200' : f.heat >= 2 ? 'bg-amber-500/20 text-amber-200' : 'bg-slate-800 text-slate-300'}">${livingHeatWord(f.heat)} <span class="text-slate-400 tabular-nums">${f.heat}/5</span></span>
              <span class="pill ${standingCls[sd.id] || 'bg-slate-800 text-slate-200'}">Com o bando: ${esc(sd.label)}</span>
            </span>
          </div>
          <div class="text-[11px] text-slate-300"><strong class="text-slate-400">Meta:</strong> ${esc(f.meta)}</div>
          <div class="text-[11px] text-violet-200"><strong class="text-slate-400">Próximo passo:</strong> ${esc(stepText(f.next))}${f.pending && f.pending.waiting ? ' <span class="text-slate-400">(esperando: ' + esc(f.pending.waiting) + ')</span>' : ''} <span class="text-slate-500 tabular-nums">· relógio ${f.clock}/${f.maxClock}</span></div>
          ${f.lastAction ? `<div class="text-[11px] text-emerald-300">${esc(f.lastAction)}</div>` : ''}
          ${f.heat > 0 ? `<button type="button" data-truce="${esc(f.id)}" class="${DESK_BTN} bg-amber-500/20 border-amber-400/40 text-amber-200">Negociar trégua</button>` : ''}
        </div>`;
      }).join('')}
    </div>`;
}

/**
 * Jornal do dia (edição entregue), cartazes BNT e a faixa de cada facção com o bando (Pacote V).
 * Só leitura de UVP_LIVING_WORLD.pressView; a verdade por trás da notícia nunca aparece aqui.
 */
function livingPressPanelHtml() {
  const LW = window.UVP_LIVING_WORLD;
  if (!LW || typeof LW.pressView !== 'function') return '<div class="text-slate-400 text-xs">Jornal indisponível.</div>';
  const pv = LW.pressView();
  const ed = pv.edition;
  const item = (n, big) => n ? `<div class="p-2 rounded bg-slate-950/80 border border-slate-800 space-y-0.5">
      ${big ? illustrationThumb('cena', { name: n.headline, look: [n.headline, n.subtitulo].filter(Boolean).join('. ') }) : ''}
      ${n.chapeu ? `<div class="text-[9px] uppercase tracking-widest text-amber-300">${esc(n.chapeu)}</div>` : ''}
      <div class="${big ? 'font-display text-sm font-bold text-amber-100' : 'font-semibold text-slate-100'}">${esc(n.headline)}</div>
      ${big && n.subtitulo ? `<div class="text-[11px] text-slate-300">${esc(n.subtitulo)}</div>` : ''}
      <div class="text-[10px] text-slate-500">${esc(n.source || n.fonte || '')} · dia ${n.day}</div>
    </div>` : '';
  const posterState = { ativo: 'Procurado', capturado: 'Capturado', suspensa: 'Suspensa', morto: 'Morto' };
  return `
    <div id="mundo-jornal" class="space-y-3 text-xs">
      ${ed ? `<div class="space-y-1.5">
        <div class="text-[10px] text-slate-400">Edição nº ${ed.no || ed.edition || ''} · dia ${ed.day}${pv.waiting ? ` · ${pv.waiting} notícia(s) ainda a caminho` : ''}</div>
        ${item(ed.leadNews, true)}
        ${ed.columnNews.length ? `<div class="grid sm:grid-cols-2 gap-1.5">${ed.columnNews.map(n => item(n, false)).join('')}</div>` : ''}
        ${ed.noteNews.length ? `<div class="space-y-1">${ed.noteNews.map(n => `<div class="text-[11px] text-slate-300">• ${esc(n.headline)} <span class="text-slate-500">(${esc(n.source || n.fonte || '')})</span></div>`).join('')}</div>` : ''}
      </div>` : `<div class="text-slate-400">Nenhuma edição chegou ao navio ainda${pv.waiting ? ` (${pv.waiting} notícia(s) a caminho)` : ''}.</div>`}
      <div class="space-y-1.5">
        <div class="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">Cartazes do bando (${pv.posters.length})</div>
        ${pv.posters.length ? `<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">${pv.posters.map(p => `
          <div class="uvp-wanted-poster rounded-lg p-2 text-center space-y-0.5" data-poster="${esc(p.id)}">
            ${illustrationButton('pessoa', { name: p.alvo === 'crew:capitao' ? captainDisplayName() : p.nomeImpresso }, 'w-16 h-16 object-cover', { box: 'mx-auto' })}
            <div class="uvp-wanted-ink text-[9px] font-bold uppercase tracking-widest">${esc(posterState[p.estado] || p.estado)}</div>
            <div class="uvp-wanted-ink text-xs font-bold truncate">${esc(p.nomeImpresso)}</div>
            <div class="text-[9px] opacity-80 truncate">${esc(p.bando || '')}</div>
            <div class="uvp-wanted-ink text-[11px] font-bold tabular-nums">${esc(p.valorTexto)}</div>
            <div class="text-[8px] uppercase opacity-70">${esc(String(p.condicao || '').replace(/-/g, ' '))} · ${esc(p.id)}</div>
          </div>`).join('')}</div>` : '<div class="text-slate-400">O bando ainda não tem cartaz.</div>'}
        <div class="text-[10px] text-slate-400">Recompensa total: <strong class="text-amber-200">${esc(fmtBerries(pv.totalBounty))}</strong> · Resposta: ${esc(pv.response)}</div>
      </div>
      <div class="space-y-1">
        <div class="text-[10px] uppercase tracking-wider text-sky-300 font-semibold">Como cada facção vê o bando</div>
        <div class="flex flex-wrap gap-1">${pv.standings.map(sd => `<span class="pill bg-slate-900 border border-slate-800 text-slate-200 text-[10px]">${esc(sd.name)}: ${esc(sd.label)}</span>`).join('')}</div>
      </div>
    </div>`;
}

/** Por que o preço do porto está assim: as partes do preço de islandMarketView (mar, tempo, bloqueio, faixa). */
function livingMarketPartsHtml() {
  const m = typeof islandMarketView === 'function' ? islandMarketView(state) : null;
  if (!m || !Array.isArray(m.parts)) return '';
  const pct = (x) => { const d = Math.round((Number(x) - 1) * 100); return (d > 0 ? '+' : '') + d + '%'; };
  return `<div id="mundo-mercado-partes" class="text-[10px] text-slate-400 pt-1">Preço em ${esc(m.name)}: ${m.parts.map(p => `<span class="pill !py-0 !px-1.5 ${p.standing === 'hostil' ? 'bg-rose-500/20 text-rose-200' : p.standing === 'aliada' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-slate-900 text-slate-300'} mr-1">${esc(p.label)} ${pct(p.mult)}</span>`).join('')}</div>`;
}

function renderMundo() {
  const el = document.getElementById('tab-mundo');
  const pendingNews = state.morgansNews.filter(n => n.scope === 'acumulando').length;
  el.innerHTML = `
    <div class="card p-4 flex flex-wrap items-center justify-between gap-3 border-sky-500/40">
      <div>
        <h2 class="font-display text-base font-bold text-sky-200">O mundo no dia ${state.worldDay}</h2>
        <p class="text-xs text-slate-400">Marinha, facções e outros bandos seguem a própria vida, com ou sem você por perto.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span class="pill bg-amber-500/15 border-amber-400/35 text-amber-200">${pendingNews ? `${pendingNews} notícia${pendingNews > 1 ? 's' : ''} por sair no jornal` : 'Jornal em dia'}</span>
      </div>
    </div>

    <div class="card p-4 space-y-3 border-violet-500/40">
      ${interactionRulesHtml()}
    </div>

    ${renderWorstGenerationCard()}

    <div class="card p-4 space-y-2 text-xs">
      <h3 class="font-bold uppercase tracking-wider text-sky-300">Navio do bando</h3>
      ${hasOwnShip() ? '' : '<div class="text-[11px] text-slate-400">O bando ainda não tem navio.</div>'}
      <div class="grid grid-cols-3 gap-2 text-center"${hasOwnShip() ? '' : ' hidden'}>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Casco</div><div class="font-bold text-sky-200">${(state.shipParts || {}).casco ?? state.meta.hull}%</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Mastro</div><div class="font-bold text-sky-200">${(state.shipParts || {}).mastro ?? 100}%</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Leme</div><div class="font-bold text-sky-200">${(state.shipParts || {}).leme ?? 100}%</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Canhões</div><div class="font-bold text-amber-200">${(state.shipParts || {}).canhoes ?? 100}%</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Pólvora</div><div class="font-bold text-rose-200">${(state.shipParts || {}).polvora ?? 20}</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Madeira</div><div class="font-bold text-emerald-200">${(state.shipParts || {}).madeira ?? 10}</div></div>
      </div>
    </div>

        <div class="card p-4 space-y-2 text-xs">
      <h3 class="font-bold uppercase tracking-wider text-amber-300">Histórico da sua tripulação (${(state.playerCrewHistory || []).length})</h3>
      <div class="space-y-1.5 max-h-40 overflow-y-auto scroll-thin" tabindex="0" role="region" aria-label="Histórico da tripulação">
        ${(state.playerCrewHistory || []).length ? state.playerCrewHistory.map(h => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><span class="pill !py-0 !px-1 !text-[9px] bg-slate-800 text-amber-200 mr-1">Dia ${h.day} · ${esc(h.event)}</span><strong>${esc(h.who)}:</strong> ${esc(h.detail)}</div>`).join('') : '<div class="text-slate-400">Nenhum marco de membro registrado ainda.</div>'}
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4">
      <div class="card p-4 space-y-2.5">
        <h3 class="text-xs font-bold uppercase tracking-wider text-rose-300">O que as facções querem</h3>
        ${livingFactionsPanelHtml()}
      </div>

      <div class="space-y-4">
        ${strawHatPanelHtml()}
        ${culturesPanelHtml()}
        <div class="card p-4 space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">Boatos do porto</h3>
          <div class="space-y-2 max-h-56 overflow-y-auto scroll-thin text-xs" tabindex="0" role="region" aria-label="Boatos do porto">
            ${state.rumors.length ? state.rumors.map(r => `
              <div class="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-0.5">
                <div class="text-[10px] text-amber-300 font-semibold">Dia ${r.day} · ${esc(r.source)}</div>
                <div class="text-slate-300">${esc(r.spreadVersion)}</div>
                <div class="gm-only text-slate-400"><strong class="text-emerald-300">Verdade:</strong> ${esc(r.trueVersion)}</div>
              </div>
            `).join('') : '<div class="text-slate-400">Nenhum boato chegou ao bando ainda.</div>'}
          </div>
        </div>

        <div class="card p-4 space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-sky-300">Tempo nas rotas</h3>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] pb-2">
            ${(state.routeWeather || []).map(rw => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><strong class="text-slate-200">${esc(rw.sea)}</strong><div class="text-sky-300">${esc(rw.weather)}</div><div class="text-[10px] text-slate-400">${esc(rw.effect)}</div></div>`).join('')}
          </div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300 pt-1">Alcunhas (${(state.epithets || []).length})</h3>
          <div class="text-[11px] text-slate-400 pb-2">${(state.epithets || []).length ? state.epithets.map(ep => `<span class="pill bg-amber-500/20 text-amber-200 mr-1">${esc(ep)}</span>`).join('') : 'Nenhuma alcunha pública ainda — o Jornal do Morgans cria conforme seus feitos.'}</div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-emerald-300">Preços do porto</h3>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            ${state.economy.map(e => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-300 truncate">${esc(e.item)}</div><div class="font-bold text-amber-300">${e.price} B$ <span class="text-[10px] font-normal ${e.trend === 'subindo' ? 'text-rose-300' : e.trend === 'caindo' ? 'text-emerald-300' : 'text-slate-400'}">(${e.trend})</span></div></div>`).join('')}
          </div>
          ${livingMarketPartsHtml()}
        </div>
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4">
      <div class="card p-4 space-y-2">
        <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">Jornal, cartazes e faixas</h3>
        ${livingPressPanelHtml()}
      </div>
      <div class="card p-4 space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-sky-300">Outros bandos (${state.otherCrews.length})</h3>
        </div>
        <div class="space-y-1.5 max-h-60 overflow-y-auto scroll-thin" tabindex="0" role="region" aria-label="Tripulações vivas">
          ${state.otherCrews.map(c => `
            <div class="p-2.5 rounded bg-slate-900 border border-slate-800 text-xs space-y-0.5">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <strong>${esc(c.name)}</strong>
                <span class="flex items-center gap-1"><span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(c.tier || 'C')}">${esc(c.tier || 'C')}</span><span class="text-[10px] text-amber-300">Poder ${c.power || 50}</span></span>
              </div>
              <div class="text-[10px] text-violet-300">${esc(c.culture)} · ${esc(c.sea)} · ${c.members || 5} trip.</div>
              <div class="text-[11px] text-slate-300">${esc(c.status)}</div>
            </div>
          `).join('')}
        </div>
        <div class="grid grid-cols-2 gap-2 pt-1 text-[11px]">
          ${state.regionReputations.map(rr => `<div class="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>${esc(rr.region)}</span><span class="text-slate-400">${esc(rr.stance)} (${rr.score})</span></div>`).join('')}
        </div>
      </div>
    </div>
    <div class="card p-4 space-y-2.5">
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-bold uppercase tracking-wider text-violet-300">Acontecidos no caminho (${(state.rareEvents || []).length})</h3>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto scroll-thin text-xs" tabindex="0" role="region" aria-label="Eventos aleatórios vivos">
        ${(state.rareEvents || []).length ? state.rareEvents.map(ev => `
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
            <div class="flex items-center justify-between gap-1">
              <span class="pill ${ev.kind === 'boa' || ev.kind === 'aliado' ? 'bg-emerald-500/20 text-emerald-200' : ev.kind === 'ruim' || ev.kind === 'inimigo' ? 'bg-rose-500/20 text-rose-200' : 'bg-amber-500/20 text-amber-200'}">${esc(ev.label || 'Evento')}</span>
              <span class="text-[10px] text-slate-400">Dia ${ev.day}</span>
            </div>
            <div class="font-bold text-slate-100">${esc(ev.title)}</div>
            <div class="text-[11px] text-slate-400">${esc(ev.desc || ev.note || '')}</div>
            ${ev.result ? `<div class="text-[11px] text-amber-300 font-semibold">${esc(ev.result)}</div>` : ''}
          </div>
        `).join('') : '<div class="text-slate-400">Nada fora do comum por enquanto.</div>'}
      </div>
    </div>
    <div class="grid lg:grid-cols-3 gap-4">
      <div class="card p-4 space-y-2 lg:col-span-2">
        <div class="flex flex-wrap items-center justify-between gap-x-3">
          <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">Corsários do Governo (7 assentos)</h3>
          <span class="text-[10px] text-amber-300/90">O jornal conta quando um assento muda de dono</span>
        </div>
        <div class="p-2 rounded bg-slate-950/80 border border-amber-500/30 text-[10px] text-slate-300"><strong class="text-amber-200">Cargo não se pega à distância.</strong> O trono de um <strong>Imperador</strong> muda para quem o vence de perto. O assento de <strong>Corsários do Governo</strong> vem por <strong>convite do Governo</strong>, para quem tem feitos, fama e poder depois do arco 5.</div>
        ${playerSeatHtml()}
        <div class="grid sm:grid-cols-2 gap-2 text-xs">
          ${(state.shichibukai || []).map(sh => `
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="font-bold text-slate-100 truncate">#${sh.seat} ${esc(sh.name)}</div>
                <div class="text-[10px] text-slate-400">${esc(sh.origin)} · ${esc(sh.note)}</div>
              </div>
              <span class="pill shrink-0 !py-0.5 !px-2 !text-[9px] ${sh.status === 'vago' ? 'bg-slate-800 border-amber-400/40 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${sh.status === 'vago' ? 'Vago' : sh.origin === 'Jogador' ? 'Capitão' : 'Ocupado'}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="space-y-4">
        <div class="card p-4 space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-rose-300">Imperadores (4 · SSS)</h3>
          <div class="space-y-1.5 text-xs">
            ${(state.yonkou || []).map(y => `
              <div class="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                <div class="min-w-0"><div class="font-bold text-rose-100 truncate">${esc(y.name)}</div><div class="text-[10px] text-slate-400">${esc(y.territory)} · P${y.power} · <span class="${y.status === 'em disputa' ? 'text-amber-300' : 'text-emerald-300'}">${esc(y.status || 'ativo')}</span></div></div>
                <span class="pill shrink-0 !py-0.5 !px-2 !text-[9px] bg-slate-900 border-rose-500/35 text-rose-200">${y.origin === 'Jogador' ? 'Capitão' : 'Cai em luta'}</span>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="card p-4 space-y-1.5">
          <h3 class="text-xs font-bold uppercase tracking-wider text-sky-300">Almirantes (QG da Marinha)</h3>
          ${(state.admirals || []).map(ad => `<div class="p-2 rounded bg-slate-900 border border-slate-800 text-xs flex justify-between"><span><strong>${esc(ad.name)}</strong><div class="text-[10px] text-slate-400">${esc(ad.stance)}</div></span><span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(ad.tier)}">${ad.tier}</span></div>`).join('')}
        </div>
      </div>
    </div>
    <div class="card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-sky-200">Bandos conhecidos (${state.otherCrews.length + LIVING_CREWS_600.length})</h3>
          <p class="text-[11px] text-slate-400">Toque num bando para ver quem são e o que já fizeram.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <select id="cr-sea" aria-label="Mar dos bandos" class="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option ${crewsFilter.sea === 'Todas' ? 'selected' : ''}>Todas</option>
            ${SEA_QUOTAS.map(sq => `<option ${crewsFilter.sea === sq.sea ? 'selected' : ''}>${sq.sea}</option>`).join('')}
          </select>
          <select id="cr-tier" aria-label="Rank dos bandos" class="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option ${crewsFilter.tier === 'Todos' ? 'selected' : ''}>Todos</option>
            ${RANK_TIERS.map(t => `<option ${crewsFilter.tier === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
          <input id="cr-q" type="text" value="${esc(crewsFilter.q)}" aria-label="Buscar bando ou cultura" placeholder="Buscar bando ou cultura..." class="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
        </div>
      </div>
      ${(() => {
        const sea = crewsFilter.sea, tf = crewsFilter.tier, q = crewsFilter.q.trim().toLowerCase();
        const filt = livingCrewsView(state).filter(c =>
          (sea === 'Todas' || c.sea === sea) &&
          (tf === 'Todos' || c.tier === tf) &&
          (!q || c.name.toLowerCase().includes(q) || c.culture.toLowerCase().includes(q) || c.captain.toLowerCase().includes(q) || c.background.toLowerCase().includes(q))
        );
        const ps = 18, pages = Math.max(1, Math.ceil(filt.length / ps));
        if (crewsFilter.page > pages) crewsFilter.page = pages;
        const sl = filt.slice((crewsFilter.page - 1) * ps, crewsFilter.page * ps);
        return `
          <div class="text-[11px] text-slate-400 flex justify-between">
            <span>Mostrando ${sl.length} de ${filt.length} tripulações</span>
            <div class="flex gap-2"><button id="cr-prev" class="px-2 py-0.5 rounded bg-slate-800">Anterior</button><span>Pág. ${crewsFilter.page}/${pages}</span><button id="cr-next" class="px-2 py-0.5 rounded bg-slate-800">Próxima</button></div>
          </div>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${sl.map(c => `
              <div data-cr="${c.id}" class="cr-card p-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-amber-400/60 cursor-pointer text-xs flex items-center gap-2.5">
                ${illustrationImg('bandeira', crewFlag(c), 'w-12 h-12 rounded-md border border-slate-700 object-cover shrink-0')}
                <div class="min-w-0 flex-1 space-y-0.5">
                  <div class="flex justify-between items-center gap-1">
                    <strong class="truncate text-slate-100">${esc(c.name)}</strong>
                    <span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(c.tier)}">${c.tier}</span>
                  </div>
                  <div class="text-[10px] text-violet-300 truncate">${esc(c.culture)}</div>
                  <div class="text-[10px] text-slate-400">${esc(c.sea)} · ${c.members} trip. · P${c.power}</div>
                </div>
              </div>
            `).join('')}
          </div>
        `;
      })()}
    </div>
  `;
  const crSea = document.getElementById('cr-sea');
  if (crSea) crSea.onchange = e => { crewsFilter.sea = e.target.value; crewsFilter.page = 1; renderMundo(); };
  const crTier = document.getElementById('cr-tier');
  if (crTier) crTier.onchange = e => { crewsFilter.tier = e.target.value; crewsFilter.page = 1; renderMundo(); };
  const crQ = document.getElementById('cr-q');
  if (crQ) crQ.oninput = e => { crewsFilter.q = e.target.value; crewsFilter.page = 1; renderMundo(); };
  const crPrev = document.getElementById('cr-prev');
  if (crPrev) crPrev.onclick = () => { if (crewsFilter.page > 1) { crewsFilter.page--; renderMundo(); } };
  const crNext = document.getElementById('cr-next');
  if (crNext) crNext.onclick = () => { crewsFilter.page++; renderMundo(); };
  el.querySelectorAll('[data-truce]').forEach(b => b.addEventListener('click', () => {
    const r = window.UVP_SYSTEMIC_ENGINES.negotiateFactionAction(state.factions.findIndex(f => f.id === b.dataset.truce));
    showToast(r.msg, r.ok ? 'ok' : 'err');
    renderMundo();
  }));
  el.querySelectorAll('.cr-card').forEach(card => card.addEventListener('click', () => {
    const c = livingCrewsView(state).find(x => x.id === card.dataset.cr);
    if (!c) return;
    openModal(`${c.code} — ${c.name}`, `
      <div class="space-y-3 text-xs">
        <div class="flex flex-wrap gap-1.5">
          <span class="pill ${getTierBadge(c.tier)}">Rank ${c.tier}</span>
          <span class="pill bg-sky-500/20 text-sky-200">${esc(c.sea)}</span>
          <span class="pill bg-violet-500/20 text-violet-200">${esc(c.culture)}</span>
          <span class="pill bg-amber-500/20 text-amber-200">Poder ${c.power} · ${c.members} trip.</span>
        </div>
        <div class="p-3 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 leading-relaxed">${illustrationThumb('bandeira', crewFlag(c))}${esc(c.background)}</div>
        <div class="text-[11px] text-amber-300 font-semibold">Recompensa estimada: ${fmtBerries(c.bounty)}</div>
        <div class="space-y-1.5">
          <div class="text-[10px] font-bold uppercase text-emerald-300">Histórico de membros e feitos</div>
          ${c.memberHistory.map(h => `<div class="p-2 rounded bg-slate-950 border border-slate-800"><span class="pill !py-0 !px-1 !text-[9px] bg-slate-800 text-amber-200 mr-1">Dia ${h.day} · ${esc(h.event)}</span>${esc(h.detail)}</div>`).join('')}
        </div>
      </div>
    `);
  }));
  // sh-btn removido: Corsários do Governo exige convite oficial da Marinha (feitos, fama e poder).
  // yk-btn removido: Imperador exige proximidade física, vitória real e coerência com a história.
  // Controles de sorteio e avanço foram removidos da visão do jogador — somente o Narrador dita o mundo.
  let atlasHost = el.querySelector('#mundo-atlas-host');
  if (!atlasHost) {
    atlasHost = document.createElement('div');
    atlasHost.id = 'mundo-atlas-host';
    atlasHost.className = 'mt-4';
    el.appendChild(atlasHost);
  }
  if (typeof renderMundoAtlasSection === 'function') {
    atlasHost.innerHTML = renderMundoAtlasSection();
    if (typeof wireMundoAtlasEvents === 'function') wireMundoAtlasEvents(atlasHost);
  }
  if (typeof renderAtlasInteractiveSvgMap === 'function') renderAtlasInteractiveSvgMap(el);
  if (typeof window !== 'undefined') {
    if (window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.renderMundoWorldSimPanel === 'function') window.UVP_ENGINES_V6.renderMundoWorldSimPanel(el);
    if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedMundo === 'function') window.UVP_CODEX_HUB.renderUnifiedMundo(el);
  }
}



function renderCodex() {
  const el = document.getElementById('tab-codex');
  if (!el) return;
  window.UVP_CODEX_HUB.renderUnifiedCodex(el);
  window.UVP_MEGA_UPGRADE.bindCodexSpoilerGuard(el);
}

function renderBanco() {
  const el = document.getElementById('tab-banco');
  const allies = state.npcs.filter(n => n.relation === 'aliado' && n.alive !== false).length;
  const enemies = state.npcs.filter(n => n.relation === 'inimigo' && n.alive !== false).length;
  const dead = state.npcs.filter(n => n.alive === false).length;
  const shownNpcs = state.npcs.filter(n => {
    if (npcFilter === 'aliado') return n.relation === 'aliado' && n.alive !== false;
    if (npcFilter === 'inimigo') return n.relation === 'inimigo' && n.alive !== false;
    if (npcFilter === 'neutro') return (!n.relation || n.relation === 'neutro') && n.alive !== false;
    if (npcFilter === 'morto') return n.alive === false;
    return true;
  });

  const totalIslands = typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS.length : 0;
  const totalLocks = Object.keys(state.locks || {}).length;
  const locksOn = Object.values(state.locks || {}).filter(Boolean).length;
  const shichibukaiCount = (state.powerHierarchy && state.powerHierarchy.shichibukai) ? state.powerHierarchy.shichibukai.length : 7;
  const yonkouCount = (state.powerHierarchy && state.powerHierarchy.yonkou) ? state.powerHierarchy.yonkou.length : 4;
  const admiralsCount = (state.powerHierarchy && state.powerHierarchy.admirals) ? state.powerHierarchy.admirals.length : 3;

  el.innerHTML = `
    ${renderVideoBancoIndexCard()}
    <div class="card gm-only p-4 space-y-3 border-amber-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-base font-bold text-amber-200">Raio-X do Banco</h2>
          <p class="text-[11px] text-slate-400">Quanto existe hoje nos catálogos e no mundo desta campanha.</p>
        </div>
        <span class="pill bg-emerald-500/20 text-emerald-200 font-bold">Travas ligadas: ${locksOn}/${totalLocks}</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-1.5 text-[11px] text-slate-300">
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Ilhas</span><strong class="text-amber-200">${totalIslands.toLocaleString('pt-BR')}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Tripulações</span><strong class="text-amber-200">${(state.otherCrews || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Corsários do Governo</span><strong class="text-sky-200">${shichibukaiCount}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Imperadores / Alm.</span><strong class="text-sky-200">${yonkouCount} / ${admiralsCount}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Fruta do Diabo</span><strong class="text-violet-200">${(state.fruits || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Pessoas conhecidas</span><strong class="text-emerald-200">${(state.npcs || []).filter(n => n && n.status !== 'rumor').length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Itens Códex</span><strong class="text-amber-200">${typeof ITEMS_CATALOG !== 'undefined' ? ITEMS_CATALOG.length.toLocaleString('pt-BR') : 0}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Bestiário</span><strong class="text-rose-200">${(state.bestiary || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Glossário</span><strong class="text-slate-100">${(state.glossary || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Cartazes</span><strong class="text-amber-200">${(state.bountyBoard || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Memória Vetor</span><strong class="text-emerald-200">Local</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Voz PT-BR</span><strong class="text-emerald-200">Navegador</strong></div>
      </div>
    </div>

    <div class="card gm-only p-4 space-y-3 border-sky-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-sky-200">Bateria de continuidade (a cada 10 cenas)</h3>
          <p class="text-[11px] text-slate-400">Confere catálogos, travas, saves e auditoria, sem mexer na história.</p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button id="btn-run-battery10" class="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs">Rodar Bateria Agora</button>
        </div>
      </div>
      ${(state.auditBatteryLogs || []).length ? `<div class="p-2.5 rounded-lg bg-slate-950/90 border border-emerald-500/35 text-[11px] space-y-1"><div class="flex justify-between"><strong class="text-emerald-300">Última Bateria (10 cenas): ${esc(state.auditBatteryLogs[0].when)}</strong><span class="text-amber-200 font-bold">${state.auditBatteryLogs[0].passed}/${state.auditBatteryLogs[0].total} OK</span></div><div class="grid sm:grid-cols-3 gap-1">${state.auditBatteryLogs[0].checks.map(ck => `<div class="${ck.ok ? 'text-emerald-200' : 'text-rose-300'}">${ck.ok ? '✓' : '✗'} ${esc(ck.name)}</div>`).join('')}</div></div>` : '<div class="text-[11px] text-slate-400">Nenhuma bateria ainda. Ela roda automaticamente a cada 10 cenas (ou clique em <strong>Rodar Bateria Agora</strong>).</div>'}
    </div>
    <div class="card gm-only p-4 space-y-2.5 border-amber-500/30">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-display text-base font-bold text-amber-200">Background Global — ${esc(MASSIVE_WORLD_LORE.era)}</h3>
        <span class="pill bg-amber-500/15 text-amber-200">Lido antes de cada cena</span>
      </div>
      <p class="text-[11px] text-slate-300 leading-relaxed">${esc(MASSIVE_WORLD_LORE.overview)}</p>
      <div class="grid md:grid-cols-2 gap-2 text-[11px]">
        ${MASSIVE_WORLD_LORE.pillars.map(pl => `<div class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800"><strong class="text-sky-300 block mb-0.5">${esc(pl.title)}</strong><span class="text-slate-300">${esc(pl.text)}</span></div>`).join('')}
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4">
      <div class="card p-4 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-display text-base font-bold text-amber-200">Aliados e inimigos (${state.npcs.length})</h2>
          <div class="flex flex-wrap gap-1 text-[10px]">
            <span class="pill bg-emerald-500/20 text-emerald-200">Aliados: ${allies}</span>
            <span class="pill bg-rose-500/20 text-rose-200">Inimigos: ${enemies}</span>
            <span class="pill bg-slate-800 text-slate-400">Mortos: ${dead}</span>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${['todos','aliado','inimigo','neutro','morto'].map(k => `<button data-nf="${k}" class="nf-btn px-2.5 py-1 rounded text-[11px] font-semibold border ${npcFilter === k ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${k}</button>`).join('')}
        </div>
        <div class="space-y-2 max-h-96 overflow-y-auto scroll-thin text-xs" tabindex="0" role="region" aria-label="Pessoas conhecidas">
          ${shownNpcs.length ? shownNpcs.map(n => {
            const isDead = n.alive === false;
            const rel = n.relation || 'neutro';
            return `
            <div class="p-2.5 rounded-lg bg-slate-900 border ${isDead ? 'border-slate-800 opacity-65' : rel === 'aliado' ? 'border-emerald-500/35' : rel === 'inimigo' ? 'border-rose-500/35' : 'border-slate-800'} space-y-1">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <span class="flex items-center gap-1"><strong>${esc(n.name)}</strong><span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(n.tier || 'D')}">${esc(n.tier || 'D')}</span></span>
                <span class="flex items-center gap-1">
                  <span class="pill !py-0 !px-1.5 !text-[9px] ${isDead ? 'bg-slate-800 text-slate-400' : rel === 'aliado' ? 'bg-emerald-500/20 text-emerald-200' : rel === 'inimigo' ? 'bg-rose-500/20 text-rose-200' : 'bg-slate-800 text-slate-300'}">${isDead ? 'Morto' : rel}</span>
                  <span class="pill !py-0 !px-1.5 !text-[9px] ${n.origin && n.origin.includes('Original') ? 'bg-sky-500/20 text-sky-200' : 'bg-amber-500/20 text-amber-200'}">${esc(n.origin || 'Original')}</span>
                </span>
              </div>
              <div class="text-[11px] text-slate-400">${esc(n.role)} · <span class="text-violet-300">${esc(n.culture)}</span> · Voz: ${esc(n.voiceActor)}</div>
              <div class="text-[11px] text-slate-300">${esc(n.memoryNote || n.summary || '')}</div>
              <div class="text-[10px] ${isDead ? 'text-rose-400' : 'text-emerald-300/90'}">${isDead ? 'Não volta.' : `Notícia mais recente: dia ${n.lastSeenDay || 1}.`}</div>
            </div>`;
          }).join('') : '<div class="text-slate-400">Nenhum personagem neste filtro.</div>'}
        </div>
      </div>

      <div class="card gm-only p-4 space-y-3">
        <h2 class="font-display text-base font-bold text-sky-200">Pipeline de Voz & Story Cards</h2>
        <div class="flex flex-wrap gap-1.5">${VOICE_STAGES.map(st => `<button data-vstage="${st}" class="vstage-btn px-3 py-1.5 rounded-lg border text-xs font-semibold ${state.meta.voiceStage === st ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${st}</button>`).join('')}</div>
        <div class="space-y-1.5 text-xs">
          ${state.storyCards.map(sc => `<div class="p-2.5 rounded bg-slate-900 border border-slate-800"><strong>${esc(sc.title)}</strong><div class="text-[11px] text-slate-400 mt-0.5">${esc(sc.text)}</div></div>`).join('')}
        </div>
        <div class="pt-3 border-t border-slate-800 space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-rose-300">Segredos & Risco de Vazamento (${(state.secrets || []).length})</h3>
          ${(state.secrets || []).map(sec => `<div class="p-2.5 rounded bg-slate-900 border ${sec.leaked ? 'border-rose-500/50' : 'border-slate-800'} text-xs"><div class="flex justify-between"><strong>${esc(sec.title)}</strong><span class="pill !py-0 !px-1.5 !text-[9px] ${sec.leaked ? 'bg-rose-500/25 text-rose-200' : 'bg-amber-500/20 text-amber-200'}">${sec.leaked ? 'VAZADO' : `Risco ${sec.risk || SECRET_BASE_RISK}%`}</span></div><div class="text-[10px] text-slate-400 mt-0.5">${esc(sec.note || sec.rumorSummary || '')}</div></div>`).join('')}
        </div>
      </div>
    </div>
    ${renderVoiceAndRulesSection()}
  `;
  el.querySelectorAll('.jump-sys-btn').forEach(b => b.addEventListener('click', () => jumpToTab(b.dataset.jump)));
  el.querySelectorAll('.nf-btn').forEach(b => b.addEventListener('click', () => { npcFilter = b.dataset.nf; renderBanco(); }));
    // manual npc/ally/friend creation removed (read-only)
  el.querySelectorAll('.vstage-btn').forEach(btn => {
    btn.addEventListener('click', () => { state.meta.voiceStage = btn.dataset.vstage; saveState(); renderBanco(); });
  });
  wireVoiceAndRulesEvents(el);
  const batteryBtn = el.querySelector('#btn-run-battery10');
  if (batteryBtn) batteryBtn.onclick = () => {
    const res = window.UVP_TRANSACTION_ENGINE.run({ name: 'Bateria de continuidade', engines: ['UVP_WORLD_SYNC'], execute: () => run10SceneAuditBattery('manual') });
    renderBanco();
    showToast(res.ok ? `Bateria concluída: ${res.result.passed}/${res.result.total} OK!` : 'A bateria não terminou.', res.ok ? 'ok' : 'err');
  };
}

/** Campanhas guardadas neste aparelho, cópia em arquivo, livros e recomeço (janela Opções). */
function savesPanelHtml() {
  const small = 'px-3 py-2 rounded-lg border text-xs font-semibold';
  const undo = window.UVP_STORE.readPreReset();
  return `
    <div class="space-y-3 text-xs">
      <h3 class="text-sm font-semibold text-amber-200">Campanhas guardadas</h3>
      <p class="text-slate-400">O jogo se salva sozinho a cada cena. Aqui ficam até três cópias suas.</p>
      ${listSaveSlots().map(({ slot: sl, occupied, info }) => `
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
          <input data-bname="${sl}" value="${esc(window.UVP_STORE.getSlotMeta(sl).name)}" maxlength="40" aria-label="Nome do espaço ${sl}" class="bname-in w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100">
          <div class="text-slate-400">${occupied ? `Dia ${info.day}, cena ${info.scene}` : 'Vazio'}</div>
          <div class="flex flex-wrap gap-1.5">
            <button data-bsave="${sl}" class="bsave-btn ${small} bg-slate-800 border-slate-700">Guardar aqui</button>
            ${occupied ? `<button data-bload="${sl}" class="bload-btn ${small} bg-sky-500/20 border-sky-400/40 text-sky-200">Abrir</button>
            ${[1, 2, 3].filter(to => to !== sl).map(to => `<button data-bcopy="${sl}" data-bto="${to}" class="bcopy-btn ${small} bg-slate-900 border-slate-700 text-slate-300">Copiar para o ${to}</button>`).join('')}` : ''}
          </div>
        </div>`).join('')}
      <div class="flex flex-wrap gap-1.5">
        <button id="btn-export-json" class="${small} bg-slate-800 border-slate-700 text-slate-200">Guardar em arquivo</button>
        <button id="btn-import-json" class="${small} bg-sky-500/20 border-sky-400/50 text-sky-200">Abrir de um arquivo</button>
        <button data-action="save:exportSlots" class="${small} bg-slate-800 border-slate-700 text-slate-200">Guardar as três em arquivo</button>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button id="btn-export-md" class="${small} bg-slate-800 border-slate-700 text-slate-200">Baixar o diário</button>
        <button id="btn-export-chronicle" class="${small} bg-slate-800 border-slate-700 text-slate-200">Baixar a crônica</button>
        <button id="btn-export-enc" class="${small} bg-slate-800 border-slate-700 text-slate-200">Baixar a enciclopédia</button>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button id="btn-reset-campaign" class="${small} bg-rose-500/15 border-rose-500/40 text-rose-200">Recomeçar do zero</button>
        ${undo ? `<button data-action="save:undoReset" class="${small} bg-slate-800 border-slate-700 text-slate-200">Trazer de volta a campanha anterior</button>` : ''}
      </div>
    </div>`;
}

/**
 * Liga os botões das campanhas guardadas.
 * @param {HTMLElement} root onde savesPanelHtml foi desenhado
 * @param {() => void} redraw redesenha o painel depois de uma mudança
 */
function wireSavesPanel(root, redraw) {
  const expEnc = document.getElementById('btn-export-enc');
  if (expEnc) expEnc.onclick = () => {
    const lines = [
      '# Enciclopédia — Uma Vida de Pirata',
      `Dia Mundial: ${state.worldDay} | Tripulação: ${state.meta.crewName || 'Sem bando'} | Cena: ${state.meta.sceneNumber}`,
      '',
      '## Background Geral',
      WORLD_LORE_GENERAL.summary,
      '',
      `## Tripulação (${state.crew.length})`,
      ...state.crew.map(c => `- ${c.name} (${c.role}, ${c.age} anos) — Voz: ${c.voiceActor}`),
      '',
      `## NPCs & Figuras (${state.npcs.length})`,
      ...state.npcs.map(n => `- ${n.name} [${n.tier || 'D'}] (${n.relation || 'neutro'}, ${n.alive === false ? 'morto' : 'vivo'}) — ${n.culture}`),
      '',
      `## Frutas do Diabo em Circulação (${(state.fruits || []).length})`,
      ...(state.fruits || []).map(f => `- ${f.name} [${f.tier || 'C'}] (${f.type}, ${f.sea}, ${f.status})`),
      '',
      `## Diário (${state.journal.length})`,
      ...state.journal.map(j => `- Cena ${j.scene}: ${j.decision} → ${j.consequence}`)
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'enciclopedia-uma-vida-de-pirata.md'; a.click();
    URL.revokeObjectURL(url); showToast('Enciclopédia guardada em arquivo.', 'ok');
  };
  root.querySelectorAll('.bsave-btn').forEach(b => b.addEventListener('click', async () => {
    const slotNum = Number(b.dataset.bsave || 1);
    const res = saveToCampaignSlot(slotNum);
    // Sem espaço no localStorage, o slot só está salvo quando o IndexedDB confirma.
    if (res.ok && !res.localStorageOk && !(await res.idbPromise)) {
      res.ok = false;
      res.error = 'falta espaço neste aparelho. Use "Guardar em arquivo" para não perder a campanha.';
    }
    if (res.ok) {
      showToast(`Campanha guardada no espaço ${slotNum}.`, 'ok');
      redraw();
    } else {
      showToast('Não deu para guardar: ' + (res.error || 'o aparelho recusou'), 'err');
    }
  }));
  root.querySelectorAll('.bname-in').forEach(inp => inp.addEventListener('change', () => {
    const slotNum = Number(inp.dataset.bname);
    window.UVP_STORE.setSlotMeta(slotNum, { name: inp.value.trim() || `Espaço ${slotNum}` });
    showToast('Nome guardado.', 'ok');
  }));
  root.querySelectorAll('.bcopy-btn').forEach(b => b.addEventListener('click', async () => {
    const from = Number(b.dataset.bcopy);
    const to = Number(b.dataset.bto);
    const busy = listSaveSlots().find(x => x.slot === to);
    // Copiar por cima de um slot ocupado apaga o que está nele: pede um segundo clique.
    if (busy && busy.occupied && b.dataset.armed !== '1') {
      b.dataset.armed = '1';
      b.textContent = `Apaga o que está no ${to}. Toque de novo`;
      return;
    }
    const r = await window.UVP_STORE.duplicateSlot(from, to);
    showToast(r.ok ? `Campanha do espaço ${from} copiada para o ${to}.` : 'Não deu para copiar.', r.ok ? 'ok' : 'err');
    redraw();
  }));
  root.querySelectorAll('.bload-btn').forEach(b => b.addEventListener('click', async () => {
    const slotNum = Number(b.dataset.bload || 1);
    try {
      if (window.UVP_PERSISTENCE && typeof window.UVP_PERSISTENCE.loadSlot === 'function') {
        const res = await window.UVP_PERSISTENCE.loadSlot(slotNum);
        if (!res || !res.ok) {
          showToast((res && res.error) || `Não deu para abrir a campanha ${slotNum}.`, 'err');
          return;
        }
        const suffix = res.recoveredFromCorruption ? ', recuperada da segunda cópia deste aparelho' : '';
        closeDialog(document.getElementById('modal-overlay'));
        showToast(`Campanha ${slotNum} aberta${suffix}.`, 'ok');
        return;
      }
      showToast('O jogo não achou o lugar onde as campanhas ficam. Recarregue a página.', 'err');
    } catch (e) {
      if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:slot-load', e);
      showToast('Não deu para abrir a campanha.', 'err');
    }
  }));
  const expMd = document.getElementById('btn-export-md');
  if (expMd) expMd.onclick = () => {
    const lines = [`# Uma Vida de Pirata — Diário de Bordo`, `Tripulação: ${state.meta.crewName || 'N/A'} | Dia Mundial: ${state.worldDay}`, ''];
    state.journal.forEach(j => { lines.push(`## Cena ${j.scene}`, `**Decisão:** ${j.decision}`, `**Consequência:** ${j.consequence}`, ''); });
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'diario-uma-vida-de-pirata.md'; a.click();
    URL.revokeObjectURL(url); showToast('Diário guardado em arquivo.', 'ok');
  };
  document.getElementById('btn-export-chronicle').onclick = () => {
    const url = URL.createObjectURL(new Blob([exportChronicleMarkdown()], { type: 'text/markdown' }));
    const a = document.createElement('a'); a.href = url; a.download = 'cronica-uma-vida-de-pirata.md'; a.click();
    URL.revokeObjectURL(url); showToast('Crônica guardada em arquivo.', 'ok');
  };
  document.getElementById('btn-export-json').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `uma-vida-de-pirata-dia-${state.worldDay}.json`; a.click();
    URL.revokeObjectURL(url); showToast('Campanha guardada em arquivo.', 'ok');
  };
  document.getElementById('btn-import-json').onclick = () => { closeDialog(document.getElementById('modal-overlay')); document.getElementById('import-json-file').click(); };
  const btnResetCampaign = document.getElementById('btn-reset-campaign');
  if (btnResetCampaign) {
    let resetArmTimer = null;
    btnResetCampaign.onclick = () => {
      if (btnResetCampaign.dataset.armed !== '1') {
        btnResetCampaign.dataset.armed = '1';
        btnResetCampaign.dataset.origLabel = btnResetCampaign.textContent;
        btnResetCampaign.textContent = 'Toque de novo para recomeçar';
        if (typeof showToast === 'function') showToast('Toque de novo em até 5 segundos. A campanha de agora fica guardada por sete dias.', 'info');
        if (resetArmTimer) clearTimeout(resetArmTimer);
        resetArmTimer = setTimeout(() => {
          btnResetCampaign.dataset.armed = '0';
          if (btnResetCampaign.dataset.origLabel) btnResetCampaign.textContent = btnResetCampaign.dataset.origLabel;
        }, 5000);
        return;
      }
      if (resetArmTimer) clearTimeout(resetArmTimer);
      btnResetCampaign.dataset.armed = '0';
      window.UVP_PERSISTENCE.resetCampaignTransactional();
      closeDialog(document.getElementById('modal-overlay'));
      showToast('Campanha recomeçada. A anterior fica guardada por sete dias, em Opções.', 'ok');
    };
  }
}

/** Janela Opções: campanhas guardadas, voz do narrador, conforto, som, imagens e modo mestre. */
function openOptionsModal() {
  openModal('Opções', '<div id="opcoes-saves"></div><div id="opcoes-voz"></div><div id="uvp-hub-v41-host"></div>');
  const host = document.getElementById('opcoes-saves');
  const draw = () => { host.innerHTML = savesPanelHtml(); wireSavesPanel(host, draw); };
  draw();
  const voice = document.getElementById('opcoes-voz');
  const drawVoice = () => { voice.innerHTML = narratorVoicePanelHtml(); wireNarratorVoicePanel(voice, drawVoice); };
  drawVoice();
  window.UVP_HUB.renderUvpHub();
}

function renderMesa() {
  const audit = runAudit();
  const el = document.getElementById('tab-mesa');
  el.innerHTML = `
    ${renderVideoMesaUpgradeBlocks()}
    ${renderLongCampaignSystemsCard()}
    ${renderProTelemetryAndTimelineCard()}
    <div class="grid lg:grid-cols-2 gap-4">
      <div class="card p-4 space-y-3">
        <h2 class="font-display text-base font-bold text-amber-200">Busca na memória da campanha</h2>
        <div class="flex gap-2">
          <input id="vec-query" type="text" aria-label="Buscar na memória da campanha" placeholder="Ex.: shinobi, maldição, grimório..." class="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">
          <button id="btn-vec-search" class="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs">Buscar</button>
        </div>
        <div id="vec-results" class="text-xs text-slate-400">Busque sobre cenas, facções, rumores, NPCs ou Story Cards.</div>
      </div>

      <div class="card p-4 space-y-2">
        <h2 class="font-display text-base font-bold text-emerald-200">Travas ativas (${Object.values(state.locks || {}).filter(Boolean).length}/${Object.keys(state.locks || {}).length})</h2>
        <div class="grid grid-cols-2 gap-1.5 text-[11px]">
          ${Object.entries(state.locks).map(([k, v]) => `<div class="p-1.5 rounded bg-slate-900 border border-slate-800 flex justify-between"><span class="truncate">${k}</span><span class="${v ? 'text-emerald-300' : 'text-rose-300'}">${v ? 'ON' : 'OFF'}</span></div>`).join('')}
        </div>
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4">
      <div class="card p-4 space-y-2 text-xs">
        <h3 class="font-bold uppercase text-sky-300">Conferência: ${audit.errors.length} erros · ${audit.warnings.length} avisos</h3>
      </div>
      <div class="card p-4 space-y-2">
        <h3 class="text-xs font-bold uppercase text-violet-300">Linha do Tempo / Auditoria (a cada 10 cenas)</h3>
        <div class="space-y-1 max-h-28 overflow-y-auto scroll-thin text-[11px]" tabindex="0" role="region" aria-label="Linha do tempo">
          ${(state.timelineSnapshots || []).length ? state.timelineSnapshots.map(ts => `<div class="p-2 rounded bg-slate-900 border border-slate-800 text-slate-200">${esc(ts.summary)}</div>`).join('') : '<div class="text-slate-400">O primeiro snapshot automático é salvo na Cena 10.</div>'}
        </div>
        <h3 class="text-xs font-bold uppercase text-amber-300 pt-2">Ledger (${state.ledger.length})</h3>
        <div class="space-y-1 max-h-44 overflow-y-auto scroll-thin text-xs" tabindex="0" role="region" aria-label="Ledger">
          ${state.ledger.length ? state.ledger.map(l => `<div class="p-2 rounded bg-slate-900 border border-slate-800">[${esc(l.ts)}] <strong>${esc(l.type)}</strong>: ${esc(l.msg)}</div>`).join('') : '<div class="text-slate-400">Ledger vazio.</div>'}
        </div>
      </div>
    </div>
    <div class="grid lg:grid-cols-3 gap-4 text-xs">
      <div class="card p-4 space-y-2 lg:col-span-2">
        <h3 class="font-bold uppercase text-amber-300">Estatísticas da campanha</h3>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Dia Mundial</div><div class="font-bold text-sky-200">${state.worldDay}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Cenas</div><div class="font-bold text-amber-200">${state.meta.sceneNumber}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Ilhas visitadas</div><div class="font-bold text-emerald-200">${state.visitedIslands.length}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Tripulação</div><div class="font-bold text-violet-200">${state.crew.length}/12</div></div>
        </div>
      </div>
    </div>

  `;
  document.getElementById('btn-vec-search').onclick = () => {
    const q = document.getElementById('vec-query').value.trim();
    const res = vectorSearch(q, { includeHiddenTruth: true });
    document.getElementById('vec-results').innerHTML = res.length
      ? res.map(r => `<div class="p-2 rounded bg-slate-900 border border-slate-800 mt-1"><strong>${esc(r.kind)}: ${esc(r.title)}</strong> (${(r.score * 100).toFixed(0)}%)</div>`).join('')
      : 'Nenhum resultado.';
  };
  wireVideoMesaEvents(el);
  window.UVP_UNIFIED_PANELS.renderMesa(el);
}

/** Regras (só no modo mestre): cartazes, bichos e glossário crus, com os painéis de teste do módulo 13. */
function renderMecanicas() {
  const el = document.getElementById('tab-mecanicas');
  if (!el) return;
  el.innerHTML = `
    <div class="grid lg:grid-cols-3 gap-4 text-xs">
      <div class="card p-4 space-y-3 border-amber-500/35">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-display text-base font-bold text-amber-200">Procurados</h2>
          <span class="pill bg-amber-500/20 text-amber-200">${state.bountyBoard.filter(b => b.status !== 'capturado').length} em circulação</span>
        </div>
        <p class="text-[10px] text-slate-400">Sem botão de entregar: só vira encontro se houver rumor de um alvo perto e você decidir caçar (ou derrotar/matar na cena).</p>
        <div class="space-y-1.5 max-h-48 overflow-y-auto scroll-thin" tabindex="0" role="region" aria-label="Cartazes em circulação">
          ${state.bountyBoard.map(b => `
            <div class="p-2 rounded bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <strong class="text-slate-100">${esc(b.target)}</strong>
                  <span class="pill !py-0 !px-1 !text-[9px] ${getTierBadge(b.tier)}">${b.tier}</span>
                  <span class="text-[10px] text-amber-300 tabular-nums">${fmtBerries(b.reward)}</span>
                </div>
                <div class="text-[10px] text-slate-400">${esc(b.sea)} · ${esc(b.status)} · ${esc(b.note)}</div>
              </div>
              <span class="pill !py-0 !px-1.5 !text-[9px] bg-slate-950 border-slate-700 text-slate-300">${b.status === 'capturado' ? 'Encerrado' : 'Apenas rumor'}</span>
            </div>
          `).join('')}
        </div>
      </div>
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase text-amber-300">Bichos do mar</h3>
        ${(state.bestiary || []).map(b => `<div class="p-2 rounded bg-slate-900 border border-slate-800 flex justify-between gap-2"><div class="min-w-0">${illustrationThumb('criatura', beastPicture(b))}<strong>${esc(b.name)}</strong><div class="text-[10px] text-slate-400">${esc(b.sea)} · Fraqueza: ${esc(b.weakness)}</div>${beastStudyHtml(b)}</div><span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(b.tier)}">${b.tier}</span></div>`).join('')}
      </div>
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase text-violet-300">Glossário do Mundo</h3>
        <div class="space-y-1.5 max-h-40 overflow-y-auto scroll-thin" tabindex="0" role="region" aria-label="Glossário do mundo">
          ${glossaryForPlayer(state.glossary).map(g => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><strong>${esc(g.term)}:</strong> <span class="text-slate-300">${esc(g.def)}</span></div>`).join('')}
        </div>
      </div>
    </div>
  `;
  window.UVP_UNIFIED_PANELS.renderMecanicas(el);
  window.UVP_RULES_AUTHORITY.renderRulesAuthorityPanel(el);
}

/** O que a imagem de um bicho do diário precisa: o diário guarda só o resumo, e o relato público vem do bestiário. */
function beastPicture(b) {
  const lore = window.UVP_LORE_ATLAS;
  const entry = lore && lore.bestiary.find(x => x.id === b.id || x.name === b.name);
  return { id: entry ? entry.id : b.id, name: b.name, look: entry ? lore.getPublicView(entry).summary : '', sea: b.sea };
}

/** O que o bando já aprendeu de uma criatura olhando de perto. */
function beastStudyHtml(b) {
  const x = b.study || b.hunted ? window.UVP_CRAFT_ENGINE.beastLore(b.id) : null;
  return x ? `<div class="text-[11px] text-emerald-300">Estudo ${x.study} de ${x.steps}${x.hunted ? ' · caçada pelo bando' : ''}</div>${x.known.slice(0, 2).map(k => `<div class="text-[11px] text-slate-300">${esc(k)}</div>`).join('')}` : '';
}

/** Bandeira de um bando do mundo: o códex o conhece pelo código TR. */
const crewFlag = (c) => ({ id: c.code, name: c.name, look: c.background });

/** Botão das mesas: alto o bastante para o dedo. */
const DESK_BTN = 'px-3 py-2 rounded border text-[11px] font-semibold';

// ---------- Mesas do bando: o que o capitão faz por conta própria, na tela onde faz sentido ----------
// Cada mesa é só desenho; wireDesks liga os botões da tela que a mostra.

/** Local: a vigilância da Marinha e como baixar o alerta. */
function marineDeskHtml() {
  const mh = state.marineHeat;
  return `
      <div id="local-marinha" class="card p-4 space-y-3 text-xs border-sky-500/35">
        <h3 class="text-xs font-bold uppercase tracking-wider text-sky-200">A Marinha e o bando</h3>
        <div class="text-amber-300 font-bold tracking-wider" role="img" aria-label="Alerta ${mh.level} de 5">${'★'.repeat(mh.level) + '☆'.repeat(Math.max(0, 5 - mh.level))}</div>
        <div class="grid grid-cols-2 gap-2">
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Situação</div><div class="font-bold text-sky-200">${esc(MARINE_HEAT_LABELS[mh.level] || mh.label)}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Alerta de patrulha</div><div class="font-bold text-amber-200">${esc(mh.patrolAlert)}</div></div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" id="btn-mh-bribe" class="${DESK_BTN} bg-amber-500/20 border-amber-400/40 text-amber-200">Subornar contato (5.000 B$)</button>
          <button type="button" id="btn-mh-hide" class="${DESK_BTN} bg-emerald-500/20 border-emerald-400/40 text-emerald-200">Baixar a bandeira (4% dos víveres)</button>
        </div>
        <div class="text-[11px] text-slate-400">${esc((mh.log && mh.log[0]) || mh.lastIncident)}</div>
      </div>`;
}

/** Local: água, víveres, previsão do tempo, compra no porto e descanso. */
function provisionsDeskHtml() {
  const sv = state.survivalState;
  const E = window.UVP_ECON_ENGINE;
  const quotes = E ? ['water', 'supplies'].map(k => E.provisionQuote(k, true)) : [];
  const canBuy = quotes.length > 0 && quotes.every(q => q.ok);
  const cost = quotes.filter(q => q.ok).reduce((sum, q) => sum + q.cost, 0);
  const combat = window.UVP_ENGINES_V6.ensureState().combat;
  const view = window.UVP_LIVING_WORLD.forecastHere();
  const tile = (label, value, cls) => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">${label}</div><div class="font-bold tabular-nums ${cls}">${value}</div></div>`;
  return `
      <div id="local-provisoes" class="card p-4 space-y-3 text-xs border-violet-500/35">
        <h3 class="text-xs font-bold uppercase tracking-wider text-violet-200">Água, víveres e descanso</h3>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          ${tile('Água', sv.water + '%', 'text-sky-200')}
          ${tile('Víveres', Math.round(Number(state.meta.supplies) || 0) + '%', 'text-emerald-200')}
          ${tile('Vigor', combat.playerStamina + '%', 'text-amber-200')}
          ${tile('Risco de tempestade', sv.stormRisk + '%', 'text-rose-200')}
        </div>
        <div class="text-[11px] text-slate-300"><strong class="text-slate-400">Tempo:</strong> ${esc(sv.weather)}</div>
        <div id="sv-forecast" class="text-[11px] text-slate-300">${view.days.map(f => `<span class="inline-block mr-2"><span class="text-slate-400 tabular-nums">Dia ${f.day}</span> ${esc(f.label)}</span>`).join('') + (view.navigator ? '' : '<span class="text-slate-400">Sem navegador a bordo, o tempo de amanhã é palpite.</span>')}</div>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" id="btn-sv-resupply" class="${DESK_BTN} bg-emerald-500/20 border-emerald-400/50 text-emerald-200">${!canBuy ? 'Aqui ninguém vende' : cost ? 'Reabastecer no porto (' + cost.toLocaleString('pt-BR') + ' B$)' : 'Tudo abastecido'}</button>
          <button type="button" id="btn-desk-rest" class="${DESK_BTN} bg-slate-800 border-slate-600 text-slate-200">Descansar</button>
        </div>
        ${sv.log && sv.log[0] ? `<div class="text-[11px] text-slate-400">${esc(sv.log[0])}</div>` : ''}
      </div>`;
}

/** Local: ruína, gruta e vila escondida desta ilha, e o que custa ir até lá. */
function islandPartsDeskHtml() {
  const parts = window.UVP_VOYAGE_ENGINE.partsHere();
  if (!parts.length) return '';
  const row = (p) => `
            <div class="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
              <div><strong class="text-slate-100">${esc(p.name)}</strong> <span class="text-[11px] text-slate-400">${esc(p.label)}</span></div>
              ${p.exploredDay
    ? `<div class="text-[11px] text-emerald-300">Explorada no dia ${p.exploredDay}.</div>`
    : `<div class="text-[11px] text-slate-300">${esc(p.hint)}</div>
              <button type="button" data-part="${esc(p.id)}" class="${DESK_BTN} bg-emerald-500/20 border-emerald-400/50 text-emerald-200">Explorar (${p.days} ${p.days === 1 ? 'dia' : 'dias'}, ${p.supplies}% dos víveres)</button>`}
            </div>`;
  return `
      <div id="local-partes" class="card p-4 space-y-3 text-xs border-emerald-500/35">
        <h3 class="text-xs font-bold uppercase tracking-wider text-emerald-200">Longe do cais</h3>
        <div class="space-y-1.5">${parts.map(row).join('')}</div>
      </div>`;
}

/** O que já está pronto e o que falta, em etiquetas. @param {{label: string, ok: boolean}[]} needs */
function needChips(needs) {
  return needs.map(n => `<li class="px-2 py-1 rounded border text-[11px] ${n.ok ? 'border-emerald-400/40 text-emerald-200' : 'border-rose-400/40 text-rose-200'}">${n.ok ? '✓' : 'Falta:'} ${esc(n.label)}</li>`).join('');
}

/** Local: o que o navio tem para se guiar e o que o porto vende. */
function navigationDeskHtml() {
  const E = window.UVP_VOYAGE_ENGINE;
  if (!hasOwnShip(state) || E.getState().active) return '';
  const gear = E.navGear();
  const shop = E.navShop();
  const tile = (label, value, on) => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[11px] text-slate-400">${label}</div><div class="font-bold ${on ? 'text-emerald-200' : 'text-slate-300'}">${esc(value)}</div></div>`;
  const eternal = gear.eternal.map(c => { const i = window.UVP_SLICES.findIsland(c); return i ? i.name : c; });
  const row = (it) => {
    const can = (Number(state.meta.berries) || 0) >= it.price;
    return `
            <div class="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
              <div class="min-w-0"><strong class="text-slate-100">${esc(it.name)}</strong><div class="text-[11px] text-slate-400">${esc(it.hint)}</div></div>
              <button type="button" data-nav-buy="${esc(it.id)}" ${can ? '' : 'disabled'} class="shrink-0 ${DESK_BTN} ${can ? 'bg-amber-500/20 border-amber-400/50 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'}">${fmtBerries(it.price)}</button>
            </div>`;
  };
  return `
      <div id="local-navegacao" class="card p-4 space-y-3 text-xs border-sky-500/35">
        <h3 class="text-xs font-bold uppercase tracking-wider text-sky-200">Agulha e casco</h3>
        <div class="grid grid-cols-2 gap-2">
          ${tile('Agulha', gear.logPose === 'Nenhum' ? 'Só a bússola' : gear.logPose, gear.logPose !== 'Nenhum')}
          ${tile('Casco', gear.coated ? 'Revestido' : 'Sem revestimento', gear.coated)}
        </div>
        ${eternal.length ? `<div class="text-[11px] text-slate-300"><strong class="text-slate-400">Poses Eternas:</strong> ${esc(eternal.join(', '))}</div>` : ''}
        ${gear.gate ? `
        <div id="local-porta" class="space-y-1">
          <div class="text-[11px] font-bold text-slate-300">Para entrar na Grande Linha</div>
          <ul class="flex flex-wrap gap-1.5">${needChips(gear.gate)}</ul>
        </div>` : ''}
        ${shop.length ? `<div class="space-y-1.5">${shop.map(row).join('')}</div>` : '<div class="text-[11px] text-slate-400">Este porto não tem instrumento que falte ao navio.</div>'}
      </div>`;
}

/** Local: balcão clandestino e dívidas. Só existe onde há mercado negro, ou enquanto o bando deve. */
function blackMarketDeskHtml() {
  const open = isAtBlackMarket();
  const owed = (state.debts || []).reduce((sum, d) => sum + d.amount, 0);
  if (!open && !owed) return '';
  const lotHtml = (lot) => {
    const canAfford = state.meta.berries >= lot.price;
    const rank = rankOf('item', lot) || 'C';
    const lore = window.UVP_BACKGROUND_ENGINE ? window.UVP_BACKGROUND_ENGINE.enrichEntity('item', lot, { forGm: false }) : null;
    return `
            <div class="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
              <div class="min-w-0"><strong>${esc(lot.item)}</strong> <span class="pill !py-0 !px-1 !text-[9px] ${getTierBadge(rank)}">Rank ${esc(rank)}</span><div class="text-[11px] text-slate-400">${esc(lot.note)}</div>${lore ? `<div class="text-[10px] text-violet-300/90">${esc(lore.popInspiration)} · ${esc(lore.signatureTrait)}</div>` : ''}</div>
              <button type="button" data-lot="${esc(lot.id)}" ${canAfford ? '' : 'disabled'} class="bm-buy-btn shrink-0 ${DESK_BTN} ${canAfford ? 'bg-amber-500/20 border-amber-400/50 text-amber-200' : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'}">${fmtBerries(lot.price)}</button>
            </div>`;
  };
  const debtHtml = (d) => {
    const late = Number(d.dueDay) < state.worldDay;
    return `
            <div class="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
              <div class="min-w-0"><strong>${esc(d.lender || d.title)}</strong><div class="text-[11px] ${late ? 'text-rose-300' : 'text-slate-400'} tabular-nums">${fmtBerries(d.amount)}${d.dueDay ? (late ? ' · venceu no dia ' : ' · até o dia ') + d.dueDay : ''}</div></div>
              ${d.id ? `<button type="button" data-debt="${esc(d.id)}" ${state.meta.berries > 0 ? '' : 'disabled'} class="debt-pay-btn shrink-0 ${DESK_BTN} ${state.meta.berries > 0 ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200' : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'}">${state.meta.berries >= d.amount ? 'Pagar tudo' : 'Pagar o que dá'}</button>` : ''}
            </div>`;
  };
  const owing = (state.debts || []).filter(d => d.amount > 0);
  return `
      <div id="local-mercado-negro" class="card p-4 space-y-3 text-xs border-amber-500/35">
        <h3 class="text-xs font-bold uppercase tracking-wider text-amber-200">Mercado negro e dívidas</h3>
        <div class="text-[11px] text-slate-300">No caixa: <strong class="text-amber-300 tabular-nums">${fmtBerries(state.meta.berries)}</strong> · Dívidas: <strong class="tabular-nums">${fmtBerries(owed)}</strong></div>
        ${owing.length ? `<div class="space-y-1.5">${owing.map(debtHtml).join('')}<div class="text-[11px] text-slate-400">Quem empresta não esquece. Depois do prazo, manda alguém buscar.</div></div>` : ''}
        ${open ? `
          <div class="space-y-1.5">${(state.blackMarketLots || []).map(lotHtml).join('') || '<div class="text-slate-400">O balcão está vazio hoje.</div>'}</div>
          <button type="button" id="btn-take-loan" class="${DESK_BTN} bg-rose-500/20 border-rose-400/50 text-rose-200">Pegar 20.000 B$ emprestados (juros de 5% ao dia)</button>`
        : '<div class="text-[11px] text-slate-400">O balcão clandestino só atende em ilha sem lei. A dívida corre do mesmo jeito.</div>'}
      </div>`;
}

/** Tripulação, parte Navio: presos a bordo. */
function prisonersDeskHtml() {
  const list = state.prisonersList || [];
  const rep = state.reputationAxes || { fame: 0, infamy: 0, streetCred: 0, honor: 50 };
  const prBtn = (pr, act, label, cls) => `<button type="button" data-pr="${esc(pr.id)}" data-act="${act}" class="pr-btn ${DESK_BTN} ${cls}">${label}</button>`;
  return `
      <div id="navio-presos" class="card p-4 space-y-3 text-xs border-sky-500/35">
        <h3 class="text-xs font-bold uppercase tracking-wider text-sky-200">Presos a bordo (${list.length})</h3>
        <div class="space-y-1.5">
          ${list.length ? list.map(pr => `
            <div class="p-2 rounded bg-slate-900 border border-slate-800 space-y-1.5">
              <div><strong>${esc(pr.name)}</strong><div class="text-[11px] text-slate-400">${esc(pr.status)}</div></div>
              <div class="flex flex-wrap gap-1.5">
                ${prBtn(pr, 'interrogar', 'Interrogar', 'bg-amber-500/20 border-amber-400/40 text-amber-200')}
                ${prBtn(pr, 'libertar', 'Libertar', 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200')}
                <button type="button" data-pr="${esc(pr.id)}" class="pr-deliver-btn ${DESK_BTN} bg-sky-500/20 border-sky-400/40 text-sky-200">Entregar à Marinha</button>
              </div>
            </div>`).join('') : '<div class="text-slate-400">Ninguém preso. Preso come da mesma comida e passa o dia procurando saída.</div>'}
        </div>
        ${list.length ? '<div class="text-[11px] text-slate-400">A entrega é no porto, com a Marinha neste mar.</div>' : ''}
        <div class="text-[11px] text-slate-400">Fama ${rep.fame} · Infâmia ${rep.infamy} · Respeito na rua ${rep.streetCred} · Honra ${rep.honor}</div>
      </div>`;
}

/** Tripulação, parte Navio: conserto de casco, velas e armas, e a manopla. */
function workshopDeskHtml() {
  const craft = window.UVP_ENGINES_V6.ensureState().craft;
  const g = craft.gauntlet;
  const quote = window.UVP_CRAFT_ENGINE.repairQuote();
  const price = (cost) => cost.toLocaleString('pt-BR') + ' B$';
  const repairBtn = (id, label, whole, cls) => `<button type="button" data-repair="${id}" ${whole ? 'disabled' : ''} class="${DESK_BTN} ${whole ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed' : cls}">${label}</button>`;
  const part = (id, label) => `
          <div class="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
            ${renderProgressBarHtml(label, craft.wear[id], 100, craft.wear[id] >= 70 ? 'bg-emerald-400' : craft.wear[id] >= 45 ? 'bg-amber-400' : 'bg-rose-500')}
            ${repairBtn(id, craft.wear[id] >= 100 ? 'Inteiro' : `Consertar +${quote.gain}% (${price(quote.cost)})`, craft.wear[id] >= 100, 'bg-sky-500/20 border-sky-400/40 text-sky-200')}
          </div>`;
  const started = g.stage > 0 || g.unlockedBlueprint || Object.keys(CRAFT_MATERIALS.items).some(id => craft.inventory[id] > 0);
  return `
      <div id="navio-oficina" class="card p-4 space-y-3 text-xs border-amber-500/35">
        <h3 class="text-xs font-bold uppercase tracking-wider text-amber-200">Oficina</h3>
        ${hasOwnShip(state) ? `
        <div class="grid sm:grid-cols-3 gap-2">${part('hull', 'Casco')}${part('rigging', 'Velas')}${part('weapons', 'Armas do navio')}</div>
        ${repairBtn('calafetar', `Calafetar o casco às pressas +12% (${price(window.UVP_SYSTEMIC_ENGINES.emergencyRepairCost())})`, craft.wear.hull >= 100, 'bg-slate-800 border-slate-600 text-slate-200')}
        <div class="text-[11px] text-slate-400">Conserto se faz em porto. Carpinteiro a bordo cobra menos e rende mais.</div>` : '<div class="text-slate-400">Sem navio próprio, não há casco para consertar.</div>'}
        <div class="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">
          <div class="font-bold text-slate-100">Manopla</div>
          ${started ? `<div class="text-[11px] text-amber-200">${esc(g.stageNames[g.stage])}</div>` : '<div class="text-[11px] text-slate-400">Uma peça única, que só nasce com três materiais raros.</div>'}
          ${Object.entries(CRAFT_MATERIALS.items).map(([id, it]) => { const home = window.UVP_SLICES.findIsland(it.locId); return `<div class="text-[11px] text-slate-300">${esc(it.name)}: <strong class="tabular-nums">${craft.inventory[id] || 0}</strong>${home ? ` <span class="text-slate-400">(${esc(home.name)})</span>` : ''}</div>`; }).join('')}
          <div class="flex flex-wrap gap-1.5">
            <button type="button" id="btn-desk-forge" class="${DESK_BTN} bg-emerald-500/20 border-emerald-400/40 text-emerald-200">Forjar com os três</button>
            <button type="button" id="btn-desk-evolve" class="${DESK_BTN} bg-slate-800 border-slate-600 text-slate-200">Evoluir a manopla</button>
          </div>
        </div>
      </div>`;
}

/** Tripulação, parte Navio: obra no navio, encomenda na forja e carga do porão. O motor decide; aqui só se mostra. */
function portDeskHtml() {
  const v = window.UVP_CRAFT_ENGINE.portView();
  const line = (html, cls = 'text-slate-300') => `<div class="text-[11px] ${cls}">${html}</div>`;
  const box = (html) => `<div class="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1.5">${html}</div>`;
  const btn = (attr, label, off, cls = 'bg-sky-500/20 border-sky-400/40 text-sky-200') => `<button type="button" ${attr} ${off ? 'disabled' : ''} class="${DESK_BTN} ${off ? 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed opacity-50' : cls}">${label}</button>`;
  const days = (n) => n + (n === 1 ? ' dia' : ' dias');
  const partRow = (p) => box(`<div class="flex justify-between gap-2"><strong class="text-slate-100">${esc(p.label)}</strong><span class="tabular-nums text-amber-200">Nível ${p.level} de ${p.max}</span></div>${line(esc(p.effect), 'text-slate-400')}`
    + (p.done ? line(esc(p.why), 'text-slate-400') : line(`${p.bill.map(b => `${b.need} volumes de ${esc(b.item.toLowerCase())}${b.mine ? ` (${b.mine} do porão)` : ''}`).join(', ')}${p.beast ? `, ${p.beast.need} de ${esc(p.beast.name.toLowerCase())} (tem ${p.beast.have})` : ''} · ${days(p.days)}`)
      + btn(`data-ship-up="${p.part}"`, `Pôr em obra (${fmtBerries(p.cost)})`, p.why) + (p.why ? line(esc(p.why), 'text-amber-200') : '')));
  const w = v.ship && v.ship.work;
  const ship = !v.ship ? '' : `
        <h4 class="font-bold text-slate-100">${esc(v.ship.name)} · ${esc(v.ship.label)}</h4>
        ${w ? line(`Em obra: ${esc(w.label.toLowerCase())}. ${w.here ? 'Faltam ' + days(w.left) + ', com o navio parado aqui.' : 'A obra parou. Ela só anda em ' + esc(w.place) + '.'}`, 'text-amber-200') : ''}
        <div class="grid sm:grid-cols-3 gap-2">${v.ship.parts.map(partRow).join('')}</div>
        ${line('Um navio maior não se compra no balcão. Aparece numa presa grande, ou no estaleiro de uma ilha aliada.', 'text-slate-400')}`;
  const o = v.forge.order;
  const recipe = (r) => box(`<div class="flex justify-between gap-2"><strong class="text-slate-100">${esc(r.label)}</strong><span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(r.rank)}">${esc(r.rank)}</span></div>
          ${line('Rende: ' + esc(r.piece), 'text-emerald-300')}
          ${line(r.parts.map(p => `${esc(p.name)} ${p.have}/${p.need}`).concat(r.goods.map(g => `${g.n} volumes de ${esc(g.item.toLowerCase())}`)).join(' · ') + ' · ' + days(r.days))}
          ${btn(`data-forge-order="${r.id}"`, `Encomendar (${fmtBerries(r.cost)})`, r.why, 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200')}${r.why ? line(esc(r.why), 'text-amber-200') : ''}`);
  const forge = `
        <h4 class="font-bold text-slate-100">Forja sob encomenda</h4>
        ${o ? box(line(`<strong>${esc(o.label)}</strong> em ${esc(o.place)}. ${o.ready ? 'Está pronta, e o ferreiro guarda até o dia ' + o.untilDay + '.' : 'Fica pronta no dia ' + o.readyDay + '.'}`) + btn('data-forge-take="1"', 'Buscar a peça', !(o.ready && o.here), 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200')) : ''}
        <details id="porto-receitas" class="rounded bg-slate-950/60 border border-slate-800 p-2"><summary class="cursor-pointer font-semibold text-amber-200 py-1">Receitas (${v.forge.recipes.length})</summary><div class="grid sm:grid-cols-2 gap-2 mt-2">${v.forge.recipes.map(recipe).join('')}</div></details>`;
  const t = v.trade;
  const h = v.hold;
  const good = (g) => box(`<div class="flex justify-between gap-2"><strong class="text-slate-100">${esc(g.item)}</strong>${g.hint ? `<span class="${/Sobra/.test(g.hint) ? 'text-emerald-300' : 'text-amber-200'}">${esc(g.hint)}</span>` : ''}</div>
          ${line(`Volume: compra ${fmtBerries(g.buy)}, vende ${fmtBerries(g.sell)}${g.n ? ` · no porão ${g.n}, pago a ${fmtBerries(g.paid)}` : ''}`, 'tabular-nums text-slate-300')}
          <div class="flex flex-wrap gap-1.5">${btn(`data-trade="${g.key}" data-side="buy"`, `Comprar ${t.lot}`, !g.canBuy)}${btn(`data-trade="${g.key}" data-side="sell"`, `Vender ${t.lot}`, !g.canSell, 'bg-amber-500/20 border-amber-400/50 text-amber-200')}</div>`);
  const hold = !v.ship ? '' : `
        <h4 class="font-bold text-slate-100">Porão</h4>
        ${line(`${h.own + h.cargo} de ${h.cap} volumes${h.cargo ? `, ${h.cargo} de gente que confiou a entrega` : ''}. Navio perdido leva a carga junto.`)}
        ${t ? `<div class="grid sm:grid-cols-2 gap-2">${t.goods.map(good).join('')}</div>` : line('Carga se compra e se vende num porto que negocie com o bando.', 'text-slate-400') + Object.entries(h.goods).map(([key, g]) => line(`${esc(ECONOMY_GOODS.find(x => x.key === key).item)}: ${g.n} volumes`)).join('')}`;
  return `
      <div id="navio-porto" class="card p-4 space-y-3 text-xs border-amber-500/35">
        <h3 class="text-xs font-bold uppercase tracking-wider text-amber-200">Estaleiro, forja e porão</h3>${ship}${forge}${hold}
      </div>`;
}

/** Tripulação, parte Vida entre eles: o que se passa no convés quando o dia acaba. */
function nightDeckHtml() {
  return state.crewLife.length ? `
      <div id="vida-conves" class="p-3 rounded-xl bg-slate-900 border border-emerald-500/30 space-y-1.5 text-xs">
        <h3 class="font-bold text-emerald-200">Noite no convés</h3>
        ${state.crewLife.slice(0, 6).map(cl => `<div class="text-[11px] text-slate-300"><span class="text-emerald-300 font-semibold">${esc(cl.stage)}:</span> ${esc(cl.detail)}</div>`).join('')}
      </div>` : '';
}

/** Ação das mesas numa transação só: ou vale inteira, ou nada muda. */
function deskTx(spec) {
  const txRes = window.UVP_TRANSACTION_ENGINE.run(Object.assign({ throwOnResultFalse: true }, spec));
  if (txRes.duplicate) return { ok: true, duplicate: true };
  if (!txRes.ok) return { ok: false, msg: txRes.error || 'Não deu certo, e nada mudou.' };
  return txRes.result || { ok: true };
}

/** Pergunta à autoridade de regras e avisa o jogador; true = barrada. */
function uiGate(actionId, meta) {
  const blocked = playerGate(actionId, meta);
  if (blocked) showToast(blocked.msg, 'err');
  return Boolean(blocked);
}

/**
 * Liga os botões das mesas que estão em root.
 * @param {HTMLElement} root aba onde as mesas foram desenhadas
 * @param {() => void} redraw redesenha a aba depois de uma ação
 */
function wireDesks(root, redraw) {
  const act = (selector, run, okMsg) => {
    const btn = root.querySelector(selector);
    if (btn) btn.onclick = () => {
      const r = run();
      showToast(r.ok ? okMsg(r) : r.msg, r.ok ? 'ok' : 'err');
      updateHeader(); redraw();
    };
  };
  act('#btn-desk-rest', () => window.UVP_COMBAT_RESOLVER.takeRest(), r => `O bando descansou até as ${r.hour}. Ferida que ficou não some com o sono.`);
  act('[data-repair="hull"]', () => window.UVP_CRAFT_ENGINE.repairPart('hull'), r => `Casco em ${r.value}%.`);
  act('[data-repair="rigging"]', () => window.UVP_CRAFT_ENGINE.repairPart('rigging'), r => `Velas em ${r.value}%.`);
  act('[data-repair="weapons"]', () => window.UVP_CRAFT_ENGINE.repairPart('weapons'), r => `Armas do navio em ${r.value}%.`);
  act('[data-repair="calafetar"]', () => window.UVP_SYSTEMIC_ENGINES.executeNavalAction('repair'), () => 'Casco calafetado às pressas.');
  act('#btn-desk-forge', () => window.UVP_CRAFT_ENGINE.craftMulticulturalGauntletRecipe(), r => r.msg);
  act('#btn-desk-evolve', () => window.UVP_CRAFT_ENGINE.evolveGauntlet1of1(), r => 'A manopla subiu: ' + r.label + '.');

  // Navegação e partes da ilha: o motor de viagem confere, cobra e grava.
  const doneIn = (r) => { showToast(r.ok ? r.note : r.msg, r.ok ? 'ok' : 'err'); updateHeader(); redraw(); renderJogar(); };
  root.querySelectorAll('[data-nav-buy]').forEach(b => { b.onclick = () => doneIn(window.UVP_VOYAGE_ENGINE.buyNavGear(b.dataset.navBuy)); });
  root.querySelectorAll('[data-ship-up]').forEach(b => { b.onclick = () => doneIn(window.UVP_CRAFT_ENGINE.upgradeShip(b.dataset.shipUp)); });
  root.querySelectorAll('[data-forge-order]').forEach(b => { b.onclick = () => doneIn(window.UVP_CRAFT_ENGINE.orderForge(b.dataset.forgeOrder)); });
  root.querySelectorAll('[data-forge-take]').forEach(b => { b.onclick = () => doneIn(window.UVP_CRAFT_ENGINE.takeForgeOrder()); });
  root.querySelectorAll('[data-trade]').forEach(b => { b.onclick = () => doneIn(window.UVP_ECON_ENGINE.tradeGoods(b.dataset.trade, b.dataset.side)); });
  root.querySelectorAll('[data-part]').forEach(b => { b.onclick = () => {
    const part = window.UVP_VOYAGE_ENGINE.partsHere().find(p => p.id === b.dataset.part);
    if (part) walkByScene(`Procurar ${part.name}`, `${captainDisplayName()} divide a comida, deixa o cais para trás e procura ${part.name}.`, { type: 'explore_part', partId: part.id });
  }; });

  // Mercado negro: só com o bando nele e com dinheiro no caixa.
  root.querySelectorAll('.bm-buy-btn').forEach(b => b.addEventListener('click', () => {
    const lotId = b.dataset.lot;
    const lotPreview = (state.blackMarketLots || []).find(x => x.id === lotId);
    if (!lotPreview) return;
    if (uiGate('black_market_buy', { berriesDelta: -lotPreview.price, strictCost: true })) return;
    const res = deskTx({
      name: 'Compra Mercado Negro (' + lotPreview.item + ')',
      idempotencyKey: 'bm-buy-' + lotId,
      engines: ['UVP_ECON_ENGINE', 'UVP_CRAFT_ENGINE', 'UVP_WORLD_SYNC', 'UVP_LIVING_WORLD'],
      resources: ['player:berries', 'market:' + lotId],
      execute: (tx) => {
        if (!isAtBlackMarket()) return { ok: false, msg: 'Você não está em um Mercado Negro!' };
        const idx = state.blackMarketLots.findIndex(x => x.id === lotId);
        if (idx === -1) return { ok: false, msg: 'Lote indisponível.' };
        const lot = state.blackMarketLots[idx];
        if (state.meta.berries < lot.price) return { ok: false, msg: 'Berries insuficientes!' };
        state.meta.berries -= lot.price;
        // Peça do catálogo vai para o baú, pronta para equipar; o resto é carga do navio.
        const gear = lot.itemId ? window.UVP_EQUIPMENT_ENGINE.acquire(lot.itemId, { source: 'Mercado Negro' }) : null;
        if (gear && !gear.ok) return gear;
        const itemEntry = gear ? null : ensureItemProfile({ id: 'inv-' + lot.id, item: lot.item, kind: lot.kind || 'Mercado Negro', qty: 1, note: 'Comprado no Mercado Negro.', background: lot.background, description: lot.description, traits: lot.traits, historyLog: [...(lot.historyLog || []), { day: state.worldDay, text: 'Adquirido no Mercado Negro.' }] }, lot.item, lot.kind);
        if (itemEntry) state.shipInventory.unshift(itemEntry);
        state.reputationAxes.streetCred += 2;
        state.blackMarketLots.splice(idx, 1);
        addLedger('MERCADO', `Compra clandestina: ${lot.item} (${fmtBerries(lot.price)}).`);
        // O balcão sabe quem comprou: a nota com a Rede do Lacre sobe quando a notícia chega a ela.
        if (typeof window !== 'undefined' && window.UVP_LIVING_WORLD) window.UVP_LIVING_WORLD.recordDeed({ kind: 'mercado-negro', key: lot.id });
        if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE) {
          window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'BLACK_MARKET_PURCHASE', label: `Mercado Negro: ${lot.item} (-${lot.price} B$)`, worldDay: state.worldDay || 1, entities: [lot.id], engines: ['UVP_ECON_ENGINE', 'UVP_WORLD_SYNC'] });
        }
        if (tx) tx.queueEvent('BLACK_MARKET_PURCHASE', { lotId: lot.id, item: lot.item, price: lot.price }, { sourceEngine: 'UVP_ECON_ENGINE' });
        else saveState();
        return { ok: true, item: lot.item };
      }
    });
    if (res.duplicate) return;
    if (!res.ok) return showToast(res.msg || 'Compra falhou.', 'err');
    updateHeader(); redraw(); renderJogar();
    showToast(`${res.item} adicionado ao inventário!`, 'ok');
  }));

  const loanBtn = root.querySelector('#btn-take-loan');
  if (loanBtn) loanBtn.onclick = () => {
    if (uiGate('clandestine_loan')) return;
    const res = window.UVP_LIVING_WORLD.takeLoan();
    if (!res.ok) return showToast(res.msg || 'Empréstimo bloqueado.', 'err');
    updateHeader(); redraw(); renderJogar();
    showToast(`${fmtBerries(res.debt.amount)} de ${res.lender}. Prazo: dia ${res.debt.dueDay}.`, 'info');
  };
  root.querySelectorAll('.debt-pay-btn').forEach(btn => { btn.onclick = () => {
    const res = window.UVP_LIVING_WORLD.payDebt(btn.dataset.debt);
    if (!res.ok) return showToast(res.msg || 'Pagamento bloqueado.', 'err');
    updateHeader(); redraw(); renderJogar();
    showToast(res.closed ? 'Dívida paga por inteiro.' : `Pago ${fmtBerries(res.paid)}. Faltam ${fmtBerries(res.left)}.`, 'info');
  }; });

  // Presos: só entram pela história.
  root.querySelectorAll('.pr-btn').forEach(b => b.addEventListener('click', () => {
    const prId = b.dataset.pr;
    const act = b.dataset.act;
    const held = state.prisonersList.find(x => x.id === prId);
    // Preso de save antigo só tem o texto do status.
    const talked = Boolean(held && (held.interrogated || /^Interrogado/.test(String(held.status || ''))));
    if (act === 'interrogar' ? uiGate('interrogate_prisoner', { actorId: prId, done: talked }) : uiGate('free_prisoner', { actorId: prId })) return;
    const res = deskTx({
      name: 'Ação de prisioneiro (' + act + ')',
      engines: ['UVP_SOCIAL_MEMORY', 'UVP_WORLD_SYNC'],
      resources: ['prisoner:' + prId],
      execute: (tx) => {
        const idx = state.prisonersList.findIndex(x => x.id === prId);
        if (idx === -1) return { ok: false, msg: 'Prisioneiro não encontrado.' };
        const pr = state.prisonersList[idx];
        if (act === 'interrogar') {
          state.rumors.unshift({ day: state.worldDay, source: `Interrogatório (${pr.name})`, trueVersion: 'Rota secreta de patrulha revelada sob pressão.', spreadVersion: 'Boato diz que houve tortura no cais.', state: 'novo' });
          state.reputationAxes.infamy += 1;
          pr.interrogated = true;
          pr.status = 'Interrogado (pista gerada)';
          addLedger('INTERROGATÓRIO', `${pr.name} revelou pista (+1 Infâmia).`);
        } else {
          state.prisonersList.splice(idx, 1);
          state.reputationAxes.honor = Math.min(100, state.reputationAxes.honor + 3);
          addLedger('PRISIONEIRO', `${pr.name} libertado (+3 Honra).`);
        }
        if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE) {
          window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'PRISONER_ACTION', label: `Prisioneiro ${pr.name}: ${act}`, worldDay: state.worldDay || 1, entities: [pr.name], engines: ['UVP_SOCIAL_MEMORY'] });
        }
        if (tx) tx.queueEvent('PRISONER_ACTION_DONE', { prId, act, name: pr.name }, { sourceEngine: 'UVP_SOCIAL_MEMORY' });
        else saveState();
        return { ok: true, act };
      }
    });
    if (!res.ok) return showToast(res.msg || 'Falha na ação.', 'err');
    redraw();
    if (res.act === 'interrogar') showToast('Pista adicionada em Rumores!', 'ok');
  }));

  // Entregar preso à Marinha: o motor do mundo vivo decide (porto, Marinha no mar, cartaz) e paga.
  root.querySelectorAll('.pr-deliver-btn').forEach(b => b.addEventListener('click', () => {
    const LW = window.UVP_LIVING_WORLD;
    if (!LW || typeof LW.deliverPrisoner !== 'function') return showToast('Mundo vivo indisponível.', 'err');
    const res = LW.deliverPrisoner(b.dataset.pr);
    if (!res || !res.ok) return showToast((res && res.msg) || 'A entrega não aconteceu.', 'warn');
    saveState();
    updateHeader(); redraw();
    showToast(res.name + ' entregue à Marinha: +' + fmtBerries(res.reward) + '.', 'ok');
  }));

  // Marinha
  const mh = state.marineHeat;
  const syncHeat = () => {
    mh.level = Math.max(0, Math.min(5, mh.level));
    mh.label = MARINE_HEAT_LABELS[mh.level];
    mh.patrolAlert = ['Nulo', 'Baixo', 'Moderado', 'Alto', 'Crítico', 'Máximo'][mh.level];
  };
  const bribeBtn = root.querySelector('#btn-mh-bribe');
  if (bribeBtn) bribeBtn.onclick = () => {
    if (uiGate('bribe_patrol', { berriesDelta: -5000, strictCost: true })) return;
    const res = deskTx({
      name: 'Suborno de patrulha da Marinha (-5.000 B$)',
      engines: ['UVP_ECON_ENGINE', 'UVP_SOCIAL_MEMORY'],
      resources: ['player:berries', 'marine:heat'],
      execute: (tx) => {
        if (state.meta.berries < 5000) return { ok: false, msg: 'Berries insuficientes!' };
        state.meta.berries -= 5000;
        mh.level = Math.max(0, mh.level - 1);
        syncHeat();
        mh.log.unshift(`Dia ${state.worldDay}: Contato portuário subornado (-1★).`);
        addLedger('MARINHA', 'Suborno reduziu alerta de patrulha.');
        if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE) {
          window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'MARINE_BRIBE', label: 'Suborno reduziu calor da Marinha (-5.000 B$)', worldDay: state.worldDay || 1, entities: ['MARINE_HEAT'], engines: ['UVP_ECON_ENGINE', 'UVP_SOCIAL_MEMORY'] });
        }
        if (tx) tx.queueEvent('MARINE_HEAT_CHANGED', { level: mh.level, method: 'bribe' }, { sourceEngine: 'UVP_SOCIAL_MEMORY' });
        else saveState();
        return { ok: true };
      }
    });
    if (!res.ok) return showToast(res.msg || 'Berries insuficientes!', 'err');
    updateHeader(); redraw();
  };
  const hideBtn = root.querySelector('#btn-mh-hide');
  if (hideBtn) hideBtn.onclick = () => {
    if (uiGate('hide_flag')) return;
    const res = deskTx({
      name: 'Evasão discreta da Marinha',
      engines: ['UVP_SYSTEMIC_ENGINES', 'UVP_SOCIAL_MEMORY'],
      resources: ['marine:heat'],
      execute: (tx) => {
        state.meta.supplies = Math.max(0, state.meta.supplies - ACTION_RULES.hide_flag.minSupplies);
        mh.level = Math.max(0, mh.level - 1);
        syncHeat();
        mh.log.unshift(`Dia ${state.worldDay}: Bandeira ocultada em enseada (-4% suprimentos, -1★).`);
        addLedger('MARINHA', 'Evasão discreta da patrulha.');
        if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE) {
          window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'MARINE_EVASION', label: 'Evasão discreta da patrulha (-4% suprimentos)', worldDay: state.worldDay || 1, entities: ['MARINE_HEAT'], engines: ['UVP_SYSTEMIC_ENGINES'] });
        }
        if (tx) tx.queueEvent('MARINE_HEAT_CHANGED', { level: mh.level, method: 'hide' }, { sourceEngine: 'UVP_SYSTEMIC_ENGINES' });
        else saveState();
        return { ok: true };
      }
    });
    if (!res.ok) return showToast(res.msg || 'Falha na evasão.', 'err');
    updateHeader(); redraw();
  };

  // Porto: o tempo é só leitura (frente do dia e previsão do Navegador; Pacote V).
  const resupplyBtn = root.querySelector('#btn-sv-resupply');
  if (resupplyBtn) resupplyBtn.onclick = () => {
    // Enche água e víveres pelo preço do dia no porto e pelo que o porto tem (economia viva, Pacote V).
    const E = window.UVP_ECON_ENGINE;
    if (!E) return showToast('Mercado indisponível.', 'err');
    const quotes = ['water', 'supplies'].map(k => E.provisionQuote(k, true));
    const bad = quotes.find(q => !q.ok);
    if (bad) return showToast(bad.msg, 'err');
    const cost = quotes.reduce((a, q) => a + q.cost, 0);
    if (uiGate('buy_provisions', { berriesDelta: -cost, strictCost: true })) return;
    const res = deskTx({
      name: 'Reabastecimento completo no porto',
      engines: ['UVP_ECON_ENGINE', 'UVP_SYSTEMIC_ENGINES'],
      resources: ['player:berries', 'ship:survival'],
      execute: (tx) => {
        const r = E.buyProvisions(['water', 'supplies'], true);
        if (!r || !r.ok) return { ok: false, msg: (r && r.msg) || 'Compra recusada.' };
        state.survivalState.log.unshift(`Dia ${state.worldDay}: ${r.msg}`);
        if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE) {
          window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'PORT_RESUPPLY', label: 'Reabastecimento completo (' + r.cost.toLocaleString('pt-BR') + ' B$)', worldDay: state.worldDay || 1, entities: ['PLAYER_SHIP'], engines: ['UVP_ECON_ENGINE', 'UVP_SYSTEMIC_ENGINES'] });
        }
        if (tx) tx.queueEvent('PORT_RESUPPLY_DONE', { cost: r.cost }, { sourceEngine: 'UVP_ECON_ENGINE' });
        else saveState();
        return { ok: true, msg: r.msg };
      }
    });
    if (!res.ok) return showToast(res.msg || 'Berries insuficientes!', 'err');
    updateHeader(); redraw();
  };
}

function renderDossie() {
  const el = document.getElementById('tab-dossie');
  if (!el) return;

  const q = dossieFilter.q.trim().toLowerCase();
  const filterKind = dossieFilter.kind;

  // Pessoas que o capitão conhece (state.npcs): quem já foi encontrado mostra a ficha; boato só o que se conta no porto.
  const enrichBg = (type, obj) => (window.UVP_BACKGROUND_ENGINE && typeof window.UVP_BACKGROUND_ENGINE.enrichEntity === 'function')
    ? window.UVP_BACKGROUND_ENGINE.enrichEntity(type, obj, { forGm: false })
    : null;
  const npcCards = (state.npcs || []).map(n => {
    const known = n.status !== 'rumor';
    const card = (window.UVP_NPC_ENGINE && typeof window.UVP_NPC_ENGINE.dossierCard === 'function') ? window.UVP_NPC_ENGINE.dossierCard(n) : null;
    return Object.assign({ npc: n, known }, card || { title: n.name, lines: [], tier: n.tier || '—', origin: n.origin || 'Original', techniques: [] });
  });
  // A ficha de cada item ou fruta só é montada quando aparece na página (ou quando a busca precisa ler o texto).
  const otherEntries = [
    ...(state.shipInventory || []).map(it => ({ kind: 'Itens', build: () => {
      const x = ensureItemProfile({ ...it }, it.item, 'Inventário do Navio');
      const bg = enrichBg('item', x);
      return { kind: 'Itens', title: x.item, subtitle: `${x.kind || 'Item'} · Qtd ${x.qty || 1}`, powers: x.traits || '—', background: (bg && bg.loreSummary) || x.background || 'Procedência registrada.', bgMeta: bg, historyLog: x.historyLog || [] };
    } })),
    ...(state.fruits || []).map(fr => ({ kind: 'Fruta do Diabo', build: () => {
      const x = ensureItemProfile({ ...fr }, fr.name, `Fruta do Diabo (${fr.type || 'Rara'})`);
      const bg = enrichBg('fruit', x);
      return { kind: 'Fruta do Diabo', title: x.name, subtitle: `${x.type || 'Rara'} · Rank ${x.tier || 'B'}`, powers: x.traits || '—', background: (bg && bg.loreSummary) || x.background || 'Lenda registrada.', bgMeta: bg, historyLog: x.historyLog || [] };
    } }))
  ];

  const npcFilters = {
    'Todos': () => true,
    'Conhecidos': c => c.known,
    'Boatos': c => !c.known,
    'Das obras': c => c.npc.origin === 'Canônico',
    'Originais': c => c.npc.origin === 'Original',
    'Gente do mar': c => c.npc.origin === 'Procedural'
  };
  const showNpcs = Boolean(npcFilters[filterKind]);
  const npcFiltered = showNpcs ? npcCards.filter(c => npcFilters[filterKind](c) && (!q || `${c.title} ${c.lines.join(' ')}`.toLowerCase().includes(q)))
    .sort((a, b) => (b.known - a.known) || (Number(b.npc.lastSeenDay || 0) - Number(a.npc.lastSeenDay || 0)) || a.title.localeCompare(b.title)) : [];
  const otherFiltered = otherEntries.filter(e => filterKind === 'Todos' || e.kind === filterKind).filter(e => {
    if (!q) return true;
    const x = e.build();
    return `${x.title} ${x.subtitle} ${x.background} ${x.powers}`.toLowerCase().includes(q);
  });

  const pageSize = 6;
  const totalPages = Math.max(1, Math.ceil(npcFiltered.length / pageSize));
  if (dossiePage > totalPages) dossiePage = totalPages;
  const npcSlice = npcFiltered.slice((dossiePage - 1) * pageSize, dossiePage * pageSize);
  const otherPages = Math.max(1, Math.ceil(otherFiltered.length / pageSize));
  if (dossieOtherPage > otherPages) dossieOtherPage = otherPages;
  const otherSlice = otherFiltered.slice((dossieOtherPage - 1) * pageSize, dossieOtherPage * pageSize).map(e => e.build());
  const pager = (prefix, page, pages) => `
          <div class="flex items-center gap-2 text-[11px]">
            <button id="${prefix}-prev" type="button" ${page <= 1 ? 'disabled' : ''} class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 disabled:opacity-40">Anterior</button>
            <span class="tabular-nums text-slate-300">Pág. ${page}/${pages}</span>
            <button id="${prefix}-next" type="button" ${page >= pages ? 'disabled' : ''} class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 disabled:opacity-40">Próxima</button>
          </div>`;
  const knownCount = npcCards.filter(c => c.known).length;
  const cats = Object.keys(npcFilters).concat(['Itens', 'Fruta do Diabo']);

  el.innerHTML = `
    <div class="card p-4 sm:p-5 space-y-3 border-amber-500/35">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-base font-bold text-amber-200">Pessoas</h2>
          <p class="text-[11px] text-slate-400">Só entra aqui quem o capitão encontrou ou ouviu falar. A ficha completa aparece depois do encontro; boato mostra só o que se conta no porto.</p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <span class="pill bg-emerald-500/20 text-emerald-200 tabular-nums">${knownCount} conhecidos · ${npcCards.length - knownCount} boatos</span>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 pt-1">
        ${cats.map(c => `<button data-cat="${c}" class="dos-cat-btn px-2.5 py-1 rounded-full text-[11px] border ${filterKind === c ? 'bg-amber-500/25 border-amber-400/60 text-amber-100 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${c}</button>`).join('')}
        <input id="dos-search" type="text" value="${esc(dossieFilter.q)}" aria-label="Buscar nome, classe, afinidade, ilha ou rank" placeholder="Buscar nome, classe, afinidade, ilha ou rank..." class="ml-auto px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 min-w-[210px]">
      </div>
      <div class="pt-2 border-t border-slate-800/80 space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-[11px] font-semibold text-violet-300">Procurar no que o bando já viveu:</span>
          <input id="dossie-vec-q" type="text" aria-label="Buscar na memória da campanha" placeholder="Ex.: espadachim, manopla arcana, Mar do Leste, facção..." class="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg bg-slate-950 border border-violet-500/40 text-xs text-slate-100">
          <button type="button" id="dossie-vec-go" class="px-2.5 py-1 rounded-lg bg-violet-500/25 border border-violet-400/50 text-violet-100 text-xs font-semibold">Procurar</button>
        </div>
        <div id="dossie-vec-results" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2"></div>
      </div>
    </div>

    ${showNpcs ? `
      <div class="card p-4 space-y-3 text-xs border-sky-500/30">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-[11px] font-bold uppercase text-sky-300">Pessoas (${npcFiltered.length})</div>
          ${pager('dos', dossiePage, totalPages)}
        </div>
        ${npcSlice.length ? '' : '<div class="text-[11px] text-slate-400">Ninguém nesta categoria ainda.</div>'}
        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${npcSlice.map(c => `
            <div class="dossier-card p-3 space-y-1">
              <div class="flex items-start justify-between gap-1.5">
                <div class="flex items-center gap-2 min-w-0">${illustrationButton('pessoa', c.npc, 'w-12 h-12 rounded-md border border-amber-400/35 object-cover')}<strong class="text-slate-100 text-xs block truncate">${esc(c.title)}</strong></div>
                <div class="flex items-center gap-1 shrink-0">
                  <span class="pill !py-0 !px-1 !text-[9px] ${c.known ? 'bg-emerald-500/20 text-emerald-200' : 'bg-slate-800 text-slate-300'}">${c.known ? 'Conhecido' : 'Boato'}</span>
                  <span class="pill !py-0 !px-1 !text-[9px] ${getTierBadge(c.tier)}">${esc(c.tier)}</span>
                </div>
              </div>
              ${c.lines.map(line => `<div class="text-[10px] text-slate-300 leading-snug">${esc(line)}</div>`).join('')}
              ${c.techniques.length ? `<div class="text-[10px] text-sky-200"><strong>Técnicas vistas:</strong> ${esc(c.techniques.join(', '))}</div>` : ''}
              ${c.known && c.npc.bankId && window.UVP_CODEX_UNICO && window.UVP_CODEX_UNICO.loreDe(c.npc.bankId) ? `<details class="text-[10px] text-slate-300"><summary class="cursor-pointer text-amber-200">Do códex</summary>${String(window.UVP_CODEX_UNICO.loreDe(c.npc.bankId)).replace(/\*\*/g, '').split(/\n+/).filter(l => l.trim()).map(l => `<p class="mt-1 leading-snug">${esc(l.trim())}</p>`).join('')}</details>` : ''}
              ${(c.npc.historyLog || []).length ? `<div class="pt-1 border-t border-slate-800/80 space-y-0.5">${c.npc.historyLog.slice(0, 2).map(h => `<div class="text-[10px] text-slate-400"><span class="text-amber-200/90">[Dia ${h.day}]</span> ${esc(h.text)}</div>`).join('')}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    ${otherFiltered.length ? `
      <div class="card p-4 space-y-2.5 text-xs border-emerald-500/30">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-[11px] font-bold uppercase text-emerald-300">Itens e frutas registrados (${otherFiltered.length})</div>
          ${pager('dos-other', dossieOtherPage, otherPages)}
        </div>
        <div class="grid md:grid-cols-2 gap-2.5">
          ${otherSlice.map(e => `
            <div class="dossier-card p-3 space-y-1.5">
              <div class="flex items-center gap-2">
                ${illustrationButton('item', { name: e.title, kind: e.subtitle, bg: e.powers }, 'w-12 h-12 rounded-md border border-slate-700 object-cover')}
                <strong class="text-slate-100 min-w-0 flex-1">${esc(e.title)}</strong>
                <span class="pill !py-0 !px-1.5 !text-[9px] bg-amber-500/20 text-amber-200">${esc(e.kind)}</span>
              </div>
              <div class="text-[10px] text-slate-400">${esc(e.subtitle)}</div>
              <div class="text-[11px] text-slate-300">${esc(e.background)}</div>
              <div class="text-[11px] text-slate-300"><strong class="text-sky-300">Propriedades:</strong> ${esc(e.powers)}</div>
              ${e.bgMeta ? `<div class="text-[10px] text-violet-300"><strong>O que se comenta:</strong> ${esc(e.bgMeta.hook)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}
  `;

  el.querySelectorAll('.dos-cat-btn').forEach(b => b.onclick = () => { dossieFilter.kind = b.dataset.cat; dossiePage = 1; dossieOtherPage = 1; renderDossie(); });
  const ds = document.getElementById('dos-search');
  if (ds) ds.oninput = e => { dossieFilter.q = e.target.value; dossiePage = 1; dossieOtherPage = 1; renderDossie(); };
  const dp = document.getElementById('dos-prev');
  const dn = document.getElementById('dos-next');
  if (dp) dp.onclick = () => { if (dossiePage > 1) { dossiePage--; renderDossie(); } };
  if (dn) dn.onclick = () => { if (dossiePage < totalPages) { dossiePage++; renderDossie(); } };
  const dop = document.getElementById('dos-other-prev');
  const don = document.getElementById('dos-other-next');
  if (dop) dop.onclick = () => { dossieOtherPage--; renderDossie(); };
  if (don) don.onclick = () => { dossieOtherPage++; renderDossie(); };
  const runDossieVecSearch = () => {
    const inp = el.querySelector('#dossie-vec-q');
    const out = el.querySelector('#dossie-vec-results');
    if (!inp || !out) return;
    const qv = String(inp.value || '').trim();
    if (!qv) { out.innerHTML = ''; return; }
    const hits = (window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.search === 'function')
      ? window.UVP_VECTOR_MEMORY.search(qv, { forGm: false, topK: 6 })
      : [];
    out.innerHTML = hits.length
      ? hits.map(h => `<div class="p-2 rounded-lg bg-slate-950/90 border border-violet-500/30 text-[11px] space-y-0.5"><div class="flex items-center justify-between gap-1 text-[10px] text-violet-300"><span>${esc(h.kind)}</span><span class="gm-only tabular-nums">${h.score.toFixed(2)}</span></div><div class="font-semibold text-slate-100 truncate">${esc(h.title)}</div><div class="text-[10px] text-slate-400 line-clamp-2">${esc(h.text)}</div></div>`).join('')
      : '<div class="col-span-full text-[11px] text-slate-400">Ninguém no bando lembra de nada assim.</div>';
  };
  const dVecBtn = el.querySelector('#dossie-vec-go');
  const dVecIn = el.querySelector('#dossie-vec-q');
  if (dVecBtn) dVecBtn.onclick = runDossieVecSearch;
  if (dVecIn) dVecIn.addEventListener('keydown', e => { if (e.key === 'Enter') runDossieVecSearch(); });
  if (typeof window !== 'undefined') {
    const dEl = document.getElementById('tab-dossie');
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.injectWantedMural === 'function') window.UVP_MEGA_UPGRADE.injectWantedMural(dEl);
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.stampWantedMuralV3 === 'function') window.UVP_VISUAL_DIRECTOR_V3.stampWantedMuralV3(dEl);
    if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedDossie === 'function') window.UVP_CODEX_HUB.renderUnifiedDossie(dEl);
  }
}

function jumpToTab(tabId) {
  const resolved = (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.resolveRoute === 'function')
    ? window.UVP_ARCH_CORE.resolveRoute(tabId).tab
    : tabId;
  if (tabNeedsGm(resolved)) return showToast('Esta parte é de quem mestra. Ligue o modo mestre em Opções para abrir.', 'info');
  closeSheets();
  if (typeof _uvpActivateTab === 'function') {
    _uvpActivateTab(resolved);
  } else {
    const btn = document.querySelector(`.tab-btn[data-tab="${resolved}"]`);
    if (btn) btn.click();
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo({ top: 0, behavior: 'smooth' });
}


function renderVideoBancoIndexCard() {
  const totalIslands = typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS.length : 0;
  const tiles = [
    ['Cena e decisão', `cena ${state.meta.sceneNumber || 0}`, 'jogar'],
    ['Local atual', state.currentIsland ? state.currentIsland.name : 'onde estou', 'local'],
    ['Missões ativas', `${(state.quests || []).filter(q => q.status === 'ativa').length}`, 'missoes'],
    ['Mistérios abertos', `${(state.secrets || []).length}`, 'mundo'],
    ['Jornal do Morgans', `${(state.newspaperMeta && state.newspaperMeta.accumulated) || 0} aguardando`, 'mundo'],
    ['Rumores e eventos', `${(state.rumors || []).length}`, 'mundo'],
    ['Facções', `${(state.factions || []).length}`, 'mundo'],
    ['Outras tripulações', `${(state.otherCrews || []).length + (state.supernovaCrews || []).length}`, 'mundo'],
    ['Ilhas e lugares', `${totalIslands.toLocaleString('pt-BR')}`, 'codex'],
    ['Frutas e poderes', `${(state.fruits || []).length}`, 'codex'],
    ['Contratos e economia', `${(state.debts || []).length} em aberto`, 'mecanicas'],
    ['Relógio do mundo', `${(state.worldClocks || []).length}`, 'mundo'],
    ['Estado do mundo (Keep)', `${(state.storyCards || []).length} escolhas`, 'mundo'],
    ['Tripulação e fichas', `${(state.crew || []).length}/12`, 'tripulacao'],
    ['Vida entre eles', `${Object.keys(state.crewDiaries || {}).length} diários`, 'tripulacao'],
    ['Navio e porão', shipDisplayName(), 'tripulacao'],
    ['Pessoas conhecidas', `${(state.npcs || []).filter(n => n && n.status !== 'rumor').length}`, 'dossie'],
    ['Itens & Armas', `${typeof ITEMS_CATALOG !== 'undefined' ? ITEMS_CATALOG.length.toLocaleString('pt-BR') : 0}`, 'codex'],
    ['Cartazes vivos', `${(state.bountyBoard || []).length}`, 'dossie'],
    ['Diário de bordo', `${(state.journal || []).length}`, 'tripulacao'],
    ...(gmMode ? [['Conferência e travas', 'auditoria', 'mesa']] : [])
  ];
  return `
    <div class="card p-4 space-y-3 border-amber-500/35">
      <div>
        <h2 class="font-display text-base font-bold text-amber-200 uppercase tracking-wide">Índice do jogo</h2>
        <p class="text-[11px] text-slate-400">Toque em um cartão para ir direto a ele.</p>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 text-xs">
        ${tiles.map(([title, sub, tab]) => `
          <button data-jump="${tab}" class="jump-sys-btn text-left p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-amber-400/50 transition">
            <div class="font-bold text-slate-100 leading-snug">${esc(title)}</div>
            <div class="text-[11px] text-amber-300 mt-0.5 tabular-nums">${esc(sub)} →</div>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

function renderVideoMesaUpgradeBlocks() {
  const checklist = buildSessionChecklist();
  const nm = state.newspaperMeta || { edition: 1, accumulated: 0, delivered: 0, rumorsHeard: 0 };
  const layerCounts = { curta: 0, media: 0, longa: 0, memoria: 0 };
  (state.vectorIndex || []).forEach(d => { if (layerCounts[d.layer] !== undefined) layerCounts[d.layer]++; });
  return `
    <div class="card p-4 space-y-3 border-amber-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-base font-bold text-amber-200 uppercase tracking-wide">Mesa do Mestre — Ações Rápidas</h2>
          <p class="text-[11px] text-slate-400">Memória de busca, livro-razão encadeado, releitura completa e exportação.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button id="btn-mesa-reread" class="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs">✦ Releitura completa — integrar tudo</button>
          <button id="btn-mesa-sync-vec" class="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 font-semibold text-xs">Sincronizar memória</button>
          <button id="btn-mesa-export-md" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-semibold text-xs">Cofre do Códex (.md)</button>
          <button id="btn-mesa-export-pkg" class="px-3 py-1.5 rounded-lg bg-violet-500/20 border border-violet-400/50 text-violet-200 font-semibold text-xs">Pacote do mundo (.json)</button>
        </div>
      </div>
      <div class="grid lg:grid-cols-2 gap-3 text-xs">
        <div class="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-1.5">
          <h3 class="text-xs font-bold uppercase text-emerald-300">Checklist de Sessão</h3>
          ${checklist.map(c => `<div class="flex justify-between gap-2 py-0.5 border-b border-slate-800/60"><strong class="text-slate-200">${esc(c.label)}:</strong><span class="text-slate-400 text-right min-w-0">${esc(c.value)}</span></div>`).join('')}
        </div>
        <div class="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2">
          <h3 class="text-xs font-bold uppercase text-amber-300">Jornal do Morgans Vivo — Edição ${nm.edition}</h3>
          <div class="text-[11px] text-slate-400">${nm.accumulated} acumulada(s) · ${nm.delivered} entregue(s) · ${nm.rumorsHeard} rumor(es) ouvido(s)</div>
          <div class="text-[11px] text-slate-300 leading-relaxed">Os grandes nomes continuam se movendo — facções, marinheiros, Supernovas e cartazes atualizam em bloco fora de cena e chegam pelo Jornal do Morgans sem se misturar ao diário de bordo.</div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800 text-[11px] text-amber-200">
            Memória da campanha: <strong>${(state.vectorIndex || []).length}</strong> docs · curta ${layerCounts.curta} · média ${layerCounts.media} · longa ${layerCounts.longa} · memória ${layerCounts.memoria}
          </div>
          <div class="flex gap-1.5">
            <input id="hybrid-vec-q" type="text" aria-label="Buscar na memória da campanha" placeholder="Buscar na memória da campanha..." class="flex-1 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <button id="btn-hybrid-search" class="px-3 py-1.5 rounded bg-amber-500 text-slate-950 font-bold text-xs">Buscar</button>
          </div>
          <div id="hybrid-vec-results" class="text-[11px] text-slate-400 max-h-32 overflow-y-auto scroll-thin"></div>
        </div>
      </div>
    </div>
  `;
}

function wireVideoMesaEvents(el) {
  const snapBtn = el.querySelector('#btn-take-arc-snap');
  if (snapBtn) snapBtn.onclick = () => { takeArcSnapshot(`Arco — Cena ${state.meta.sceneNumber || 0}`); renderMesa(); showToast('Snapshot do arco salvo!', 'ok'); };
  const qfBtn = el.querySelector('#btn-pro-quickfinder');
  if (qfBtn) qfBtn.onclick = () => openQuickFinderModal();
  const idbBtn = el.querySelector('#btn-pro-restore-idb');
  if (idbBtn) idbBtn.onclick = () => restoreFromIndexedDb();
  const coldBtn = el.querySelector('#btn-pro-cold-archive');
  if (coldBtn) coldBtn.onclick = () => { const n = archiveColdScenes(50); renderMesa(); showToast(n ? `${n} cenas arquivadas em arquivo frio.` : 'Nenhuma cena excedente para arquivar.', 'ok'); };
  const rereadBtn = el.querySelector('#btn-mesa-reread');
  if (rereadBtn) rereadBtn.onclick = () => fullRereadIntegration();
  const syncBtn = el.querySelector('#btn-mesa-sync-vec');
  if (syncBtn) syncBtn.onclick = () => {
    const n = syncVectorMemory();
    renderMesa();
    showToast(`Memória vetorial sincronizada (${n} docs).`, 'ok');
  };
  const mdBtn = el.querySelector('#btn-mesa-export-md');
  if (mdBtn) mdBtn.onclick = () => exportCodexMarkdown();
  const pkgBtn = el.querySelector('#btn-mesa-export-pkg');
  if (pkgBtn) pkgBtn.onclick = () => exportWorldPackageJson();
  const hyBtn = el.querySelector('#btn-hybrid-search');
  if (hyBtn) hyBtn.onclick = () => {
    const q = (el.querySelector('#hybrid-vec-q') || {}).value || '';
    const hits = hybridMemorySearch(q);
    const box = el.querySelector('#hybrid-vec-results');
    if (box) {
      box.innerHTML = hits.length
        ? hits.map(h => `<div class="p-1.5 border-b border-slate-800"><strong class="text-amber-200">[${esc(h.layer)}/${esc(h.kind)}]</strong> ${esc(h.title)} <span class="text-slate-500">(${h.score.toFixed(2)})</span></div>`).join('')
        : '<div>Nenhum registro encontrado na memória híbrida.</div>';
    }
  };
}

/** O navio do bando como está hoje, para a imagem: tamanho pela tripulação, estado pelo casco. */
function shipPicture() {
  const hull = Number((state.shipParts || {}).casco ?? 100);
  const wear = hull < 40 ? 'casco muito avariado, com remendos e tábuas soltas' : hull < 80 ? 'casco com marcas de luta e alguns remendos' : 'casco firme e bem cuidado';
  const size = (state.crew || []).length > 6 ? 'navio de três mastros' : (state.crew || []).length > 2 ? 'navio de dois mastros' : 'barco pequeno de um mastro';
  return { name: shipDisplayName(), look: `${size}, ${wear}, velas claras e bandeira pirata no alto`, sea: (state.currentIsland || {}).sea };
}

/** Um ato por conta própria: quem, marca, o que fez, por quê, resultado e custo. */
function crewActHtml(a) {
  return `<div class="p-2.5 rounded-lg bg-slate-900 border ${a.defies ? 'border-rose-400/50' : 'border-slate-800'} text-xs space-y-0.5" data-crew-act="${esc(a.mark || 'Mundo')}">
      <div class="flex flex-wrap items-center justify-between gap-1.5"><div class="font-bold text-slate-100">${esc(a.who)} <span class="font-normal text-slate-400">· ${esc(a.role)}</span></div>${a.mark ? `<span class="pill !py-0 !px-2 !text-[10px] ${a.defies ? 'bg-rose-500/20 text-rose-200' : 'bg-emerald-500/20 text-emerald-200'}">${esc(a.mark)}</span>` : ''}</div>
      <div class="text-slate-300">${esc(a.action)}</div>
      ${a.why ? `<div class="text-[11px] text-slate-400">Por quê: ${esc(a.why)}</div>` : ''}
      ${a.result ? `<div class="text-[11px] text-emerald-300">Resultado: ${esc(a.result)}</div>` : ''}
      ${a.cost ? `<div class="text-[11px] text-amber-300">Custo: ${esc(a.cost)}</div>` : ''}
    </div>`;
}

/** Cartão "A tripulação agiu por conta própria": atos do bando primeiro, o mundo ao redor depois. */
function crewActsCardHtml(scene) {
  const all = Array.isArray(scene.autonomousActions) ? scene.autonomousActions : [];
  const world = all.filter(a => a.link === 'Mundo Vivo');
  const crew = all.filter(a => a.link !== 'Mundo Vivo');
  const empty = (state.crew || []).some(c => c && c.alive !== false)
    ? 'Ninguém agiu sozinho nesta cena: estavam com as tarefas do capitão ou sem fôlego.'
    : '';
  if (!crew.length && !world.length && (!empty || scene.closeUp)) return '';
  return `<div id="crew-acts-card" class="card p-4 space-y-2 lg:col-span-2 lg:self-start">
          ${crew.length || empty ? '<h2 class="text-xs font-bold uppercase tracking-wider text-emerald-300">A tripulação agiu por conta própria</h2>' : ''}
          ${crew.length ? `<div class="grid sm:grid-cols-2 gap-2">${crew.map(crewActHtml).join('')}</div>` : empty ? `<div class="text-xs text-slate-400">${esc(empty)}</div>` : ''}
          ${world.length ? `<h2 class="text-xs font-bold uppercase tracking-wider text-emerald-300">Enquanto isso, em volta</h2><div class="grid sm:grid-cols-2 gap-2">${world.map(crewActHtml).join('')}</div>` : ''}
        </div>`;
}

/** Linhas "rótulo: texto" de uma ficha (habilidade, peça, procedência). */
function sheetRowsHtml(rows) {
  return rows.filter(r => r[1]).map(([k, v]) => `<div class="text-slate-400"><strong class="text-slate-200">${esc(k)}:</strong> ${esc(v)}</div>`).join('');
}

/** Técnicas da cultura que o capitão já sabe, cada uma fechada até ser tocada. */
function renderLessonsHtml(lessons) {
  if (!lessons.length) return '';
  return `
    <div class="space-y-1 pt-1">
      <strong class="text-slate-200">Técnicas da cultura (${lessons.length})</strong>
      ${lessons.map(t => `
        <details class="uvp-fold" data-lesson>
          <summary><span><strong class="text-slate-100">${esc(t.name)}</strong> <span class="pill !py-0 !px-1 !text-[9px] ${getTierBadge(t.rank)}">Rank ${esc(t.rank)}</span></span></summary>
          <div class="space-y-1 pt-1">${sheetRowsHtml([['Efeito', t.effect], ['O que se vê', t.sign], ['Custo e limite', t.limit], ['Contramedida', t.counter]])}</div>
        </details>`).join('')}
    </div>`;
}

function renderLongCampaignSystemsCard() {
  const curSea = (state.currentIsland && state.currentIsland.sea) || 'Mar do Leste';
  const mult = getSeaEconomyMultiplier(curSea);
  const diff = computeSessionDiff();
  const relEntries = Object.entries(state.crewRelations || {});
  const pendingDc = (state.delayedConsequences || []).filter(d => !d.fired);
  return `
    <div class="card p-4 space-y-3 border-emerald-500/35">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-emerald-200 uppercase tracking-wide">Sistemas de Campanha Longa (7 Ativos)</h3>
          <p class="text-[11px] text-slate-400">Anti-spoiler, sequelas persistentes, escala econômica por mar, consequências atrasadas, grafo de relações, fila de voz pt-BR e snapshot/diff de arco.</p>
        </div>
        <button id="btn-take-arc-snap" class="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-semibold text-xs">Tirar snapshot do arco</button>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
          <div class="font-bold text-sky-200">Anti-spoiler (Fog of War)</div>
          <div class="text-[11px] text-slate-400">Ilhas reveladas: <strong class="text-slate-100">${state.revealedIslands.length}</strong> · Facções reveladas: <strong class="text-slate-100">${state.revealedFactions.length}</strong></div>
        </div>
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
          <div class="font-bold text-rose-200">Sequelas persistentes</div>
          <div class="text-[11px] text-slate-400">${state.injuries.length ? state.injuries.map(i => `${esc(i.target || 'Capitão')}: ${esc(i.label || i.name || 'Ferimento')} (${i.permanent ? 'perm.' : (i.daysRemaining != null ? i.daysRemaining : '?') + 'd'})`).join(' · ') : 'Nenhuma sequela ativa.'}</div>
        </div>
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
          <div class="font-bold text-amber-200">Economia por mar (${esc(curSea)})</div>
          <div class="text-[11px] text-slate-400">Multiplicador atual: <strong class="text-amber-200">${mult.toFixed(2)}x</strong> (Suprimentos: ${fmtBerries(getScaledPrice(1000, curSea))})</div>
        </div>
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
          <div class="font-bold text-violet-200">Consequências atrasadas</div>
          <div class="text-[11px] text-slate-400">${pendingDc.length} gatilho(s) armado(s) fora de cena.</div>
        </div>
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
          <div class="font-bold text-emerald-200">Grafo de relações (${relEntries.length} pares)</div>
          <div class="text-[11px] text-slate-400">${relEntries.length ? relEntries.slice(0, 2).map(([k,v]) => `${esc(k)} (Af ${v.affinity} / Ts ${v.tension})`).join(' · ') : 'Forma-se conforme a tripulação convive.'}</div>
        </div>
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
          <div class="font-bold text-slate-100">Diff desde último snapshot (${state.arcSnapshots.length})</div>
          <div class="text-[11px] text-slate-400">${diff ? `Cena ${diff.sceneDelta >= 0 ? '+' : ''}${diff.sceneDelta} · Dia ${diff.dayDelta >= 0 ? '+' : ''}${diff.dayDelta} · B$ ${diff.berriesDelta >= 0 ? '+' : ''}${diff.berriesDelta.toLocaleString('pt-BR')} · Ledger ${diff.ledgerDelta >= 0 ? '+' : ''}${diff.ledgerDelta}` : 'Nenhum snapshot tirado ainda.'}</div>
        </div>
      </div>
    </div>
  `;
}


// =========================================================
// ATLAS DE ILHAS (MUNDO VIVO) + PAINEL LOCAL PROFUNDO
// =========================================================


function renderProgressBarHtml(label, val, max, colorClass = 'bg-amber-400', suffix = '') {
  const pct = Math.max(0, Math.min(100, Math.round((Number(val || 0) / Number(max || 100)) * 100)));
  return `
    <div class="space-y-1">
      <div class="flex justify-between text-[11px]"><span class="text-slate-300 font-semibold">${esc(label)}</span><span class="text-slate-200 tabular-nums">${val}/${max}${suffix ? ' · ' + esc(suffix) : ` · ${pct}%`}</span></div>
      <div class="h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800"><div class="h-full ${colorClass} rounded-full transition-all" style="width:${pct}%"></div></div>
    </div>
  `;
}

/** Memória da ilha: postura com motivo, o que melhora, o que piora e o que já aconteceu. */
function renderIslandHistoryHtml(m) {
  const h = m.history;
  if (!h) return '';
  return `<div class="p-2.5 rounded-lg bg-slate-950/90 border border-amber-500/30 space-y-1 text-[11px] text-slate-300" data-island-history="${esc(m.code)}">
        <div class="font-bold text-amber-200">O que a ilha lembra do bando</div>
        ${sheetRowsHtml([['Postura', h.posture + '. ' + h.why], ['Recepção', h.welcome], ['Quem sofreu', h.suffered], ['Quem ganhou', h.gained], ['Melhora com', h.better], ['Piora com', h.worse]])}
        ${h.pending ? `<div class="text-violet-300">${esc(h.pending)}</div>` : ''}
        ${h.entries.length ? `<div class="pt-1.5 border-t border-slate-800 space-y-0.5">${h.entries.map(e => `<div><span class="text-slate-400">Dia ${e.day}:</span> ${esc(e.text)}</div>`).join('')}</div>` : ''}
      </div>`;
}

function renderIslandDeepBackgroundHtml(m, opts) {
  const starDanger = '★'.repeat(m.danger) + '☆'.repeat(Math.max(0, 5 - m.danger));
  return `
    <div class="space-y-3 pt-2 border-t border-slate-800 text-xs">
      ${m.visited || m.revealed ? illustrationButton('ilha', m, 'w-full aspect-video max-h-56 rounded-lg border border-slate-700 object-cover', { wide: true }) : ''}
      <div class="flex flex-wrap gap-1.5">
        <span class="pill !text-[10px] bg-slate-800 text-slate-200">Tripulação: ${esc(m.posture)}</span>
        <span class="pill !text-[10px] bg-sky-500/20 text-sky-200">Marinha: ${esc(m.marineStance)}</span>
        <span class="pill !text-[10px] bg-amber-500/20 text-amber-200">${esc(m.gov)}</span>
      </div>
      <div class="space-y-2 p-2.5 rounded-lg bg-slate-950/90 border border-slate-800">
        ${renderProgressBarHtml(`Corrupção (${m.corrTier})`, m.corruption, 100, m.corruption >= 65 ? 'bg-rose-500' : m.corruption >= 35 ? 'bg-amber-400' : 'bg-emerald-400')}
        ${renderProgressBarHtml(`Prosperidade (${m.prospTier})`, m.prosperity, 100, m.prosperity >= 65 ? 'bg-emerald-400' : m.prosperity >= 40 ? 'bg-sky-400' : 'bg-slate-400')}
        ${renderProgressBarHtml('Perigo', m.danger, 5, m.danger >= 4 ? 'bg-rose-500' : m.danger >= 3 ? 'bg-amber-400' : 'bg-emerald-400', starDanger)}
      </div>
      <div class="grid sm:grid-cols-2 gap-2 text-[11px]">
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><strong class="text-amber-200">Região:</strong> ${esc(m.sea)}</div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><strong class="text-amber-200">Governo:</strong> ${esc(m.gov)}</div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><strong class="text-amber-200">Cultura:</strong> ${esc(m.culture || m.sea)}</div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><strong class="text-amber-200">Condição:</strong> ${m.visited ? 'Visitada' : (m.revealed ? 'Conhecida' : 'Na neblina')}</div>
      </div>
      ${opts && opts.history === false ? '' : renderIslandHistoryHtml(m)}
      ${m.visited || m.revealed ? `
      <details class="rounded-lg bg-slate-950/80 border border-amber-500/30 p-2.5">
        <summary class="cursor-pointer font-bold text-amber-200 text-[11px]">⚓ História da ilha (${m.visited ? 'já pisada' : 'registrada'})</summary>
        <div class="mt-2 space-y-2 text-[11px] text-slate-300 leading-relaxed">
          <div><strong class="text-slate-100">Quem manda de verdade:</strong> ${esc(m.whoRules)}</div>
          <div><strong class="text-slate-100">Quem lucra:</strong> ${esc(m.whoProfits)}</div>
          <div><strong class="text-slate-100">Rumor local:</strong> ${esc(m.localRumor)}</div>
          <div><strong class="text-slate-100">Como funciona no dia a dia:</strong> ${esc(m.dailyLife)}</div>
          <div><strong class="text-slate-100">Economia: produz, compra, preço:</strong> ${esc(m.economySummary)}</div>
          <div><strong class="text-slate-100">Lei e punição:</strong> ${esc(m.lawAndPunishment)}</div>
          <div><strong class="text-slate-100">Regras da casa desta ilha:</strong> ${esc(m.houseRules)}</div>
          ${m.popInspiration ? `
          <div class="pt-2 border-t border-slate-800/80 space-y-1">
            <div><strong class="text-violet-300">Tradição:</strong> ${esc(m.popInspiration)}</div>
            <div><strong class="text-amber-200">Origem:</strong> ${esc(m.bgOrigin || '')}</div>
            <div><strong class="text-emerald-300">Marca:</strong> ${esc(m.signatureTrait || '')}</div>
            <div><strong class="text-sky-300">O que se comenta:</strong> ${esc(m.bgHook || '')}</div>
          </div>` : ''}
        </div>
      </details>
      <div class="space-y-1">
        <div class="text-[10px] font-bold uppercase text-slate-400">Lugares dentro desta ilha (${m.places.length})</div>
        <div class="flex flex-wrap gap-1.5">
          ${m.places.map(pl => `<span class="pill !text-[10px] bg-slate-900 border border-slate-700 text-slate-200">${esc(pl.name || pl)}</span>`).join('')}
        </div>
      </div>` : `<div class="p-2 rounded bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400">O bando ainda não pisou aqui. O resto se aprende chegando, ou lendo o jornal.</div>`}
    </div>
  `;
}

let atlasFiltersOpen = false;
function renderMundoAtlasSection() {
  const islands = (typeof ALL_ISLANDS !== 'undefined') ? ALL_ISLANDS : [];
  const seas = MAP_SEAS.slice();
  const seaCounts = {};
  seas.forEach(s => { seaCounts[s] = islands.filter(i => i.sea === s).length; });

  const enriched = islands.map(enrichIslandMetadata);
  const filtered = enriched.filter(m => {
    if (atlasFilter.status === 'Marcadas') { if (!window.UVP_ATLAS.getMarker(m.code)) return false; }
    else if (atlasFilter.status !== 'todas' && m.statusTag !== atlasFilter.status) return false;
    if (atlasFilter.region !== 'todas' && m.sea !== atlasFilter.region) return false;
    if (atlasFilter.danger !== 'todos' && m.danger !== Number(atlasFilter.danger)) return false;
    if (atlasFilter.posture !== 'todas' && m.posture !== atlasFilter.posture) return false;
    if (atlasFilter.marine !== 'todas' && m.marineStance !== atlasFilter.marine) return false;
    if (atlasFilter.gov !== 'todos' && m.gov !== atlasFilter.gov) return false;
    if (atlasFilter.corruption !== 'todas' && m.corrTier !== atlasFilter.corruption) return false;
    if (atlasFilter.prosperity !== 'todas' && m.prospTier !== atlasFilter.prosperity) return false;
    if (atlasFilter.q) {
      const q = atlasFilter.q.toLowerCase();
      if (!(`${m.name} ${m.culture || ''} ${m.people || ''} ${m.sub || ''} ${m.gov} ${m.sea}`.toLowerCase().includes(q))) return false;
    }
    return true;
  });

  const activeFilters = [
    atlasFilter.status !== 'todas', atlasFilter.region !== 'todas', atlasFilter.danger !== 'todos',
    atlasFilter.posture !== 'todas', atlasFilter.marine !== 'todas', atlasFilter.gov !== 'todos',
    atlasFilter.corruption !== 'todas', atlasFilter.prosperity !== 'todas'
  ].filter(Boolean).length;

  const perPage = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  if (atlasFilter.page > totalPages) atlasFilter.page = totalPages;
  const pageItems = filtered.slice((atlasFilter.page - 1) * perPage, atlasFilter.page * perPage);

  const chip = (grp, val, label) => {
    const active = String(atlasFilter[grp]) === String(val);
    return `<button type="button" data-afg="${grp}" data-afv="${esc(val)}" class="atlas-f-btn px-2.5 py-1 rounded-full text-xs border ${active ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${esc(label)}</button>`;
  };
  const grp = (title, html) => `<div class="space-y-1"><div class="text-xs font-bold text-slate-300">${title}</div><div class="flex flex-wrap gap-1.5">${html}</div></div>`;
  const filtersBody = `
    ${grp('Situação', ['todas', 'Visitadas', 'Conhecidas', 'Rumores', 'No horizonte', 'Bloqueadas', 'Marcadas'].map(v => chip('status', v, v === 'todas' ? 'Todas' : v)).join(''))}
    ${grp('Região', ['todas', ...seas].map(v => chip('region', v, v === 'todas' ? 'Todas as regiões' : v)).join(''))}
    ${grp('Perigo', ['todos', '1', '2', '3', '4', '5'].map(v => chip('danger', v, v === 'todos' ? 'Qualquer' : `Perigo ${v}`)).join(''))}
    ${grp('Postura', ['todas', ...ATLAS_POSTURES].map(v => chip('posture', v, v === 'todas' ? 'Todas' : v)).join(''))}
    ${grp('Marinha', ['todas', ...ATLAS_MARINE_STANCES].map(v => chip('marine', v, v === 'todas' ? 'Todas' : v)).join(''))}
    ${grp('Governo', ['todos', ...ATLAS_GOVERNMENTS].map(v => chip('gov', v, v === 'todos' ? 'Todos' : v)).join(''))}
    ${grp('Corrupção', chip('corruption', 'todas', 'Todas') + chip('corruption', 'baixa', 'Baixa') + chip('corruption', 'media', 'Média') + chip('corruption', 'alta', 'Alta'))}
    ${grp('Prosperidade', chip('prosperity', 'todas', 'Todas') + chip('prosperity', 'pobres', 'Pobres') + chip('prosperity', 'remediadas', 'Remediadas') + chip('prosperity', 'prosperas', 'Prósperas'))}
    ${activeFilters ? '<button type="button" id="atlas-filters-clear" class="uvp-btn-line w-full">Limpar filtros</button>' : ''}
  `;

  return `
    <div class="card p-4 space-y-2.5 border-amber-500/35">
      <div class="space-y-0.5">
        <h2 class="font-display text-base font-bold text-amber-200 uppercase tracking-wide">Atlas de ilhas (${islands.length.toLocaleString('pt-BR')})</h2>
        <p class="text-xs text-slate-400">Mostrando <strong>${pageItems.length}</strong> de <strong>${filtered.length.toLocaleString('pt-BR')}</strong> ilhas. Toque para abrir a ficha.</p>
      </div>
      <div class="uvp-atlas-seas">
        ${seas.map(s => `<div class="uvp-atlas-sea-pill"><strong class="text-amber-200 tabular-nums">${seaCounts[s] || 0}</strong> <span>${esc(s)}</span></div>`).join('')}
      </div>
      <div class="uvp-atlas-bar">
        <input id="atlas-search-q" type="text" value="${esc(atlasFilter.q)}" aria-label="Buscar nome, cultura, quem manda, ilha" placeholder="Buscar ilha, cultura ou mar..." class="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">
        <details id="atlas-filters-fold" class="uvp-fold uvp-atlas-filters" data-no-fold="1"${atlasFiltersOpen ? ' open' : ''}>
          <summary id="atlas-filters-btn" class="uvp-filter-btn${activeFilters ? ' is-on' : ''}"><span>Filtros${activeFilters ? ` (${activeFilters})` : ''}</span></summary>
          ${sheetHtml('atlas-filtros', 'Filtros de ilhas', filtersBody)}
        </details>
      </div>
      <div class="grid sm:grid-cols-2 gap-2.5">
        ${pageItems.map(m => `
          <details class="p-3 rounded-xl bg-slate-900/90 border ${m.visited ? 'border-amber-500/40' : 'border-slate-800'} space-y-1.5">
            <summary class="cursor-pointer list-none space-y-1">
              <div class="flex flex-wrap items-center gap-1 text-xs">
                <span class="pill !py-0 !px-1.5 ${m.visited ? 'bg-emerald-500/20 text-emerald-200' : 'bg-slate-800 text-slate-300'}">${esc(m.statusTag)}</span>
                <span class="pill !py-0 !px-1.5 bg-slate-800 text-amber-200">Perigo ${m.danger}/5</span>
                <span class="pill !py-0 !px-1.5 bg-slate-800 text-sky-200">Rank ${esc(m.tier || 'E')}</span>
                <span class="pill !py-0 !px-1.5 bg-sky-500/15 text-sky-200">${esc(m.posture)}</span>
              </div>
              <div class="font-bold text-slate-100 text-sm">${islandMarkerHtml(m.code)}${esc(m.name)}</div>
              <div class="text-xs text-slate-400">${esc(m.sea)} · ${esc(m.people || m.culture || 'Cultura própria')} · corrupção ${m.corruption} · prosperidade ${m.prosperity}</div>
            </summary>
            ${m.code === state.islandCode ? '' : `<button type="button" data-chart="${esc(m.code)}" class="${DESK_BTN} mt-2 bg-amber-500/20 border-amber-400/50 text-amber-200">Traçar rota no mapa</button>`}
            ${renderIslandDeepBackgroundHtml(m)}
          </details>
        `).join('')}
      </div>
      <div class="flex items-center justify-between text-xs text-slate-400 pt-1">
        <button id="atlas-prev" class="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40" ${atlasFilter.page <= 1 ? 'disabled' : ''}>Anterior</button>
        <span>Página ${atlasFilter.page} de ${totalPages}</span>
        <button id="atlas-next" class="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 disabled:opacity-40" ${atlasFilter.page >= totalPages ? 'disabled' : ''}>Próxima</button>
      </div>
    </div>
  `;
}

/** Desenho do marcador da ilha antes do nome, ou nada. */
function islandMarkerHtml(code) {
  const mk = window.UVP_ATLAS.getMarker(code);
  return mk ? `<span class="text-amber-300" title="${esc(mk.label)}" aria-label="Marcada: ${esc(mk.label)}">${mk.icon}</span> ` : '';
}

function wireMundoAtlasEvents(el) {
  const filtersFold = el.querySelector('#atlas-filters-fold');
  if (filtersFold) bindSheet(filtersFold, (open) => { atlasFiltersOpen = open; });
  const clearBtn = el.querySelector('#atlas-filters-clear');
  if (clearBtn) clearBtn.addEventListener('click', () => {
    Object.assign(atlasFilter, { status: 'todas', region: 'todas', danger: 'todos', posture: 'todas', marine: 'todas', gov: 'todos', corruption: 'todas', prosperity: 'todas', page: 1 });
    renderMundo();
  });
  el.querySelectorAll('[data-chart]').forEach(b => b.addEventListener('click', () => {
    pickOnMap(b.dataset.chart);
    // O mapa abre mesmo que o jogador o tenha fechado.
    _openFolds.delete('!mundo|Mapa do mundo');
    _openFolds.add('mundo|Mapa do mundo');
    renderMundo();
    const map = document.getElementById('atlas-svg-map-card');
    if (map) map.scrollIntoView({ block: 'start' });
  }));
  el.querySelectorAll('.atlas-f-btn').forEach(b => b.addEventListener('click', () => {
    atlasFilter[b.dataset.afg] = b.dataset.afv;
    atlasFilter.page = 1;
    renderMundo();
  }));
  const qEl = el.querySelector('#atlas-search-q');
  if (qEl) qEl.addEventListener('input', e => {
    atlasFilter.q = e.target.value;
    atlasFilter.page = 1;
    renderMundo();
  });
  const pBtn = el.querySelector('#atlas-prev');
  if (pBtn) pBtn.addEventListener('click', () => { if (atlasFilter.page > 1) { atlasFilter.page--; renderMundo(); } });
  const nBtn = el.querySelector('#atlas-next');
  if (nBtn) nBtn.addEventListener('click', () => { atlasFilter.page++; renderMundo(); });
}


// ============================================================================
// LOCAIS DISTINTOS POR ILHA — DESCOBERTA PROGRESSIVA & BACKGROUND INDIVIDUAL
// ============================================================================

let localMoreOpen = false;
/** Aba A ilha: o que dá para fazer aqui, os lugares, a gente e os serviços do porto. O que gasta tempo vira cena. */
function renderLocalV2() {
  const el = document.getElementById('tab-local');
  if (!el) return;
  const m = enrichIslandMetadata(state.currentIsland || ALL_ISLANDS[0]);
  const sc = state.currentScene;
  const places = islandPlacesView(m);
  const seen = places.visitedPlaces;
  if (activeSubPlaceIdx >= seen.length) activeSubPlaceIdx = 0;
  const activeSub = seen[activeSubPlaceIdx] || places.all[0];
  const pres = window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({ island: m, subPlaceId: String(activeSub.id), subPlaceName: activeSub.name, subPlaces: places.all, includeRumors: true });
  const isAtSea = pres.context.isAtSea;
  const away = Array.isArray(pres.awayNow) ? pres.awayNow : [];
  const bustle = pres.bustle || {};
  const held = Boolean(sc && sc.closeUp);
  const cap = captainDisplayName();

  // Relógio do lugar: o passo de facção que está para acontecer aqui.
  const step = isAtSea ? null : window.UVP_LIVING_WORLD.imminentAt(m.code)[0] || null;
  // O problema da ilha, como está hoje (resolvido, pior ou em aberto).
  const trouble = isAtSea ? null : window.UVP_LIVING_WORLD.troubleView();
  const clock = step ? `${step.name} está para ${FACTION_STEP_SCENE_TEXT[step.tipo] || 'mexer na ilha'}. Ainda dá para se meter.` : '';

  const options = (sc && sc.options) || [];
  const doHtml = held
    ? '<p class="text-sm text-slate-300">A Aventura está no meio de algo que não espera.</p><button type="button" id="loc-go-jogar" class="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs">Voltar para a Aventura</button>'
    : options.length ? `<div class="uvp-choices">${options.slice(0, OPTIONS_AT_ONCE).map(o => choiceHtml(o, 'loc-opt-play')).join('')}</div>` : '<p class="text-sm text-slate-300">Nada pede decisão agora.</p>';

  const placeRow = (p) => {
    const ix = seen.findIndex(x => x.id === p.id);
    const open = ix >= 0 && ix === activeSubPlaceIdx;
    const mood = bustle[String(p.id)];
    const hours = ix >= 0 ? PLACE_VISIT.hours.again : PLACE_VISIT.hours.first;
    const title = ix >= 0 ? p.name : upFirst(PLACE_KINDS[PLACE_ROLE_IDS[places.all.indexOf(places.all.find(x => x.id === p.id)) % PLACE_ROLE_IDS.length]]);
    return `
          <li class="p-2.5 rounded-lg bg-slate-900 border ${open ? 'border-amber-400' : 'border-slate-800'} space-y-2">
            <div class="flex items-center justify-between gap-2">
              ${ix >= 0 ? `<button type="button" data-subp="${ix}" aria-expanded="${open}" class="loc-subp-btn min-w-0 flex-1 text-left">` : '<div class="min-w-0 flex-1">'}
                <strong class="block text-sm text-slate-100">${esc(title)}</strong>
                <span class="text-xs text-slate-400">${ix >= 0 ? esc([p.role, mood ? 'agora ' + mood : ''].filter(Boolean).join(' · ')) : 'O bando ainda não passou por lá'}</span>
              ${ix >= 0 ? '</button>' : '</div>'}
              ${held ? '' : `<button type="button" data-visit="${esc(p.id)}" ${open ? 'id="loc-btn-explore-proc"' : ''} class="shrink-0 ${DESK_BTN} bg-emerald-500/20 border-emerald-400/50 text-emerald-200">${ix >= 0 ? 'Ir' : 'Procurar'} (${hours} h)</button>`}
            </div>
            ${open ? `
            <p class="text-xs text-slate-300 leading-relaxed">${esc(p.background || p.desc)}</p>
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex flex-wrap gap-1" role="group" aria-label="Etiqueta de ${esc(p.name)}">
                ${Object.entries(window.UVP_LOCAL.placeTags).map(([id, label]) => {
    const on = window.UVP_LOCAL.getPlaceTag(p.id) === id;
    return `<button type="button" data-ptag="${id}" aria-pressed="${on}" class="loc-tag-btn px-2.5 py-1.5 rounded-lg border text-xs ${on ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${esc(label)}</button>`;
  }).join('')}
              </div>
              <button type="button" id="loc-speak-bg" class="${DESK_BTN} bg-sky-900/50 border-sky-400/40 text-sky-200">Ouvir</button>
              <input id="loc-place-note" value="${esc((state.placeNotes && state.placeNotes[p.id]) || '')}" aria-label="Anotação sobre este lugar" placeholder="Sua anotação sobre este lugar" class="flex-1 min-w-[160px] px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100 text-xs">
            </div>` : ''}
          </li>`;
  };

  // Quem o capitão conhece abre o dossiê; o resto é gente de passagem.
  const personCard = (n, where) => {
    const k = (state.npcs || []).find(x => x && x.status !== 'rumor' && (x.id === n.id || x.name === n.name)) || null;
    const tag = k ? `button type="button" data-open-npc="${esc(k.name)}"` : 'div';
    return `
    <${tag} class="w-full text-left flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs">
      ${illustrationImg('pessoa', n, 'w-12 h-12 rounded-md border border-slate-700 object-cover shrink-0')}
      <span class="min-w-0 flex-1"><strong class="block truncate text-sm text-slate-100">${esc(n.name)}</strong><span class="block text-xs text-slate-400">${esc([n.role || 'Morador', where, k ? k.relation || 'neutro' : ''].filter(Boolean).join(' · '))}</span></span>
    </${k ? 'button' : 'div'}>`;
  };
  const people = (key, title, list, empty) => `
          <div class="space-y-1.5" data-presence-section="${key}">
            <div class="text-xs text-slate-400 font-semibold">${title}</div>
            ${list.length ? `<div class="grid sm:grid-cols-2 gap-1.5">${list.join('')}</div>` : `<div class="text-xs text-slate-400">${empty}</div>`}
          </div>`;

  el.innerHTML = `
    <div class="uvp-local-wrap space-y-3">
      <div class="card uvp-local-head p-4 space-y-2" data-no-fold="1">
        <span id="loc-presence-mode-badge" class="pill text-xs ${isAtSea ? 'bg-sky-500/20 text-sky-200 border-sky-400/40' : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'}">${isAtSea ? 'Em mar aberto' : 'Atracado'} · ${esc(m.sea)}</span>
        <h2 class="uvp-page-title">${isAtSea ? 'No mar' : esc(m.name)}</h2>
        ${isAtSea ? '<p class="text-sm text-slate-300">A ilha ficou para trás. O que há para fazer agora é a bordo.</p>' : `
        <p class="text-sm text-slate-300">${esc((trouble && trouble.text) || m.dailyLife || '')}</p>
        ${trouble && trouble.clue ? `<p id="loc-problema" class="text-sm text-amber-200">${esc(trouble.clue)} <span class="text-slate-300">${trouble.points ? 'O bando já fez uma parte.' : 'Ninguém fez nada ainda.'}</span></p>` : ''}
        <div class="flex flex-wrap gap-1.5 text-xs">
          <span class="pill bg-slate-800 text-slate-200">Perigo ${m.danger} de 5</span>
          <span class="pill bg-slate-800 text-slate-200">Ilha: ${esc(m.posture)}</span>
          <span class="pill bg-sky-500/20 text-sky-200">Marinha: ${esc(m.marineStance)}</span>
        </div>
        ${(() => {
          const hrz = window.UVP_LIVING_WORLD && typeof window.UVP_LIVING_WORLD.highRiskZone === 'function' ? window.UVP_LIVING_WORLD.highRiskZone(m.code) : null;
          if (!hrz) return '';
          const cont = hrz.containment || { level: 50, status: 'tensao', lastEvent: '' };
          const tone = cont.status === 'colapso' || cont.status === 'brecha' ? 'border-rose-500/50 bg-rose-950/35 text-rose-100' : 'border-violet-500/45 bg-violet-950/30 text-violet-100';
          return `
          <div id="loc-high-risk-zone" class="p-3 rounded-lg border ${tone} space-y-2 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <strong>${esc(hrz.specialZone)} · Rank ${esc(hrz.minRank)}–${esc(hrz.maxRank)}</strong>
              <span class="pill !py-0 !px-2 bg-slate-950/70 border-slate-700 tabular-nums">Contenção ${cont.level}/100 · ${esc(cont.status)}</span>
            </div>
            <p class="text-slate-300">Origem: ${esc(hrz.originZone)} · Bestiário nativo: ${hrz.nativeBestiaryCount || 0} ameaça(s).${cont.lastEvent ? ' ' + esc(cont.lastEvent) : ''}</p>
            ${held ? '' : `<button type="button" id="loc-btn-containment" data-zcode="${esc(hrz.code)}" class="${DESK_BTN} bg-violet-500/25 border-violet-400/50 text-violet-100">Reforçar contenção (+10)</button>`}
          </div>`;
        })()}`}
        ${clock ? `<p class="text-xs text-amber-200" data-local-clock="passo">${esc(clock)}</p>` : '<p class="text-xs text-amber-200 hidden" data-local-clock="calmo"></p>'}
      </div>

      <div id="local-fazer" class="card p-4 space-y-2.5" data-no-fold="1">
        <h3 class="text-sm font-bold text-amber-200">O que dá para fazer agora</h3>
        ${doHtml}
      </div>

      ${isAtSea ? '' : `
      <div id="local-lugares" class="card p-4 space-y-2.5" data-no-fold="1">
        <h3 class="text-sm font-bold text-amber-200">Lugares da ilha (${seen.length} de ${places.all.length})</h3>
        <ul class="space-y-1.5">${places.all.map(placeRow).join('')}</ul>
      </div>`}

      <div id="loc-presence-panel" class="card p-4 space-y-2.5" data-no-fold="1">
        <h3 class="text-sm font-bold text-amber-200">${isAtSea ? 'Quem está por perto' : 'Gente que você conhece aqui'}</h3>
        ${isAtSea ? people('sea-encounters', 'Ao alcance da vista', pres.seaEncounters.map(e => personCard(e, e.status || 'em mar aberto')), 'Nenhum outro navio à vista.') : `
        ${people('subplace', 'Em ' + esc(activeSub.name), pres.presentInSubPlace.map(n => personCard(n, '')), 'Ninguém conhecido neste lugar agora.')}
        ${people('island-other', 'No resto da ilha', pres.presentElsewhereOnIsland.map(n => personCard(n, n.subPlaceName || 'outro canto')), 'Ninguém conhecido no resto da ilha.')}
        ${away.length ? people('away-now', 'Fora agora', away.map(a => `<div class="text-xs text-slate-300">${esc(a.name)} · ${esc(a.where)}</div>`), '') : ''}`}
        <details class="uvp-fold" data-presence-section="sea-rumors">
          <summary><span class="text-sm font-bold text-violet-200">Ouviu falar, mas não estão aqui (${pres.seaRumors.length})</span></summary>
          <div class="space-y-1.5 pt-2 text-xs">${pres.seaRumors.slice(0, 6).map(r => `<div class="p-2 rounded bg-slate-950/90 border border-slate-800/80 text-slate-300"><strong>${esc(r.name)}</strong> · ${esc(r.role)}</div>`).join('') || '<div class="text-slate-400">Nenhum nome novo correndo por aqui.</div>'}</div>
        </details>
      </div>

      <div class="grid lg:grid-cols-2 gap-3">
        ${provisionsDeskHtml()}
        ${islandPartsDeskHtml()}
        ${navigationDeskHtml()}
        ${marineDeskHtml()}
        ${blackMarketDeskHtml()}
      </div>

      ${(() => {
        const words = (state.promises || []).filter(p => p && !p.done && p.npcId);
        const wordsHtml = words.length ? `
          <div id="local-palavra" class="card p-3 space-y-1.5 text-xs">
            <h3 class="font-bold uppercase tracking-wider text-amber-300 text-xs">Palavra dada</h3>
            ${words.map(p => `<div class="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300">${esc(p.title.charAt(0).toUpperCase() + p.title.slice(1))}. <span class="${p.dueDay < state.worldDay ? 'text-rose-300' : 'text-slate-400'} tabular-nums">Até o dia ${p.dueDay}</span></div>`).join('')}
          </div>` : '';
        const hooks = ((state.proceduralWorld && state.proceduralWorld.islandHooks) || []).filter(h => h.islandCode === m.code).slice(0, 4);
        return wordsHtml + (hooks.length ? `
          <div id="local-historias" class="card p-3 space-y-1.5 text-xs">
            <h3 class="font-bold uppercase tracking-wider text-amber-300 text-xs">O que o bando descobriu andando por aqui</h3>
            ${hooks.map(h => `<div class="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300">${esc(h.text)} <span class="text-xs text-slate-500 tabular-nums">Dia ${h.generatedDay}</span></div>`).join('')}
          </div>` : '');
      })()}

      ${(() => {
        const vecHits = (window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.search === 'function')
          ? window.UVP_VECTOR_MEMORY.search(`${m.name} ${m.sea} ${m.culture || ''}`, { topK: 3, locationId: m.code, sea: m.sea, forGm: false })
          : [];
        return `
          <div id="loc-vector-memories" class="card gm-only p-4 space-y-2 text-xs border-violet-500/30">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-xs font-bold uppercase tracking-wider text-violet-200">Memórias relevantes deste local (Vetorial · Anti-Spoiler)</h3>
              <span class="text-xs text-slate-400 tabular-nums">${vecHits.length} registro(s) recuperado(s)</span>
            </div>
            ${vecHits.length
              ? `<div class="grid sm:grid-cols-3 gap-2">${vecHits.map(h => `<div class="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-0.5"><div class="flex items-center justify-between gap-1 text-xs text-violet-300"><span>${esc(h.kind)}</span><span class="tabular-nums">${h.score.toFixed(2)}</span></div><div class="font-semibold text-slate-100 truncate">${esc(h.title)}</div><div class="text-xs text-slate-400 line-clamp-2">${esc(h.text)}</div></div>`).join('')}</div>`
              : '<div class="text-xs text-slate-400">Nenhuma memória local indexada ainda para este setor.</div>'}
          </div>
        `;
      })()}

      <details id="local-mais" class="uvp-fold uvp-play-more" data-no-fold="1"${localMoreOpen ? ' open' : ''}>
        <summary id="local-mais-abrir"><span class="text-sm font-bold text-amber-200">Mais sobre ${isAtSea ? 'este mar' : 'a ilha'}</span></summary>
        ${sheetHtml('local-mais', isAtSea ? 'Sobre este mar' : 'Mais sobre ' + m.name, `
          <div id="local-mais-corpo" class="space-y-4">
            ${renderIslandHistoryHtml(m)}
            ${renderIslandDeepBackgroundHtml(m, { history: false })}
          </div>
        `)}
      </details>
    </div>
  `;

  wireDesks(el, renderLocalV2);
  const localMoreFold = el.querySelector('#local-mais');
  if (localMoreFold) bindSheet(localMoreFold, (open) => { localMoreOpen = open; });
  const btnCont = el.querySelector('#loc-btn-containment');
  if (btnCont) btnCont.addEventListener('click', () => {
    const r = window.UVP_LIVING_WORLD && window.UVP_LIVING_WORLD.adjustZoneContainment(btnCont.dataset.zcode, 10, 'Contenção reforçada no cais.');
    const res = r && r.value ? r.value : r;
    if (typeof showToast === 'function') showToast(res && res.ok ? `Contenção reforçada: ${res.containment.level}/100 (${res.containment.status}).` : ((res && res.msg) || 'Não foi possível reforçar a contenção.'), res && res.ok ? 'ok' : 'err');
    if (res && res.ok && typeof saveState === 'function') saveState();
    renderLocalV2();
  });
  el.querySelectorAll('.loc-opt-play').forEach(b => b.addEventListener('click', () => { playOption(b.dataset.opt); jumpToTab('jogar'); }));
  el.querySelectorAll('[data-visit]').forEach(b => b.addEventListener('click', () => {
    const p = places.all.find(x => x.id === b.dataset.visit);
    const known = seen.some(x => x.id === p.id);
    walkByScene(known ? `Ir até ${p.name}` : `Procurar ${p.name}`, known ? `${cap} volta a ${p.name}.` : `${cap} pergunta o caminho duas vezes e chega a ${p.name}.`, { type: 'visit_place', placeId: p.id });
    activeSubPlaceIdx = Math.max(0, islandPlacesView(m).visitedPlaces.findIndex(x => x.id === p.id));
  }));
  el.querySelectorAll('.loc-subp-btn').forEach(b => b.addEventListener('click', () => {
    activeSubPlaceIdx = Number(b.dataset.subp || 0);
    renderLocalV2();
  }));
  el.querySelectorAll('.loc-tag-btn').forEach(b => b.addEventListener('click', () => {
    const tag = b.dataset.ptag;
    window.UVP_LOCAL.setPlaceTag(places.code, activeSub.id, window.UVP_LOCAL.getPlaceTag(activeSub.id) === tag ? null : tag);
    renderLocalV2();
  }));
  el.querySelectorAll('[data-open-npc]').forEach(b => b.addEventListener('click', () => { dossieFilter.q = b.dataset.openNpc; dossieFilter.kind = 'Todos'; dossiePage = 1; jumpToTab('dossie'); }));
  const speak = el.querySelector('#loc-speak-bg');
  if (speak) speak.onclick = () => { const ok = speakPlaceBackground(activeSub); showToast(ok ? 'Lendo em voz alta.' : 'Este aparelho não tem voz para ler.', ok ? 'ok' : 'info'); };
  const note = el.querySelector('#loc-place-note');
  if (note) note.addEventListener('change', e => { savePlacePersonalNote(activeSub.id, e.target.value); showToast('Anotação guardada.', 'ok'); });
  const back = el.querySelector('#loc-go-jogar');
  if (back) back.onclick = () => jumpToTab('jogar');
  const more = el.querySelector('#local-mais-corpo');
  if (more) {
    window.UVP_MEGA_UPGRADE.injectLocalLiveStateCard(more);
    window.UVP_ENGINES_V6.renderLocalV6Panel(more);
    window.UVP_CODEX_HUB.renderUnifiedLocal(more);
  }
  if (window.lucide) window.lucide.createIcons();
}

function renderRelDotsHtml(score) {
  const s = Math.max(-5, Math.min(5, Math.round(Number(score || 0))));
  const dots = [];
  for (let i = 1; i <= 10; i++) {
    const filled = i <= (s + 5);
    const col = s >= 2 ? 'bg-emerald-400' : s <= -2 ? 'bg-rose-400' : 'bg-amber-400';
    dots.push(`<span class="inline-block w-2 h-2 rounded-full ${filled ? col : 'bg-slate-800 border border-slate-700'}"></span>`);
  }
  return `<span class="inline-flex items-center gap-0.5">${dots.join('')}</span> <strong class="text-[11px] tabular-nums ${s >= 0 ? 'text-emerald-300' : 'text-rose-300'}">${s >= 0 ? '+' : ''}${s}</strong>`;
}

/** Pedir uma tarefa a quem está no bando (só as que têm efeito); sem pedido, a pessoa escolhe o dia dela. */
function renderCrewTaskHtml(member) {
  const m = member.isCaptain ? null : (state.crew || []).find(c => c.name === member.name);
  if (!m) return '';
  const stamina = typeof m.stamina === 'number' ? m.stamina : 100;
  return `
      <div class="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2"><strong class="text-slate-100">Pedir uma tarefa</strong><span class="text-slate-400">Estamina ${stamina}%</span></div>
        <div class="flex flex-wrap gap-1.5">
          ${CREW_ACTIVITIES.filter(a => a.order).map(a => `<button data-crewtask="${a.id}" data-crewid="${esc(m.id)}" title="${esc(a.gain)}" class="crew-task-btn px-2.5 py-1.5 rounded bg-slate-800 border border-slate-700 text-slate-100 text-[11px]">${esc(a.label)} (${a.cost < 0 ? '+' : '-'}${Math.abs(a.cost)}%)</button>`).join('')}
        </div>
        ${m.lastActivity ? `<div class="text-[11px] text-emerald-300">${esc(m.lastActivity)}</div>` : ''}
      </div>`;
}

/** O bom e o ruim de uma raça (a passiva dela, sempre ligada) e o golpe do corpo (ADR 0041), na criação e na ficha. */
function raceTraitsHtml(race) {
  const g = race.golpe;
  const golpe = g ? g.name + ' (' + [g.element ? ELEMENT_TABLE[g.element].label : '', g.status ? STATUS_EFFECTS[g.status].label : '', g.stat ? (g.stat.who === 'eu' ? '+' : '−') + STAT_LABELS[g.stat.id] : '', g.kind === 'ataque' ? 'ataque' : g.kind === 'reforco' ? 'reforço' : 'sem dano'].filter(Boolean).join(', ') + ')' : '';
  return [['Bom', race.good, 'text-emerald-200'], ['Ruim', race.bad, 'text-rose-200'], ['Golpe do corpo', golpe, 'text-sky-200']].filter(x => x[1]).map(x => `<div class="text-[11px] text-slate-300 leading-snug"><strong class="${x[2]}">${x[0]}:</strong> ${esc(x[1])}</div>`).join('');
}

/** Raça e elemento do capitão, na ficha. */
function captainBodyHtml(member) {
  if (!member.race) return '';
  return `<div id="ficha-raca" class="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-1 text-xs">
        <div class="text-slate-100"><strong>Raça:</strong> ${esc(member.race.name)}</div>
        <div class="text-[11px] text-slate-400">${esc(upFirst(member.race.look))}</div>
        ${raceTraitsHtml(member.race)}
        <div class="text-slate-100"><strong>Elemento do corpo:</strong> ${esc(elementNames(member.element ? [member.element] : []))}</div>
      </div>`;
}

/** Estado de verdade de quem está na ficha: estamina, ferimentos e como está com o capitão. */
function renderCrewConditionHtml(member) {
  const hurt = (state.injuries || []).filter(i => i && String(i.target || 'Capitão') === (member.isCaptain ? 'Capitão' : member.name));
  const vit = member.isCaptain && state.enginesV6 && state.enginesV6.combat.actorVitals ? state.enginesV6.combat.actorVitals.PLAYER : null;
  return `${vit ? renderProgressBarHtml('Vida', vit.hp, vit.maxHp, 'bg-emerald-400') : ''}
          ${member.isCaptain ? '' : renderProgressBarHtml('Estamina', member.stamina, 100, member.stamina < CREW_ACT_TUNING.restBelow ? 'bg-rose-500' : 'bg-emerald-400')}
          <div class="text-[11px] text-slate-400">Ferimentos: <strong class="${hurt.length ? 'text-rose-300' : 'text-emerald-300'}">${hurt.length ? hurt.map(i => esc(i.label || i.name || 'Ferimento') + (i.permanent ? ' (permanente)' : ' (' + (Number(i.daysRemaining) || 1) + ' d)')).join(', ') : 'nenhum'}</strong></div>
          ${member.bond ? `<div class="text-[11px] text-slate-400">Moral: <strong class="text-emerald-300">${esc(member.bond)}</strong></div>` : ''}`;
}

/** Os talentos que o tripulante escolheu sozinho e os que vêm depois (ADR 0038). */
function crewTalentsHtml(m) {
  const t = window.UVP_COMBAT_RESOLVER.crewTalentView(m.id);
  if (!t || !t.nodes.length) return '';
  return `<div id="ficha-talentos" class="space-y-1"><strong class="text-slate-100">Talentos (${t.points} ${t.points === 1 ? 'ponto' : 'pontos'})</strong>
    <ul class="space-y-0.5">${t.nodes.map(n => `<li class="text-xs leading-snug ${n.got ? 'text-emerald-200' : 'text-slate-400'}">${n.got ? '' : 'Depois: '}<strong>${esc(n.name)}</strong>. ${esc(n.text)}${n.move ? ' Abre o golpe ' + esc(n.move) + '.' : ''}</li>`).join('')}</ul></div>`;
}

/** Como esta pessoa cresce: rank, caminhos, fruta, Haki e escola. Só leitura; o capitão tem a ficha de poder dele. */
function renderCrewGrowthHtml(member) {
  const m = member.isCaptain ? null : (state.crew || []).find(c => c.name === member.name);
  const g = m ? window.UVP_CREW_ENGINE.growthOf(m.id) : null;
  if (!g) return '';
  const row = (text, tone) => `<div class="text-xs ${tone || 'text-slate-300'} leading-snug">${text}</div>`;
  const systems = g.systems.map(s => `<div class="space-y-1">
          ${row(`<strong class="text-slate-100">${esc(s.name)}</strong>${s.path ? ' · ' + esc(s.path) : ''} · ${esc(s.stageName)}`)}
          ${s.next ? renderProgressBarHtml('Domínio', s.xp - s.from, s.next - s.from, 'bg-sky-400') : row('Não há mais estágio acima deste.')}
          ${s.wall ? row(`Sozinho não passa daqui: falta vencer alguém de rank ${s.wall.minRank} ou mais, ou ter aula com quem sabe mais (${s.wall.lessons} de ${s.wall.need} dias).`, 'text-amber-200') : ''}
        </div>`).join('');
  return `<div id="ficha-crescimento" class="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2"><strong class="text-slate-100">Rank ${esc(g.rank)}</strong>${g.teacher ? `<span class="text-slate-400">Pode aprender com ${esc(g.teacher)}</span>` : ''}</div>
        ${g.rankNeed ? renderProgressBarHtml('Para o próximo rank', g.rankXp, g.rankNeed, 'bg-amber-400') : row('Não há rank acima deste.')}
        ${g.rankWall ? row('Falta um feito: vencer, ao lado do bando, alguém do mesmo rank ou mais forte.', 'text-amber-200') : ''}
        ${systems || row('Ainda não segue nenhum caminho de poder.', 'text-slate-400')}
        ${g.fruit ? row(`<strong class="text-rose-200">Fruta do Diabo:</strong> ${esc(g.fruit.name || g.fruit.type)}. Não nada, e não há como desfazer.`) : ''}
        ${moveBookHtml(window.UVP_COMBAT_RESOLVER.crewMoveBook(m.id), 'ficha-golpes', 'Golpes')}
        ${g.haki.map(h => row(`<strong class="text-violet-200">Haki, ${esc(h.label)}:</strong> ${esc(h.effect)}`)).join('')}
        ${crewTalentsHtml(m)}
        ${g.school ? row(`<strong class="text-emerald-200">Escola:</strong> ${esc(g.school.label)}, ${g.school.days} de ${g.school.need} dias de aula. ${g.school.here ? 'Fora do serviço até acabar.' : 'Parada: só anda na ilha de quem ensina.'}`) : ''}
      </div>`;
}

/** A história de um tripulante: só o que ele já contou ao capitão. */
function renderCrewStoryHtml(member) {
  const m = member.isCaptain ? null : (state.crew || []).find(c => c.name === member.name);
  const s = m ? window.UVP_CREW_ENGINE.storyOf(m.id) : null;
  if (!s) return '';
  const row = (text, tone) => `<div class="text-xs ${tone || 'text-slate-300'} leading-snug">${text}</div>`;
  const d = s.dream;
  const lm = window.UVP_LORE_MOTOR;
  const extraBack = (!s.past && lm && typeof lm.crewBackstories === 'function')
    ? (lm.crewBackstories(m.culture || '') || [])[0] : null;
  const extraDream = (d && lm && typeof lm.crewDreamLines === 'function')
    ? (lm.crewDreamLines(d.id || '', m.culture || '') || [])[0] : null;
  const pastText = s.past || (extraBack && (extraBack.text || extraBack.note || extraBack)) || '';
  const dreamQuote = (extraDream && (extraDream.text || extraDream.line || extraDream)) || '';
  return `<div id="ficha-historia" class="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2 text-xs">
        <strong class="text-slate-100">O que você sabe de ${esc(m.name)}</strong>
        ${s.open && pastText ? row(esc(pastText)) : row('Ainda quase nada. De noite, quem senta perto escuta.', 'text-slate-400')}
        ${s.secret ? row(esc(s.secret)) : ''}
        ${d ? row(`<strong class="text-amber-200">Quer do mar:</strong> ${esc(d.label)}${dreamQuote ? ` — "${esc(dreamQuote)}"` : ''}`) + renderProgressBarHtml('Com a sua ajuda', d.helped, d.steps, 'bg-amber-400') : ''}
        ${d && d.helped < d.steps ? row(d.missing ? `Para ajudar de novo, falta: ${esc(d.missing)}.` : 'Hoje dá para ajudar. A escolha aparece na cena.', 'text-slate-400') : ''}
        ${d && d.clash ? row('O que essa pessoa quer não cabe no que você disse querer.', 'text-rose-200') : ''}
        ${s.love ? row(`<strong class="text-violet-200">Com ${esc(s.love.name)}:</strong> ${esc(s.love.text)}`) : ''}
        ${s.love && s.love.captain ? `<details class="space-y-2"><summary class="cursor-pointer text-slate-300 py-2">Terminar o romance</summary>${row(`${esc(m.name)} vai sentir, o bando vai notar, e não tem volta.`, 'text-slate-400')}<button type="button" class="uvp-btn-line w-full mt-2" data-end-love="${esc(m.id)}">Terminar com ${esc(m.name)}</button></details>` : ''}
      </div>`;
}

/** Escala, ânimo, sonho do capitão e quem já saiu do bando. */
function renderAboardHtml() {
  const v = window.UVP_CREW_ENGINE.aboard();
  const box = (id, title, body) => `<div id="${id}" class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-xs"><h3 class="font-bold text-amber-200">${title}</h3>${body}</div>`;
  const line = (text, tone) => `<div class="text-xs ${tone || 'text-slate-300'} leading-snug">${text}</div>`;
  const crew = state.crew || [];
  const mood = v.mood;
  const post = (p) => `<label class="block space-y-1"><span class="text-slate-100 font-semibold">${esc(p.label)}</span> <span class="text-slate-400">${esc(p.hint)}</span>
          <select data-shift="${p.id}" class="uvp-input">
            <option value="">Ninguém</option>
            ${crew.map(m => `<option value="${esc(m.id)}" ${m.id === p.memberId ? 'selected' : ''}>${esc(m.name)} (${esc(window.UVP_CREW_ENGINE.crewClassText(m))})</option>`).join('')}
          </select>
          ${p.memberId ? line(p.ok ? 'Em boas mãos.' : esc(p.name + ' ' + p.why) + '. Vai dar problema no mar.', p.ok ? 'text-emerald-200' : 'text-rose-200') : ''}</label>`;
  const c = v.captain;
  const HOW = { paz: 'saiu em paz', frio: 'saiu sem despedida', desercao: 'fugiu de madrugada', motim: 'foi embora no motim' };
  return `
      ${crew.length ? box('vida-animo', 'Ânimo do bando', renderProgressBarHtml('Moral', Math.round(mood.morale), 100, mood.morale >= 60 ? 'bg-emerald-400' : mood.morale >= 35 ? 'bg-amber-400' : 'bg-rose-500')
        + renderProgressBarHtml('Lealdade', Math.round(mood.loyalty), 100, mood.loyalty >= 60 ? 'bg-emerald-400' : mood.loyalty >= 35 ? 'bg-amber-400' : 'bg-rose-500')
        + (v.mutiny ? line('Há facas na mesa. O motim espera uma resposta na cena.', 'text-rose-200') : mood.morale < 45 ? line('Com o ânimo assim, saem brigas. Mais baixo, gente vai embora.', 'text-rose-200') : '')
        + (v.leaving ? line(`${esc(v.leaving)} quer deixar o bando. A conversa é no próximo porto.`, 'text-amber-200') : '')) : ''}
      ${crew.length ? box('vida-escala', 'Escala a bordo', line('Vale no mar, no navio do bando. Posto vazio não ajuda nem atrapalha.', 'text-slate-400') + v.shifts.map(post).join('')) : ''}
      ${c.dream || c.past || c.love ? box('vida-capitao', 'O que o bando sabe de você', (c.past ? line(esc(c.past)) : '') + (c.dream ? line(`<strong class="text-amber-200">Quer do mar:</strong> ${esc(c.dream.label)}`) + line(c.dream.next ? `${Number(c.dream.now).toLocaleString('pt-BR')} de ${Number(c.dream.next).toLocaleString('pt-BR')} ${esc(c.dream.unit)}` : 'Chegou onde disse que chegaria.', 'text-slate-400') : '') + (c.love ? line(`<strong class="text-violet-200">Com ${esc(c.love.name)}:</strong> ${esc(c.love.text)}`) : '')) : ''}
      ${v.left.length ? box('vida-saidas', 'Quem já foi do bando', v.left.map(x => line(`<strong class="text-slate-100">${esc(x.name)}</strong> · ${esc(x.role)} · ${HOW[x.how]} no dia ${x.day}${x.place ? ', em ' + esc(x.place) : ''}`)).join('')) : ''}`;
}

function renderCrewFullSheetHtml(member) {
  const voice = (typeof getVoiceForCharacter === 'function')
    ? getVoiceForCharacter(member.isCaptain ? 'Capitão' : member.name)
    : null;
  const diary = (state.crewDiaries && state.crewDiaries[member.name]) || [];
  const rels = Object.entries(state.crewRelations || {}).filter(([k]) => k.split(' | ').includes(member.name));
  const memberItems = (state.shipInventory || []).filter(i => String(i.owner || '') === member.name);

  return `
    <div class="card p-4 space-y-3 border-amber-500/40">
      <div class="flex flex-wrap items-start gap-3">
        ${illustrationButton('pessoa', member, 'w-24 h-24 rounded-xl border border-amber-400/45 object-cover')}
        <div class="flex-1 min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-1.5">
            <h3 class="font-display text-lg font-bold text-amber-200">${esc(member.name)}</h3>
            <span class="pill !py-0 !px-2 !text-[10px] bg-amber-500/20 text-amber-200">${esc(member.role)}</span>
          </div>
          ${member.epithet ? `<div class="text-xs italic text-slate-300">"${esc(member.epithet)}"</div>` : ''}
          ${renderCrewConditionHtml(member)}
        </div>
        ${selectedCrewSheetName ? `<button id="btn-close-sheet" class="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-xs text-slate-200">Fechar</button>` : ''}
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Idade</div><strong class="text-slate-100">${member.age} anos</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Função</div><strong class="text-slate-100">${esc(member.role)}</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Recompensa</div><strong class="text-amber-200 tabular-nums">${fmtBerries(member.bounty)}</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Dublador pt-BR</div><strong class="text-sky-200">${voice ? esc(voice.name) : 'A definir'}</strong></div>
      </div>
      ${captainBodyHtml(member)}
      ${renderCrewStoryHtml(member)}
      ${renderCrewGrowthHtml(member)}

      ${(() => {
        const ownerKey = member.isCaptain ? 'Capitão' : member.name;
        const genderPref = typeof inferCharacterGender === 'function' ? inferCharacterGender(member) : 'M';
        const agePref = typeof inferCharacterAgeBracket === 'function' ? inferCharacterAgeBracket(member.age) : 'jovem';
        const freeCompatible = (typeof VOICE_LIBRARY_PTBR !== 'undefined' ? VOICE_LIBRARY_PTBR : [])
          .filter(v => !state.voiceAssignments[v.id] && v.id !== (voice && voice.id))
          .sort((a, b) => ((b.flagship ? 20 : 0) + (b.gender === genderPref ? 10 : 0) + (b.ageRange === agePref ? 5 : 0)) - ((a.flagship ? 20 : 0) + (a.gender === genderPref ? 10 : 0) + (a.ageRange === agePref ? 5 : 0)))
          .slice(0, 60);
        const fitReason = member.voiceFitReason || (member.isCaptain ? 'Prioridade Capitão (Jhon)' : 'Vinculada pela ficha');
        return `
        <div class="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-slate-100 font-semibold">${voice ? esc(voice.name) : 'A definir'} · <span class="font-normal text-slate-400">${voice ? esc(voice.engine) : 'pt-BR'}</span></div>
              <div class="text-[11px] text-slate-400">${voice ? `${voice.gender === 'F' ? 'Feminina' : 'Masculina'} · ${esc(voice.ageLabel || voice.ageRange)} · ${esc(voice.style)}` : 'Nenhuma voz vinculada'}</div>
              <div class="text-[10px] text-amber-200/90 mt-0.5">Critério: ${esc(fitReason)}</div>
            </div>
            ${voice ? `<button data-svoice="${esc(voice.id)}" data-sname="${esc(member.name)}" class="sheet-voice-btn px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold whitespace-nowrap">Ouvir voz</button>` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
            <select id="sheet-voice-select" aria-label="Voz desta pessoa" data-owner="${esc(ownerKey)}" class="flex-1 min-w-[180px] px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-100">
              ${voice ? `<option value="${esc(voice.id)}" selected>Atual: ${esc(voice.name)}</option>` : ''}
              ${freeCompatible.map(fv => `<option value="${esc(fv.id)}">${esc(fv.name)} (${fv.gender === 'F' ? 'F' : 'M'} · ${fv.ageRange} · ${esc(fv.engine)})</option>`).join('')}
            </select>
            <button id="btn-sheet-voice-apply" data-owner="${esc(ownerKey)}" class="px-3 py-1.5 rounded bg-slate-800 border border-slate-700 text-slate-100 text-[11px] font-semibold whitespace-nowrap">Trocar voz</button>
            <button id="btn-sheet-voice-auto" data-owner="${esc(ownerKey)}" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-amber-200 text-[11px] whitespace-nowrap">Recalcular pela ficha</button>
          </div>
        </div>`;
      })()}

      ${renderCrewTaskHtml(member)}

      <div class="space-y-1.5 text-xs">
        <details class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800" open>
          <summary class="cursor-pointer font-bold text-amber-200">Estado atual & Habilidades (${member.skills.length})</summary>
          <div class="mt-2 space-y-2">
            ${member.skills.length ? member.skills.map(sk => `
              <div class="p-2 rounded bg-slate-900 border border-slate-800 space-y-0.5 text-[11px]">
                ${sk.picture ? illustrationThumb(sk.picture.kind, sk.picture.data) : ''}
                <div class="flex justify-between gap-1"><strong class="text-slate-100">${esc(sk.name)}</strong><span class="pill !py-0 !px-1.5 !text-[9px] bg-amber-500/20 text-amber-200">${esc(sk.status || 'Em formação')}</span></div>
                ${sheetRowsHtml([['Origem', sk.origin], ['Domínio', sk.domain], ['Custo', sk.cost], ['Limite', sk.limit], ['Contramedida', sk.counter]])}
                <div class="text-emerald-300/90"><strong>Falta evoluir:</strong> ${esc(sk.toEvolve || '—')}</div>
                ${renderLessonsHtml(sk.lessons || [])}
              </div>
            `).join('') : '<div class="text-[11px] text-slate-400">As habilidades evoluem em cena com origem, custo e limite.</div>'}
          </div>
        </details>
        <details class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
          <summary class="cursor-pointer font-bold text-sky-200">Personalidade viva</summary>
          <div class="mt-2 space-y-1 text-[11px] text-slate-300">
            <div><strong>Personalidade:</strong> ${esc(member.personality)}${member.genius ? ` (gênio ${esc(member.genius)})` : ''}</div>
            <div><strong>O que quer:</strong> ${esc(member.want)}</div>
            <div><strong>Limite que não cruza:</strong> ${esc(member.limit)}</div>
            <div><strong>Onde discorda / autonomia:</strong> ${esc(member.disagree)}</div>
          </div>
        </details>
        <details class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
          <summary class="cursor-pointer font-bold text-violet-200">Relações mudadas (${rels.length})</summary>
          <div class="mt-2 space-y-1 text-[11px]">
            ${rels.length ? rels.map(([k, r]) => `<div class="p-1.5 rounded bg-slate-900 border border-slate-800 flex justify-between gap-2"><span><strong>${esc(k)}</strong> ${r.note ? ': ' + esc(r.note) : ''}${r.tension ? ` <span class="text-rose-300">Tensão ${r.tension}/100</span>` : ''}</span>${renderRelDotsHtml(Math.round((r.affinity - 50) / 10))}</div>`).join('') : '<div class="text-slate-400">Nenhuma relação registrada ainda.</div>'}
          </div>
        </details>
        <details class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
          <summary class="cursor-pointer font-bold text-emerald-200">Inventário pessoal (${memberItems.length}) & Diário de bordo (${diary.length})</summary>
          <div class="mt-2 space-y-1 text-[11px] text-slate-300">
            ${memberItems.length ? memberItems.map(i => `<div>• ${esc(i.item)} (qtd. ${i.qty || 1})</div>`).join('') : '<div class="text-slate-400">Nenhum item pessoal registrado ainda.</div>'}
            ${diary.length ? `<div class="pt-1 border-t border-slate-800">${diary.map(d => `<div class="text-amber-200/90">📔 ${esc(typeof d === 'string' ? d : d.text)}</div>`).join('')}</div>` : ''}
          </div>
        </details>
      </div>
    </div>
  `;
}

/** Texto curto de um efeito de classe para a tela (dados de CREW_CLASSES). */
function describeCrewEffect(key, val) {
  const pct = (m) => Math.round((1 - m) * 100);
  const map = {
    voyageDaysMult: v => `viagens ${pct(v)}% mais curtas`,
    weatherRiskMult: v => `${pct(v)}% menos risco de tempo ruim`,
    ambushRiskMult: v => `${pct(v)}% menos risco de emboscada`,
    foodMult: v => `${pct(v)}% menos comida gasta`,
    incidentWearMult: v => `${pct(v)}% menos dano de incidentes ao navio`,
    repairCostMult: v => `reparo ${pct(v)}% mais barato`,
    weaponWearMult: v => `armas se gastam ${pct(v)}% menos`,
    fatiguePerDay: v => `${Math.abs(v)} de fadiga a menos por dia de mar`,
    repairGain: v => `+${v}% em cada reparo`,
    injuryHealBonusPerDay: v => `cada dia conta como ${1 + v} na cura de lesões`,
    crewSupportPct: v => `+${v}% de dano do capitão no combate`,
    moraleBonus: v => `+${v} de coesão do bando`,
    clueBonus: v => `+${v} pista ao investigar mistérios`
  };
  return map[key] ? map[key](val) : '';
}

/** Vaga tocada no Bando (só tela). */
let crewVacancyPick = '';
/** As funções sem ninguém, como cartas na grade do Bando (cara nova, 31/12): as seis primeiras e "+N outras vagas". */
function crewVacancyCardsHtml() {
  const ce = (typeof window !== 'undefined') ? window.UVP_CREW_ENGINE : null;
  if (!ce) return '';
  const active = new Set(ce.getCrewModifiers().activeClasses.map(a => a.id));
  const open = ce.listClasses().filter(c => !c.captainOnly && !active.has(c.id));
  const room = Math.max(0, 12 - ((state.crew || []).length + 1));
  if (!open.length || !room) return '';
  // A função de quem morreu ou saiu vem na frente das outras.
  const lost = ce.lostRole();
  if (lost) open.sort((a, b) => Number(b.id === lost.classId) - Number(a.id === lost.classId));
  const shown = open.slice(0, Math.min(6, room));
  const rest = Math.min(open.length, room) - shown.length;
  return shown.map(c => `
          <button type="button" data-vaga="${esc(c.id)}" aria-pressed="${crewVacancyPick === c.id}" class="uvp-crew-card uvp-crew-vacancy${crewVacancyPick === c.id ? ' is-on' : ''}">
            <span class="uvp-crew-vacancy-face" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg></span>
            <div class="uvp-crew-name">${esc(c.label)}</div>
            <div class="uvp-crew-bond">${lost && lost.classId === c.id ? 'era de ' + esc(lost.name) : 'vaga'}</div>
          </button>`).join('') + (rest > 0 ? `
          <div class="uvp-crew-card uvp-crew-vacancy uvp-crew-vacancy-more"><div class="uvp-crew-name">+${rest}</div><div class="uvp-crew-bond">outras vagas</div></div>` : '');
}
/** O que a vaga tocada dá ao bando, com os efeitos de verdade no motor. */
function crewVacancyHintHtml() {
  const ce = (typeof window !== 'undefined') ? window.UVP_CREW_ENGINE : null;
  const c = ce && crewVacancyPick ? ce.findClass(crewVacancyPick) : null;
  if (!c) return '';
  const lost = ce.lostRole();
  const fx = Object.entries(c.effects || {}).map(([k, v]) => describeCrewEffect(k, v)).filter(Boolean);
  return `<div id="trip-vacancy-hint" class="uvp-map-drawer" role="status"><strong class="uvp-map-isle">${esc(c.label)}</strong><p class="uvp-map-note">${esc(c.duty || '')}</p>${lost && lost.classId === c.id ? `<p class="uvp-map-note">Era o lugar de ${esc(lost.name)}. Alguém do ofício aparece com o tempo, e procurar em terra apressa.</p>` : ''}${fx.length ? `<p class="text-sm font-bold" style="color: var(--cv-tide)">${fx.map(esc).join(' · ')}</p>` : ''}<p class="uvp-map-note">Ninguém entra por botão: a vaga se preenche com gente que o capitão conhece pela história.</p></div>`;
}

/** Painel "Funções a bordo": classes ativas, efeitos reais nos motores, funções vagas e pessoas já conhecidas. */
function renderCrewClassesPanelHtml() {
  const ce = (typeof window !== 'undefined') ? window.UVP_CREW_ENGINE : null;
  if (!ce) return '';
  const mods = ce.getCrewModifiers();
  const classes = ce.listClasses().filter(c => !c.captainOnly);
  const active = new Set(mods.activeClasses.map(a => a.id));
  const met = state.recruitCandidates || [];
  // Quem cobre a classe: titular (com a subclasse) ou alguém que a tem como subclasse (vale metade).
  const holders = (cid) => (state.crew || []).map(m => {
    const mc = ce.memberClass(m);
    if (!mc) return '';
    if (mc.classId === cid) return m.name + (mc.subclass ? ' (' + mc.subclass + ')' : '');
    const sub = mc.subclass ? ce.findClass(mc.subclass) : null;
    return (sub && sub.id === cid) ? m.name + ' (como subclasse, metade do efeito)' : '';
  }).filter(Boolean);
  return `
    <div class="p-3 rounded-xl bg-slate-950/70 border border-sky-500/30 space-y-2 text-[11px]">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <strong class="text-sky-200 text-xs">Funções a bordo (Classe/Subclasse)</strong>
        <span class="text-slate-400">Apoio no combate: <strong class="text-amber-200">+${mods.crewSupportPct}%</strong></span>
      </div>
      <div id="trip-class-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
        ${classes.map(c => `
          <div class="p-2 rounded-lg border ${active.has(c.id) ? 'bg-emerald-500/10 border-emerald-400/40' : 'bg-slate-900/70 border-slate-800'}">
            <div class="flex items-center justify-between gap-1"><strong class="${active.has(c.id) ? 'text-emerald-200' : 'text-slate-300'}">${esc(c.label)}</strong><span class="text-[9px] ${active.has(c.id) ? 'text-emerald-300' : 'text-slate-500'}">${active.has(c.id) ? 'a bordo' : 'vaga'}</span></div>
            <div class="text-[10px] text-slate-400">${esc(c.duty)}</div>
            ${holders(c.id).length ? `<div class="text-[10px] text-emerald-200">${esc(holders(c.id).join(', '))}</div>` : ''}
            <div class="text-[10px] text-sky-300">${Object.entries(c.effects).map(([k, v]) => esc(describeCrewEffect(k, v))).filter(Boolean).join(' · ')}</div>
          </div>`).join('')}
      </div>
      ${met.length ? `<div class="pt-1 border-t border-slate-800 space-y-1"><div class="text-[10px] uppercase font-bold text-amber-300">Gente que o capitão conheceu (${met.length})</div>
        ${met.slice(0, 6).map(c => `<div class="text-slate-300">• <strong>${esc(c.name)}</strong> · ${c.rare ? 'gente rara · ' : ''}${esc(ce.crewClassText(c))} · ${esc(c.islandName || 'no caminho')}${Number(c.cost) > 0 ? ' · pede ' + esc(formatBerries(c.cost)) : ''} <span class="text-slate-500">— o convite acontece numa cena, onde a pessoa está.</span></div>`).join('')}</div>` : ''}
    </div>`;
}

/** Rascunho da troca de função (só tela): tripulante, classe e subclasse escolhidos. */
let crewClassDraft = { id: '', classId: '', subclass: '', reason: '' };

/**
 * Formulário "Trocar a função de alguém". As opções já respeitam a regra do bando (sem função repetida)
 * e quem decide é UVP_CREW_ENGINE.setMemberClass.
 */
function renderCrewClassFormHtml() {
  const ce = window.UVP_CREW_ENGINE;
  const crew = state.crew || [];
  if (!ce || !crew.length) return '';
  const d = crewClassDraft;
  const m = crew.find(x => String(x.id) === d.id) || crew[0];
  const slots = ce.openSlots(m.id);
  const slot = slots.find(s => s.classId === d.classId) || slots[0];
  if (!slot) return '';
  const sub = slot.subclasses.includes(d.subclass) ? d.subclass : slot.subclasses[0];
  crewClassDraft = { id: String(m.id), classId: slot.classId, subclass: sub, reason: d.reason };
  const field = 'w-full mt-0.5 px-2 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100';
  const opts = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''}>${esc(l)}</option>`).join('');
  return `
    <details id="trip-class-form" class="p-3 rounded-xl bg-slate-950/70 border border-slate-700 text-[11px]" ${d.id ? 'open' : ''}>
      <summary class="cursor-pointer font-bold text-sky-200 text-xs">Trocar a função de alguém</summary>
      <div class="grid sm:grid-cols-3 gap-2 mt-2">
        <label class="text-slate-300">Quem<select id="trip-class-who" class="${field}">${opts(crew.map(x => [x.id, `${x.name} (${ce.crewClassText(x)})`]), m.id)}</select></label>
        <label class="text-slate-300">Função nova<select id="trip-class-id" class="${field}">${opts(slots.map(s => [s.classId, s.label]), slot.classId)}</select></label>
        <label class="text-slate-300">Especialidade<select id="trip-class-sub" class="${field}">${opts(slot.subclasses.map(s => [s, s]), sub)}</select></label>
      </div>
      <label class="block mt-2 text-slate-300">O que aconteceu na história<input id="trip-class-why" type="text" maxlength="160" value="${esc(d.reason)}" placeholder="Um treino, uma perda, um ferimento..." class="${field}"></label>
      <button id="trip-class-save" type="button" class="mt-2 px-3 py-2 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-100 font-bold">Trocar função</button>
    </details>`;
}

/** Liga os campos do formulário de função. */
function wireCrewClassForm(el) {
  const box = el.querySelector('#trip-class-form');
  if (!box) return;
  const read = () => {
    crewClassDraft = {
      id: el.querySelector('#trip-class-who').value, classId: el.querySelector('#trip-class-id').value,
      subclass: el.querySelector('#trip-class-sub').value, reason: el.querySelector('#trip-class-why').value
    };
  };
  ['#trip-class-who', '#trip-class-id'].forEach(q => el.querySelector(q).addEventListener('change', () => { read(); renderTripulacaoV2(); }));
  ['#trip-class-sub', '#trip-class-why'].forEach(q => el.querySelector(q).addEventListener('change', read));
  el.querySelector('#trip-class-save').addEventListener('click', () => {
    read();
    const d = crewClassDraft;
    const r = window.UVP_CREW_ENGINE.setMemberClass(d.id, d.classId, d.subclass, d.reason);
    if (!r.ok) return showToast(r.msg, 'err');
    crewClassDraft = { id: '', classId: '', subclass: '', reason: '' };
    showToast('Função nova: ' + r.to + '.', 'ok');
    renderTripulacaoV2();
  });
}

/** Rótulos do painel de equipamento (slot e estado da peça). */
const GEAR_UI_LABELS = Object.freeze({
  slot: { arma: 'Arma', defesa: 'Defesa', acessorio: 'Acessório', consumivel: 'Consumível' },
  condition: { inteiro: 'inteiro', gasto: 'gasto (rende metade)', quebrado: 'quebrado (sem efeito até o reparo)', 'sem efeito': '' }
});

/** Efeito de uma peça em texto curto, a partir do que o motor calculou. */
function gearEffectLabel(entry) {
  const it = entry.item;
  const e = entry.effect;
  if (!it) return '';
  if (it.slot === 'consumivel') return `devolve ${it.amount} de ${it.restores === 'energy' ? 'energia' : 'vida'}`;
  const parts = [];
  if (it.slot === 'arma') parts.push(`+${e.power} de dano físico`);
  if (it.slot === 'defesa') parts.push(`armadura ${e.armor}`);
  if (it.slot === 'acessorio') parts.push(`+${e.steps} em ${it.axis}`);
  if (e.affinity) parts.push('afinidade');
  if (e.overStage) parts.push(`acima do seu estágio (pede ${it.minStage})`);
  return parts.join(' · ');
}

/** Arma com nome: o que ela é e até onde a fama dela chegou. */
function gearFameHtml(entry) {
  return entry.title ? `<div class="text-[11px] font-normal text-amber-300">${esc(entry.item.name)} · ${esc(entry.fameLabel)}</div>` : '';
}

/** Botão de equipar com a escolha de quem usa a peça: o capitão ou alguém do bando. */
function gearWhoPicker(entry, crew) {
  const btnCls = 'px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-200 hover:bg-slate-700';
  if (!crew.length) return `<button type="button" data-gear-act="equip" data-gear-id="${esc(entry.instId)}" class="${btnCls}">Equipar</button>`;
  const held = entry.crewHolder ? entry.crewHolder.id : '';
  return `<label class="sr-only" for="gear-who-${esc(entry.instId)}">Quem usa ${esc(entry.title || entry.item.name)}</label>
    <select id="gear-who-${esc(entry.instId)}" data-gear-who-for="${esc(entry.instId)}" class="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-200">
      <option value="capitao">Capitão</option>${crew.map(m => `<option value="${esc(m.id)}"${m.id === held ? ' selected' : ''}>${esc(m.name)}</option>`).join('')}
    </select>
    <button type="button" data-gear-act="equip" data-gear-id="${esc(entry.instId)}" class="${btnCls}">${entry.crewHolder ? 'Passar' : 'Equipar'}</button>`;
}

/**
 * Painel "Equipamento do Capitão": slots equipados, baú com ações (equipar, usar, reparar, forjar,
 * vender) e a loja do porto atual. Toda ação passa pelo UVP_EQUIPMENT_ENGINE (transação).
 */
function renderCaptainGearHtml() {
  const eq = window.UVP_EQUIPMENT_ENGINE;
  if (!eq) return '<div class="text-slate-400 text-xs">Motor de equipamento indisponível.</div>';
  const bag = eq.listInventory();
  const v = window.UVP_ENGINES_V6 ? window.UVP_ENGINES_V6.ensureState() : null;
  const locId = v ? v.voyage.currentLocId : 'LOC-001';
  const shop = eq.shopStock(locId);
  const range = eq.locationRankRange(locId);
  const boost = eq.getGearBoost();
  const L = GEAR_UI_LABELS;
  // A tripulação usa o mesmo baú: cada peça pode ir para o capitão ou para alguém do bando.
  const crewNow = (state.crew || []).filter(m => m && m.alive !== false && !m.captured);
  const crewGearHtml = crewNow.length ? `
    <div class="space-y-2" id="gear-do-bando">
      <h3 class="font-display text-sm font-bold text-slate-100">Equipamento do bando</h3>
      <div class="text-[11px] text-slate-400">Arma aumenta o golpe de quem a leva; defesa segura o primeiro golpe feio. Escolha quem usa cada peça no baú.</div>
      <div class="grid sm:grid-cols-2 gap-2">${crewNow.map(m => {
        const mg = eq.memberGear ? eq.memberGear(m.id) : { pieces: [] };
        return `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs space-y-1">
          <div class="font-bold text-slate-100">${esc(m.name)}</div>
          ${['arma', 'defesa', 'acessorio'].map(sl => { const pc = mg.pieces.find(x => x.slot === sl); return `<div class="flex items-center justify-between gap-2 text-[11px]"><span class="text-slate-400">${L.slot[sl]}</span>${pc ? `<span class="text-slate-200 min-w-0 truncate">${esc(pc.name)}${pc.condition !== 'inteiro' ? ` (${esc(L.condition[pc.condition] || pc.condition)})` : ''}</span><button type="button" data-gear-act="unequip" data-gear-id="${sl}" data-gear-who="${esc(m.id)}" class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] text-slate-200 hover:bg-slate-700">Tirar</button>` : '<span class="text-slate-500">Vazio</span>'}</div>`; }).join('')}
        </div>`;
      }).join('')}</div>
    </div>` : '';
  const rankPill = (r) => `<span class="pill bg-amber-500/20 text-amber-200 font-mono">${esc(r)}</span>`;
  const durBar = (entry) => {
    if (!entry.maxDurability) return '';
    const pct = Math.round(100 * Math.max(0, entry.durability) / entry.maxDurability);
    const color = pct === 0 ? 'bg-rose-500' : pct < 25 ? 'bg-amber-500' : 'bg-emerald-500';
    return `<div class="flex items-center gap-2 text-[10px] text-slate-400"><div class="flex-1 h-1.5 rounded bg-slate-800 overflow-hidden"><div class="h-full ${color}" style="width:${pct}%"></div></div><span class="font-mono tabular-nums">${entry.durability}/${entry.maxDurability}</span></div>`;
  };
  const gearDetails = (entry) => {
    const it = entry.item;
    const use = gearSheet(it, entry, entry.effect);
    const pv = itemProvenance(it, entry);
    return `<details class="rounded-lg bg-slate-950/80 border border-slate-800 p-2 text-[11px]" data-gear-sheet="${esc(entry.instId)}">
        <summary class="cursor-pointer font-semibold text-amber-200">Ficha e procedência${pv.confirmed ? '' : ' (boato)'}</summary>
        <div class="mt-1.5 space-y-0.5">${sheetRowsHtml([['Custo', use.cost], ['Limite', use.limit], ['Contramedida', use.counter], ['Falta evoluir', use.evolve]])}</div>
        <div class="mt-1.5 pt-1.5 border-t border-slate-800 space-y-0.5">${sheetRowsHtml([['Como chegou', pv.got], ['Quem fez', pv.maker], ['Dono anterior', pv.before], ['Dono agora', pv.now], ['Quem procura', pv.hunter + (pv.hunted ? (entry.equipped ? '. Está à mostra: caçadores aparecem mais.' : '. Guardada no baú, ninguém vê.') : '')], ['Procedência', pv.state]])}</div>
        ${pv.registry.length ? `<div class="mt-1.5 pt-1.5 border-t border-slate-800 text-slate-300">${pv.registry.map(r => `<div>Dia ${r.day}: ${esc(r.text)}</div>`).join('')}</div>` : ''}
      </details>`;
  };
  const slotCard = (slot) => {
    const entry = bag.find(b => b.equipped && b.item && b.item.slot === slot);
    if (!entry) return `<div class="p-3 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-xs text-slate-500"><div class="text-[10px] uppercase font-bold text-slate-400 mb-1">${L.slot[slot]}</div>Vazio</div>`;
    return `<div class="p-3 rounded-xl bg-slate-900 border border-amber-500/40 space-y-1.5 text-xs">
      <div class="flex items-center justify-between gap-2"><span class="text-[10px] uppercase font-bold text-slate-400">${L.slot[slot]}</span>${rankPill(entry.rank)}</div>
      <div class="flex items-center gap-2">${illustrationButton('item', entry.item, 'w-14 h-14 rounded-lg border border-amber-400/35 object-cover')}<div class="font-bold text-slate-100 min-w-0">${esc(entry.title || entry.item.name)}${gearFameHtml(entry)}</div></div>
      <div class="text-[11px] text-emerald-300">${esc(gearEffectLabel(entry))}</div>
      ${entry.effect.condition !== 'inteiro' ? `<div class="text-[11px] text-amber-300">${esc(L.condition[entry.effect.condition])}</div>` : ''}
      ${durBar(entry)}
      ${gearDetails(entry)}
      <button type="button" data-gear-act="unequip" data-gear-id="${slot}" class="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-200 hover:bg-slate-700">Tirar</button>
      ${eq.repairCost(entry.instId) > 0 ? `<button type="button" data-gear-act="repair" data-gear-id="${esc(entry.instId)}" class="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-200 hover:bg-slate-700">Reparar (${eq.repairCost(entry.instId).toLocaleString('pt-BR')} B$)</button>` : ''}
    </div>`;
  };
  const actBtn = (act, id, label, title) => `<button type="button" data-gear-act="${act}" data-gear-id="${esc(id)}" title="${esc(title || label)}" class="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-200 hover:bg-slate-700">${esc(label)}</button>`;
  const bagRows = bag.filter(b => !b.equipped).map(entry => {
    const it = entry.item;
    if (!it) return '';
    const isCons = it.slot === 'consumivel';
    const plan = isCons ? null : eq.forgePlan(entry.instId);
    const repair = isCons ? 0 : eq.repairCost(entry.instId);
    return `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5 text-xs">
      <div class="flex items-center gap-2">${illustrationButton('item', it, 'w-12 h-12 rounded-lg border border-slate-700 object-cover')}<span class="font-bold text-slate-100 min-w-0 flex-1">${esc(entry.title || it.name)}${gearFameHtml(entry)}</span>${rankPill(entry.rank)}</div>
      <div class="text-[11px] text-slate-400">${L.slot[it.slot]} · ${esc(gearEffectLabel(entry))}</div>
      ${entry.effect.condition === 'gasto' || entry.effect.condition === 'quebrado' ? `<div class="text-[11px] text-amber-300">${esc(L.condition[entry.effect.condition])}</div>` : ''}
      ${durBar(entry)}
      ${gearDetails(entry)}
      <div class="flex flex-wrap gap-1.5">
        ${entry.crewHolder ? `<span class="text-[11px] text-sky-200 self-center">Com ${esc(entry.crewHolder.name)}</span>` : ''}
        ${isCons ? actBtn('use', entry.instId, 'Usar') : gearWhoPicker(entry, crewNow)}
        ${repair > 0 ? actBtn('repair', entry.instId, `Reparar (${repair.toLocaleString('pt-BR')} B$)`) : ''}
        ${plan && plan.ok ? actBtn('forge', entry.instId, `Forjar → ${plan.next.tier} (${plan.cost.toLocaleString('pt-BR')} B$)`, plan.next.name) : ''}
        ${actBtn('sell', entry.instId, `Vender (${eq.sellValue(entry.instId).toLocaleString('pt-BR')} B$)`)}
      </div>
      ${plan && !plan.ok && !isCons ? `<div class="text-[10px] text-slate-500">Forja: ${esc(plan.msg)}</div>` : ''}
    </div>`;
  }).join('');
  const shopRows = shop.items.map(o => `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center gap-2 text-xs">
      ${illustrationButton('item', o, 'w-12 h-12 rounded-lg border border-slate-700 object-cover')}
      <div class="min-w-0 flex-1"><div class="font-bold text-slate-100 truncate">${esc(o.name)}</div><div class="text-[11px] text-slate-400">${L.slot[o.slot]} · ${esc(itemOriginLabel(o.system))}</div></div>
      <div class="flex items-center gap-2 shrink-0">${rankPill(o.rank)}${actBtn('buy', o.itemId, `Comprar (${o.price.toLocaleString('pt-BR')} B$)`)}</div>
    </div>`).join('');
  return `
    <div class="p-3 rounded-xl bg-slate-950/80 border border-amber-500/30 text-[11px] text-slate-300 space-y-1">
      <div><strong class="text-amber-200">Como as peças rendem:</strong> arma soma dano físico ao golpe, defesa corta parte do dano físico recebido, acessório reforça um eixo. Peça da sua afinidade rende mais; acima do seu estágio de domínio rende metade e cansa mais; gasta rende metade; quebrada não rende até o reparo.</div>
      <div class="font-mono text-slate-400">Agora: arma +${boost.weaponPower} · armadura ${boost.armor} · ${esc(eq.describeForNarration())}</div>
    </div>
    <div class="grid sm:grid-cols-3 gap-2.5">${['arma', 'defesa', 'acessorio'].map(slotCard).join('')}</div>
    ${crewGearHtml}
    <div class="grid lg:grid-cols-2 gap-3">
      <div class="space-y-2">
        <h3 class="font-display text-sm font-bold text-slate-100">Baú do capitão (${bag.filter(b => !b.equipped).length})</h3>
        ${bagRows || '<div class="text-xs text-slate-400">Baú vazio: peças chegam por saque de quem você derrota, achados no mar, compras e recompensas da história.</div>'}
      </div>
      <div class="space-y-2">
        <h3 class="font-display text-sm font-bold text-slate-100">Loja do porto · ${esc(range.region)} (ranks ${esc(range.min)}–${esc(range.max)})</h3>
        <div class="text-[10px] text-slate-500">Estoque troca a cada ${ITEM_TUNING.shopRestockDays} dias. Preço segue a economia do porto.</div>
        ${shopRows || '<div class="text-xs text-slate-400">Nenhum mercador vende equipamento neste lugar.</div>'}
      </div>
    </div>`;
}

/** Liga os botões do painel de equipamento às ações do motor e redesenha com o resultado. */
function bindCaptainGearHandlers(el) {
  const eq = window.UVP_EQUIPMENT_ENGINE;
  if (!eq) return;
  const actions = {
    equip: (id, btn) => { const pick = el.querySelector(`[data-gear-who-for="${CSS.escape(id)}"]`); return eq.equip(id, pick ? pick.value : undefined); },
    unequip: (id, btn) => eq.unequip(id, btn.getAttribute('data-gear-who') || undefined),
    use: (id) => eq.useConsumable(id),
    repair: (id) => eq.repair(id),
    forge: (id) => eq.forgeUpgrade(id),
    sell: (id) => eq.sell(id),
    buy: (id) => eq.buy(id)
  };
  const okText = { equip: 'Peça equipada.', unequip: 'Peça guardada no baú.', use: 'Consumível usado.', repair: 'Peça reparada.', forge: 'Forja concluída.', sell: 'Peça vendida.', buy: 'Compra feita.' };
  el.querySelectorAll('[data-gear-act]').forEach(btn => btn.addEventListener('click', () => {
    const act = btn.getAttribute('data-gear-act');
    const res = actions[act] ? actions[act](btn.getAttribute('data-gear-id'), btn) : null;
    if (typeof showToast === 'function') showToast(res && res.ok ? okText[act] : ((res && res.msg) || 'Ação recusada.'), res && res.ok ? 'ok' : 'warn');
    if (typeof updateHeader === 'function') updateHeader();
    renderTripulacaoV2();
  }));
}

/** Quem o bando perdeu: nome, função, onde caiu e se já teve enterro. Só aparece quando houve morte. */
function renderCrewMemorialHtml() {
  const v = window.UVP_LIVING_WORLD ? window.UVP_LIVING_WORLD.mourningView() : { fallen: [], mourning: null };
  if (!v.fallen.length) return '';
  return `
    <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5" id="trip-memorial">
      <div class="font-bold text-slate-100 text-sm">Quem o bando perdeu</div>
      ${v.mourning ? `<div class="text-[11px] text-amber-200">O bando está de luto por ${esc(v.mourning.name)} até o dia ${v.mourning.untilDay}.</div>` : ''}
      ${v.fallen.map(f => `
        <div class="text-[11px] text-slate-400">
          <strong class="text-amber-200">${esc(f.name)}</strong> · ${esc(f.role)} · caiu no dia ${f.day} contra ${esc(f.foe)}.
          ${f.buriedDay ? `Enterro no dia ${f.buriedDay}${f.grave ? (f.grave === 'no mar' ? ', no mar' : `, em ${esc(f.grave)}`) : ''}.` : 'Ainda sem enterro.'}
        </div>`).join('')}
    </div>`;
}

let tripRolesOpen = false, tripVidaLogOpen = false, tripOficinaOpen = false, tripPresosOpen = false;
function renderTripulacaoV2() {
  const el = document.getElementById('tab-tripulacao');
  if (!el) return;
  const members = getAllSheetMembers();
  const relEntries = Object.entries(state.crewRelations || {});
  const allInv = [...(state.shipInventory || []), ...(state.groupInventory || [])];

  const subBtn = (id, label) => `<button type="button" data-tsub="${id}" class="tsub-btn uvp-chip${tripSubTab === id ? ' is-on' : ''}" aria-pressed="${tripSubTab === id}">${esc(label)}</button>`;
  const crewCardHtml = (m, picked) => `
          <button type="button" data-pickcrew="${esc(m.name)}" class="pick-crew-btn uvp-crew-card${picked && picked.name === m.name ? ' is-on' : ''}${m.role === 'Capitão' || !m.bond ? ' is-captain' : ''}">
            ${illustrationImg('pessoa', m, 'uvp-crew-face')}
            <div class="uvp-crew-name">${esc(m.name)}</div>
            <div class="uvp-crew-role">${esc(m.role)} · ${m.age}a</div>
            <div class="uvp-crew-bond">${m.rare ? '<strong class="text-amber-200">Raro</strong> · ' : ''}${esc(m.bond || 'Comanda o bando')}</div>
          </button>`;
  // Três partes grandes (redesign de 30/12): a gente, o navio e o porão. Cada uma abre na primeira das suas.
  const CREW_PARTS = [
    { id: 'gente', label: 'Tripulação', subs: ['fichas', 'recap', 'relacoes', 'treinos', 'vida'] },
    { id: 'navio', label: 'Navio', subs: ['lavender'] },
    { id: 'porao', label: 'Porão', subs: ['inventario', 'equipamento'] }
  ];
  const partNow = CREW_PARTS.find(p => p.subs.includes(tripSubTab)) || CREW_PARTS[0];

  let bodyHtml = '';
  if (tripSubTab === 'fichas') {
    const shown = members.filter(m => !tripSearchQ || `${m.name} ${m.role} ${m.epithet}`.toLowerCase().includes(tripSearchQ.toLowerCase()));
    const picked = selectedCrewSheetName ? members.find(m => m.name === selectedCrewSheetName) : null;
    bodyHtml = `
      ${members.length > 4 ? `<input id="trip-search-q" type="text" value="${esc(tripSearchQ)}" aria-label="Buscar por nome, função, estado" placeholder="Buscar por nome, função, estado..." class="uvp-input">` : ''}
      ${picked ? `<details id="trip-ficha-fold" class="uvp-fold uvp-play-more" data-no-fold="1" open>
        <summary id="trip-ficha-btn"><span class="text-sm font-bold text-amber-200">Ficha de ${esc(picked.name)}</span></summary>
        ${sheetHtml('trip-ficha', picked.name, renderCrewFullSheetHtml(picked))}
      </details>` : ''}
      <div id="trip-fichas-grid" class="uvp-crew-grid">
        ${shown.map(m => crewCardHtml(m, picked)).join('')}
        ${tripSearchQ ? '' : crewVacancyCardsHtml()}
      </div>
      ${crewVacancyHintHtml()}
      ${renderCrewMemorialHtml()}
      <p class="uvp-hint">Gente nova entra pela história. Toque numa vaga para ver o que ela dá ao bando.</p>
      <details id="trip-roles-fold" class="uvp-fold uvp-play-more" data-no-fold="1"${tripRolesOpen ? ' open' : ''}>
        <summary><span class="text-sm font-bold">Funções a bordo e troca de função</span></summary>
        ${sheetHtml('trip-funcoes', 'Funções a bordo', renderCrewClassesPanelHtml() + renderCrewClassFormHtml())}
      </details>
    `;
  } else if (tripSubTab === 'recap') {
    bodyHtml = `
      <div class="grid sm:grid-cols-2 gap-2.5 text-xs">
        ${members.map(m => `
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <div class="flex items-center gap-2">${illustrationImg('pessoa', m, 'w-12 h-12 rounded-lg object-cover border border-amber-400/35')}<div><strong class="text-amber-200">${esc(m.name)}</strong><div class="text-xs text-slate-400">${esc(m.role)} · ${m.age}a · ${fmtBerries(m.bounty)}</div></div></div>
            <div class="text-xs text-slate-300">${esc(m.personality)}</div>
            <div class="text-xs text-emerald-300">Habilidades: ${m.skills.length ? m.skills.map(s => esc(s.name)).join(', ') : 'a revelar em cena'}</div>
          </div>
        `).join('')}
      </div>
    `;
  } else if (tripSubTab === 'relacoes') {
    const names = [...new Set(relEntries.flatMap(([k]) => k.split(' | ')))];
    const filteredRels = relEntries.filter(([k]) => tripRelFilterPerson === 'todas' || k.split(' | ').includes(tripRelFilterPerson));
    bodyHtml = `
      <div class="flex flex-wrap gap-1.5">
        <button data-rperson="todas" class="rperson-btn px-2.5 py-1 rounded-full text-xs border ${tripRelFilterPerson === 'todas' ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">Todas as pessoas</button>
        ${names.map(nm => `<button data-rperson="${esc(nm)}" class="rperson-btn px-2.5 py-1 rounded-full text-xs border ${tripRelFilterPerson === nm ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${esc(nm)}</button>`).join('')}
      </div>
      <div class="space-y-2 text-xs">
        ${filteredRels.length ? filteredRels.map(([k, r]) => `
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <div class="flex flex-wrap justify-between gap-2"><strong class="text-slate-100">${esc(k.replace(' | ', ' × '))}</strong>${renderRelDotsHtml(Math.round((r.affinity - 50) / 10))}</div>
            <div class="text-xs text-slate-400">${r.note ? esc(r.note) + ' ' : ''}Afinidade ${r.affinity}/100 · Tensão ${r.tension}/100</div>
          </div>
        `).join('') : '<div class="text-slate-400 text-xs">Quem se entende, quem se estranha: aparece aqui conforme a história anda.</div>'}
      </div>
    `;
  } else if (tripSubTab === 'treinos') {
    bodyHtml = `
      <div class="space-y-2 text-xs">
        ${(state.crewTrainings || []).length ? `<div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1"><strong class="text-emerald-200">Treinos feitos</strong>${state.crewTrainings.slice(0, 8).map(t => `<div class="text-xs text-slate-300">Dia ${t.day} · <strong>${esc(t.who)}</strong>: ${esc(t.text)}</div>`).join('')}</div>` : ''}
        <div class="text-xs text-slate-400">O que falta para cada um crescer. Treino de tripulante acontece por conta própria e melhora o que a função dele rende.</div>
        ${members.map(m => `
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
            <strong class="text-amber-200">${esc(m.name)}</strong>
            ${m.skills.length ? m.skills.map(s => `<div class="text-xs text-slate-300">• <strong>${esc(s.name)}</strong> (${esc(s.status)}): ${esc(s.toEvolve || 'Em evolução contínua')}</div>`).join('') : '<div class="text-xs text-slate-400">Nenhum treino registrado ainda.</div>'}
          </div>
        `).join('')}
      </div>
    `;
  } else if (tripSubTab === 'vida') {
    const cats = ['Todos'].concat([...new Set(CREW_LIFE_SCENES.map(x => x.cat).concat((state.crewLifeEvents || []).map(e => e.cat)))]);
    const shownVida = (state.crewLifeEvents || []).filter(e => tripVidaCat === 'Todos' || e.cat === tripVidaCat);
    bodyHtml = `
      ${renderAboardHtml()}
      <details id="trip-vida-log-fold" class="uvp-fold uvp-play-more" data-no-fold="1"${tripVidaLogOpen ? ' open' : ''}>
        <summary><span class="text-sm font-bold text-amber-200">Convés à noite e convivência (${shownVida.length})</span></summary>
        ${sheetHtml('trip-vida-log', 'Convés e convivência', `
          <div class="p-3 rounded-xl bg-slate-950/90 border border-amber-500/30 space-y-1 text-xs">
            <div class="font-bold text-amber-200">Entre uma cena e outra</div>
            <div class="text-slate-300">Quem está sem tarefa convive: conversa, compete, cuida. Cada momento mexe na relação dos dois.</div>
          </div>
          ${nightDeckHtml()}
          <div class="flex flex-wrap gap-1">${cats.map(c => `<button data-vcat="${c}" class="vcat-btn px-2.5 py-1 rounded-full text-xs border ${tripVidaCat === c ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${c}</button>`).join('')}</div>
          <div class="space-y-2 text-xs">
            ${shownVida.length ? shownVida.map(e => `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><strong>${esc(e.pair)}</strong> · <span class="text-amber-300">${esc(e.cat)}</span> · <span class="text-slate-400">Dia ${e.day}</span><div class="text-slate-300 mt-0.5">${esc(e.text)}</div></div>`).join('') : '<div class="text-slate-400">Nenhum registro nesta categoria ainda. Precisa de pelo menos duas pessoas a bordo sem tarefa.</div>'}
          </div>
        `)}
      </details>
    `;
  } else if (tripSubTab === 'inventario') {
    const shownInv = allInv.filter(it => !tripInvOnlyInUse || it.inUse);
    bodyHtml = `
      <div class="flex gap-2">
        <button id="inv-all" class="px-2.5 py-1 rounded-full text-xs border ${!tripInvOnlyInUse ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">Todos (${allInv.length})</button>
        <button id="inv-use" class="px-2.5 py-1 rounded-full text-xs border ${tripInvOnlyInUse ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">Em uso</button>
      </div>
      <div class="space-y-2 text-xs">
        ${shownInv.length ? shownInv.map(it => `
          <details class="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <summary class="cursor-pointer font-bold text-slate-100">${esc(it.item || it.name)} <span class="text-xs text-slate-400 font-normal">· Qtd. ${it.qty || 1}</span></summary>
            <div class="mt-2 space-y-1 text-xs text-slate-400">
              ${illustrationThumb('item', { name: it.item || it.name, bg: it.background })}
              ${sheetRowsHtml([['Dono atual', it.owner || shipDisplayName()], ['Procedência', it.source || it.background || 'Ninguém anotou como chegou ao navio.'], ['Uso', 'Carga do porão. Só rende em luta o que está no baú do capitão, em Equipamento do Capitão.']])}
            </div>
          </details>
        `).join('') : '<div class="text-slate-400">Inventário vazio — itens entram pelos arcos, compras e recompensas da história.</div>'}
      </div>
    `;
  } else if (tripSubTab === 'equipamento') {
    bodyHtml = renderCaptainGearHtml();
  } else if (tripSubTab === 'lavender') {
    const sysList = Object.values(state.shipSystems);
    bodyHtml = `
      <div class="flex flex-wrap gap-1.5">
        ${['estado','porao','itens','vinculos'].map(s => `<button data-ssub="${s}" class="ssub-btn px-2.5 py-1 rounded-full text-xs border ${tripShipSub === s ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${s === 'estado' ? 'Estado' : s === 'porao' ? 'Porão' : s === 'itens' ? 'Itens do grupo' : 'Vínculos'}</button>`).join('')}
      </div>
      <div class="grid sm:grid-cols-2 gap-2.5 text-xs">
        ${sysList.map(sy => `
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
            ${renderProgressBarHtml(sy.label, sy.val, 100, sy.val >= 70 ? 'bg-emerald-400' : sy.val >= 45 ? 'bg-amber-400' : 'bg-rose-500')}
            <div class="text-xs text-slate-300">${esc(sy.note)}</div>
            <div class="text-xs text-amber-300/90"><strong>Próximo passo:</strong> ${esc(sy.next)}</div>
          </div>
        `).join('')}
      </div>
      ${portDeskHtml()}
      <details id="trip-oficina-fold" class="uvp-fold uvp-play-more" data-no-fold="1"${tripOficinaOpen ? ' open' : ''}>
        <summary><span class="text-sm font-bold text-amber-200">Oficina e consertos a bordo</span></summary>
        ${sheetHtml('trip-oficina', 'Oficina e consertos', workshopDeskHtml())}
      </details>
      <details id="trip-presos-fold" class="uvp-fold uvp-play-more" data-no-fold="1"${tripPresosOpen ? ' open' : ''}>
        <summary><span class="text-sm font-bold text-sky-200">Presos a bordo (${(state.prisonersList || []).length})</span></summary>
        ${sheetHtml('trip-presos', 'Presos a bordo', prisonersDeskHtml())}
      </details>
    `;
  }

  // Na tripulação, as outras partes (resumo, relações, treinos) ficam embaixo da grade, como na proposta.
  const subChipsHtml = partNow.subs.length > 1 ? `<div class="uvp-chips" role="group" aria-label="${esc(partNow.label)}">
        ${partNow.id === 'gente' ? subBtn('fichas', 'Fichas') + subBtn('recap', 'Resumo') + subBtn('relacoes', `Relações (${relEntries.length})`) + subBtn('treinos', `Treinos (${(state.crewTrainings || []).length})`) + subBtn('vida', `Vida a bordo (${(state.crewLifeEvents || []).length})`) : ''}
        ${partNow.id === 'porao' ? subBtn('inventario', `Porão (${allInv.length})`) + subBtn('equipamento', `Baú do capitão (${window.UVP_EQUIPMENT_ENGINE ? window.UVP_EQUIPMENT_ENGINE.listInventory().length : 0})`) : ''}
      </div>` : '';
  el.innerHTML = `
    <div class="space-y-4">
      <div class="card uvp-crew-hero">
        <div class="uvp-crew-hero-art">${illustrationThumb('navio', shipPicture())}</div>
        <div class="uvp-crew-hero-body">
          <h2 class="uvp-crew-hero-title">${esc(crewDisplayName())}</h2>
          <p class="uvp-crew-hero-sub">${esc(shipDisplayName())} · ${(state.crew || []).length + 1} de 12 a bordo</p>
        </div>
      </div>
      ${String((state.meta && state.meta.crewName) || '').trim() ? '' : `
      <details class="uvp-crew-naming">
        <summary class="uvp-btn-line">Dar um nome</summary>
        <div class="uvp-crew-naming-body">
          <label for="crew-name-input" class="uvp-map-note">Como o mar vai chamar o bando</label>
          <input id="crew-name-input" type="text" maxlength="40" class="uvp-input" placeholder="Ex.: Bando da Maré Alta">
          <button type="button" id="btn-crew-name" class="uvp-btn-main">Pôr o nome</button>
        </div>
      </details>`}
      <div class="uvp-segments" role="group" aria-label="Partes do bando">
        ${CREW_PARTS.map(p => `<button type="button" data-tsub="${p.subs[0]}" class="tsub-btn uvp-segment${p === partNow ? ' is-on' : ''}" aria-pressed="${p === partNow}">${p.label}</button>`).join('')}
      </div>
      ${tripSubTab === 'fichas' ? fightPartyHtml('trip-grupo') : subChipsHtml}
      <div class="space-y-3">${bodyHtml}</div>
      ${tripSubTab === 'fichas' && subChipsHtml ? '<h3 class="uvp-map-note">Mais do bando</h3>' + subChipsHtml : ''}
    </div>
  `;

  const bindS = (id, fn) => { const f = el.querySelector(id); if (f) bindSheet(f, fn); };
  bindS('#trip-ficha-fold', (open) => { if (!open && selectedCrewSheetName) { selectedCrewSheetName = null; renderTripulacaoV2(); } });
  bindFightParty(el, 'trip-grupo', renderTripulacaoV2);
  bindS('#trip-roles-fold', (open) => { tripRolesOpen = open; });
  bindS('#trip-vida-log-fold', (open) => { tripVidaLogOpen = open; });
  bindS('#trip-oficina-fold', (open) => { tripOficinaOpen = open; });
  bindS('#trip-presos-fold', (open) => { tripPresosOpen = open; });
  el.querySelectorAll('.tsub-btn').forEach(b => b.addEventListener('click', () => { tripSubTab = b.dataset.tsub; renderTripulacaoV2(); }));
  el.querySelectorAll('[data-vaga]').forEach(b => b.addEventListener('click', () => { crewVacancyPick = crewVacancyPick === b.dataset.vaga ? '' : b.dataset.vaga; renderTripulacaoV2(); const h = document.getElementById('trip-vacancy-hint'); if (h && h.scrollIntoView) h.scrollIntoView({ block: 'nearest' }); }));
  const crewNameBtn = el.querySelector('#btn-crew-name');
  if (crewNameBtn) crewNameBtn.addEventListener('click', () => {
    const v = String((el.querySelector('#crew-name-input') || {}).value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!v) { showToast('Escreva o nome do bando.', 'err'); return; }
    state.meta.crewName = v;
    if (typeof saveState === 'function') saveState();
    showToast('O bando agora se chama ' + v + '.', 'ok');
    updateHeader(); renderTripulacaoV2();
  });
  el.querySelectorAll('[data-shift]').forEach(sel => sel.addEventListener('change', () => {
    const r = window.UVP_CREW_ENGINE.assignShift(sel.dataset.shift, sel.value);
    showToast(r.ok ? r.note : r.msg, r.ok ? 'ok' : 'err');
    renderTripulacaoV2();
  }));
  el.querySelectorAll('[data-end-love]').forEach(b => b.addEventListener('click', () => {
    const r = window.UVP_CREW_ENGINE.act({ act: 'romance', choice: 'fim', memberId: b.dataset.endLove });
    showToast(r.ok ? r.note : r.msg, r.ok ? 'ok' : 'err');
    renderTripulacaoV2();
  }));
  bindCaptainGearHandlers(el);
  wireDesks(el, renderTripulacaoV2);
  el.querySelectorAll('.pick-crew-btn').forEach(b => b.addEventListener('click', () => { selectedCrewSheetName = b.dataset.pickcrew; renderTripulacaoV2(); }));
  const closeS = el.querySelector('#btn-close-sheet'); if (closeS) closeS.onclick = () => { selectedCrewSheetName = null; renderTripulacaoV2(); };
  wireCrewClassForm(el);
  const sEl = el.querySelector('#trip-search-q');
  if (sEl) sEl.addEventListener('input', e => {
    tripSearchQ = e.target.value;
    const grid = el.querySelector('#trip-fichas-grid');
    if (grid) {
      const qL = tripSearchQ.trim().toLowerCase();
      const allM = getAllSheetMembers();
      const pickedNow = selectedCrewSheetName ? allM.find(m => m.name === selectedCrewSheetName) : null;
      const shown = allM.filter(m => !qL || `${m.name} ${m.role} ${m.epithet}`.toLowerCase().includes(qL));
      grid.innerHTML = shown.map(m => crewCardHtml(m, pickedNow)).join('');
      grid.querySelectorAll('.pick-crew-btn').forEach(b => b.addEventListener('click', () => { selectedCrewSheetName = b.dataset.pickcrew; renderTripulacaoV2(); }));
    } else {
      renderTripulacaoV2();
    }
  });
  el.querySelectorAll('.rperson-btn').forEach(b => b.addEventListener('click', () => { tripRelFilterPerson = b.dataset.rperson; renderTripulacaoV2(); }));
  el.querySelectorAll('.vcat-btn').forEach(b => b.addEventListener('click', () => { tripVidaCat = b.dataset.vcat; renderTripulacaoV2(); }));
  const iAll = el.querySelector('#inv-all'); if (iAll) iAll.onclick = () => { tripInvOnlyInUse = false; renderTripulacaoV2(); };
  const iUse = el.querySelector('#inv-use'); if (iUse) iUse.onclick = () => { tripInvOnlyInUse = true; renderTripulacaoV2(); };
  el.querySelectorAll('.ssub-btn').forEach(b => b.addEventListener('click', () => { tripShipSub = b.dataset.ssub; renderTripulacaoV2(); }));
  el.querySelectorAll('.crew-task-btn').forEach(b => b.addEventListener('click', () => applyCrewActivity(b.dataset.crewid, b.dataset.crewtask)));
  el.querySelectorAll('.sheet-voice-btn').forEach(b => b.addEventListener('click', () => {
    const v = VOICE_LIBRARY_PTBR.find(x => x.id === b.dataset.svoice);
    if (v) speakPtBr(`Eu sou ${b.dataset.sname || 'de bordo'}. ${state.appConfig.testPhrase}`, v, 'confiante');
  }));
  const btnApplySheetV = el.querySelector('#btn-sheet-voice-apply');
  if (btnApplySheetV) btnApplySheetV.addEventListener('click', () => {
    const sel = el.querySelector('#sheet-voice-select');
    const owner = btnApplySheetV.dataset.owner;
    if (!sel || !sel.value) return;
    const res = assignVoiceToCharacter(sel.value, owner, 'Ajuste manual na ficha', true);
    showToast(res.msg, res.ok ? 'ok' : 'err');
    renderTripulacaoV2();
  });
  const btnAutoSheetV = el.querySelector('#btn-sheet-voice-auto');
  if (btnAutoSheetV) btnAutoSheetV.addEventListener('click', () => {
    const owner = btnAutoSheetV.dataset.owner;
    const res = autoCastCharacterSheet(owner, true);
    showToast(res.msg, res.ok ? 'ok' : 'err');
    renderTripulacaoV2();
  });
}

function renderProTelemetryAndTimelineCard() {
  const tl = buildVisualTimelineEvents();
  const locksTotal = Object.keys(state.locks || {}).length;
  const locksOn = Object.values(state.locks || {}).filter(Boolean).length;
  const witnessCount = Object.keys(state.eventWitnessMap || {}).length;
  const econShocks = Object.keys(state.islandEconomyModifiers || {}).length;
  const immutCount = Object.keys(state.immutableFacts || {}).length;
  const pctLocks = locksTotal ? Math.round((locksOn / locksTotal) * 100) : 100;
  return `
    <div class="card p-4 space-y-3 border-sky-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-sky-200 uppercase tracking-wide">Engenharia & Telemetria Pro (v${CURRENT_SCHEMA_VERSION})</h3>
          <p class="text-[11px] text-slate-400">IndexedDB, schemaVersion, arquivo frio, atomic rollback, testemunhas, detector de contradição, economia dinâmica, linha do tempo e Cmd+K.</p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button id="btn-pro-quickfinder" class="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-semibold">⌘K Busca Global</button>
          <button id="btn-pro-restore-idb" class="px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200 text-xs">Restaurar IDB</button>
          <button id="btn-pro-cold-archive" class="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs">Arquivar frio</button>
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-center text-xs">
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Schema</div><div class="font-bold text-sky-200">v${state.schemaVersion}</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Travas ON</div><div class="font-bold text-emerald-200">${locksOn}/${locksTotal} (${pctLocks}%)</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Testemunhas</div><div class="font-bold text-amber-200">${witnessCount}</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Imutáveis</div><div class="font-bold text-rose-200">${immutCount}</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Arq. frio</div><div class="font-bold text-violet-200">${state.coldSceneArchive.length}</div></div>
        <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Choques econ.</div><div class="font-bold text-emerald-200">${econShocks}</div></div>
      </div>
      <div class="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-1.5 text-xs">
        <div class="text-[10px] font-bold uppercase text-amber-300">Linha do Tempo Visual (${tl.length} eventos)</div>
        <div class="space-y-1 max-h-36 overflow-y-auto scroll-thin" tabindex="0" role="region" aria-label="Linha do tempo visual">
          ${tl.length ? tl.map(e => `<div class="flex justify-between gap-2 p-1.5 rounded bg-slate-900 border border-slate-800 text-[11px]"><span><strong class="text-sky-200">Cena ${e.scene}</strong> · ${esc(e.title)}</span><span class="text-slate-400 shrink-0">${esc(e.detail)}</span></div>`).join('') : '<div class="text-slate-400 text-[11px]">A linha do tempo preenche conforme cenas, snapshots e consequências acontecem.</div>'}
        </div>
      </div>
    </div>
  `;
}

function renderJogarExperienceOverlay(el) {
  if (!el || !el.insertBefore) return false;
  const old = el.querySelector('#jogar-exp-bar');
  if (old && old.remove) old.remove();

  const recap = typeof getPreviousEpisodeRecap === 'function' ? getPreviousEpisodeRecap() : '';
  const bar = document.createElement('div');
  bar.id = 'jogar-exp-bar';
  bar.className = 'card p-3 space-y-2';
  bar.innerHTML = `
    <div class="flex flex-wrap gap-1.5">
      <button id="jg-go-local" class="px-3 py-1 rounded-lg bg-slate-800 border border-slate-600 text-slate-200 text-xs">Lugares da ilha</button>
      <button id="jg-cine-toggle" class="px-3 py-1 rounded-lg bg-slate-800 border border-slate-600 text-slate-200 text-xs">${cinematicReadingMode ? 'Sair da leitura em tela cheia' : 'Leitura em tela cheia'}</button>
    </div>
    ${recap ? `<p class="text-xs text-slate-300 leading-relaxed"><strong class="text-amber-200">Antes disso:</strong> ${esc(recap)}</p>` : ''}
  `;

  if (el.firstChild) el.insertBefore(bar, el.firstChild);
  else el.appendChild(bar);

  const gl = bar.querySelector('#jg-go-local');
  if (gl) gl.onclick = () => { if (typeof jumpToTab === 'function') jumpToTab('local'); };
  const cn = bar.querySelector('#jg-cine-toggle');
  if (cn) cn.onclick = () => {
    const on = toggleCinematicReadingMode();
    closeSheets();
    if (typeof showToast === 'function') showToast(on ? 'Leitura em tela cheia. Para sair, toque no mesmo botão.' : 'Leitura normal.', 'info');
    renderJogar();
  };
  return true;
}


// ============================================================================
// LEITURA CINEMATOGRÁFICA & MODO IMERSIVO
// ============================================================================
let cinematicReadingMode = false;
function toggleCinematicReadingMode(forceVal) {
  cinematicReadingMode = typeof forceVal === 'boolean' ? forceVal : !cinematicReadingMode;
  if (typeof document !== 'undefined' && document.body && document.body.classList) {
    document.body.classList.toggle('cine-reading-mode', cinematicReadingMode);
  }
  updateCinematicProgressBar();
  return cinematicReadingMode;
}
function updateCinematicProgressBar() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return 0;
  const bar = document.getElementById('cine-progress-bar');
  if (!bar || !bar.style) return 0;
  const docEl = document.documentElement || { scrollHeight: 1, clientHeight: 1 };
  const max = Math.max(1, (docEl.scrollHeight || 1) - (window.innerHeight || docEl.clientHeight || 1));
  const y = Number(window.scrollY || 0);
  const pct = Math.max(0, Math.min(100, Math.round((y / max) * 100)));
  bar.style.width = pct + '%';
  return pct;
}
function getReadinessQuickSummary() {
  const isl = state.currentIsland || (typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS[0] : { name: 'Mar do Leste' });
  const m = typeof enrichIslandMetadata === 'function' ? enrichIslandMetadata(isl) : isl;
  const pend = typeof getPendingLivingWorldSummary === 'function' ? getPendingLivingWorldSummary() : { promisesOpen: 0, prisoners: 0, delayed: 0 };
  return {
    day: state.worldDay || 1,
    scene: state.meta.sceneNumber || 0,
    location: m.name || state.meta.location || 'Mar do Leste',
    weather: state.weather || 'Céu aberto',
    hull: state.meta.hull || 100,
    supplies: state.meta.supplies || 100,
    berries: state.meta.berries || 0,
    prisoners: (state.prisonersList || []).length,
    pending: pend.promisesOpen + pend.delayed
  };
}


// ============================================================================
// MAPA INTERATIVO SVG DO ATLAS (Obsidian & Brass · Neblina de Guerra)
// ============================================================================
let atlasSvgState = { region: null, selectedCode: null, route: 'direta' };

/**
 * Onde cada região fica no desenho (viewBox 340 × 452, em pé, para caber no celular). `pins` é a área das ilhas;
 * `x`/`y` do rótulo ficam no alto da região. A Grande Linha e o Novo Mundo correm da esquerda para a direita, pela
 * posição da ilha no mar.
 */
const ATLAS_MAP_ZONES = Object.freeze({
  'Ilhas do Céu': Object.freeze({ x: 6, y: 6, w: 328, h: 48, pins: Object.freeze([120, 18, 322, 44]), fill: '#7dd3fc', ink: '#bae6fd', label: 'Ilhas do Céu' }),
  'Mar do Norte': Object.freeze({ x: 6, y: 62, w: 154, h: 104, pins: Object.freeze([20, 102, 146, 154]), fill: '#38bdf8', ink: '#bae6fd', label: 'Mar do Norte' }),
  'Mar do Leste': Object.freeze({ x: 180, y: 62, w: 154, h: 104, pins: Object.freeze([194, 102, 320, 154]), fill: '#38bdf8', ink: '#bae6fd', label: 'Mar do Leste' }),
  'Grande Linha': Object.freeze({ x: 6, y: 174, w: 154, h: 124, pins: Object.freeze([20, 226, 148, 250]), fill: '#d4a64a', ink: '#fde68a', label: 'Grande Linha' }),
  'Novo Mundo': Object.freeze({ x: 180, y: 174, w: 154, h: 124, pins: Object.freeze([192, 226, 320, 250]), fill: '#f87171', ink: '#fecaca', label: 'Novo Mundo' }),
  'Portal do Inferno': Object.freeze({ x: 10, y: 260, w: 74, h: 34, pins: Object.freeze([22, 277, 23, 278]), fill: '#c084fc', ink: '#e9d5ff', label: 'Portal' }),
  'Ilha dos Homens-Peixe': Object.freeze({ x: 100, y: 254, w: 140, h: 42, pins: Object.freeze([122, 282, 218, 288]), fill: '#2dd4bf', ink: '#99f6e4', label: 'Homens-Peixe' }),
  'Mar do Oeste': Object.freeze({ x: 6, y: 306, w: 154, h: 94, pins: Object.freeze([20, 346, 146, 390]), fill: '#38bdf8', ink: '#bae6fd', label: 'Mar do Oeste' }),
  'Mar do Sul': Object.freeze({ x: 180, y: 306, w: 154, h: 94, pins: Object.freeze([194, 346, 320, 390]), fill: '#38bdf8', ink: '#bae6fd', label: 'Mar do Sul' }),
  'Inferno': Object.freeze({ x: 6, y: 408, w: 328, h: 40, pins: Object.freeze([120, 418, 322, 438]), fill: '#f43f5e', ink: '#fecdd3', label: 'Inferno' })
});

function _atlasCoordsForIsland(isl) {
  const s = _hashPlaceSeed((isl.code || '') + '|' + (isl.name || ''));
  const region = regionOfPlace(isl);
  const [x0, y0, x1, y1] = ATLAS_MAP_ZONES[region].pins;
  // Na rota da agulha, a posição da ilha no mar é o lugar dela no desenho; nos outros mares, um ponto fixo da ilha.
  const along = NAV_RULES.needleBySea[region] ? Math.min(1, atlasPos(isl) / 400) : (s % 997) / 996;
  return { x: Math.round(x0 + along * (x1 - x0)), y: y0 + ((s >>> 7) % Math.max(1, y1 - y0)) };
}

/** Escolhe uma ilha no mapa: a região dela abre junto. */
function pickOnMap(code) {
  const isl = window.UVP_SLICES.findIsland(code);
  if (!isl) return;
  atlasSvgState.selectedCode = isl.code;
  atlasSvgState.region = regionOfPlace(isl);
}

/** Ilhas do desenho: as que o bando conhece, as que dá para alcançar hoje e a escolhida. */
function getAtlasMapData(seaFilter) {
  const all = typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS : [];
  const cur = state.currentIsland || all[0];
  const revKeys = new Set(Object.keys(state.discoveredPlacesByIsland || {}));
  if (cur && cur.code) revKeys.add(cur.code);
  const inSea = (i) => !seaFilter || seaFilter === 'Todos' || i.sea === seaFilter;
  const total = all.filter(inSea);
  const revealed = total.filter(i => revKeys.has(i.code) || isIslandRevealed(i.code));
  const known = new Set(revealed.map(i => i.code));
  const voyage = window.UVP_VOYAGE_ENGINE.getState();
  const reach = voyage && voyage.active ? [] : window.UVP_VOYAGE_ENGINE.suggestDestinations();
  const extra = new Set(reach.map(d => d.code).concat(atlasSvgState.selectedCode || []).filter(c => !known.has(c)));
  const withCoords = (i) => ({ ...i, coords: _atlasCoordsForIsland(i) });
  return {
    revealed: revealed.map(withCoords),
    reachable: total.filter(i => extra.has(i.code)).map(withCoords),
    destinations: reach,
    totalInSea: total.length,
    hiddenCount: Math.max(0, total.length - revealed.length),
    currentCode: cur ? cur.code : null
  };
}

/** Ficha da região tocada: regra do lugar, faixa de rank, tempo de hoje e o que falta ao bando. */
function atlasRegionCardHtml(region) {
  const r = window.UVP_VOYAGE_ENGINE.seaReport(region);
  if (!r) return '';
  return `
    <div id="map-region" data-region="${esc(region)}" class="uvp-map-drawer uvp-map-region">
      <div class="flex flex-wrap items-baseline justify-between gap-x-2">
        <h4 class="font-bold text-amber-200">${esc(region)}${r.here ? ' <span class="text-[11px] font-normal text-emerald-300">o bando está aqui</span>' : ''}</h4>
        <span class="uvp-map-note">Rank ${esc(r.min)} a ${esc(r.max)} · ${r.islands.toLocaleString('pt-BR')} ${r.islands === 1 ? 'ilha' : 'ilhas'}</span>
      </div>
      <p class="text-slate-300">${esc(r.rule)}</p>
      <p class="${r.weather.bad ? 'text-rose-300' : 'text-slate-300'}"><strong>Hoje:</strong> ${esc(r.weather.label)}${r.weather.effects.length ? ', ' + esc(r.weather.effects.join(' e ')) : ''}.</p>
      ${r.needs.length ? `<ul class="flex flex-wrap gap-1.5">${needChips(r.needs)}</ul>` : ''}
    </div>`;
}

/** Atalhos perigosos e o que o porão aguenta até a ilha: escolhidos antes de zarpar (UVP_VOYAGE_ENGINE.routesFor). */
function seaRisksHtml(isl, chosen) {
  const list = window.UVP_VOYAGE_ENGINE.routesFor(isl.code);
  const days = (n) => n + (n === 1 ? ' dia' : ' dias');
  const short = !chosen.lasts ? '' : [['água', chosen.lasts.water], ['comida', chosen.lasts.food]].filter(([, n]) => n < chosen.days).map(([what, n]) => `${what} para ${days(n)}`).join(' e ');
  const row = ({ id, label, hint, plan }) => {
    const on = chosen.route === id;
    return `<button type="button" data-route="${on ? 'direta' : id}" aria-pressed="${on}" class="w-full text-left px-3 py-2 rounded border ${on ? 'bg-amber-500/20 border-amber-400 text-amber-100' : 'bg-slate-950 border-slate-700 text-slate-300'}">
          <span class="block font-semibold">${esc(label)}</span>
          <span class="block text-[11px]">${days(plan.days)} · perigo ${esc(plan.danger.toLowerCase())}${plan.owner ? ' · ' + esc(plan.owner) : ''}. ${esc(hint)}</span>
        </button>`;
  };
  return `${list.length ? `<div id="map-shortcuts" class="space-y-1.5"><p class="text-slate-400">Atalhos perigosos</p>${list.map(row).join('')}</div>` : ''}${short ? `<p id="map-provisions" class="text-rose-200">A viagem leva ${days(chosen.days)}, e a bordo tem ${short}.</p>` : ''}`;
}

/** Rota até a ilha escolhida: direta ou contorno, dias, perigo, tempo no caminho e o que impede. */
function atlasRouteHtml(isl) {
  const E = window.UVP_VOYAGE_ENGINE;
  const straight = E.planVoyage(null, isl.code);
  if (!straight.ok) return `<p class="text-slate-400">${esc(straight.msg)}</p>`;
  if (straight.block) {
    const stop = E.nextStopToward(isl.code);
    const sold = E.navShop().some(it => it.name === straight.block.need || it.code === isl.code || (straight.block.need === 'revestimento' && it.kind === 'revestimento'));
    return `
      <p id="map-block" data-block="${esc(straight.block.code)}" class="text-rose-200">${esc(straight.block.msg)}</p>
      <div class="flex flex-wrap gap-1.5">
        ${stop && !stop.final ? `<button type="button" data-next-stop="${esc(stop.code)}" class="${DESK_BTN} bg-amber-500/20 border-amber-400/50 text-amber-200">Próxima parada: ${esc(stop.name)}</button>` : ''}
        ${sold ? `<button type="button" data-go-local class="${DESK_BTN} bg-sky-500/20 border-sky-400/50 text-sky-200">Este porto vende. Ver no Local</button>` : ''}
      </div>`;
  }
  const around = hasOwnShip(state) ? E.planVoyage(null, isl.code, { route: 'contorno' }) : null;
  const chosen = around && around.ok && atlasSvgState.route === 'contorno' ? around : E.planVoyage(null, isl.code, { route: atlasSvgState.route });
  const option = (p, id, label) => {
    const on = chosen.route === p.route;
    return `<button type="button" data-route="${id}" aria-pressed="${on}" class="text-left px-3 py-2 rounded border ${on ? 'bg-amber-500/20 border-amber-400 text-amber-100' : 'bg-slate-950 border-slate-700 text-slate-300'}">
          <span class="block font-semibold">${label}</span>
          <span class="block text-[11px] tabular-nums">${p.days} ${p.days === 1 ? 'dia' : 'dias'} · perigo ${esc(p.danger.toLowerCase())}</span>
        </button>`;
  };
  const seen = chosen.outlook.seen;
  return `
      <div class="grid grid-cols-2 gap-2">${option(straight, 'direta', hasOwnShip(state) ? 'Rota direta' : 'De passagem')}${around && around.ok ? option(around, 'contorno', 'Contornar o mau tempo') : ''}</div>
      <p class="text-slate-300"><strong class="text-slate-400">No caminho:</strong> ${seen.map(d => `<span class="tabular-nums">dia ${d.day}</span> <span class="${d.bad || d.slow ? 'text-rose-300' : ''}">${esc(d.label)}</span>`).join(', ')}${chosen.outlook.lateDays ? `. Deve atrasar ${chosen.outlook.lateDays} ${chosen.outlook.lateDays === 1 ? 'dia' : 'dias'}` : ''}.</p>
      ${seaRisksHtml(isl, chosen)}
      ${hasOwnShip(state)
    ? `<button type="button" id="map-sail" class="uvp-btn-main uvp-btn-cta w-full">Zarpar para ${esc(isl.name)}</button>`
    : '<p class="text-slate-400">Sem navio, a passagem se compra no cais, na Aventura.</p>'}`;
}

let mapIslandOpen = false, mapZonesOpen = false;
function renderAtlasInteractiveSvgMap(container) {
  if (!container || !container.insertBefore) return false;
  const old = container.querySelector('#atlas-svg-map-card');
  if (old && old.remove) old.remove();

  const E = window.UVP_VOYAGE_ENGINE;
  const data = getAtlasMapData('Todos');
  const pins = data.reachable.concat(data.revealed);
  const here = pins.find(i => i.code === data.currentCode) || null;
  const selected = pins.find(i => i.code === atlasSvgState.selectedCode) || here;
  const selMeta = selected ? enrichIslandMetadata(selected) : null;
  const discInfo = selMeta ? islandPlacesView(selMeta) : null;
  const region = atlasSvgState.region || (selected ? regionOfPlace(selected) : 'Mar do Leste');
  const voyage = E.getState();
  const active = voyage && voyage.active;
  const target = active ? pins.find(i => i.code === active.toCode) || null : selected;

  const at = (p) => `${p.coords.x} ${p.coords.y}`;
  const byCode = new Map(pins.map(p => [p.code, p]));
  const walked = (state.visitedIslands || []).map(v => byCode.get(String((v && (v.code || v)) || ''))).filter(Boolean);
  const walkedPath = walked.length > 1 ? 'M ' + walked.map(at).join(' L ') : '';
  let planPath = '';
  if (here && target && here.code !== target.code) {
    const bend = (active ? active.route : atlasSvgState.route) === 'contorno' ? 34 : 0;
    planPath = `M ${at(here)} Q ${Math.round((here.coords.x + target.coords.x) / 2)} ${Math.round((here.coords.y + target.coords.y) / 2) - bend} ${at(target)}`;
  }

  // A escolhida e a ilha do bando por último: o nome delas fica por cima dos outros pontos.
  const weight = (p) => (p.code === data.currentCode ? 2 : 0) + (selected && p.code === selected.code ? 1 : 0);

  // Carta do mar (cara nova, 31/12): o mar do bando ocupa a tela, os mares viram botões embaixo e a ilha escolhida abre numa gaveta.
  const zone = ATLAS_MAP_ZONES[region] || ATLAS_MAP_ZONES['Mar do Leste'];
  const vw = zone.w + 8;
  const vh = Math.max(zone.h + 8, Math.round(vw / 1.6));
  const vx = zone.x - 4;
  const vy = Math.round(zone.y + zone.h / 2 - vh / 2);
  const u = vw / 340; // um ponto do desenho, na escala da tela
  const inZone = (p) => regionOfPlace(p) === region;
  const zonePins = pins.filter(inZone);
  const seaR = E.seaReport(region) || { islands: 0, weather: { label: '' } };
  const knownHere = data.revealed.filter(inZone).length;
  const isle = (p) => {
    const r = (p.code === data.currentCode ? 9 : data.revealed.includes(p) ? 7 : 0) * u;
    if (!r) return '';
    const { x, y } = p.coords;
    return `<g aria-hidden="true"><ellipse cx="${x}" cy="${y}" rx="${(r * 2.2).toFixed(2)}" ry="${(r * 1.5).toFixed(2)}" fill="#F2D79B"/><ellipse cx="${(x - r * 0.2).toFixed(2)}" cy="${(y - r * 0.15).toFixed(2)}" rx="${(r * 1.4).toFixed(2)}" ry="${(r * 0.95).toFixed(2)}" fill="#5FB36B"/></g>`;
  };
  const chartLabels = [];
  const chartPin = (p) => {
    const isCur = p.code === data.currentCode;
    const isSel = Boolean(selected) && p.code === selected.code;
    const known = data.revealed.includes(p);
    const r = (isCur ? 9 : isSel ? 10 : 7) * u;
    const name = `${(window.UVP_ATLAS.getMarker(p.code) || {}).icon || ''} ${p.name}`.trim();
    const right = p.coords.x > zone.x + zone.w * 0.6;
    // O nome vai por cima do desenho, em HTML: no SVG a letra encolhe junto com a carta.
    if (isCur || isSel) chartLabels.push({ name, x: (p.coords.x - vx) / vw * 100, y: (p.coords.y - vy) / vh * 100, right });
    const label = '';
    const fill = isCur ? '#FFC23A' : isSel ? '#FFF6E5' : 'none';
    return `<g class="atlas-pin cursor-pointer" data-pcode="${esc(p.code)}" role="button" tabindex="0" aria-label="${esc(p.name)}${isCur ? ', o bando está aqui' : known ? '' : ', dá para ir'}">
          ${isCur ? `<circle cx="${p.coords.x}" cy="${p.coords.y}" r="${(r * 1.8).toFixed(2)}" fill="#FFC23A" opacity="0.35"/>` : ''}
          <circle cx="${p.coords.x}" cy="${p.coords.y}" r="${r.toFixed(2)}" fill="${fill}" stroke="${isCur || isSel ? '#08223A' : '#FFF6E5'}" stroke-width="${(3 * u).toFixed(2)}"/>
          ${label}
          <circle cx="${p.coords.x}" cy="${p.coords.y}" r="${(22 * u).toFixed(2)}" fill="transparent"/>
        </g>`;
  };
  const waves = [0.2, 0.45, 0.7].map((f, i) => {
    const x = vx + vw * (i === 1 ? 0.55 : 0.08 + i * 0.3); const y = vy + vh * f; const w = 20 * u;
    return `<path d="M ${x.toFixed(1)} ${y.toFixed(1)} q ${(w / 2).toFixed(1)} ${(-5 * u).toFixed(1)} ${w.toFixed(1)} 0 t ${w.toFixed(1)} 0" stroke="#3FA3D6" stroke-width="${(2 * u).toFixed(2)}" fill="none"/>`;
  }).join('');
  const grid = [1, 2, 3].map(k => `<path d="M ${vx} ${(vy + vh * k / 4).toFixed(1)} H ${vx + vw} M ${(vx + vw * k / 4).toFixed(1)} ${vy} V ${vy + vh}" stroke="#1A6E9E" stroke-width="${u.toFixed(2)}"/>`).join('');
  const seaChip = (id) => {
    const on = id === region;
    const w = E.seaReport(id);
    return `<button type="button" data-mregion="${esc(id)}" aria-pressed="${on}" class="uvp-sea-chip${on ? ' is-on' : ''}" aria-label="${esc(id)}. Hoje: ${esc(w ? w.weather.label : '')}">${esc(ATLAS_MAP_ZONES[id].label)}</button>`;
  };

  const card = document.createElement('div');
  card.id = 'atlas-svg-map-card';
  card.className = 'card uvp-map mb-3';
  card.dataset.noFold = '1';
  card.innerHTML = `
    <h2 class="sr-only">Mapa</h2>
    <div class="uvp-map-head">
      <h3 class="uvp-map-title">${esc(region)}</h3>
      <p class="uvp-map-sub">${esc(seaR.weather.label || '')}${seaR.weather.label ? ' · ' : ''}<strong class="tabular-nums">${knownHere.toLocaleString('pt-BR')}</strong> de <span class="tabular-nums">${Number(seaR.islands || 0).toLocaleString('pt-BR')}</span> ${seaR.islands === 1 ? 'ilha conhecida' : 'ilhas conhecidas'}</p>
    </div>
    <div class="uvp-map-chart">
      <svg viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="xMidYMid meet" class="w-full h-auto block" role="group" aria-label="Carta de ${esc(region)} com a ilha do bando e as ilhas ao alcance">
        <rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#0F5D8C"/>
        ${grid}${waves}
        ${zonePins.map(isle).join('')}
        ${walkedPath ? `<path d="${walkedPath}" fill="none" stroke="#FFC23A" stroke-width="${(2 * u).toFixed(2)}" stroke-dasharray="${(4 * u).toFixed(2)} ${(5 * u).toFixed(2)}" stroke-opacity="0.6"/>` : ''}
        ${planPath ? `<path id="map-plan" d="${planPath}" fill="none" stroke="#FFF6E5" stroke-width="${(3 * u).toFixed(2)}" stroke-linecap="round" stroke-dasharray="${(2 * u).toFixed(2)} ${(9 * u).toFixed(2)}"/>` : ''}
        ${zonePins.slice().sort((a, b) => weight(a) - weight(b)).map(chartPin).join('')}
      </svg>
      ${chartLabels.map(l => `<span class="uvp-map-label${l.right ? ' is-right' : ''}" style="left:${l.x.toFixed(2)}%;top:${l.y.toFixed(2)}%">${esc(l.name)}</span>`).join('')}
      <p class="uvp-map-fog">${Math.max(0, Number(seaR.islands || 0) - knownHere).toLocaleString('pt-BR')} ilhas deste mar ainda na neblina</p>
    </div>
    <div class="uvp-map-seas" role="group" aria-label="Mares">
      ${['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul', 'Grande Linha', 'Ilha dos Homens-Peixe', 'Novo Mundo', 'Ilhas do Céu', 'Portal do Inferno', 'Inferno'].map(seaChip).join('')}
    </div>
    ${active ? `
      <div class="uvp-map-drawer">
        <p class="uvp-map-note">No mar, de ${esc(active.fromName || '')} para ${esc(active.toName || '')}. ${Math.ceil(active.daysRemaining) === 1 ? 'Falta 1 dia' : 'Faltam ' + Math.ceil(active.daysRemaining) + ' dias'}.</p>
        <button type="button" id="map-sea-day" class="uvp-btn-main w-full">Navegar mais um dia</button>
      </div>` : ''}
    ${selMeta ? (() => {
      const selHrz = window.UVP_LIVING_WORLD && typeof window.UVP_LIVING_WORLD.highRiskZone === 'function' ? window.UVP_LIVING_WORLD.highRiskZone(selMeta.code) : null;
      const selCont = selHrz && selHrz.containment ? selHrz.containment : null;
      return `
      <div class="uvp-map-drawer uvp-map-dock">
        <div class="uvp-map-dock-head">
          <div class="min-w-0">
            <h4 class="uvp-map-isle">${esc(selMeta.name)}</h4>
            <p class="uvp-map-sub">Rank ${esc(selMeta.tier || 'E')} · ${esc(selMeta.authority || 'conselho local')}${selHrz ? ` · ${esc(selHrz.specialZone)} (${selCont ? selCont.level + '/100 ' + selCont.status : ''})` : ''}</p>
          </div>
          ${here && selected.code === here.code ? '<button type="button" data-go-local class="uvp-btn-line shrink-0">Ver a ilha</button>' : ''}
        </div>
        ${active || (here && selected.code === here.code) ? '' : atlasRouteHtml(selected)}
        <details id="map-island-fold" class="uvp-fold uvp-map-sheet" data-no-fold="1"${mapIslandOpen ? ' open' : ''}>
          <summary id="map-island-btn"><span>Detalhes e marcas de ${esc(selMeta.name)}</span></summary>
          ${sheetHtml('map-island', selMeta.name, `
            <div id="map-island" class="space-y-3 text-sm">
              <p class="uvp-map-sub">Ilha rank ${esc(selMeta.tier || 'E')} · ${esc(selMeta.authority || 'conselho local')} manda no porto</p>
              <p class="uvp-map-note">${esc(selMeta.sea)}${selMeta.sub ? ', ' + esc(selMeta.sub) : ''} · ${esc(selMeta.people || selMeta.culture || 'Cultura própria')}${discInfo && selMeta.visited ? ` · lugares visitados: ${discInfo.visitedPlaces.length} de ${discInfo.all.length}` : ''}</p>
              ${selHrz ? `<div class="p-2.5 rounded-lg bg-violet-950/35 border border-violet-500/40 text-xs space-y-1"><strong class="text-violet-200">${esc(selHrz.specialZone)} · Rank ${esc(selHrz.minRank)}–${esc(selHrz.maxRank)}</strong><p class="text-slate-300">Origem: ${esc(selHrz.originZone)} · Contenção: ${selCont ? selCont.level + '/100 (' + esc(selCont.status) + ')' : '—'} · Bestiário: ${selHrz.nativeBestiaryCount || 0}</p></div>` : ''}
              <div class="uvp-map-marks" role="group" aria-label="Marcar ${esc(selMeta.name)}">
                ${Object.entries(window.UVP_ATLAS.markers).map(([id, mk]) => {
                  const on = (window.UVP_ATLAS.getMarker(selMeta.code) || {}).id === id;
                  return `<button type="button" data-mapmark="${id}" aria-pressed="${on}" class="uvp-sea-chip${on ? ' is-on' : ''}">${mk.icon} ${esc(mk.label)}</button>`;
                }).join('')}
              </div>
              ${here && selected.code === here.code ? '<button type="button" data-go-local class="uvp-btn-line w-full">Ver a ilha</button>' : ''}
            </div>
          `)}
        </details>
      </div>`;
    })() : ''}
    ${atlasRegionCardHtml(region)}
    ${(() => {
      const allHrz = window.UVP_LIVING_WORLD && typeof window.UVP_LIVING_WORLD.highRiskZones === 'function' ? window.UVP_LIVING_WORLD.highRiskZones() : [];
      if (!allHrz.length) return '';
      const vzList = allHrz.filter(z => z.kind === 'portal_vazio');
      const znpList = allHrz.filter(z => z.kind === 'zona_perigosa');
      const hotList = allHrz.filter(z => z.containment && (z.containment.status === 'brecha' || z.containment.status === 'colapso'));
      return `
      <details id="map-zones-fold" class="uvp-fold uvp-map-sheet" data-no-fold="1"${mapZonesOpen ? ' open' : ''}>
        <summary id="map-zones-btn"><span>Fendas e Zonas de Alto Risco (${allHrz.length})${hotList.length ? ` · ${hotList.length} em brecha` : ''}</span></summary>
        ${sheetHtml('map-zones', 'Fendas e Zonas de Alto Risco', `
          <div id="map-high-risk-zones" class="space-y-2.5 text-xs">
            <p class="text-slate-300">${vzList.length} Portal do Vazio · ${znpList.length} Zonas Perigosas · ${allHrz.length - vzList.length - znpList.length} Fenda Rubra.</p>
            <div class="space-y-1">
              <strong class="text-violet-200 uppercase text-[11px]">Portal do Vazio (${vzList.length})</strong>
              ${vzList.map(z => `<div class="p-2 rounded bg-slate-950/80 border border-violet-500/35 flex items-center justify-between gap-2"><span class="min-w-0 truncate"><strong>${esc(z.name)}</strong> · ${esc(z.sea)} (${esc(z.originZone)})</span><span class="shrink-0 tabular-nums text-violet-200">${z.containment ? z.containment.level + '/100 · ' + esc(z.containment.status) : ''}</span></div>`).join('')}
            </div>
            ${hotList.length ? `
            <div class="space-y-1">
              <strong class="text-rose-200 uppercase text-[11px]">Em brecha ou colapso agora (${hotList.length})</strong>
              ${hotList.slice(0, 8).map(z => `<div class="p-2 rounded bg-slate-950/80 border border-rose-500/35 flex items-center justify-between gap-2"><span class="min-w-0 truncate"><strong>${esc(z.name)}</strong> · ${esc(z.specialZone)} (${esc(z.sea)})</span><span class="shrink-0 tabular-nums text-rose-200">${z.containment.level}/100</span></div>`).join('')}
            </div>` : ''}
          </div>
        `)}
      </details>`;
    })()}
    ${!active && data.destinations.length ? `
      <label class="uvp-map-dest">Para onde ir
        <select id="map-dest" class="uvp-input">
          <option value="">Escolha uma ilha ao alcance (${data.destinations.length})</option>
          ${data.destinations.map(d => `<option value="${esc(d.code)}" ${selected && d.code === selected.code ? 'selected' : ''}>${esc(d.name)} · ${esc(d.region)} (${d.days} ${d.days === 1 ? 'dia' : 'dias'})</option>`).join('')}
        </select>
      </label>` : ''}
  `;

  if (container.firstChild) container.insertBefore(card, container.firstChild);
  else container.appendChild(card);

  const islandFold = card.querySelector('#map-island-fold');
  if (islandFold) bindSheet(islandFold, (open) => { mapIslandOpen = open; });
  const zonesFold = card.querySelector('#map-zones-fold');
  if (zonesFold) bindSheet(zonesFold, (open) => { mapZonesOpen = open; });

  // Redesenha só o mapa e devolve o foco a quem foi tocado.
  const again = (focus) => {
    renderAtlasInteractiveSvgMap(container);
    const node = focus ? container.querySelector('#atlas-svg-map-card ' + focus) : null;
    if (node) node.focus({ preventScroll: true });
  };
  // Desenho de SVG não tem botão de verdade: o teclado e o leitor de tela entram por Enter e espaço.
  const press = (node, run) => {
    node.addEventListener('click', run);
    node.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } });
  };
  card.querySelectorAll('[data-mregion]').forEach(g => press(g, () => { atlasSvgState.region = g.dataset.mregion; again('[data-mregion="' + g.dataset.mregion + '"]'); }));
  card.querySelectorAll('.atlas-pin').forEach(pin => press(pin, () => { pickOnMap(pin.dataset.pcode); again('[data-pcode="' + pin.dataset.pcode + '"]'); }));
  card.querySelectorAll('[data-route]').forEach(b => b.addEventListener('click', () => { atlasSvgState.route = b.dataset.route; again('[data-route="' + b.dataset.route + '"]'); }));
  card.querySelectorAll('[data-next-stop]').forEach(b => b.addEventListener('click', () => { pickOnMap(b.dataset.nextStop); again('[data-pcode="' + b.dataset.nextStop + '"]'); }));
  card.querySelectorAll('[data-go-local]').forEach(b => b.addEventListener('click', () => jumpToTab('local')));
  card.querySelectorAll('[data-mapmark]').forEach(b => b.addEventListener('click', () => {
    const cur = window.UVP_ATLAS.getMarker(selMeta.code);
    window.UVP_ATLAS.setMarker(selMeta.code, cur && cur.id === b.dataset.mapmark ? null : b.dataset.mapmark);
    renderMundo();
  }));
  const dest = card.querySelector('#map-dest');
  if (dest) dest.onchange = () => { if (dest.value) { pickOnMap(dest.value); again('#map-dest'); } };
  const refresh = () => { updateHeader(); renderMundo(); renderJogar(); };
  const sail = card.querySelector('#map-sail');
  if (sail) sail.onclick = () => {
    sailByScene(selected.code, atlasSvgState.route);
  };
  const seaDay = card.querySelector('#map-sea-day');
  if (seaDay) seaDay.onclick = () => {
    if (!seaDayByScene()) return;
    if (!E.getState().active) { atlasSvgState.region = null; atlasSvgState.selectedCode = null; }
    refresh();
  };
  if (typeof window !== 'undefined' && window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.decorateAtlasConflictHalos === 'function') {
    window.UVP_MEGA_UPGRADE.decorateAtlasConflictHalos(container);
  }
  return true;
}

/** Partes das abas longas que o jogador abriu; valem até fechar o jogo. A chave é a aba e o título da parte. */
const _openFolds = new Set();
/** Abas longas demais para o celular: cada parte vira um bloco que abre com um toque, e só estas já vêm abertas. */
const FOLDED_TABS = Object.freeze({ mundo: 2, local: 0, banco: 1, dossie: 1, mecanicas: 1, poderes: 1, mesa: 1 });

/**
 * Fecha as partes de uma aba longa, deixando o título à vista. Mexe só na tela, sem redesenhar o conteúdo.
 * @param {string} tab
 */
function foldTab(tab) {
  const root = document.getElementById('tab-' + tab);
  if (!root || !root.querySelectorAll || !(tab in FOLDED_TABS)) return;
  const cards = [...root.querySelectorAll('.card, .uvp-hub-card')].filter(c => !(c.parentElement && c.parentElement.closest('.card, .uvp-hub-card, .uvp-fold')));
  // Mudar a parte de lugar tira o foco de quem estava digitando ou escolhendo nela: guarda e devolve.
  const restore = rememberFocus(document.activeElement);
  let order = 0;
  cards.forEach(card => {
    const title = card.querySelector('h1, h2, h3');
    if (!title || card.tagName === 'DETAILS' || title.closest('details') || card.dataset.noFold) return;
    const key = tab + '|' + title.textContent.replace(/[\d.,/()%]+/g, '').trim();
    const fold = document.createElement('details');
    fold.className = 'uvp-fold';
    fold.open = _openFolds.has(key) || (!card.classList.contains('gm-only') && order++ < FOLDED_TABS[tab] && !_openFolds.has('!' + key));
    const summary = document.createElement('summary');
    summary.appendChild(title);
    const body = document.createElement('div');
    body.className = 'space-y-3 pt-2';
    body.append(...card.childNodes);
    fold.append(summary, body);
    card.appendChild(fold);
    fold.addEventListener('toggle', () => {
      _openFolds.delete(fold.open ? '!' + key : key);
      _openFolds.add(fold.open ? key : '!' + key);
    });
  });
  if (tab === 'mundo') groupWorldTab(root);
  restore();
}

/**
 * Ficha do capitão no alto da aba Capitão (redesign de 30/12): quem ele é e o que o poder dele já faz.
 * Lê a mesma ficha da tripulação (captainSheetSkills); não muda nada no jogo.
 */
let capMovesOpen = false, capTalentsOpen = false, capCultureOpen = false;
function captainCultureMechanicsHtml() {
  const PE = window.UVP_POWER_ENGINE;
  if (!PE || typeof PE.getCultureState !== 'function') return '<p class="text-xs text-slate-400">Mecânicas de cultura indisponíveis.</p>';
  const cs = PE.getCultureState();
  const sheet = PE.getPowerSheet ? PE.getPowerSheet() : null;
  const weatherNow = String((state && state.meta && state.meta.weather) || 'Tempo aberto');
  const isRaining = /chuva|tempestade|garoa|temporal|borrasca/i.test(weatherNow);
  const evalNow = typeof PE.evaluateCultureMechanics === 'function'
    ? PE.evaluateCultureMechanics({ attackerSystem: (sheet && sheet.affinityId) || 'haki', raining: isRaining }, cs)
    : null;
  const dials = (cs && cs.haki && cs.haki.dials) || {};
  const dialImpact = Number(dials.impacto || 0);
  const seeds = Number((cs && cs.ki && cs.ki.greenSeeds) || 0);
  const vowBroken = Boolean(cs && cs.nen && cs.nen.vowBroken);
  const bankaiBroken = Boolean(cs && cs.reiatsu && cs.reiatsu.bankaiBroken);
  const darkinLevel = Number((cs && cs.darkin && cs.darkin.corruption) || 0);
  const darkinState = String((cs && cs.darkin && cs.darkin.state) || 'controlada');
  return `<div id="capitao-cultura" class="space-y-2.5 text-xs">
    <p class="text-slate-300">Clima atual: <strong>${esc(weatherNow)}</strong>${isRaining ? ' (chuva ativa: Alquimia de chama sofre penalidade).' : '.'}</p>
    <div class="grid sm:grid-cols-2 gap-2">
      <div class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
        <div class="font-semibold text-amber-200">Voto de Aura</div>
        <div class="text-slate-300">${vowBroken ? 'Voto quebrado (trava técnica ativa)' : 'Voto intacto'}</div>
        ${vowBroken ? '' : `<button type="button" data-cult-act="nen_vow" class="${DESK_BTN} bg-rose-500/20 border-rose-400/40 text-rose-200">Quebrar voto em aperto</button>`}
      </div>
      <div class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
        <div class="font-semibold text-emerald-200">Semente Verde (${seeds})</div>
        <div class="text-slate-300">Estoque finito para recuperar o fôlego.</div>
        <button type="button" data-cult-act="green_seed" ${seeds > 0 ? '' : 'disabled'} class="${DESK_BTN} bg-emerald-500/20 border-emerald-400/40 text-emerald-200">Usar Semente Verde</button>
      </div>
      <div class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
        <div class="font-semibold text-sky-200">Dial de Impacto (${dialImpact} carga${dialImpact === 1 ? '' : 's'})</div>
        <div class="text-slate-300">Devolve impacto pesado com recuo no pulso.</div>
        <button type="button" data-cult-act="dial" ${dialImpact > 0 ? '' : 'disabled'} class="${DESK_BTN} bg-sky-500/20 border-sky-400/40 text-sky-200">Disparar Dial</button>
      </div>
      <div class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
        <div class="font-semibold text-violet-200">Lâmina Espiritual &amp; Darkin</div>
        <div class="text-slate-300">Bankai: ${bankaiBroken ? 'partida (desgaste permanente)' : 'íntegra'} · Darkin: ${darkinLevel}/100 (${esc(darkinState)})</div>
        <div class="flex flex-wrap gap-1.5">
          ${bankaiBroken ? '' : `<button type="button" data-cult-act="bankai_break" class="${DESK_BTN} bg-amber-500/20 border-amber-400/40 text-amber-200">Registrar Bankai partida</button>`}
          <button type="button" data-cult-act="darkin_push" class="${DESK_BTN} bg-violet-500/20 border-violet-400/40 text-violet-200">Forçar arma Darkin</button>
        </div>
      </div>
    </div>
    ${evalNow && evalNow.reasons && evalNow.reasons.length ? `<div class="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300">${evalNow.reasons.map(r => `<div>• ${esc(r)}</div>`).join('')}</div>` : ''}
  </div>`;
}
function showCaptainCard() {
  const root = document.getElementById('tab-poderes');
  if (!root) return;
  if (!state.started) return window.UVP_POWER_REGISTRY.renderHub(root);
  const cc = state.captainCanon || {};
  const name = state.meta.captainName || cc.name || 'Capitão';
  const skills = captainSheetSkills();
  const facts = [cc.crewClass, cc.age ? cc.age + ' anos' : '', state.meta.totalBounty > 0 ? 'Cartaz ' + fmtBerries(state.meta.totalBounty) : 'Sem cartaz'].filter(Boolean);
  const card = document.createElement('div');
  card.className = 'card uvp-captain';
  card.dataset.noFold = '1';
  card.innerHTML = `
    <div class="uvp-captain-head">
      <span class="uvp-captain-badge" aria-hidden="true">${esc(String(name).trim().charAt(0).toUpperCase())}</span>
      <div class="min-w-0">
        <h2 class="uvp-page-title">${esc(name)}</h2>
        <p class="uvp-page-sub">${esc(facts.join(' · '))}</p>
      </div>
    </div>
    ${skills.length ? `<div class="uvp-captain-powers">${skills.map(sk => `
      <div class="uvp-captain-power">
        <div class="uvp-captain-power-name">${esc(sk.name)}</div>
        <div class="uvp-captain-power-stage">${esc(sk.kind)} · ${esc(sk.status)}</div>
        <div class="uvp-captain-power-next">${esc(sk.toEvolve)}</div>
      </div>`).join('')}</div>` : ''}`;
  const injuries = state.injuries || [];
  const injuriesCard = document.createElement('div');
  injuriesCard.id = 'capitao-ferimentos';
  injuriesCard.className = 'card p-4 space-y-2 text-xs';
  injuriesCard.dataset.noFold = '1';
  injuriesCard.innerHTML = `
    <h3 class="font-bold uppercase tracking-wider text-rose-300">Ferimentos (${injuries.length})</h3>
    ${injuries.length ? injuries.map(inj => `<div class="p-2 rounded bg-slate-900 border border-rose-500/35"><strong>${esc(inj.target || inj.who || 'Capitão')}:</strong> ${esc(inj.label || inj.name || inj.type || 'Ferimento')}${inj.part && inj.part !== 'corpo' ? ` <span class="text-slate-400">· ${esc(inj.part)}</span>` : ''} <span class="text-amber-300">(${inj.permanent ? 'permanente' : esc(String(inj.daysRemaining != null ? inj.daysRemaining : (inj.recovery || '?'))) + ' dia(s)'})</span></div>`).join('') : '<div class="text-slate-400">Nenhum ferimento grave ativo no momento. Cicatrizes e lesões exigem tempo, remédio e berries em ilha segura.</div>'}`;
  const makeSheet = (id, title, label, body, isOpen, onToggle) => {
    const f = document.createElement('details');
    f.id = id + '-fold';
    f.className = 'uvp-fold uvp-play-more';
    f.dataset.noFold = '1';
    f.open = isOpen;
    f.innerHTML = `<summary id="${id}-btn"><span class="text-sm font-bold">${esc(label)}</span></summary>${sheetHtml(id, title, body)}`;
    bindSheet(f, onToggle);
    return f;
  };
  const moves = makeSheet('capitao-golpes', 'Golpes do capitão', 'Golpes', moveBookHtml(window.UVP_COMBAT_RESOLVER.moveBook(), 'capitao-golpes', 'Golpes'), capMovesOpen, o => { capMovesOpen = o; });
  const tLeft = window.UVP_COMBAT_RESOLVER.talentView().left;
  const talents = makeSheet('capitao-talentos', 'Árvore de talentos', `Árvore de talentos${tLeft ? ` (${tLeft} livre${tLeft === 1 ? '' : 's'})` : ''}`, captainTalentsHtml(), capTalentsOpen, o => { capTalentsOpen = o; });
  talents.querySelectorAll('[data-talent]').forEach(b => b.addEventListener('click', () => {
    const r = window.UVP_COMBAT_RESOLVER.learnTalent(b.dataset.talent);
    if (typeof showToast === 'function') showToast(r.ok ? 'Talento aprendido: ' + r.name + '.' : r.msg, r.ok ? 'ok' : 'err');
    if (r.ok && typeof saveState === 'function') saveState();
    showCaptainCard();
  }));
  const cultureSheet = makeSheet('capitao-cultura', 'Mecânicas de Cultura', 'Mecânicas de Cultura', captainCultureMechanicsHtml(), capCultureOpen, o => { capCultureOpen = o; });
  cultureSheet.querySelectorAll('[data-cult-act]').forEach(b => b.addEventListener('click', () => {
    const act = b.dataset.cultAct;
    const PE = window.UVP_POWER_ENGINE;
    let r = { ok: false, msg: 'Ação indisponível.' };
    if (act === 'green_seed') r = PE.useGreenSeed();
    else if (act === 'dial') r = PE.useDial('impacto');
    else if (act === 'nen_vow') r = PE.breakNenVow('Quebra acionada na ficha do capitão.');
    else if (act === 'bankai_break') r = PE.breakBankai('Desgaste registrado na ficha do capitão.');
    else if (act === 'darkin_push') r = PE.advanceDarkinCorruption(20, 'Pressão Darkin na ficha do capitão.');
    if (typeof showToast === 'function') showToast(r && r.ok ? (r.msg || 'Estado de cultura atualizado.') : ((r && r.msg) || 'Não foi possível executar agora.'), r && r.ok ? 'ok' : 'err');
    if (r && r.ok && typeof saveState === 'function') saveState();
    showCaptainCard();
  }));
  const book = makeSheet('capitao-poderes', 'Todos os poderes do mundo', 'Todos os poderes do mundo', '<div class="uvp-power-book-body"></div>', powerBookOpen, o => { powerBookOpen = o; });
  root.innerHTML = '';
  root.append(card, injuriesCard, moves, talents, cultureSheet, book);
  return window.UVP_POWER_REGISTRY.renderHub(book.querySelector('.uvp-power-book-body'));
}
/** Uma linha de golpe numa ficha: nome, elemento e efeito; o fechado diz o que falta (estágio da fruta ou talento). */
function moveLineHtml(m) {
  const bits = [m.element ? ELEMENT_TABLE[m.element].label : '', m.status || '', m.stat || '', m.kind === 'reforco' ? 'reforço' : m.kind === 'status' ? 'sem dano' : ''].filter(Boolean);
  const lock = !m.locked ? '' : m.talent ? ` · abre com o talento ${esc(m.talent)}` : ` · abre no estágio ${m.stage} da fruta`;
  return `<li class="text-xs leading-snug ${m.locked ? 'text-slate-500' : 'text-slate-200'}"><strong class="${m.locked ? 'text-slate-400' : 'text-slate-100'}">${esc(m.name)}</strong>${m.sub ? ' (' + esc(m.sub) + ')' : ''}${bits.length ? ' · ' + esc(bits.join(', ')) : ''}${lock}</li>`;
}

/**
 * Os golpes de quem luta, fora da luta (ADR 0039), por galho, cada galho num bloco que abre.
 * @param {Array<{id: string, label: string, moves: object[]}>} groups
 */
function moveBookHtml(groups, id, title) {
  if (!groups.length) return '';
  const fold = (g) => `<details class="uvp-fold text-xs"><summary><span class="text-slate-100 font-semibold">${esc(g.label)} (${g.moves.filter(m => !m.locked).length} de ${g.moves.length})</span></summary>
    <ul class="space-y-0.5 pt-1">${g.moves.map(moveLineHtml).join('')}</ul></details>`;
  return `<div id="${id}" class="space-y-1.5 text-xs"><strong class="text-slate-100">${esc(title)}</strong>${groups.map(fold).join('')}</div>`;
}

/**
 * A árvore de talentos do capitão (ADR 0038): os pontos, de onde vieram, e cada galho com o que já aprendeu, o que dá para aprender e o
 * que falta. Aprender é toque e não se desfaz.
 */
function captainTalentsHtml() {
  const t = window.UVP_COMBAT_RESOLVER.talentView();
  const from = [['estágio de poder', t.earned.stage], ['técnica com mestre', t.earned.master], ['lição de chefão', t.earned.lesson], ['vitória difícil', t.earned.bigWin]]
    .filter(x => x[1]).map(x => `${x[1]} de ${x[0]}`).join(', ');
  const node = (n) => `<li class="p-2 rounded-lg bg-slate-950/80 border ${n.got ? 'border-emerald-500/40' : 'border-slate-800'} space-y-1">
      <div class="flex flex-wrap items-center justify-between gap-2"><strong class="${n.got ? 'text-emerald-200' : 'text-slate-100'}">${esc(n.name)}</strong>
        ${n.got ? '<span class="text-emerald-200">Aprendido</span>' : n.why ? `<span class="text-slate-400">${esc(n.why)}</span>` : `<button type="button" data-talent="${esc(n.id)}" class="${DESK_BTN} bg-sky-500/20 border-sky-400/40 text-sky-200">Aprender (${n.cost} ${n.cost > 1 ? 'pontos' : 'ponto'})</button>`}</div>
      <p class="text-slate-300">${n.sub ? esc(n.sub) + ': ' : ''}${esc(n.text)}${n.move ? ' Abre o golpe ' + esc(n.move) + '.' : ''}</p></li>`;
  const branches = t.branches.map(b => `<details class="uvp-fold text-xs"><summary><span class="text-slate-100 font-semibold">${esc(b.label)} (${b.nodes.filter(n => n.got).length} de ${b.nodes.length})</span></summary>
    <ul class="space-y-1.5 pt-1">${b.nodes.map(node).join('')}</ul></details>`).join('');
  return `<div id="capitao-talentos" class="space-y-1.5 text-xs">
    <div class="flex flex-wrap items-center justify-between gap-2"><strong class="text-slate-100">Árvore de talentos</strong><span class="tabular-nums text-amber-200">${t.left} ${t.left === 1 ? 'ponto livre' : 'pontos livres'}</span></div>
    <p class="text-slate-300">${from ? 'Pontos ganhos: ' + esc(from) + '.' : 'Nenhum ponto ainda. Eles vêm de subir de estágio, aprender com mestre, terminar lição de chefão e vencer quem é do seu rank ou mais forte.'}</p>
    ${branches}</div>`;
}

/** O livro de poderes da aba Capitão fica aberto se o jogador abriu (só tela). */
let powerBookOpen = false;

/**
 * Atalhos da aba Mapa (redesign de 30/12): o mapa aparece sozinho; notícias, facções, bandos, ilhas e o resto do
 * mundo ficam a um toque, em vez de uma pilha de vinte blocos. Cada bloco vai para um grupo pelo título.
 */
const WORLD_GROUPS = Object.freeze([
  { id: 'mapa', label: 'Mapa', test: /^\s*mapa/i },
  { id: 'noticias', label: 'Notícias', test: /notícia|jornal|boato|acontecid|tempo nas rotas|o mundo no dia/i },
  { id: 'faccoes', label: 'Facções', test: /facç|corsário|imperador|almirant|quem afeta|cultura/i },
  { id: 'bandos', label: 'Bandos', test: /bando|geração|tripula/i },
  { id: 'ilhas', label: 'Ilhas', test: /atlas|ilha/i },
  { id: 'mais', label: 'Mais', test: /[\s\S]*/ }
]);
let worldGroup = 'mapa';
/** @param {HTMLElement} root a aba Mapa já dobrada por foldTab */
function groupWorldTab(root) {
  const cards = [...root.querySelectorAll('.card, .uvp-hub-card')].filter(c => !(c.parentElement && c.parentElement.closest('.card, .uvp-hub-card')));
  cards.forEach(card => {
    const title = card.querySelector('summary h1, summary h2, summary h3, h1, h2, h3');
    card.dataset.worldGroup = WORLD_GROUPS.find(g => g.test.test(title ? title.textContent : '')).id;
  });
  const present = WORLD_GROUPS.filter(g => cards.some(c => c.dataset.worldGroup === g.id));
  if (!present.some(g => g.id === worldGroup)) worldGroup = present.length ? present[0].id : 'mapa';
  cards.forEach(card => {
    card.hidden = card.dataset.worldGroup !== worldGroup;
    // Num grupo pequeno, tudo já vem aberto: o toque no atalho é o pedido para ver.
    const fold = card.querySelector(':scope > details.uvp-fold:not(.uvp-map-sheet)');
    if (fold && !card.hidden && worldGroup !== 'mais' && !fold.querySelector('[data-sheet]')) fold.open = true;
  });
  let bar = root.querySelector(':scope > .uvp-world-chips');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'uvp-chips uvp-world-chips';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Partes do mapa');
    root.prepend(bar);
  }
  // A aba é vigiada (watchScreenText): só reescreve os atalhos quando mudam, senão a vigia chama esta função sem fim.
  const chips = present.map(g => `<button type="button" class="uvp-chip${g.id === worldGroup ? ' is-on' : ''}" data-world-group-btn="${g.id}" aria-pressed="${g.id === worldGroup}">${g.label}</button>`).join('');
  if (bar.dataset.drawn === chips) return;
  bar.dataset.drawn = chips;
  bar.innerHTML = chips;
  bar.querySelectorAll('[data-world-group-btn]').forEach(b => b.addEventListener('click', () => {
    worldGroup = b.dataset.worldGroupBtn;
    groupWorldTab(root);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }));
}

const _uvpDirtyTabs = new Set(['jogar','missoes','mundo','tripulacao','poderes','codex','banco','local','mecanicas','dossie','mesa']);
function _uvpGetActiveTab() {
  if (typeof document === 'undefined' || !document.querySelector) return 'jogar';
  const btn = document.querySelector('.tab-btn.active');
  return (btn && btn.dataset && btn.dataset.tab) ? btn.dataset.tab : 'jogar';
}
function _uvpRenderTabById(tab) {
  const out = _uvpRenderTab(tab);
  foldTab(tab);
  return out;
}

// ---------------------------------------------------------------------------
// TEXTO PARA QUEM JOGA
// O códex e os motores se falam por códigos (LOC-002, GL-013). Os dados e os atributos ficam como
// estão, porque as ligações dependem deles: só o texto desenhado na tela troca o código pelo nome.
// ---------------------------------------------------------------------------
const CODE_RX = /\b(?:LOC|NPC|CHAR|SYS|SKL|TEC|ITEM|ORG|EVT|MYS|EB|WB|NB|SB|GL|NM|HP|IF|SK|JJ)-\d{3}\b/;
const CODE_ANY_RX = new RegExp(CODE_RX.source, 'g');
const CODE_IN_PARENS_RX = new RegExp('\\s*\\((' + CODE_RX.source + ')\\)', 'g');
const CODE_THEN_PARENS_RX = new RegExp('(' + CODE_RX.source + ') \\(([^()]+)\\)', 'g');
const CODE_LABEL_RX = new RegExp('(^\\s*|\\s*·\\s*)(' + CODE_RX.source + ')(\\s*[·:—]\\s*|\\s*$)', 'g');
/** Rótulos legados de fontes externas podem aparecer em saves antigos; a tela usa nomes próprios. */
const WORK_NAMES = 'One Piece|Naruto|Jujutsu(?: Kaisen)?|Black Clover|Bleach|Hunter x Hunter|Demon Slayer|Dragon Ball|Berserk|Fullmetal Alchemist|X-Men(?: \\/ Marvel)?|Marvel|DC(?: \\/ Vertigo)?';
const WORK_TO_CULTURE = Object.freeze({
  'One Piece': 'Corsários',
  'Naruto': 'Clãs de Selos',
  'Jujutsu': 'Conventos de Barreiras',
  'Jujutsu Kaisen': 'Conventos de Barreiras',
  'Black Clover': 'Reinos de Grimórios',
  'Bleach': 'Dojôs da Lâmina Espiritual',
  'Hunter x Hunter': 'Guildas de Caçadores',
  'Demon Slayer': 'Serras da Respiração',
  'Dragon Ball': 'Ilhas-Templo de Ki',
  'Berserk': 'Fortalezas do Ferro Negro',
  'Fullmetal Alchemist': 'Oficinas da Troca',
  'X-Men': 'Atóis dos Despertos',
  'X-Men / Marvel': 'Atóis dos Despertos',
  'Marvel': 'Atóis dos Despertos',
  'DC': 'Portos de Detetives',
  'DC / Vertigo': 'Portos de Detetives'
});
const WORK_TAG_RX = new RegExp('\\s*\\((?:(?:Espírito|Tradição) [^)]*|' + WORK_NAMES + ')\\)', 'g');
const WORK_ALONE_RX = new RegExp('(^\\s*|· )(' + WORK_NAMES + ')(?=\\s*(?:·|$))', 'g');
/** Etiquetas de catálogo (bst-01, HK-03, CAN-NOME) soltas no começo, no meio ou no fim de uma linha de ficha. */
const LABEL_RX = /(^|\s*·)\s*(?:[A-Z]{2,4}-\d{2,4}|(?:bst|rel|leg|ant|mys|oath|sec|era)-\d{2}|CAN-[A-Z0-9-]+)(?=\s*(?:·|$))/g;
/** Notas de quem escreveu o códex para o programa, dentro do próprio texto. */
const PLAYER_PHRASES = Object.freeze([
  [/\((?:Expansão direta da|Corresponde diretamente à) [^)]*\)\s*/g, ''],
  [/,? conforme [A-Z][A-Z0-9_]{6,}/g, ''],
  [/ — trava canônica absoluta/g, ''],
  [/\bNa Era Única, /g, ''],
  [/ (?:da|na) Era Única\b/g, ''],
  [/^Era Única$/, 'Mundo'],
  [/^Canônic[oa]$/, 'Das obras'],
  [/\bNPCs\b/g, 'pessoas'], [/\bNPC\b/g, 'pessoa']
]);

/** @param {string} code @returns {string} o nome por trás do código, ou '' se ninguém o conhece */
function nameOfCode(code) {
  const isl = UVP_SLICES.findIsland(code);
  if (isl && isl.name) return String(isl.name);
  const cx = window.UVP_WORLD_CODEX;
  const hit = cx ? cx.getEntry(code) : null;
  return hit && hit.name && hit.name !== code ? String(hit.name).replace(CODE_IN_PARENS_RX, '') : '';
}

/**
 * Troca códigos por nomes e tira da frase o que só interessa ao programa.
 * @param {string} text
 * @param {string} [near] texto em volta: um código sozinho some quando o nome já está ao lado
 * @returns {string}
 */
function textForPlayer(text, near = '') {
  let out = String(text).replace(WORK_TAG_RX, '');
  out = out.replace(WORK_ALONE_RX, (all, before, work) => {
    const culture = WORK_TO_CULTURE[work];
    return culture ? before + culture : all;
  });
  if (CODE_RX.test(out)) {
    // Etiqueta de ficha ("LOC-002 · Mar do Oeste"): some se o nome já está à vista, vira o nome se não está.
    out = out.replace(CODE_LABEL_RX, (all, before, code, after) => {
      const n = nameOfCode(code);
      if (n && !near.includes(n) && !out.includes(n)) return before + n + after;
      return before && after ? ' · ' : '';
    });
    // "NPC-001 (Dário Mendonça, mercador)": o parêntese já diz quem é.
    out = out.replace(CODE_THEN_PARENS_RX, (all, code, inner) => {
      const n = nameOfCode(code);
      return n && inner.includes(n.split(' ')[0]) ? inner : all;
    });
    out = out.replace(CODE_IN_PARENS_RX, (all, code) => {
      const n = nameOfCode(code);
      return !n || code.startsWith('MYS') || out.includes(n) ? '' : ` (${n})`;
    });
    out = out.replace(CODE_ANY_RX, code => (code.startsWith('MYS') ? 'um mistério sem resposta' : nameOfCode(code) || 'algo sem nome'));
  }
  PLAYER_PHRASES.forEach(([rx, to]) => { out = out.replace(rx, to); });
  // O nome que entrou no lugar do código pode ficar colado nele mesmo: "Fenda Rubra (Fenda Rubra)".
  out = out.replace(/([^()\s][^()]{3,60}) \(\1\)/g, '$1').replace(LABEL_RX, '');
  // Ponto que sobrou no começo sai; o que já estava ali separa este trecho do que vem antes na tela.
  return /^\s*·/.test(text) ? out : out.replace(/^\s*·\s*/, '');
}

/** @param {Node} root parte recém-desenhada da tela */
function dressForPlayer(root) {
  if (gmMode || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const found = [];
  for (let n = root.nodeType === 3 ? root : walker.nextNode(); n; n = walker.nextNode()) {
    if (n.data.trim()) found.push(n);
  }
  found.forEach(n => {
    const box = n.parentElement;
    if (!box || /^(SCRIPT|STYLE|TEXTAREA)$/.test(box.tagName)) return;
    const around = CODE_RX.test(n.data) && box.parentElement && box.parentElement.textContent.length < 900 ? box.parentElement.textContent.replace(n.data, ' ') : '';
    const next = textForPlayer(n.data, around);
    if (next === n.data) return;
    // O filtro lê o valor da opção: ele fica como era, e só o que se lê muda.
    if (box.tagName === 'OPTION' && !box.hasAttribute('value')) box.setAttribute('value', n.data);
    n.data = next;
  });
}

const LONG_TABS = Object.freeze(['codex', 'poderes', 'dossie']);
const CARDS_AT_ONCE = 8;
/** Uma lista comprida mostra os primeiros cartões e guarda o resto atrás de um botão. @param {string} tab */
function trimLongLists(tab) {
  const root = LONG_TABS.includes(tab) ? document.getElementById('tab-' + tab) : null;
  if (!root) return;
  root.querySelectorAll('.grid').forEach(grid => {
    if (grid.dataset.trimmed || grid.children.length <= CARDS_AT_ONCE + 2 || !grid.querySelector(':scope > .uvp-hub-card, :scope > .uvp-pwr-card, :scope > .dossier-card')) return;
    grid.dataset.trimmed = '1';
    const rest = [...grid.children].slice(CARDS_AT_ONCE);
    rest.forEach(c => { c.style.display = 'none'; });
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'uvp-hub-btn mt-2 w-full';
    const label = () => { more.textContent = `Mostrar mais (${rest.length})`; };
    label();
    more.addEventListener('click', () => {
      rest.splice(0, CARDS_AT_ONCE * 2).forEach(c => { c.style.display = ''; });
      if (rest.length) label(); else more.remove();
    });
    grid.after(more);
  });
}

/** Tudo o que entra na tela passa por aqui antes de ser pintado, venha de qual painel vier. */
function watchScreenText() {
  if (typeof MutationObserver !== 'function') return;
  dressForPlayer(document.body);
  new MutationObserver(list => {
    const tabs = new Set();
    list.forEach(m => {
      m.addedNodes.forEach(n => { if (n.isConnected) dressForPlayer(n); });
      const tab = m.target.closest && m.target.closest('[id^="tab-"]');
      if (tab) tabs.add(tab.id.slice(4));
    });
    tabs.forEach(tab => { foldTab(tab); trimLongLists(tab); });
  }).observe(document.body, { childList: true, subtree: true });
}
/** Telas que mostram um pacote do códex que a abertura não traz: ele é baixado quando a tela abre. */
const TAB_PACOTES = Object.freeze({
  poderes: ['jutsus'], codex: ['jutsus', 'lore'], dossie: ['lore'], banco: ['jutsus'], mecanicas: ['jutsus'], mesa: ['jutsus']
});

/** Enquanto o pacote de uma tela não chega (ou se não chegou, com o botão de tentar de novo). */
function waitForTabPackages(tab, packs) {
  const el = document.getElementById('tab-' + tab);
  const show = (inner) => { if (el) el.innerHTML = `<div class="card p-4 text-center text-sm text-slate-300 space-y-2" role="status">${inner}</div>`; };
  show('<p>Abrindo…</p>');
  UVP_PACOTES.pedir(...packs).then(ok => {
    if (_uvpGetActiveTab() !== tab) { _uvpDirtyTabs.add(tab); return; }
    if (ok) { _uvpRenderTabById(tab); if (window.lucide) lucide.createIcons(); return; }
    show('<p>Esta tela não chegou. Veja a conexão e tente de novo.</p><button type="button" class="uvp-hub-btn" data-tab-retry>Tentar de novo</button>');
    const again = el && el.querySelector('[data-tab-retry]');
    if (again) again.addEventListener('click', () => _uvpRenderTabById(tab));
  });
}

function _uvpRenderTab(tab) {
  const packs = TAB_PACOTES[tab];
  if (packs && !UVP_PACOTES.pronto(...packs)) return waitForTabPackages(tab, packs);
  switch (tab) {
    case 'jogar': return renderJogar();
    case 'missoes': return renderMissoes();
    case 'mundo': return renderMundo();
    case 'tripulacao': return renderTripulacaoV2();
    case 'poderes':
      if (window.UVP_POWER_REGISTRY && typeof window.UVP_POWER_REGISTRY.renderHub === 'function') {
        return showCaptainCard();
      }
      return null;
    case 'codex': return renderCodex();
    case 'banco': return renderBanco();
    case 'local': return renderLocalV2();
    case 'mecanicas': return renderMecanicas();
    case 'dossie': return renderDossie();
    case 'mesa': return renderMesa();
    default: return null;
  }
}
function renderAll(forceAll = false) {
  return preserveFocusRefresh(() => {
  const allTabs = ['jogar','missoes','mundo','tripulacao','poderes','codex','banco','local','mecanicas','dossie','mesa'];
  if (forceAll || (typeof window !== 'undefined' && window.UVP_RENDER_FORCE === true)) {
    allTabs.forEach(t => {
      _uvpRenderTabById(t);
      _uvpDirtyTabs.delete(t);
    });
  } else {
    allTabs.forEach(t => _uvpDirtyTabs.add(t));
    const active = _uvpGetActiveTab();
    _uvpRenderTabById(active);
    _uvpDirtyTabs.delete(active);
  }
  if (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.syncPillarNav === 'function') {
    window.UVP_ARCH_CORE.syncPillarNav(_uvpGetActiveTab());
  }
    runAudit();
    if (window.lucide) lucide.createIcons();
  });
}

function _uvpActivateTab(tab) {
  const safeTab = String(tab || 'jogar');
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === safeTab));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('hidden', p.id !== `tab-${safeTab}`));
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('uvp-tab-jogar', safeTab === 'jogar' && Boolean(typeof state !== 'undefined' && state && state.started));
  }
  mobProSyncThumbBar(safeTab);
  if (typeof _uvpDirtyTabs !== 'undefined' && _uvpDirtyTabs.has(safeTab)) {
    _uvpRenderTabById(safeTab);
    _uvpDirtyTabs.delete(safeTab);
  }
  if (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.syncPillarNav === 'function') {
    window.UVP_ARCH_CORE.syncPillarNav(safeTab);
  }
  if (window.UVP_VISUAL_DIRECTOR_V3) window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
  if (window.UVP) window.UVP.bus.emit('ui:tabChanged', { tabId: safeTab });
  if (window.lucide) lucide.createIcons();
}
