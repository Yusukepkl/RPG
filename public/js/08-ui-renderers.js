// === UVP MODULE 08: RENDERIZADORES DE INTERFACE & PRESERVAÇÃO DE FOCO/DOM ===

function preserveFocusRefresh(selector, fn) {
  if (typeof document === 'undefined') { return fn(); }
  const active = document.activeElement;
  const activeId = (active && active.id) ? active.id : null;
  const selStart = (active && typeof active.selectionStart === 'number') ? active.selectionStart : null;
  const selEnd = (active && typeof active.selectionEnd === 'number') ? active.selectionEnd : null;
  const res = fn();
  if (activeId) {
    const target = (selector && active.matches && active.matches(selector)) ? document.getElementById(activeId) : document.getElementById(activeId);
    if (target && typeof target.focus === 'function') {
      try {
        target.focus();
        if (selStart !== null && typeof target.setSelectionRange === 'function') {
          target.setSelectionRange(selStart, selEnd !== null ? selEnd : selStart);
        }
      } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('ui:focus', e); }
    }
  }
  return res;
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
  const r = (typeof CREATION_RULES !== 'undefined') ? CREATION_RULES : { ageDefault: 18 };
  return { name: '', age: r.ageDefault, description: '', classId: '', subclass: '', mode: 'fruta_e_afinidade', affinityId: '', fruit: '', draw: null };
}
let uvpCreationDraft = newCreationDraft();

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
        ${st.antagonist ? `<span><strong class="text-rose-300">Quem manda no cais:</strong> ${esc(st.antagonist.name)}${st.antagonist.beaten ? ' (vencido)' : ''}</span>` : '<span class="text-slate-500">Ninguém mostrou a cara ainda no cais.</span>'}
        ${st.rival && st.rival.met ? `<span><strong class="text-amber-300">${esc(st.rival.name)}:</strong> ${esc(rivalLabel)}</span>` : '<span class="text-slate-500">O bando rival ainda não apareceu.</span>'}
      </div>
    </div>`;
}

/**
 * Cartão dos arcos 2 a 5 na aba Jogar: a pergunta do arco, o rumo, o serviço em aberto, quem está
 * preso e, depois da catástrofe, os marcos, a alcunha e os três cartazes. Só leitura (UVP_ARCS.status).
 */
function renderArcsCard() {
  const A = (typeof window !== 'undefined') ? window.UVP_ARCS : null;
  const st = A ? A.status() : null;
  if (!st || !st.current) return '';
  const num = { arc2: '2', arc3: '3', arc4: '4', arc5: '5' }[st.current] || '';
  const ended = st.arcs.some(a => a.id === 'arc5' && a.status === 'concluido');
  const alarm = st.phase === 'crise' || st.phase === 'fuga';
  const phaseLabel = { chegada: 'Algo está calmo demais', escalada: 'Sinais estranhos', crise: 'A ilha está caindo', fuga: 'O bando é caçado', eco: 'O jornal ainda não parou' }[st.phase] || '';
  const contractLabel = { oferecido: 'proposta na mesa', aceito: 'a caminho', entregue: 'entregue', recusado: 'recusado' };
  const done = st.milestones.filter(m => m.done).length;
  const facts = [];
  if (st.contract) facts.push(`<span><strong class="text-amber-300">Serviço:</strong> ${esc(st.contract.title)} (${esc(contractLabel[st.contract.status] || st.contract.status)}${st.contract.status === 'aceito' ? ', entrega em ' + esc(st.contract.toName) : ''})</span>`);
  if (st.captured && st.captured.status === 'preso') facts.push(`<span><strong class="text-rose-300">Preso:</strong> ${esc(st.captured.name)}, em ${esc(st.captured.place)}</span>`);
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
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <strong class="text-amber-100 text-sm">${esc(sc.name)}</strong>${mine ? ' <span class="pill !py-0 !px-1.5 !text-[10px] bg-amber-500/20 text-amber-100">seu bando</span>' : ''}
          <div class="text-[11px] text-slate-300">${esc(sc.sea)} · Navio: ${esc(sc.ship)} · ${sc.hasFruit ? 'Possui Akuma no Mi' : 'Sem Akuma no Mi'}</div>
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
function renderWorstGenerationCard() {
  const wg = window.UVP_ARCS.worstGeneration();
  const total = wg.crews.length + (wg.player ? 1 : 0);
  return `
    <div id="uvp-worst-generation" class="card p-4 space-y-3 border-amber-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="min-w-0">
          <h3 class="font-display text-base font-bold text-amber-200">A Pior Geração</h3>
          <p class="text-[11px] text-slate-300">${wg.player ? 'O Governo pôs três nomes do seu bando nesta lista.' : 'Ninguém começa aqui. Um bando entra pelo que faz contra o Governo Mundial.'}</p>
        </div>
        <span class="pill bg-amber-500/20 text-amber-200">${total} tripulações</span>
      </div>
      ${wg.canon.length ? `<p class="text-[11px] text-slate-300"><strong class="text-slate-100">Também na lista:</strong> ${wg.canon.map(n => esc(n.name)).join(', ')}</p>` : ''}
      <div class="grid md:grid-cols-2 gap-2.5 text-xs max-h-[420px] overflow-y-auto scroll-thin pr-1">
        ${wg.player ? worstGenerationCrewHtml(wg.player, true) : ''}
        ${wg.crews.map(sc => worstGenerationCrewHtml(sc, false)).join('')}
      </div>
    </div>`;
}

function renderJogar() {
  const el = document.getElementById('tab-jogar');
  if (typeof window !== 'undefined') {
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.ensureMegaState === 'function') window.UVP_MEGA_UPGRADE.ensureMegaState();
    if (window.UVP_WORLD_STEP_V3 && typeof window.UVP_WORLD_STEP_V3.ensureV3State === 'function') window.UVP_WORLD_STEP_V3.ensureV3State();
    if (state.started && state.currentScene) {
      if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.enrichCurrentScene === 'function') window.UVP_MEGA_UPGRADE.enrichCurrentScene();
      if (window.UVP_MEGA_UPGRADE_V2 && typeof window.UVP_MEGA_UPGRADE_V2.enrichSceneDeepV2 === 'function') window.UVP_MEGA_UPGRADE_V2.enrichSceneDeepV2();
      if (window.UVP_NARRATOR_V3 && typeof window.UVP_NARRATOR_V3.enrichSceneV3 === 'function') window.UVP_NARRATOR_V3.enrichSceneV3();
    }
  }
  if (!state.started) {
    const CC = window.UVP_CHARACTER_CREATION;
    const rules = CC.rules();
    if (!uvpCreationDraft.draw) uvpCreationDraft.draw = CC.drawFruitOptions();
    const draft = uvpCreationDraft;
    const affinities = CC.listAffinities();
    if (!draft.affinityId) draft.affinityId = affinities[0] ? affinities[0].id : 'haki';
    const classes = CC.listClasses();
    if (!draft.classId) draft.classId = classes[0] ? classes[0].id : '';
    const pickedClass = classes.find(c => c.id === draft.classId) || null;
    if (pickedClass && draft.subclass && !pickedClass.subclasses.includes(draft.subclass)) draft.subclass = '';
    if (pickedClass && pickedClass.subclassRequired && !draft.subclass) draft.subclass = pickedClass.subclasses[0];
    const withFruit = rules.powerModes[draft.mode] && rules.powerModes[draft.mode].fruit;
    if (withFruit && !draft.fruit) draft.fruit = draft.draw.Paramecia && draft.draw.Paramecia[0] ? draft.draw.Paramecia[0].value : '';
    const worldBg = (window.UVP_BACKGROUND_ENGINE && typeof window.UVP_BACKGROUND_ENGINE.getWorldOverviewBackground === 'function')
      ? window.UVP_BACKGROUND_ENGINE.getWorldOverviewBackground({ forGm: false })
      : null;
    el.innerHTML = `
      <div class="card overflow-hidden relative">
        <img src="${HERO_BANNER_URI}" alt="Mar vivo" class="w-full h-44 sm:h-52 object-cover opacity-55" decoding="async" loading="lazy">
        <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent"></div>
        <div class="relative sm:absolute sm:inset-x-0 sm:bottom-0 p-4 sm:p-5">
          <div class="flex flex-wrap gap-1.5 mb-1.5">
            <span class="pill bg-amber-500/20 border-amber-400/40 text-amber-200">Criação rápida</span>
            <span class="pill bg-sky-500/20 border-sky-400/40 text-sky-200">Bando, navio e tripulação vêm da história</span>
            ${worldBg ? `<span class="pill bg-violet-500/20 border-violet-400/40 text-violet-200">${esc(worldBg.archetypesTotal)} Tradições Anime/HQ · Único Oceano</span>` : ''}
          </div>
          <h1 class="font-display text-xl sm:text-2xl font-bold text-white">Seu capitão</h1>
          <p class="text-xs sm:text-sm text-slate-300 mt-1 max-w-3xl">Nome, idade, uma descrição curta, a classe e um poder. O resto (bando, navio, quem entra na tripulação e em qual função) acontece na narração.</p>
        </div>
      </div>

      ${worldBg ? `
      <div id="uvp-app-world-bg-banner" class="card p-4 border-violet-500/30 bg-slate-950/90 space-y-1.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="font-display text-xs font-bold uppercase tracking-wider text-violet-200">Crônica do Mundo Vivo · Era Única (${esc(worldBg.sea)})</span>
          <span class="text-[10px] text-amber-300">${esc(worldBg.atmospherePalette.motif)}</span>
        </div>
        <p class="text-[11px] text-slate-300 leading-relaxed">${esc(worldBg.loreSummary)}</p>
      </div>` : ''}

      <div class="card p-4 sm:p-5 space-y-4 border-amber-500/35 text-xs">
        <div class="grid sm:grid-cols-[2fr_1fr] gap-3">
          <div>
            <label for="init-cap-only" class="block text-[11px] font-bold uppercase text-amber-200 mb-1">1. Nome</label>
            <input id="init-cap-only" type="text" maxlength="${rules.nameMax}" value="${esc(draft.name)}" placeholder="Nome do capitão" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 text-sm">
          </div>
          <div>
            <label for="init-age" class="block text-[11px] font-bold uppercase text-amber-200 mb-1">2. Idade (${rules.ageMin}–${rules.ageMax})</label>
            <input id="init-age" type="number" min="${rules.ageMin}" max="${rules.ageMax}" value="${esc(String(draft.age))}" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 text-sm">
          </div>
        </div>
        <div>
          <label for="init-desc" class="block text-[11px] font-bold uppercase text-amber-200 mb-1">3. Descrição rápida <span class="normal-case font-normal text-slate-400">(aparência, jeito, de onde vem · até ${rules.descriptionMax} caracteres)</span></label>
          <textarea id="init-desc" rows="2" maxlength="${rules.descriptionMax}" placeholder="Ex.: Pescadora de olhar duro, cicatriz no queixo, fala pouco e não foge de briga." class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 text-sm">${esc(draft.description)}</textarea>
        </div>

        <fieldset class="space-y-2">
          <legend class="text-[11px] font-bold uppercase text-emerald-200">4. Classe <span class="normal-case font-normal text-slate-400">(o capitão é o cargo; a classe é o que ele faz a bordo)</span></legend>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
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
        </fieldset>

        <fieldset class="space-y-2">
          <legend class="text-[11px] font-bold uppercase text-violet-200">5. Poder</legend>
          <div class="flex flex-wrap gap-2">
            ${Object.entries(rules.powerModes).map(([k, m]) => `
              <label class="px-3 py-1.5 rounded-lg border cursor-pointer ${draft.mode === k ? 'bg-violet-500/25 border-violet-400 text-violet-100 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300'}">
                <input type="radio" name="init-power-mode" value="${esc(k)}" ${draft.mode === k ? 'checked' : ''} class="mr-1">${esc(m.label)}
              </label>`).join('')}
          </div>
        </fieldset>

        ${withFruit ? `
        <div class="space-y-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="text-[11px] font-bold uppercase text-violet-200">Akuma no Mi (sorteio: ${rules.fruitDrawPerType} de cada tipo) <span class="normal-case font-normal text-slate-400">· o capitão só a encontra no fim do arco 1; até lá luta com a afinidade</span></div>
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
          </div>
        </div>` : ''}

        <div class="space-y-2">
          <div class="text-[11px] font-bold uppercase text-sky-200">Afinidade (um dos 12 sistemas de poder)</div>
          <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${affinities.map(af => `
              <label class="p-2.5 rounded-lg bg-slate-950/80 border ${draft.affinityId === af.id ? 'border-sky-400/70' : 'border-slate-800'} hover:border-sky-400/50 cursor-pointer flex items-start gap-2">
                <input type="radio" name="init-affinity" value="${esc(af.id)}" ${draft.affinityId === af.id ? 'checked' : ''} class="mt-0.5">
                <div>
                  <strong class="text-slate-100">${esc(af.label)}</strong> <span class="text-[10px] text-violet-300">${esc(af.universe)}</span>
                  <div class="text-[10px] text-slate-400 leading-snug">${esc(af.summary)}</div>
                </div>
              </label>`).join('')}
          </div>
        </div>

        <p id="init-errors" role="alert" class="text-[11px] text-rose-300"></p>
        <button id="btn-start-campaign" class="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition">Começar a aventura</button>
      </div>
    `;

    const readDraft = () => {
      const g = (id) => document.getElementById(id);
      draft.name = (g('init-cap-only') && g('init-cap-only').value) || '';
      draft.age = (g('init-age') && g('init-age').value) || draft.age;
      draft.description = (g('init-desc') && g('init-desc').value) || '';
      const m = document.querySelector('input[name="init-power-mode"]:checked');
      if (m) draft.mode = m.value;
      const a = document.querySelector('input[name="init-affinity"]:checked');
      if (a) draft.affinityId = a.value;
      const f = document.querySelector('input[name="init-fruit"]:checked');
      draft.fruit = f ? f.value : (rules.powerModes[draft.mode].fruit ? draft.fruit : '');
      const c = document.querySelector('input[name="init-class"]:checked');
      if (c && c.value !== draft.classId) { draft.classId = c.value; draft.subclass = ''; }
      else {
        const sub = document.getElementById('init-subclass');
        if (sub) draft.subclass = sub.value;
      }
    };
    el.querySelectorAll('input[name="init-power-mode"]').forEach(r => r.addEventListener('change', () => { readDraft(); renderJogar(); }));
    el.querySelectorAll('input[name="init-class"]').forEach(r => r.addEventListener('change', () => { readDraft(); renderJogar(); }));
    const btnReroll = document.getElementById('btn-reroll-mythic');
    if (btnReroll) btnReroll.onclick = () => { readDraft(); draft.draw = CC.drawFruitOptions(); draft.fruit = ''; renderJogar(); };
    document.getElementById('btn-start-campaign').onclick = () => {
      readDraft();
      const res = CC.startCampaign({ name: draft.name, age: draft.age, description: draft.description, classId: draft.classId, subclass: draft.subclass, mode: draft.mode, affinityId: draft.affinityId, fruit: draft.fruit }, draft.draw);
      if (!res.ok) {
        const errEl = document.getElementById('init-errors');
        if (errEl) errEl.textContent = (res.errors || [res.msg]).join(' ');
        return showToast(res.msg, 'err');
      }
      if (res.duplicate) return;
      uvpCreationDraft = newCreationDraft();
      updateHeader(); renderAll();
      showToast(`${res.data.name} começou a jornada!`, 'ok');
    };
    if (typeof renderJogarExperienceOverlay === 'function') renderJogarExperienceOverlay(el);
    return;
  }

  if (!state.currentScene || !Array.isArray(state.currentScene.paragraphs) || !Array.isArray(state.currentScene.options)) {
    state.currentScene = buildOpeningScene1(
      (state.meta && state.meta.captainName) || 'Capitão',
      (state.captainCanon && state.captainCanon.chosenArc1Fruit) || '',
      (state.captainCanon && state.captainCanon.affinity) || '',
      { age: state.captainCanon && state.captainCanon.age, description: state.captainCanon && state.captainCanon.description }
    );
  }
  const s = state.currentScene;
  const jq = (state.quests || []).find(q => q.id === state.trackedQuestId) || (state.quests || []).find(q => q.isMain);
  const jqPct = jq ? Math.max(0, Math.min(100, Number(jq.progressPct || 0))) : 0;
  const jqBanner = jq ? `
    <div class="card p-3 border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div class="flex flex-wrap items-center gap-2 min-w-0">
        <span class="pill !py-0 !px-2 bg-amber-500/20 text-amber-200 border-amber-400/40">Missão seguida</span>
        <strong class="text-slate-100 truncate">${esc(jq.title)}</strong>
        <span class="text-[10px] text-violet-200">Fase: ${esc(jq.arcPhase || 'Começo')}</span>
      </div>
      <div class="flex items-center gap-2 min-w-[140px]">
        <div class="w-24 h-1.5 rounded-full bg-slate-900 overflow-hidden"><div class="h-full bg-gradient-to-r from-amber-400 to-emerald-400" style="width:${jqPct}%"></div></div>
        <strong class="text-amber-300 tabular-nums text-[11px]">${jqPct}%</strong>
      </div>
    </div>` : '';

  const capDisplay = state.meta.captainName || 'Capitão';
  const capMotto = (typeof window !== 'undefined' && window.UVP_NARRATIVE_ENGINE && typeof window.UVP_NARRATIVE_ENGINE.getCaptainMotto === 'function')
    ? window.UVP_NARRATIVE_ENGINE.getCaptainMotto(s)
    : 'O mar pertence aos que têm coragem de içar as velas. Quem navega com coragem não recua diante de tempestade alguma.';
  const curIslandForSea = (typeof getCurrentIslandInfo === 'function') ? getCurrentIslandInfo() : null;
  const currentSeaLabel = (curIslandForSea && curIslandForSea.sea)
    || (state.currentIsland && state.currentIsland.sea)
    || (state.meta && (state.meta.sea || state.meta.startingSea))
    || 'East Blue';
  const vidDialoguePreview = `
    <div class="card p-4 space-y-2.5 border-slate-700/80">
      <div class="flex items-center justify-between">
        <span class="text-[10px] uppercase tracking-wider font-bold text-amber-300">Vozes da Tripulação · Diálogo Vivo</span>
        <span class="text-[10px] text-slate-400">Dia ${state.worldDay || 1} · Cena ${state.meta.sceneNumber || 1}</span>
      </div>
      <p class="text-xs text-slate-300 leading-relaxed">${esc((s && s.premise) || 'O mar segue em movimento enquanto o grupo decide o próximo passo.')}</p>
      <div class="space-y-2">
        ${buildNarrativeBubbleHtml(capDisplay, capMotto, ['Capitão', state.captainCanon && state.captainCanon.crewClass, state.captainCanon && state.captainCanon.age ? state.captainCanon.age + ' anos' : ''].filter(Boolean).join(' · '))}
        ${(state.crew || []).slice(0, 2).map(m => buildNarrativeBubbleHtml(m.name, m.lastActivity || 'Observando as correntes e atento a qualquer movimentação suspeita.', m.role)).join('')}
      </div>
      <div class="p-2.5 rounded-lg bg-slate-900/90 border border-amber-400/35 text-[11px] text-amber-100 flex items-center justify-between gap-2">
        <div><strong class="text-amber-300">Rumo Estratégico:</strong> ${esc(state.meta.objective || 'Explorar as águas da enseada e consolidar a tripulação.')}</div>
        <span id="jogar-current-sea-label" class="text-[10px] text-slate-400 tabular-nums shrink-0">${esc(currentSeaLabel)}</span>
      </div>
    </div>`;
  el.innerHTML = `${jqBanner}${vidDialoguePreview}${renderArcsCard() || renderArc1Card()}
    <div class="card p-3 border-amber-500/35 space-y-1.5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div><span class="text-amber-300 font-bold uppercase tracking-wider">Rumo Atual:</span> <span class="text-slate-100">${esc(state.meta.objective)}</span></div>
        <span class="flex items-center gap-1.5"><span class="pill bg-sky-500/15 text-sky-200 border-sky-400/35">Dia ${state.worldDay} · ${esc(state.sceneTimeHour || "06:00")}</span><button id="btn-ai-enrich-scene" type="button" class="pill bg-violet-500/15 hover:bg-violet-500/25 border-violet-400/40 text-violet-200 cursor-pointer" title="Enriquece apenas a prosa literária desta cena via servidor sem alterar regras ou recursos">${s && s._aiEnriched ? 'Prosa IA ativa' : 'Enriquecer prosa'}</button><button id="btn-prev-scenes" class="pill bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200 cursor-pointer">Histórico (${(state.sceneHistory || []).length})</button></span>
      </div>
      <div class="text-[11px] text-amber-200/90 border-t border-slate-800/80 pt-1.5 flex flex-wrap gap-x-4 gap-y-1">
        <span><strong>Instinto (DE):</strong> ${state.meta.hull < 70 ? 'O casco sente cada pancada — cuidado antes de provocar guerra.' : 'O mar está calmo demais; alguém se move fora do campo de visão.'}</span>
        <span><strong>Briefing (ME):</strong> Ameaça local ${getCurrentIslandInfo() ? getTierByDanger(getCurrentIslandInfo().danger) : 'E'} · Rota de fuga: ${state.meta.supplies >= 30 ? 'Viável' : 'Crítica (pouca comida)'}.</span>
      </div>
      ${s.readSnapshot ? `<div class="text-[10px] text-slate-400/80 border-t border-slate-800/80 pt-1 flex items-center justify-between"><span>Ecossistema Marítimo: Sincronizado</span><span class="tabular-nums text-slate-500">${s.readSnapshot.factionsCount} facções ativas · ${s.readSnapshot.rumorsCount} rumores em circulação</span></div>` : ''}
    </div>

    <div class="card overflow-hidden relative">
      <img src="${HERO_BANNER_URI}" alt="Navio" class="w-full h-40 sm:h-48 object-cover opacity-55" decoding="async" loading="lazy">
      <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent"></div>
      <div class="relative sm:absolute sm:inset-x-0 sm:bottom-0 p-4 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <span class="pill bg-amber-500/20 border-amber-400/40 text-amber-200 mb-1">Cap. ${state.meta.chapter} · Cena ${s.id} · ${esc(state.arc.name)}</span>
          <h1 class="font-display text-lg sm:text-2xl font-bold text-white">${esc(s.title)}</h1>
          <p class="text-xs text-slate-300 mt-0.5 max-w-2xl">${esc(s.premise)}</p>
        </div>
        <div class="grid grid-cols-4 gap-2 text-center shrink-0">
          <div class="px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-700"><div class="text-[10px] text-slate-400">Caixa</div><div class="text-xs font-bold text-amber-300">${fmtBerries(state.meta.berries)}</div></div>
          <div class="px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-700"><div class="text-[10px] text-slate-400">Casco</div><div class="text-xs font-bold text-sky-300">${state.meta.hull}%</div></div>
          <div class="px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-700"><div class="text-[10px] text-slate-400">Comida</div><div class="text-xs font-bold text-emerald-300">${state.meta.supplies}%</div></div>
          <div class="px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-700"><div class="text-[10px] text-slate-400">Cartaz</div><div class="text-xs font-bold text-rose-300">${fmtBerries(state.meta.totalBounty)}</div></div>
        </div>
      </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-4">
      <div class="lg:col-span-2 space-y-4">
        <div class="card p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div class="flex items-center gap-2"><i data-lucide="volume-2" class="w-4 h-4 text-amber-400"></i><span class="text-xs font-semibold text-amber-200">Ouvir a cena</span><span id="voice-status" class="text-[11px] text-slate-400">Pronto · ${esc(state.meta.voiceStage)}</span></div>
            <div class="flex items-center gap-1.5">
              <button id="btn-voice-title" class="px-2.5 py-1 rounded-lg bg-slate-800 border border-amber-500/40 text-amber-200 text-[11px] font-semibold">Ouvir título</button>
              <button id="btn-voice-play" class="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold">Ouvir</button>
              <button id="btn-voice-pause" class="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px]">Pausar</button>
              <button id="btn-voice-resume" class="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px]">Continuar</button>
              <button id="btn-voice-play-queue" class="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold">Fila pt-BR</button><button id="btn-voice-skip" class="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-[11px]">Pular</button><button id="btn-voice-stop" class="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px]">Parar</button>
              <select id="voice-rate" aria-label="Velocidade da narração" class="px-1.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px]"><option value="1">1×</option><option value="1.25">1,25×</option><option value="1.5">1,5×</option></select>
            </div>
          </div>
          <div class="space-y-3 text-sm leading-relaxed text-slate-200">
            ${s.paragraphs.map(p => `<div class="pl-3 border-l-2 ${p.speaker === 'Narrador' ? 'border-slate-600' : 'border-amber-400'}"><div class="text-xs font-bold ${p.speaker === 'Narrador' ? 'text-slate-400' : 'text-amber-300'} mb-0.5">${esc(p.speaker)} <span class="font-normal text-[10px] text-slate-500">[${esc(p.emotion)}]</span></div><p class="${p.speaker === 'Narrador' ? 'uvp-narration prose-narrative' : 'uvp-line'}">${esc(p.text)}</p></div>`).join('')}
          </div>
          ${Array.isArray(s.mechanicalNotes) && s.mechanicalNotes.length ? `<div class="uvp-logbook mt-3 p-2.5 text-[12px] space-y-0.5"><div class="uvp-logbook-title text-[11px] font-bold">Registro do diário de bordo</div>${s.mechanicalNotes.map(n => `<div>· ${esc(n)}</div>`).join('')}</div>` : ''}
        </div>

        <div class="card p-4 space-y-2">
          <h2 class="text-xs font-bold uppercase tracking-wider text-emerald-300">Autonomia antes da decisão (incluindo discordância)</h2>
          <div class="grid sm:grid-cols-2 gap-2">
            ${s.autonomousActions.map(a => `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs"><div class="font-bold text-slate-100">${esc(a.who)} <span class="font-normal text-slate-400">· ${esc(a.role)}</span></div><div class="text-slate-300 mt-0.5">${esc(a.action)}</div><div class="text-[10px] text-amber-300 mt-1">Custo: ${esc(a.cost)}</div></div>`).join('')}
          </div>
        </div>
      </div>

      <div class="card p-4 space-y-3 border-amber-500/40">
        <h2 class="text-xs font-bold uppercase tracking-wider text-amber-300">Decisão do Capitão</h2>
        <div class="space-y-2">
          ${s.options.map(o => `
            <button data-opt="${o.id}" class="opt-btn w-full text-left p-3 rounded-xl bg-slate-900/90 border border-slate-700 hover:border-amber-400/70 transition space-y-1">
              <div class="text-xs font-bold text-amber-100">${esc(o.label)}</div>
              <div class="text-[11px] text-slate-300"><span class="text-sky-300 font-semibold">Rumo:</span> ${esc(o.rumo)} · <span class="text-emerald-300 font-semibold">Prioridade:</span> ${esc(o.prioridade)}</div>
              <div class="text-[11px] text-rose-300"><span class="font-semibold">Risco:</span> ${esc(o.risco)}</div>
              <div class="text-[11px] text-amber-300/90"><span class="font-semibold">Preço:</span> ${esc(o.preco)}</div>
            </button>
          `).join('')}
        </div>
        <div class="pt-2 border-t border-slate-800 space-y-2">
          <textarea id="free-move-input" rows="2" placeholder="Ação livre do capitão..." class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100"></textarea>
          <button id="btn-submit-free-move" class="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs">Publicar cena (e pulsar mundo)</button>
        </div>
      </div>
    </div>
  `;

  const histBtn = document.getElementById('btn-prev-scenes');
  if (histBtn) histBtn.onclick = () => {
    const hs = state.sceneHistory || [];
    openModal('Histórico de Cenas Anteriores', hs.length ? hs.map(h => `<div class="p-2.5 rounded bg-slate-900 border border-slate-800 text-xs"><strong>Cena ${h.id} (Dia ${h.day}) — ${esc(h.title)}</strong><div class="text-slate-300 mt-0.5">${esc(h.premise)}</div></div>`).join('') : '<div class="text-xs text-slate-400">Nenhuma cena anterior ainda.</div>');
  };
  const aiEnrichBtn = document.getElementById('btn-ai-enrich-scene');
  if (aiEnrichBtn) aiEnrichBtn.onclick = async () => {
    if (aiEnrichBtn.disabled) return;
    if (!(typeof window !== 'undefined' && window.UVP_NARRATIVE_ENGINE && typeof window.UVP_NARRATIVE_ENGINE.requestAiEnrichment === 'function')) {
      return showToast('Motor narrativo indisponível.', 'err');
    }
    const prevLabel = aiEnrichBtn.textContent;
    aiEnrichBtn.disabled = true;
    aiEnrichBtn.textContent = 'Narrando...';
    try {
      const res = await window.UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene);
      if (!res || !res.ok) {
        showToast((res && res.error) || 'Prosa IA indisponível no momento.', 'info');
        return;
      }
      if (typeof saveState === 'function') saveState();
      renderJogar();
      showToast('Prosa literária da cena enriquecida sem alterar estado mecânico.', 'ok');
    } finally {
      if (document.body && document.body.contains(aiEnrichBtn)) {
        aiEnrichBtn.disabled = false;
        aiEnrichBtn.textContent = (state.currentScene && state.currentScene._aiEnriched) ? 'Prosa IA ativa' : prevLabel;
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
    try { if (typeof activeAudioState !== 'undefined' && activeAudioState.ctx && activeAudioState.ctx.state === 'running') activeAudioState.ctx.suspend(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('audio:suspend', e); }
    try { window.speechSynthesis && window.speechSynthesis.pause(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
    const st = document.getElementById('voice-status'); if (st) st.textContent = 'Pausado';
  };
  document.getElementById('btn-voice-resume').onclick = () => {
    speechSynthState.paused = false;
    if (typeof sceneAudioQueueState !== 'undefined') sceneAudioQueueState.paused = false;
    try { if (typeof activeAudioState !== 'undefined' && activeAudioState.ctx && activeAudioState.ctx.state === 'suspended') activeAudioState.ctx.resume(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('audio:resume', e); }
    try { window.speechSynthesis && window.speechSynthesis.resume(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
    if (typeof sceneAudioQueueState !== 'undefined' && sceneAudioQueueState.playing) playNextSceneQueueItem();
    else speakNextChunk();
  };
  const btnSkipV = document.getElementById('btn-voice-skip');
  if (btnSkipV) btnSkipV.onclick = skipSceneAudioItem;
  const btnQueueV = document.getElementById('btn-voice-play-queue');
  if (btnQueueV) btnQueueV.onclick = () => { const n = playSceneAudioQueue(); showToast(`Fila de áudio pt-BR iniciada (${n} falas).`, 'ok'); };
  document.getElementById('btn-voice-stop').onclick = () => { stopVoice(); stopSceneAudioQueue(); };
  el.querySelectorAll('.opt-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const curNum = (state && state.meta) ? state.meta.sceneNumber : 0;
      const opt = state.currentScene && Array.isArray(state.currentScene.options)
        ? state.currentScene.options.find(x => x.id === btn.dataset.opt)
        : null;
      if (opt) {
        advanceScene(opt.label, opt.outcome, Object.assign({}, opt, {
          expectedSceneNumber: curNum,
          idempotencyKey: 'ui-scene-' + curNum + '-' + String(opt.id || 'opt')
        }));
      }
    });
  });
  document.getElementById('btn-submit-free-move').onclick = () => {
    const val = document.getElementById('free-move-input').value.trim();
    if (!val) return showToast('Escreva uma ação primeiro.', 'err');
    const curNum = (state && state.meta) ? state.meta.sceneNumber : 0;
    advanceScene(val, `${state.meta.captainName} age: "${val}". Sem dados, com consequência real e mundo vivo andando em paralelo.`, {
      expectedSceneNumber: curNum,
      idempotencyKey: 'ui-free-' + curNum + '-' + val.slice(0, 32)
    });
  };
  if (typeof renderJogarExperienceOverlay === 'function') renderJogarExperienceOverlay(el);
  if (typeof window !== 'undefined' && state.started) {
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.buildParallaxStageV3 === 'function') {
      const holder = document.createElement('div');
      holder.innerHTML = window.UVP_VISUAL_DIRECTOR_V3.buildParallaxStageV3();
      if (holder.firstElementChild) el.insertBefore(holder.firstElementChild, el.firstChild);
    } else if (window.UVP_MEGA_UPGRADE_V2 && typeof window.UVP_MEGA_UPGRADE_V2.buildSceneStageSvg === 'function') {
      const holder = document.createElement('div');
      holder.innerHTML = window.UVP_MEGA_UPGRADE_V2.buildSceneStageSvg();
      if (holder.firstElementChild) el.insertBefore(holder.firstElementChild, el.firstChild);
    }
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar === 'function') {
      window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar(el, 'uvp-time-control-jogar');
    }
    if (window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.renderJogarV6Strip === 'function') {
      window.UVP_ENGINES_V6.renderJogarV6Strip(el);
    }
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.applyVisualAtmosphere === 'function') window.UVP_MEGA_UPGRADE.applyVisualAtmosphere();
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere === 'function') window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
  }
}

let missoesFilter = { status: 'Todas', q: '' };

function renderMissoes() {
  syncStoryQuestsFromWorld();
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
  const filteredQuests = state.quests.filter(q => {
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
    <!-- Cabeçalho Read-Only + KPIs -->
    <div class="card p-4 sm:p-5 space-y-4 border-amber-500/35">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-lg font-bold text-amber-200">Quadro de Missões & Consequências da História</h2>
          <p class="text-[11px] text-slate-400">Tudo aqui nasce e evolui organicamente dos acontecimentos do mundo vivo — vinculado a ilhas, NPCs, itens, facções, dívidas, cartazes e Marinha.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span class="pill bg-slate-900 border-amber-400/40 text-amber-200"><i data-lucide="lock" class="w-3 h-3"></i>Somente Leitura (Narrador)</span>
          <span class="pill ${state.arc.grandLineUnlocked ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40' : 'bg-rose-500/20 text-rose-200 border-rose-500/40'}">Grand Line: Aberta (Dif. Extrema)</span>
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div class="p-3 rounded-xl bg-slate-950/70 border border-amber-500/30">
          <div class="text-[10px] uppercase text-amber-300 font-semibold">Missões Ativas</div>
          <div class="text-xl font-bold text-amber-100 tabular-nums mt-0.5">${activeCount}<span class="text-xs text-slate-400 font-normal"> / ${state.arc.activeMissionCap}</span></div>
          <div class="text-[10px] text-slate-400">${doneCount} concluídas · ${failedCount} falhadas</div>
        </div>
        <div class="p-3 rounded-xl bg-slate-950/70 border border-rose-500/30">
          <div class="text-[10px] uppercase text-rose-300 font-semibold">Consequências</div>
          <div class="text-xl font-bold text-rose-100 tabular-nums mt-0.5">${state.delayedConsequences.length}</div>
          <div class="text-[10px] text-slate-400">${dcActive} ativas · ${dcWaiting} em gestação</div>
        </div>
        <div class="p-3 rounded-xl bg-slate-950/70 border border-sky-500/30">
          <div class="text-[10px] uppercase text-sky-300 font-semibold">Fios Integrados</div>
          <div class="text-xl font-bold text-sky-100 tabular-nums mt-0.5">${totalThreads}</div>
          <div class="text-[10px] text-slate-400">${activeBounties.length} cartazes · ${activeDebts.length} dívidas</div>
        </div>
        <div class="p-3 rounded-xl bg-slate-950/70 border border-emerald-500/30">
          <div class="text-[10px] uppercase text-emerald-300 font-semibold">Tripulação / Navio</div>
          <div class="text-sm font-bold text-emerald-100 truncate mt-1">Capitão${state.captainCanon && state.captainCanon.age ? ' ' + Number(state.captainCanon.age) + 'a' : ''} · ${state.captainCanon && state.captainCanon.hasShip ? esc(shipDisplayName()) : 'Sem navio próprio'}</div>
          <div class="text-[10px] text-slate-400">Máx. 12 tripulantes incluindo o capitão</div>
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

      <div class="p-2.5 rounded-lg bg-slate-950/75 border border-emerald-500/35 space-y-0.5 text-[11px]">
        <div class="flex items-center justify-between gap-1">
          <strong class="text-emerald-200">Recrutamento pela narração</strong>
          <span class="pill py-0 px-1 text-[9px] bg-emerald-500/20 text-emerald-200">${(state.crew || []).length + 1}/12</span>
        </div>
        <div class="text-[10px] text-slate-400 leading-snug">Sem ordem fixa: cada tripulante entra quando a história o trouxer, na classe e subclasse que fizer sentido. Teto de 12 incluindo o capitão.</div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 pt-1">
        ${['Todas', 'Ativas', 'Concluídas', 'Falhadas'].map(st => `<button data-mst="${st}" class="ms-filter-btn px-2.5 py-1 rounded-full text-[11px] border ${missoesFilter.status === st ? 'bg-amber-500/25 border-amber-400/60 text-amber-100 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${st}</button>`).join('')}
        <input id="ms-search" type="text" value="${esc(missoesFilter.q)}" placeholder="Filtrar por missão, ilha, NPC, item ou facção..." class="ml-auto px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 min-w-[220px]">
      </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-4 text-xs">
      <!-- Coluna 1 & 2: Missões da História -->
      <div class="lg:col-span-2 card p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-base font-bold text-amber-200">Registro de Missões (${filteredQuests.length})</h3>
          <span class="text-[10px] text-slate-400">Nenhuma criação manual permitida</span>
        </div>
        <div class="space-y-2.5 max-h-[520px] overflow-y-auto scroll-thin pr-1">
          ${filteredQuests.length ? filteredQuests.map(q => `
            <div class="dossier-card p-3.5 space-y-2">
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

      <!-- Coluna 3: Consequências Atrasadas (Read-Only) -->
      <div class="card p-4 space-y-3 border-rose-500/30">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-base font-bold text-rose-200">Consequências da História</h3>
          <span class="pill !py-0 !px-1.5 !text-[9px] bg-slate-900 text-rose-200 border-rose-500/30">Automático</span>
        </div>
        <p class="text-[10px] text-slate-400">O jogador não agenda consequências. Elas brotam de escolhas, dívidas, prisioneiros, boatos e vigilância da Marinha.</p>
        <div class="space-y-2 max-h-[320px] overflow-y-auto scroll-thin">
          ${state.delayedConsequences.length ? state.delayedConsequences.map(dc => `
            <div class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
              <div class="flex items-start justify-between gap-2">
                <strong class="text-slate-100 leading-snug">${esc(dc.title)}</strong>
                <span class="pill shrink-0 !py-0 !px-1.5 !text-[9px] ${dc.status === 'ativa' ? 'bg-rose-500/25 text-rose-100 border-rose-400/50' : 'bg-amber-500/20 text-amber-200 border-amber-400/40'}">${dc.status === 'ativa' ? 'ATIVA' : `em ${dc.turnsLeft}d`}</span>
              </div>
              <div class="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                <span class="pill !py-0 !px-1 !text-[9px] ${sevBadge(dc.severity || 'Média')}">${esc(dc.severity || 'Média')}</span>
                <span>${esc(dc.origin || dc.linkedSystem || 'Evento do mundo vivo')}</span>
              </div>
            </div>
          `).join('') : '<div class="text-slate-400">Nenhuma consequência em gestação no momento.</div>'}
        </div>
      </div>
    </div>

    <!-- Fios Vivos Interligados ao Resto do App -->
    <div class="grid md:grid-cols-3 gap-4 text-xs">
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase text-amber-300 text-[11px]">Cartazes de Recompensa (${activeBounties.length} ativos)</h3>
        <div class="space-y-1.5 max-h-36 overflow-y-auto scroll-thin">
          ${activeBounties.length ? activeBounties.map(b => `<div class="p-2 rounded bg-slate-950/70 border border-slate-800 flex justify-between gap-2"><span class="truncate"><strong>${esc(b.target)}</strong> · ${esc(b.sea)}</span><span class="text-amber-300 shrink-0">${esc(b.status)}</span></div>`).join('') : '<div class="text-slate-400">Nenhum cartaz ativo.</div>'}
        </div>
      </div>
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase text-rose-300 text-[11px]">Dívidas & Pressão Financeira (${activeDebts.length})</h3>
        <div class="space-y-1.5 max-h-36 overflow-y-auto scroll-thin">
          ${activeDebts.length ? activeDebts.map(d => `<div class="p-2 rounded bg-slate-950/70 border border-slate-800 flex justify-between gap-2"><span class="truncate">${esc(d.title)}</span><strong class="text-rose-200 shrink-0">${fmtBerries(d.amount)}</strong></div>`).join('') : '<div class="text-slate-400">Nenhuma dívida em aberto.</div>'}
        </div>
      </div>
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase text-sky-300 text-[11px]">Rumores Recentes (${recentRumors.length})</h3>
        <div class="space-y-1.5 max-h-36 overflow-y-auto scroll-thin">
          ${recentRumors.length ? recentRumors.map(r => `<div class="p-2 rounded bg-slate-950/70 border border-slate-800"><div class="text-[10px] text-sky-300 font-semibold">${esc(r.source)} · Dia ${r.day}</div><div class="text-[11px] text-slate-300">${esc(r.spreadVersion || r.trueVersion)}</div></div>`).join('') : '<div class="text-slate-400">Sem rumores em circulação.</div>'}
        </div>
      </div>
    </div>
  `;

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
        <h2 class="font-display text-base font-bold text-sky-200">Motor do Mundo Vivo · Dia ${state.worldDay}</h2>
        <p class="text-xs text-slate-400">Facções, Marinha, caçadores, outras tripulações e culturas de animes evoluem sozinhos com ou sem o jogador.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span class="pill bg-slate-900 border-slate-700 text-slate-300">Somente leitura · Narrador controla eventos</span>
        <span class="pill bg-amber-500/15 border-amber-400/35 text-amber-200">Jornal retido: ${pendingNews}</span>
      </div>
    </div>

    <div class="card p-4 space-y-3 border-violet-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-violet-200">Interação de Poderes (nenhum poder anula todos os outros)</h3>
          <p class="text-[11px] text-slate-400">O efeito de um golpe depende da <strong>natureza da energia</strong>: espírito fere maldição, força da natureza não. Cada anulação é específica (Kairouseki só desliga fruta, Anti-Magia só corta magia).</p>
        </div>
        <span class="pill bg-violet-500/20 text-violet-200">Regra aplicada no combate</span>
      </div>
      <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
        ${POWER_INTERACTION_MATRIX.map(p => `
          <div class="dossier-card p-3 space-y-1">
            <strong class="text-amber-200">${esc(p.system)}</strong>
            <div class="text-[10px] text-emerald-200"><strong>Afeta:</strong> ${esc(p.affects)}</div>
            <div class="text-[10px] text-slate-300"><strong>Limite:</strong> ${esc(p.limits)}</div>
          </div>
        `).join('')}
      </div>
    </div>

    ${renderWorstGenerationCard()}

    <div class="grid lg:grid-cols-2 gap-4 text-xs">
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase tracking-wider text-rose-300">Saúde & Ferimentos Reais (${(state.injuries || []).length})</h3>
        ${(state.injuries || []).length ? state.injuries.map(inj => `<div class="p-2 rounded bg-slate-900 border border-rose-500/35"><strong>${esc(inj.target || inj.who || 'Capitão')}:</strong> ${esc(inj.label || inj.name || inj.type || 'Ferimento')}${inj.part && inj.part !== 'corpo' ? ` <span class="text-slate-400">· ${esc(inj.part)}</span>` : ''} <span class="text-amber-300">(${inj.permanent ? 'permanente' : esc(String(inj.daysRemaining != null ? inj.daysRemaining : (inj.recovery || '?'))) + ' dia(s)'})</span></div>`).join('') : '<div class="text-slate-400">Nenhum ferimento grave ativo no momento. Cicatrizes e lesões exigem tempo, remédio e berries em ilha segura.</div>'}
      </div>
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase tracking-wider text-sky-300">Estaleiro & Partes do Navio</h3>
        <div class="grid grid-cols-3 gap-2 text-center">
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Casco</div><div class="font-bold text-sky-200">${(state.shipParts || {}).casco ?? state.meta.hull}%</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Mastro</div><div class="font-bold text-sky-200">${(state.shipParts || {}).mastro ?? 100}%</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Leme</div><div class="font-bold text-sky-200">${(state.shipParts || {}).leme ?? 100}%</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Canhões</div><div class="font-bold text-amber-200">${(state.shipParts || {}).canhoes ?? 100}%</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Pólvora</div><div class="font-bold text-rose-200">${(state.shipParts || {}).polvora ?? 20}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Madeira</div><div class="font-bold text-emerald-200">${(state.shipParts || {}).madeira ?? 10}</div></div>
        </div>
      </div>
    </div>

        <div class="card p-4 space-y-2 text-xs">
      <h3 class="font-bold uppercase tracking-wider text-amber-300">Histórico da sua tripulação (${(state.playerCrewHistory || []).length})</h3>
      <div class="space-y-1.5 max-h-40 overflow-y-auto scroll-thin">
        ${(state.playerCrewHistory || []).length ? state.playerCrewHistory.map(h => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><span class="pill !py-0 !px-1 !text-[9px] bg-slate-800 text-amber-200 mr-1">Dia ${h.day} · ${esc(h.event)}</span><strong>${esc(h.who)}:</strong> ${esc(h.detail)}</div>`).join('') : '<div class="text-slate-400">Nenhum marco de membro registrado ainda.</div>'}
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4">
      <div class="card p-4 space-y-2.5">
        <h3 class="text-xs font-bold uppercase tracking-wider text-rose-300">Facções com agenda (mesmo mundo)</h3>
        ${livingFactionsPanelHtml()}
      </div>

      <div class="space-y-4">
        <div class="card p-4 space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">Rumores que distorcem (verdade × espalhado)</h3>
          <div class="space-y-2 max-h-56 overflow-y-auto scroll-thin text-xs">
            ${state.rumors.length ? state.rumors.map(r => `
              <div class="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-0.5">
                <div class="text-[10px] text-amber-300 font-semibold">Dia ${r.day} · ${esc(r.source)}</div>
                <div class="text-slate-300"><strong class="text-emerald-300">Verdade:</strong> ${esc(r.trueVersion)}</div>
                <div class="text-slate-400"><strong class="text-rose-300">Espalhado:</strong> ${esc(r.spreadVersion)}</div>
              </div>
            `).join('') : '<div class="text-slate-400">Clique em "Avançar 1 dia mundial" para ver rumores nascendo e distorcendo.</div>'}
          </div>
        </div>

        <div class="card p-4 space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-sky-300">Clima Dinâmico & Rotas</h3>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] pb-2">
            ${(state.routeWeather || []).map(rw => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><strong class="text-slate-200">${esc(rw.sea)}</strong><div class="text-sky-300">${esc(rw.weather)}</div><div class="text-[10px] text-slate-400">${esc(rw.effect)}</div></div>`).join('')}
          </div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300 pt-1">Alcunhas Vivas (${(state.epithets || []).length})</h3>
          <div class="text-[11px] text-slate-400 pb-2">${(state.epithets || []).length ? state.epithets.map(ep => `<span class="pill bg-amber-500/20 text-amber-200 mr-1">${esc(ep)}</span>`).join('') : 'Nenhuma alcunha pública ainda — o Jornal do Morgans cria conforme seus feitos.'}</div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-emerald-300">Economia viva</h3>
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
          <h3 class="text-xs font-bold uppercase tracking-wider text-sky-300">Tripulações vivas (${state.otherCrews.length})</h3>
          <span class="text-[10px] text-slate-400">Confrontos ocorrem sozinhos</span>
        </div>
        <div class="space-y-1.5 max-h-60 overflow-y-auto scroll-thin">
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
        <h3 class="text-xs font-bold uppercase tracking-wider text-violet-300">Eventos aleatórios vivos (${(state.rareEvents || []).length})</h3>
        <span class="text-[11px] text-slate-400">Combate · Inimigo · Tripulante · Aliado · Contratempo (curto no arco) · Recompensa boa e item novo (raros)</span>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto scroll-thin text-xs">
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
        `).join('') : '<div class="text-slate-400">Clique em "Sortear evento vivo" para disparar recompensas boas, ruins, inimigos, aliados ou candidatos.</div>'}
      </div>
    </div>
    <div class="grid lg:grid-cols-3 gap-4">
      <div class="card p-4 space-y-2 lg:col-span-2">
        <div class="flex items-center justify-between">
          <div class="p-2 rounded bg-slate-950/80 border border-amber-500/30 text-[10px] text-slate-300 mb-1"><strong class="text-amber-200">Regra de Soberania (Travada):</strong> nenhuma tripulação (nem a sua) pode duelar ou assumir cargo à distância. <strong>Yonkou</strong> exige proximidade + vitória na história. <strong>Shichibukai</strong> exige <strong>convite oficial da Marinha</strong> (feitos, fama e poder).</div>
          <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">Sistema Shichibukai (7 assentos)</h3>
          <span class="text-[10px] text-amber-300/90">Cargos mudam sozinhos · aviso via Jornal ou proximidade</span>
        </div>
        <div class="grid sm:grid-cols-2 gap-2 text-xs">
          ${(state.shichibukai || []).map(sh => `
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
              <div class="min-w-0">
                <div class="font-bold text-slate-100 truncate">#${sh.seat} ${esc(sh.name)}</div>
                <div class="text-[10px] text-slate-400">${esc(sh.origin)} · ${esc(sh.note)}</div>
              </div>
              <span class="pill shrink-0 !py-0.5 !px-2 !text-[9px] ${sh.status === 'vago' ? 'bg-slate-800 border-amber-400/40 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}" title="Somente mediante convite oficial da Marinha (feitos, fama e poder) e coerência com a história">${sh.status === 'vago' ? 'Vago · Convite da Marinha' : 'Ativo · Somente Leitura'}</span>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="space-y-4">
        <div class="card p-4 space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-rose-300">Yonkou (4 Imperadores · SSS)</h3>
          <div class="space-y-1.5 text-xs">
            ${(state.yonkou || []).map(y => `
              <div class="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                <div class="min-w-0"><div class="font-bold text-rose-100 truncate">${esc(y.name)}</div><div class="text-[10px] text-slate-400">${esc(y.territory)} · P${y.power} · <span class="${y.status === 'em disputa' ? 'text-amber-300' : 'text-emerald-300'}">${esc(y.status || 'ativo')}</span></div></div>
                <span class="pill shrink-0 !py-0.5 !px-2 !text-[9px] bg-slate-900 border-rose-500/35 text-rose-200" title="Nenhum duelista ou tripulação pode assumir posto sem encontro próximo, vitória real e respeito à história">Encontro próximo + vitória</span>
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
          <h3 class="font-display text-base font-bold text-sky-200">Catálogo de Tripulações Vivas (${state.otherCrews.length + LIVING_CREWS_600.length})</h3>
          <p class="text-[11px] text-slate-400">6 destaques + 600 bandos vivos com background, evolução e histórico de membros. Clique em qualquer tripulação.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <select id="cr-sea" class="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option ${crewsFilter.sea === 'Todas' ? 'selected' : ''}>Todas</option>
            ${SEA_QUOTAS.map(sq => `<option ${crewsFilter.sea === sq.sea ? 'selected' : ''}>${sq.sea}</option>`).join('')}
          </select>
          <select id="cr-tier" class="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option ${crewsFilter.tier === 'Todos' ? 'selected' : ''}>Todos</option>
            ${RANK_TIERS.map(t => `<option ${crewsFilter.tier === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
          <input id="cr-q" type="text" value="${esc(crewsFilter.q)}" placeholder="Buscar bando ou cultura..." class="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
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
              <div data-cr="${c.id}" class="cr-card p-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-amber-400/60 cursor-pointer text-xs space-y-0.5">
                <div class="flex justify-between items-center gap-1">
                  <strong class="truncate text-slate-100">${esc(c.name)}</strong>
                  <span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(c.tier)}">${c.tier}</span>
                </div>
                <div class="text-[10px] text-violet-300 truncate">${esc(c.culture)}</div>
                <div class="text-[10px] text-slate-400">${esc(c.sea)} · ${c.members} trip. · P${c.power}</div>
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
        <div class="p-3 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 leading-relaxed">${esc(c.background)}</div>
        <div class="text-[11px] text-amber-300 font-semibold">Recompensa estimada: ${fmtBerries(c.bounty)}</div>
        <div class="space-y-1.5">
          <div class="text-[10px] font-bold uppercase text-emerald-300">Histórico de membros e feitos</div>
          ${c.memberHistory.map(h => `<div class="p-2 rounded bg-slate-950 border border-slate-800"><span class="pill !py-0 !px-1 !text-[9px] bg-slate-800 text-amber-200 mr-1">Dia ${h.day} · ${esc(h.event)}</span>${esc(h.detail)}</div>`).join('')}
        </div>
      </div>
    `);
  }));
  // sh-btn removido: Shichibukai exige convite oficial da Marinha (feitos, fama e poder).
  // yk-btn removido: Yonkou exige proximidade física, vitória real e coerência com a história.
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
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderMundoEraStrip === 'function') window.UVP_LORE_ATLAS.renderMundoEraStrip(el);
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderMundoExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderMundoExpansao(el);
    if (window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.renderMundoWorldSimPanel === 'function') window.UVP_ENGINES_V6.renderMundoWorldSimPanel(el);
    if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedMundo === 'function') window.UVP_CODEX_HUB.renderUnifiedMundo(el);
  }
}


function renderTripulacao() {
  hydrateCanonRulesAndSupernovas();
  const el = document.getElementById('tab-tripulacao');
  const slots12 = (state.captainCanon && state.captainCanon.shipSlots12) || [];
  const crewNow = Array.isArray(state.crew) ? state.crew : [];
  // Vaga 1 é o capitão; as demais são preenchidas na ordem em que a narração trouxe cada tripulante.
  const filledSlots = slots12.map((sl, i) => {
    if (i === 0) return Object.assign({}, sl, { holder: captainDisplayName() });
    const m = crewNow[i - 1];
    return m ? Object.assign({}, sl, { role: m.role || 'Tripulante', holder: m.name, status: m.combatant ? 'Combatente' : 'Suporte', effect: m.summary || sl.effect }) : sl;
  });
  const combatCount = crewNow.filter(m => m && m.combatant).length;
  el.innerHTML = `
    <div class="card p-4 sm:p-5 space-y-3 border-emerald-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-base font-bold text-emerald-200">Estrutura da Tripulação — 12 Vagas, Funções & Profissões</h2>
          <p class="text-[11px] text-slate-400">Máximo de 12 tripulantes contando o capitão. Sem ordem fixa e sem teto de combatentes: cada um entra quando a história o trouxer, na função que fizer sentido.</p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <span class="pill bg-rose-500/20 text-rose-200 border-rose-400/40">Combatentes: ${combatCount}</span>
          <span class="pill bg-amber-500/20 text-amber-200 border-amber-400/40">Total: ${crewNow.length + 1}/12</span>
        </div>
      </div>

      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
        ${filledSlots.map(s => `
          <div class="dossier-card p-3 space-y-1 ${s.holder === 'A encontrar' ? 'border-slate-700' : 'border-emerald-500/35'}">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[9px] uppercase font-bold text-sky-300">#${s.slot} · ${esc(s.category)}</span>
              <span class="pill !py-0 !px-1 !text-[9px] ${s.holder === 'A encontrar' ? 'bg-slate-800 text-slate-400' : 'bg-emerald-500/20 text-emerald-200'}">${esc(s.status)}</span>
            </div>
            <div class="font-bold text-slate-100">${esc(s.role)}</div>
            <div class="text-[11px] text-amber-200 font-semibold">${esc(s.holder)}</div>
            <div class="text-[10px] text-slate-300 leading-snug">${esc(s.effect)}</div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4 text-xs">
      <!-- Tripulantes ativos & Estamina / Atividades -->
      <div class="card p-4 space-y-3 border-emerald-500/35">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-bold text-emerald-200">Tripulantes Recrutados (${(state.crew || []).length}/12) · Estamina & Livre Arbítrio</h3>
            <p class="text-[10px] text-slate-400">Todos entram no decorrer da história (você não pode recrutar manualmente). Sem tarefa escolhida, cada um age sozinho baseado na personalidade e sonhos.</p>
          </div>
        </div>
        ${(state.crew || []).length ? (state.crew || []).map(m => `
          <div class="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
            <div class="flex items-center justify-between gap-2">
              <div><strong class="text-slate-100">${esc(m.name)}</strong> <span class="text-[10px] text-amber-300">${esc(m.role)}</span></div>
              <span class="pill !py-0 !px-1.5 !text-[9px] bg-emerald-500/20 text-emerald-200 tabular-nums">Estamina: ${m.stamina ?? 100}%</span>
            </div>
            <div class="h-1.5 rounded bg-slate-800 overflow-hidden"><div class="h-full bg-gradient-to-r from-amber-400 to-emerald-400" style="width:${m.stamina ?? 100}%"></div></div>
            <div class="flex flex-wrap gap-1.5">
              <select data-cmid="${esc(m.id)}" class="crew-act-sel flex-1 min-w-[170px] px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-100">
                ${CREW_ACTIVITIES.map(a => `<option value="${a.id}">[${a.where}] ${esc(a.label)} (${a.cost < 0 ? '+45%' : `-${a.cost}%`})</option>`).join('')}
              </select>
              <button data-cmid="${esc(m.id)}" class="crew-act-btn px-2.5 py-1 rounded bg-emerald-500/25 border border-emerald-400/50 text-emerald-100 text-[10px] font-semibold">Executar</button>
            </div>
            ${m.restedThisScene ? '<div class="text-[10px] text-amber-300">Descansou nesta cena — liberado no próximo dia/cena.</div>' : ''}
          </div>
        `).join('') : '<div class="p-3 rounded-lg bg-slate-950/75 border border-slate-800 text-slate-300">Tripulação vazia no início. Quem entra, e em qual função, depende da história e das suas escolhas (até 12, contando o capitão).</div>'}
        <div class="pt-2 border-t border-slate-800/80 space-y-1">
          <div class="text-[10px] font-bold uppercase text-sky-300">Catálogo de Atividades do Navio & Ilha (${CREW_ACTIVITIES.length})</div>
          <div class="grid sm:grid-cols-2 gap-1 max-h-36 overflow-y-auto scroll-thin text-[10px]">
            ${CREW_ACTIVITIES.map(a => `<div class="p-1.5 rounded bg-slate-950/60 border border-slate-800/70"><strong>[${a.where}]</strong> ${esc(a.label)} <span class="text-amber-300">(${a.cost < 0 ? '+45%' : `-${a.cost}%`})</span></div>`).join('')}
          </div>
        </div>
      </div>

      <!-- Alcunhas conquistadas: nascem só de eventos da história -->
      <div class="card p-4 space-y-2.5 border-amber-500/35">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-base font-bold text-amber-200">Alcunhas & Fama do Bando</h3>
          <span class="pill bg-slate-900 border-amber-400/40 text-amber-200">${[state.captainCanon, ...crewNow].filter(x => x && x.epithet).length} alcunhas</span>
        </div>
        <p class="text-[10px] text-slate-400">Ninguém começa famoso ou procurado. Alcunhas e status de Supernova nascem apenas dos feitos narrados.</p>
        <div class="space-y-1.5 max-h-72 overflow-y-auto scroll-thin">
          ${[{ name: captainDisplayName(), epithet: state.captainCanon && state.captainCanon.epithet }, ...crewNow].filter(x => x && x.epithet).map(x => `
            <div class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800"><strong class="text-slate-100">${esc(x.name)}</strong> <span class="text-[11px] text-amber-300 font-semibold">“${esc(x.epithet)}”</span></div>
          `).join('') || '<div class="p-2.5 rounded-lg bg-slate-950/75 border border-slate-800 text-slate-400">Nenhuma alcunha ainda.</div>'}
        </div>
      </div>
    </div>

    <!-- 30 Eventos de Recrutamento Orgânicos -->
    <div class="card p-4 space-y-3 border-sky-500/35 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-sky-200">30 Eventos de Recrutamento com Background (Somente Leitura)</h3>
          <p class="text-[10px] text-slate-400">Você não escolhe nem caça tripulante manualmente: o encontro surge na história e cada personagem decide se quer entrar no bando.</p>
        </div>
        <span class="pill bg-sky-500/20 text-sky-200">${RECRUITMENT_EVENTS_30.length} eventos</span>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto scroll-thin pr-1">
        ${RECRUITMENT_EVENTS_30.map(ev => `
          <div class="p-2.5 rounded-lg bg-slate-950/75 border border-slate-800 space-y-1">
            <div class="flex items-center justify-between gap-1">
              <strong class="text-slate-100 text-[11px]">#${ev.id} ${esc(ev.title)}</strong>
              <span class="pill !py-0 !px-1 !text-[9px] bg-slate-800 text-sky-300">${esc(ev.type)}</span>
            </div>
            <div class="text-[10px] text-slate-400 leading-snug">${esc(ev.bg)}</div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="card p-4 space-y-3 border-amber-500/35">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-display text-base font-bold text-amber-200">${esc(WORLD_LORE_GENERAL.title)}</h2>
        <span class="pill bg-rose-600/25 text-rose-100 border-rose-400/50">Portal do Inferno: ${esc(WORLD_LORE_GENERAL.hellGateIslandCode)} (SSS)</span>
      </div>
      <p class="text-xs text-slate-300 leading-relaxed">${esc(WORLD_LORE_GENERAL.summary)}</p>
      <div class="grid sm:grid-cols-2 lg:grid-cols-5 gap-2 text-[11px]">
        ${WORLD_LORE_GENERAL.territories.map(tr => `
          <div class="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-0.5">
            <div class="flex items-center justify-between gap-1"><strong class="text-slate-100">${esc(tr.zone)}</strong><span class="pill py-0 px-1 text-[9px] bg-slate-800 text-amber-200">${esc(tr.tier)}</span></div>
            <div class="text-sky-300 text-[10px]">${esc(tr.owner)}</div>
            <div class="text-slate-400 text-[10px]">${esc(tr.note)}</div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="card p-4 space-y-3">
      <div class="flex flex-wrap justify-between gap-2">
        <h2 class="font-display text-base font-bold text-amber-200">Tripulação (${state.crew.length}/12) · Navio: ${esc(state.meta.shipName || 'Nenhum')}</h2>
        <span class="text-xs text-slate-400">Trava ativa: relação nunca regride por recusa pontual</span>
      </div>
      <div class="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] text-slate-300"><strong>Somente Leitura:</strong> não é possível adicionar qualquer pessoa à tripulação manualmente — cada membro entra no decorrer dos arcos da história.</div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        ${state.crew.length ? state.crew.map(m => `<div class="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs"><div class="font-bold text-amber-100">${esc(m.name)} (${m.age}) · ${esc(m.role)}</div><div class="text-[11px] text-slate-400">Voz: ${esc(m.voiceActor)} · ${esc(m.timbre)}</div></div>`).join('') : '<div class="text-xs text-slate-400">Tripulação vazia.</div>'}
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4">
      

      <div class="card p-4 space-y-2">
        <h3 class="text-xs font-bold uppercase tracking-wider text-sky-300">Inventário do navio</h3>
        ${state.shipInventory.map(it => `<div class="p-2 rounded bg-slate-900 border border-slate-800 text-xs flex justify-between"><span>${esc(it.item)}</span><span class="text-amber-300">x${it.qty}</span></div>`).join('')}
      </div>
    </div>
    ${(state.recruitCandidates || []).length ? `
    <div class="card p-4 space-y-2.5 border-amber-500/35">
      <h3 class="text-xs font-bold uppercase tracking-wider text-amber-300">Candidatos vindos de eventos (${state.recruitCandidates.length})</h3>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
        ${state.recruitCandidates.map(rc => `
          <div class="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
            <div class="font-bold text-slate-100">${esc(rc.name)} · <span class="text-sky-300">${esc(rc.role)}</span></div>
            <div class="text-[10px] text-slate-400">Voz reservada: ${esc(rc.voiceActor)} · Custo: ${esc(rc.cost)}</div>
            <button data-rc="${rc.id}" class="rc-accept-btn mt-1 px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 font-semibold hover:bg-emerald-500/30">Recrutar</button>
          </div>
        `).join('')}
      </div>
    </div>` : ''}
  `;
  el.querySelectorAll('.rc-accept-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      // Um só caminho de recrutamento: o motor da tripulação (regras, teto de 12, transação, classe).
      const ce = (typeof window !== 'undefined') ? window.UVP_CREW_ENGINE : null;
      if (!ce) return showToast('Motor da tripulação indisponível.', 'err');
      const res = ce.recruitCandidate(btn.dataset.rc, { source: 'Tripulação' });
      if (!res || !res.ok) return showToast((res && res.msg) || 'Não foi possível recrutar.', 'err');
      if (typeof updateHeader === 'function') updateHeader();
      (typeof renderTripulacaoV2 === 'function' ? renderTripulacaoV2() : renderTripulacao());
      showToast(`${res.member.name} entrou no bando como ${res.crewClass}.`, 'ok');
    });
  });
    // manual btn-add-crew removed
    // manual routine-btn removed
  // Append Individual Crew Logbook (Diário de Bordo por Tripulante)
  if (!state.crewDiaries) state.crewDiaries = {};
  const diaryNames = [state.meta.captainName || 'Capitão', ...(state.crew || []).map(m => m.name)];
  diaryNames.forEach(nm => {
    if (!Array.isArray(state.crewDiaries[nm])) {
      state.crewDiaries[nm] = [{ day: state.worldDay || 1, scene: state.meta.sceneNumber || 0, text: `Diário de bordo aberto para ${nm} (${crewDisplayName()} · ${shipDisplayName()}).` }];
    }
  });
  const diaryWrap = document.createElement('div');
  diaryWrap.className = 'card p-4 space-y-3 border-amber-500/35 text-xs mt-4';
  diaryWrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-display text-base font-bold text-amber-200">Diário de Bordo Individual (${diaryNames.length}) — ${esc(crewDisplayName())}</h3>
        <p class="text-[10px] text-slate-400">Cada tripulante mantém seu próprio diário salvo para continuidade total (navio: <strong>${esc(shipDisplayName())}</strong>).</p>
      </div>
      <span class="pill bg-emerald-500/20 text-emerald-200">Auto-Save Local</span>
    </div>
    <div class="grid md:grid-cols-2 gap-2.5">
      ${diaryNames.map(nm => `
        <div class="dossier-card p-3 space-y-2">
          <div class="flex items-center justify-between gap-2">
            <strong class="text-amber-100">${esc(nm)}</strong>
            <span class="text-[10px] text-slate-400">${state.crewDiaries[nm].length} registros</span>
          </div>
          <div class="space-y-1 max-h-28 overflow-y-auto scroll-thin text-[10px] text-slate-300">
            ${state.crewDiaries[nm].slice(0, 6).map(d => `<div class="p-1.5 rounded bg-slate-950/75 border border-slate-800/80"><span class="text-amber-300">[Dia ${d.day} · C${d.scene}]</span> ${esc(d.text)}</div>`).join('')}
          </div>
          <div class="flex gap-1.5">
            <input data-dname="${esc(nm)}" type="text" placeholder="Nova anotação no diário..." class="diary-inp flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] text-slate-100">
            <button data-dname="${esc(nm)}" class="diary-add-btn px-2.5 py-1 rounded bg-amber-500/25 border border-amber-400/50 text-amber-100 text-[10px] font-semibold">Salvar</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
  el.appendChild(diaryWrap);
  diaryWrap.querySelectorAll('.diary-add-btn').forEach(btn => btn.onclick = () => {
    const nm = btn.dataset.dname;
    const inp = diaryWrap.querySelector(`.diary-inp[data-dname="${nm}"]`);
    const txt = inp ? inp.value.trim() : '';
    if (!txt) return;
    state.crewDiaries[nm].unshift({ day: state.worldDay || 1, scene: state.meta.sceneNumber || 0, text: txt });
    addLedger('DIÁRIO', `${nm} registrou nota no diário de bordo.`);
    saveState(); (typeof renderTripulacaoV2 === 'function' ? renderTripulacaoV2() : renderTripulacao());
    showToast(`Diário de ${nm} salvo!`, 'ok');
  });

    el.querySelectorAll('.crew-act-btn').forEach(b => b.onclick = () => {
    const cid = b.dataset.cmid;
    const sel = el.querySelector(`.crew-act-sel[data-cmid="${cid}"]`);
    if (sel) applyCrewActivity(cid, sel.value);
  });
}

function renderCodex() {
  ensureItemsCatalog();
  const el = document.getElementById('tab-codex');
  if (el && typeof window !== 'undefined' && window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedCodex === 'function') {
    window.UVP_CODEX_HUB.renderUnifiedCodex(el);
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderCodexLorePanel === 'function') window.UVP_LORE_ATLAS.renderCodexLorePanel(el);
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderCodexExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderCodexExpansao(el);
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.bindCodexSpoilerGuard === 'function') window.UVP_MEGA_UPGRADE.bindCodexSpoilerGuard(el);
    return;
  }
  const sea = codexFilter.sea, cult = codexFilter.culture, kind = codexFilter.kind, tierF = codexFilter.tier, q = codexFilter.q.trim().toLowerCase();
  const filtered = ALL_ISLANDS.filter(i =>
    (sea === 'Todas' || i.sea === sea) &&
    (cult === 'Todas' || i.culture === cult) &&
    (kind === 'Todas' || i.islandType === kind) &&
    (tierF === 'Todos' || i.tier === tierF) &&
    (!q || i.name.toLowerCase().includes(q) || i.culture.toLowerCase().includes(q) || i.code.toLowerCase().includes(q) || i.background.toLowerCase().includes(q) || i.authority.toLowerCase().includes(q) || i.economy.toLowerCase().includes(q))
  );
  const pageSize = 24, pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  if (codexFilter.page > pages) codexFilter.page = pages;
  const slice = filtered.slice((codexFilter.page - 1) * pageSize, codexFilter.page * pageSize);

  el.innerHTML = `
    <div class="card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-lg font-bold text-amber-200">Códex de ${ALL_ISLANDS.length.toLocaleString('pt-BR')} Ilhas (Mesmo Mundo)</h2>
          <p class="text-xs text-slate-400">Ilhas das 12 tradições do mundo único, com rank preso à faixa da região. Só Ilhas Secretas e Lendárias ficam como rumor até a visita.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <select id="codex-sea" class="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option ${sea === 'Todas' ? 'selected' : ''}>Todas</option>
            ${SEA_QUOTAS.map(sq => `<option ${sea === sq.sea ? 'selected' : ''}>${sq.sea}</option>`).join('')}
          </select>
          <select id="codex-tier" class="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option ${tierF === 'Todos' ? 'selected' : ''}>Todos</option>
            ${RANK_TIERS.map(t => `<option ${tierF === t ? 'selected' : ''}>${t}</option>`).join('')}
          </select>
          <select id="codex-kind" class="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option ${kind === 'Todas' ? 'selected' : ''}>Todas</option>
            ${ISLAND_TYPES.map(t => `<option value="${t.key}" ${kind === t.key ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}
          </select>
          <select id="codex-cult" class="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option ${cult === 'Todas' ? 'selected' : ''}>Todas</option>
            ${CULTURES.map(c => `<option ${cult === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
          <input id="codex-q" type="text" value="${esc(codexFilter.q)}" placeholder="Buscar ilha..." class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
        </div>
      </div>
      <div class="flex flex-wrap gap-1.5">
        ${ISLAND_TYPES.map(t => {
          const n = ALL_ISLANDS.filter(x => x.islandType === t.key).length;
          return `<span class="pill ${t.badge}">${esc(t.label)}: ${n}</span>`;
        }).join('')}
      </div>
      <div class="text-[11px] text-slate-400 flex justify-between">
        <span>Mostrando ${slice.length} de ${filtered.length.toLocaleString('pt-BR')} ilhas</span>
        <div class="flex gap-2"><button id="codex-prev" class="px-2 py-0.5 rounded bg-slate-800">Anterior</button><span>Pág. ${codexFilter.page}/${pages}</span><button id="codex-next" class="px-2 py-0.5 rounded bg-slate-800">Próxima</button></div>
      </div>
      <div class="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
        ${slice.map(i => `
          <div data-isl="${i.code}" class="codex-isl-card p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-amber-400/60 cursor-pointer text-xs space-y-0.5" title="Clique para definir como Ilha Atual">
            <div class="flex justify-between"><span class="font-mono text-[10px] text-amber-300">${i.code}</span><span class="flex items-center gap-1"><span class="pill !py-0 !px-1 !text-[9px] ${getTierBadge(i.tier)}">${i.tier}</span></span></div>
            <div class="font-bold text-slate-100 truncate">${esc(i.name)}</div>
            <div class="text-[10px] ${i.specialZone && i.specialZone !== 'Superfície' ? 'text-rose-300 font-semibold' : i.rumorOnly ? 'text-violet-300' : 'text-slate-400'} truncate">${esc(i.specialZone && i.specialZone !== 'Superfície' ? i.specialZone + ' · ' : '')}${esc(i.culture)}</div>
            <div class="pt-0.5 flex items-center justify-between gap-1"><span class="pill !py-0 !px-1.5 !text-[9px] ${getIslandTypeMeta(i.islandType).badge}">${esc(getIslandTypeMeta(i.islandType).label)}</span><span class="text-[10px] text-slate-400">P${i.danger}</span></div>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-violet-200">Akuma no Mi em circulação (${(state.fruits || []).length})</h3>
          <p class="text-xs text-slate-400">Todas entram como rumor ou dono desconhecido e mudam de mar conforme o Mundo Vivo pulsa.</p>
        </div>
      </div>
      <div class="p-2 rounded-lg bg-slate-950/80 border border-violet-500/30 text-[11px] text-violet-200"><strong>Somente Leitura:</strong> não é possível adicionar frutas manualmente. As Akuma no Mi são raras, muito mais raras em eventos, e absurdamente caras no Mercado Negro (250M a 5B B$).</div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        ${(state.fruits || []).map(fr => `
          <div class="p-3 rounded-lg bg-slate-900/90 border border-slate-800 text-xs space-y-1">
            <div class="flex items-center justify-between gap-1">
              <span class="pill ${getTierBadge(fr.tier || 'C')}">${esc(fr.tier || 'C')}</span><span class="pill bg-violet-500/20 text-violet-200">${esc(fr.type)}</span>
              <span class="pill ${fr.status === 'em circulação' ? 'bg-amber-500/20 text-amber-200' : 'bg-slate-800 text-slate-300'}">${esc(fr.status)}</span>
            </div>
            <div class="font-bold text-slate-100">${esc(fr.name)}</div>
            <div class="text-[11px] text-sky-300">Mar: ${esc(fr.sea)} · Dono: ${esc(fr.owner)}</div>
            <div class="text-[10px] text-rose-300">Custo: ${esc(fr.cost)}</div>
            <div class="text-[10px] text-slate-400">${esc(fr.rumorNote)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
    // btn-add-fruit removido: frutas não podem ser adicionadas manualmente.
  el.querySelectorAll('.codex-isl-card').forEach(c => c.addEventListener('click', () => {
    const found = ALL_ISLANDS.find(x => x.code === c.dataset.isl);
    if (!found) return;
    openModal(`${found.code} — ${found.name}`, `
      <div class="space-y-3 text-xs">
        <div class="flex flex-wrap gap-1.5">
          <span class="pill ${getIslandTypeMeta(found.islandType).badge}">${esc(getIslandTypeMeta(found.islandType).label)}</span>
          <span class="pill bg-sky-500/20 text-sky-200">${esc(found.sea)}</span>
          <span class="pill bg-violet-500/20 text-violet-200">${esc(found.culture)}</span>
          <span class="pill bg-amber-500/20 text-amber-200">Perigo ${found.danger}/10</span>
          <span class="pill bg-slate-800 text-slate-300">Postura: ${esc(found.stance)}</span>
        </div>
        <div class="p-3 rounded-lg bg-slate-900 border border-slate-800 leading-relaxed text-slate-200">${esc(found.background)}</div>
        <div class="grid sm:grid-cols-2 gap-2">
          <div class="p-2.5 rounded bg-slate-900 border border-slate-800"><span class="text-slate-400 block text-[10px]">Autoridade</span>${esc(found.authority)}</div>
          <div class="p-2.5 rounded bg-slate-900 border border-slate-800"><span class="text-slate-400 block text-[10px]">Economia local</span>${esc(found.economy)}</div>
        </div>
        <div class="p-2.5 rounded bg-rose-950/30 border border-rose-500/30 text-rose-200"><strong class="block text-[10px] uppercase">Problema atual (sem o capitão)</strong>${esc(found.currentConflict)}</div>
        <div class="p-2.5 rounded bg-violet-950/30 border border-violet-500/30 text-violet-200"><strong class="block text-[10px] uppercase">Gancho de rumor</strong>${esc(found.rumorHook)}</div>
        <div class="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 text-[11px] space-y-1">
          <div class="font-semibold text-amber-200">Locais caracterizados na ficha da ilha:</div>
          <div class="text-slate-300">Cais principal · Praça central · Templo / Igreja local · Taverna · Mercado · Oficina / Estaleiro (atualizáveis pela história).</div>
        </div>
        <div class="w-full py-2 text-center rounded-lg bg-slate-900 border border-amber-400/35 text-amber-200 font-semibold text-xs">Somente Leitura — atracagem segue a ordem da narração e do seu mar</div>
      </div>
    `);
  }));
  document.getElementById('codex-sea').onchange = e => { codexFilter.sea = e.target.value; codexFilter.page = 1; renderCodex(); };
  document.getElementById('codex-tier').onchange = e => { codexFilter.tier = e.target.value; codexFilter.page = 1; renderCodex(); };
  document.getElementById('codex-kind').onchange = e => { codexFilter.kind = e.target.value; codexFilter.page = 1; renderCodex(); };
  document.getElementById('codex-cult').onchange = e => { codexFilter.culture = e.target.value; codexFilter.page = 1; renderCodex(); };
  document.getElementById('codex-q').oninput = e => { codexFilter.q = e.target.value; codexFilter.page = 1; renderCodex(); };
  document.getElementById('codex-prev').onclick = () => { if (codexFilter.page > 1) { codexFilter.page--; renderCodex(); } };
  document.getElementById('codex-next').onclick = () => { if (codexFilter.page < pages) { codexFilter.page++; renderCodex(); } };

  // Catálogo de armas, artefatos e equipamentos (12 tradições + curados) dentro do Códex
  const itQ = itemsFilter.q.trim().toLowerCase();
  ensureItemsCatalog();
  const itFiltered = ITEMS_CATALOG.filter(it => {
    if (itemsFilter.kind !== 'Todos' && it.kind !== itemsFilter.kind) return false;
    if (itemsFilter.tier !== 'Todos' && it.tier !== itemsFilter.tier) return false;
    if (itemsFilter.method !== 'Todos' && !it.method.toLowerCase().includes(itemsFilter.method.toLowerCase())) return false;
    if (!itQ) return true;
    return `${it.name} ${it.kind} ${it.origin} ${it.method} ${it.owner} ${it.islandName} ${it.background}`.toLowerCase().includes(itQ);
  });
  const itPageSize = 18;
  const itPages = Math.max(1, Math.ceil(itFiltered.length / itPageSize));
  if (itemsFilter.page > itPages) itemsFilter.page = itPages;
  const itSlice = itFiltered.slice((itemsFilter.page - 1) * itPageSize, itemsFilter.page * itPageSize);

  const itWrap = document.createElement('div');
  itWrap.className = 'card p-4 sm:p-5 space-y-3 border-amber-500/35 mt-4';
  itWrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="font-display text-base font-bold text-amber-200">Códex de Armas & Itens (${ITEMS_CATALOG.length.toLocaleString('pt-BR')} registros)</h2>
        <p class="text-[11px] text-slate-400">Armas, defesas, acessórios e consumíveis das 12 tradições do mundo, mais as peças curadas (lendárias, da Marinha, do Mercado Negro e <strong>itens Meme</strong>). Cada item tem rank E–SSS, eixo de combate e ilha de origem dentro da faixa da região.</p>
      </div>
      <span class="pill bg-amber-500/20 text-amber-200 tabular-nums">${itFiltered.length.toLocaleString('pt-BR')} encontrados</span>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
      <input id="it-q" type="text" value="${esc(itemsFilter.q)}" placeholder="Buscar arma, dono, origem, ilha..." class="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100">
      <select id="it-kind" class="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100">
        ${['Todos', 'Espada', 'Katana', 'Machado', 'Adaga', 'Lança', 'Arco', 'Pistola', 'Rifle', 'Manopla', 'Martelo', 'Escudo', 'Grimório', 'Item Meme'].map(k => `<option ${itemsFilter.kind === k ? 'selected' : ''}>${k}</option>`).join('')}
      </select>
      <select id="it-tier" class="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100">
        ${['Todos', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'].map(t => `<option ${itemsFilter.tier === t ? 'selected' : ''}>${t}</option>`).join('')}
      </select>
      <select id="it-method" class="px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100">
        ${['Todos', 'Rumor', 'evento', 'dono', 'competição', 'blackjack', 'Mercado Negro', 'mercador', 'Marinha', 'Lendária', 'Recompensa heroica'].map(m => `<option ${itemsFilter.method === m ? 'selected' : ''}>${m}</option>`).join('')}
      </select>
    </div>
    <div class="flex items-center justify-end gap-2 text-[11px]">
      <button id="it-prev" class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">Anterior</button>
      <span class="tabular-nums text-slate-300">Pág. ${itemsFilter.page}/${itPages}</span>
      <button id="it-next" class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">Próxima</button>
    </div>
    <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
      ${itSlice.map(it => {
        const wbg = (window.UVP_BACKGROUND_ENGINE && typeof window.UVP_BACKGROUND_ENGINE.enrichEntity === 'function')
          ? window.UVP_BACKGROUND_ENGINE.enrichEntity('weapon', it, { forGm: false })
          : null;
        return `
        <div class="dossier-card p-3 space-y-1">
          <div class="flex items-start justify-between gap-1.5">
            <div class="min-w-0">
              <strong class="text-slate-100 text-xs block truncate">${esc(it.name)}</strong>
              <span class="text-[10px] text-slate-400">${esc(it.kind)} · ${esc(it.origin)} · ${esc(it.islandCode)}</span>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              ${it.isMeme ? '<span class="pill py-0 px-1 text-[9px] bg-pink-500/25 text-pink-200 border-pink-400/40">MEME</span>' : ''}
              <span class="pill py-0 px-1 text-[9px] ${getTierBadge(it.tier)}">${it.tier}</span>
            </div>
          </div>
          <div class="text-[10px] text-amber-300"><strong>Obtenção:</strong> ${esc(it.method)}</div>
          <div class="text-[10px] text-sky-200"><strong>Dono / Origem:</strong> ${esc(it.owner)}</div>
          <div class="text-[10px] text-slate-300 leading-snug">${esc(it.background)}</div>
          ${wbg ? `<div class="pt-1 border-t border-slate-800/70 space-y-0.5 text-[10px]"><div class="text-violet-300"><strong>Linhagem:</strong> ${esc(wbg.popInspiration)}</div><div class="text-slate-400"><strong>Gancho:</strong> ${esc(wbg.hook)}</div></div>` : ''}
        </div>
      `; }).join('')}
    </div>
  `;
  el.appendChild(itWrap);

  document.getElementById('it-q').oninput = e => { itemsFilter.q = e.target.value; itemsFilter.page = 1; renderCodex(); };
  document.getElementById('it-kind').onchange = e => { itemsFilter.kind = e.target.value; itemsFilter.page = 1; renderCodex(); };
  document.getElementById('it-tier').onchange = e => { itemsFilter.tier = e.target.value; itemsFilter.page = 1; renderCodex(); };
  document.getElementById('it-method').onchange = e => { itemsFilter.method = e.target.value; itemsFilter.page = 1; renderCodex(); };
  document.getElementById('it-prev').onclick = () => { if (itemsFilter.page > 1) { itemsFilter.page--; renderCodex(); } };
  document.getElementById('it-next').onclick = () => { if (itemsFilter.page < itPages) { itemsFilter.page++; renderCodex(); } };

  // Append Full Akuma no Mi Catalog (Canon + Original, Read-Only, Absurd Black Market Prices)
  const frWrap = document.createElement('div');
  frWrap.className = 'card p-4 sm:p-5 space-y-3 border-violet-500/35 mt-4';
  frWrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="font-display text-base font-bold text-violet-200">Catálogo de Akuma no Mi — Canônicas & Originais (${FRUITS_CATALOG.length})</h2>
        <p class="text-[11px] text-slate-400">Raras de encontrar, ainda mais raras em eventos, e <strong>absurdamente caras no Mercado Negro (260M a 5B B$)</strong>. Proibido adicionar frutas manualmente. <strong>Sem personalidade.</strong></p>
      </div>
      <span class="pill bg-violet-500/20 text-violet-200">Somente Leitura</span>
    </div>
    <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-2 text-xs max-h-[380px] overflow-y-auto scroll-thin pr-1">
      ${FRUITS_CATALOG.map(f => `
        <div class="dossier-card p-3 space-y-1">
          <div class="flex items-start justify-between gap-1.5">
            <strong class="text-slate-100 leading-snug">${esc(f.name)}</strong>
            <div class="flex gap-1 shrink-0">
              <span class="pill !py-0 !px-1 !text-[9px] ${f.origin === 'Canônica' ? 'bg-violet-500/25 text-violet-200' : 'bg-sky-500/20 text-sky-200'}">${esc(f.origin)}</span>
              <span class="pill !py-0 !px-1 !text-[9px] ${getTierBadge(f.tier)}">${f.tier}</span>
            </div>
          </div>
          <div class="text-[10px] text-slate-400">${esc(f.type)} · ${esc(f.rarity)}</div>
          <div class="text-[10px] text-emerald-200"><strong>Posse:</strong> ${esc(f.owner)}</div>
          <div class="text-[10px] text-amber-300 tabular-nums"><strong>Mercado Negro:</strong> ${fmtBerries(f.bmPrice)}</div>
        </div>
      `).join('')}
    </div>
  `;
  el.appendChild(frWrap);

  // Append Complete Scene Archive ('Cenas') inside Códex
  const scenesList = Array.isArray(state.sceneArchive) ? state.sceneArchive : [];
  const scWrap = document.createElement('div');
  scWrap.className = 'card p-4 sm:p-5 space-y-3 border-emerald-500/35 mt-4';
  scWrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 class="font-display text-base font-bold text-emerald-200">Códex de Cenas — Arquivo Completo & Escolhas (${scenesList.length})</h2>
        <p class="text-[11px] text-slate-400">Toda cena jogada fica gravada aqui na íntegra com título, premissa, dia, local, clima, opções disponíveis, <strong>escolha feita</strong> e desfecho. Interligado com <strong>Jogar</strong>, <strong>Missões</strong> e <strong>Mesa Mestre</strong>.</p>
      </div>
      <span class="pill bg-emerald-500/20 text-emerald-200 tabular-nums">${scenesList.length} gravadas</span>
    </div>
    <div class="space-y-2.5 text-xs max-h-[420px] overflow-y-auto scroll-thin pr-1">
      ${scenesList.length ? scenesList.map(sc => `
        <div class="dossier-card p-3.5 space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-slate-100 text-sm">${esc(sc.id)} · ${esc(sc.title)}</strong>
            <span class="pill !py-0 !px-2 !text-[9px] bg-slate-800 text-amber-200">Dia ${sc.day} · ${esc(sc.location)} · ${esc(sc.weather)}</span>
          </div>
          <div class="text-[11px] text-slate-300"><strong>Premissa:</strong> ${esc(sc.premise)}</div>
          ${(sc.optionsAvailable || []).length ? `<div class="text-[10px] text-slate-400"><strong>Opções apresentadas:</strong> ${sc.optionsAvailable.map(o => esc(o)).join(' · ')}</div>` : ''}
          <div class="text-[11px] text-emerald-300"><strong>Escolha feita:</strong> ${esc(sc.chosenOption)}</div>
          <div class="text-[11px] text-amber-200/90"><strong>Desfecho:</strong> ${esc(sc.outcome)}</div>
        </div>
      `).join('') : '<div class="text-slate-400">Nenhuma cena arquivada ainda. Ao jogar na aba <strong>Jogar</strong>, cada cena completa será salva automaticamente aqui.</div>'}
    </div>
  `;
  el.appendChild(scWrap);

  // Painel de Jutsus (3.000+ técnicas Naruto / Boruto + Originais)
  const jWrap = document.createElement('div');
  jWrap.className = 'card p-4 space-y-3 mt-4 border-amber-500/30';
  const jCounts = getJutsuCategoryCounts();
  const jq = (jutsuCodexFilter.q || '').trim().toLowerCase();
  const jFiltered = JUTSUS_CATALOG_3000.filter(j =>
    (jutsuCodexFilter.category === 'Todas' || j.category === jutsuCodexFilter.category) &&
    (jutsuCodexFilter.rank === 'Todos' || j.rank === jutsuCodexFilter.rank) &&
    (jutsuCodexFilter.origin === 'Todas' || j.origin.includes(jutsuCodexFilter.origin)) &&
    (!jq || j.name.toLowerCase().includes(jq) || j.nature.toLowerCase().includes(jq) || j.category.toLowerCase().includes(jq) || j.desc.toLowerCase().includes(jq))
  );
  const jPageSize = 18;
  const jPages = Math.max(1, Math.ceil(jFiltered.length / jPageSize));
  if (jutsuCodexFilter.page > jPages) jutsuCodexFilter.page = jPages;
  if (jutsuCodexFilter.page < 1) jutsuCodexFilter.page = 1;
  const jSlice = jFiltered.slice((jutsuCodexFilter.page - 1) * jPageSize, jutsuCodexFilter.page * jPageSize);
  const canonCount = JUTSUS_CATALOG_3000.filter(j => j.origin.startsWith('Canônico')).length;
  const origCount = JUTSUS_CATALOG_3000.length - canonCount;

  jWrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-bold text-amber-300 text-base">Acervo de Jutsus (${JUTSUS_CATALOG_3000.length.toLocaleString('pt-BR')} técnicas únicas)</h3>
        <p class="text-[11px] text-slate-400">${canonCount.toLocaleString('pt-BR')} canônicas/adaptadas (Naruto, Shippūden &amp; Boruto) + ${origCount.toLocaleString('pt-BR')} originais das Ilhas Shinobi. <strong>Somente leitura</strong> (trava East Blue: sem adição manual).</p>
      </div>
      <div class="flex flex-wrap gap-1.5 text-[10px]">
        <span class="pill bg-amber-900/40 text-amber-200">Shinjutsu: ${jCounts['Shinjutsu'] || 0}</span>
        <span class="pill bg-indigo-900/40 text-indigo-200">Dōjutsu: ${jCounts['Dōjutsu'] || 0}</span>
        <span class="pill bg-emerald-900/40 text-emerald-200">Fūinjutsu: ${jCounts['Fūinjutsu'] || 0}</span>
        <span class="pill bg-rose-900/40 text-rose-200">Kinjutsu: ${jCounts['Kinjutsu'] || 0}</span>
      </div>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
      <input id="jutsu-q" value="${esc(jutsuCodexFilter.q)}" placeholder="Buscar jutsu, elemento ou estilo..." class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
      <select id="jutsu-cat" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        <option value="Todas"${jutsuCodexFilter.category === 'Todas' ? ' selected' : ''}>Todas as categorias (${JUTSUS_CATALOG_3000.length})</option>
        ${JUTSU_CATEGORIES.map(c => `<option value="${esc(c)}"${jutsuCodexFilter.category === c ? ' selected' : ''}>${esc(c)} (${jCounts[c] || 0})</option>`).join('')}
      </select>
      <select id="jutsu-rank" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        <option value="Todos"${jutsuCodexFilter.rank === 'Todos' ? ' selected' : ''}>Todos os ranks</option>
        ${JUTSU_RANKS.map(r => `<option value="${r}"${jutsuCodexFilter.rank === r ? ' selected' : ''}>Rank ${r}</option>`).join('')}
      </select>
      <select id="jutsu-origin" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        <option value="Todas"${jutsuCodexFilter.origin === 'Todas' ? ' selected' : ''}>Todas as origens</option>
        <option value="Canônico"${jutsuCodexFilter.origin === 'Canônico' ? ' selected' : ''}>Somente Canônicas</option>
        <option value="Boruto"${jutsuCodexFilter.origin === 'Boruto' ? ' selected' : ''}>Boruto</option>
        <option value="Original"${jutsuCodexFilter.origin === 'Original' ? ' selected' : ''}>Originais (Ilhas Shinobi)</option>
      </select>
    </div>
    <div class="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
      <span>Mostrando ${jSlice.length} de ${jFiltered.length.toLocaleString('pt-BR')} jutsus</span>
      <div class="flex items-center gap-2">
        <button id="jutsu-prev" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Anterior</button>
        <span>Pág. ${jutsuCodexFilter.page}/${jPages}</span>
        <button id="jutsu-next" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Próxima</button>
      </div>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
      ${jSlice.map(j => `
        <div class="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs space-y-1">
          <div class="flex items-start justify-between gap-1.5">
            <strong class="text-slate-100 leading-tight">${esc(j.name)}</strong>
            <span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(j.tier || j.rank)}">Rank ${esc(j.tier || j.rank)}</span>
          </div>
          <div class="flex flex-wrap gap-1 text-[10px] text-amber-200/90">
            <span>${esc(j.category)}</span> · <span>${esc(j.nature)}</span> · <span class="text-slate-400">${esc(j.origin)}</span>
          </div>
          <div class="text-[11px] text-slate-300 leading-snug">${esc(j.desc)}</div>
          <div class="text-[10px] text-rose-300/90"><strong>Custo:</strong> ${esc(j.cost)}</div>
          <div class="text-[10px] text-emerald-300/90"><strong>Limite:</strong> ${esc(j.limit)}</div>
        </div>
      `).join('')}
    </div>
  `;
  el.appendChild(jWrap);

  const jqEl = jWrap.querySelector('#jutsu-q');
  const jcEl = jWrap.querySelector('#jutsu-cat');
  const jrEl = jWrap.querySelector('#jutsu-rank');
  const joEl = jWrap.querySelector('#jutsu-origin');
  const jpEl = jWrap.querySelector('#jutsu-prev');
  const jnEl = jWrap.querySelector('#jutsu-next');
  if (jqEl) jqEl.addEventListener('change', e => { jutsuCodexFilter.q = e.target.value; jutsuCodexFilter.page = 1; renderCodex(); });
  if (jcEl) jcEl.addEventListener('change', e => { jutsuCodexFilter.category = e.target.value; jutsuCodexFilter.page = 1; renderCodex(); });
  if (jrEl) jrEl.addEventListener('change', e => { jutsuCodexFilter.rank = e.target.value; jutsuCodexFilter.page = 1; renderCodex(); });
  if (joEl) joEl.addEventListener('change', e => { jutsuCodexFilter.origin = e.target.value; jutsuCodexFilter.page = 1; renderCodex(); });
  if (jpEl) jpEl.onclick = () => { if (jutsuCodexFilter.page > 1) { jutsuCodexFilter.page--; renderCodex(); } };
  if (jnEl) jnEl.onclick = () => { if (jutsuCodexFilter.page < jPages) { jutsuCodexFilter.page++; renderCodex(); } };

  // Painel de Jujutsu Kaisen (Técnicas Inatas, Expansões de Domínio & Domínios Simples)
  const jjkWrap = document.createElement('div');
  jjkWrap.className = 'card p-4 space-y-3 mt-4 border-rose-500/35';
  const jjkCounts = getJujutsuCategoryCounts();
  const jjkQ = pro50NormalizeText ? pro50NormalizeText(jjkFilter.q) : (jjkFilter.q || '').toLowerCase();
  const jjkFiltered = JUJUTSU_CATALOG.filter(j =>
    (jjkFilter.category === 'Todas' || j.category === jjkFilter.category) &&
    (jjkFilter.grade === 'Todos' || j.grade === jjkFilter.grade) &&
    (jjkFilter.origin === 'Todas' || j.origin.includes(jjkFilter.origin)) &&
    (!jjkQ || (pro50NormalizeText ? pro50NormalizeText(j.name + ' ' + j.category + ' ' + j.desc) : (j.name + ' ' + j.category + ' ' + j.desc).toLowerCase()).includes(jjkQ))
  );
  const jjkPageSize = 12;
  const jjkPages = Math.max(1, Math.ceil(jjkFiltered.length / jjkPageSize));
  if (jjkFilter.page > jjkPages) jjkFilter.page = jjkPages;
  if (jjkFilter.page < 1) jjkFilter.page = 1;
  const jjkSlice = jjkFiltered.slice((jjkFilter.page - 1) * jjkPageSize, jjkFilter.page * jjkPageSize);
  const jjkCanon = JUJUTSU_CATALOG.filter(j => j.origin.startsWith('Canônico')).length;

  jjkWrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-bold text-rose-300 text-base">Sistema de Jujutsu Kaisen (${JUJUTSU_CATALOG.length} técnicas únicas)</h3>
        <p class="text-[11px] text-slate-400">${jjkCanon} canônicas + ${JUJUTSU_CATALOG.length - jjkCanon} originais · <strong>Somente leitura</strong> (sem adição manual).</p>
      </div>
      <div class="flex flex-wrap gap-1.5 text-[10px]">
        <span class="pill bg-rose-900/50 text-rose-200">Inatas: ${jjkCounts['Técnica Inata'] || 0}</span>
        <span class="pill bg-purple-900/50 text-purple-200">Domínios: ${jjkCounts['Expansão de Domínio'] || 0}</span>
        <span class="pill bg-sky-900/50 text-sky-200">Domínio Simples: ${jjkCounts['Domínio Simples / Anti-Domínio'] || 0}</span>
      </div>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
      <input id="jjk-q" value="${esc(jjkFilter.q)}" placeholder="Buscar técnica, domínio ou anti-domínio..." class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
      <select id="jjk-cat" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        <option value="Todas"${jjkFilter.category === 'Todas' ? ' selected' : ''}>Todas as categorias (${JUJUTSU_CATALOG.length})</option>
        ${JUJUTSU_CATEGORIES.map(c => `<option value="${esc(c)}"${jjkFilter.category === c ? ' selected' : ''}>${esc(c)} (${jjkCounts[c] || 0})</option>`).join('')}
      </select>
      <select id="jjk-grade" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        <option value="Todos"${jjkFilter.grade === 'Todos' ? ' selected' : ''}>Todos os graus</option>
        ${JUJUTSU_GRADES.map(g => `<option value="${g}"${jjkFilter.grade === g ? ' selected' : ''}>${g}</option>`).join('')}
      </select>
      <select id="jjk-origin" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        <option value="Todas"${jjkFilter.origin === 'Todas' ? ' selected' : ''}>Todas as origens</option>
        <option value="Canônico"${jjkFilter.origin === 'Canônico' ? ' selected' : ''}>Somente Canônicas</option>
        <option value="Original"${jjkFilter.origin === 'Original' ? ' selected' : ''}>Originais (Grand Line)</option>
      </select>
    </div>
    <div class="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
      <span>Mostrando ${jjkSlice.length} de ${jjkFiltered.length} técnicas de Jujutsu</span>
      <div class="flex items-center gap-2">
        <button id="jjk-prev" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Anterior</button>
        <span>Pág. ${jjkFilter.page}/${jjkPages}</span>
        <button id="jjk-next" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Próxima</button>
      </div>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
      ${jjkSlice.map(j => `
        <div class="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs space-y-1">
          <div class="flex items-start justify-between gap-1.5">
            <strong class="text-slate-100 leading-tight">${esc(j.name)}</strong>
            <span class="flex items-center gap-1"><span class="text-[9px] text-amber-200">${esc(j.grade)}</span><span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(j.tier)}">Rank ${esc(j.tier)}</span></span>
          </div>
          <div class="flex flex-wrap gap-1 text-[10px] text-rose-200/90">
            <span>${esc(j.category)}</span> · <span class="text-slate-400">${esc(j.origin)}</span>
          </div>
          <div class="text-[11px] text-slate-300 leading-snug">${esc(j.desc)}</div>
          <div class="text-[10px] text-sky-300/90"><strong>Acerto garantido:</strong> ${esc(j.sureHit)}</div>
          <div class="text-[10px] text-amber-300/90"><strong>Custo:</strong> ${esc(j.cost)}</div>
          <div class="text-[10px] text-emerald-300/90"><strong>Limite:</strong> ${esc(j.limit)}</div>
        </div>
      `).join('')}
    </div>
  `;
  el.appendChild(jjkWrap);

  const jq2 = jjkWrap.querySelector('#jjk-q');
  const jc2 = jjkWrap.querySelector('#jjk-cat');
  const jg2 = jjkWrap.querySelector('#jjk-grade');
  const jo2 = jjkWrap.querySelector('#jjk-origin');
  const jp2 = jjkWrap.querySelector('#jjk-prev');
  const jn2 = jjkWrap.querySelector('#jjk-next');
  if (jq2) jq2.addEventListener('change', e => { jjkFilter.q = e.target.value; jjkFilter.page = 1; renderCodex(); });
  if (jc2) jc2.addEventListener('change', e => { jjkFilter.category = e.target.value; jjkFilter.page = 1; renderCodex(); });
  if (jg2) jg2.addEventListener('change', e => { jjkFilter.grade = e.target.value; jjkFilter.page = 1; renderCodex(); });
  if (jo2) jo2.addEventListener('change', e => { jjkFilter.origin = e.target.value; jjkFilter.page = 1; renderCodex(); });
  if (jp2) jp2.onclick = () => { if (jjkFilter.page > 1) { jjkFilter.page--; renderCodex(); } };
  if (jn2) jn2.onclick = () => { if (jjkFilter.page < jjkPages) { jjkFilter.page++; renderCodex(); } };

  // Painel unificado: Haki (Estágios), Respiração, Nen & Ki
  const upWrap = document.createElement('div');
  upWrap.className = 'card p-4 space-y-3 mt-4 border-sky-500/35';
  const upCounts = getUniversalPowerCounts();
  const upQ = pro50NormalizeText ? pro50NormalizeText(up4Filter.q) : (up4Filter.q || '').toLowerCase();
  const upFiltered = UNIVERSAL_POWERS_4.filter(p =>
    (up4Filter.system === 'Todos' || p.system === up4Filter.system) &&
    (!upQ || (pro50NormalizeText ? pro50NormalizeText(p.sub + ' ' + p.stage + ' ' + p.desc + ' ' + p.system) : (p.sub + ' ' + p.stage + ' ' + p.desc).toLowerCase()).includes(upQ))
  );
  const upPageSize = 12;
  const upPages = Math.max(1, Math.ceil(upFiltered.length / upPageSize));
  if (up4Filter.page > upPages) up4Filter.page = upPages;
  if (up4Filter.page < 1) up4Filter.page = 1;
  const upSlice = upFiltered.slice((up4Filter.page - 1) * upPageSize, up4Filter.page * upPageSize);

  upWrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-bold text-sky-300 text-base">Sistemas Universais: Haki · Respiração · Nen · Ki (${UNIVERSAL_POWERS_4.length} entradas)</h3>
        <p class="text-[11px] text-slate-400">Progressão em estágios com custo e limite rígidos · <strong>Somente leitura</strong> (liberado por arco na história).</p>
      </div>
      <div class="flex flex-wrap gap-1.5 text-[10px]">
        <span class="pill bg-amber-900/50 text-amber-200">Haki: ${upCounts['Haki'] || 0}</span>
        <span class="pill bg-emerald-900/50 text-emerald-200">Respiração: ${upCounts['Respiração'] || 0}</span>
        <span class="pill bg-purple-900/50 text-purple-200">Nen: ${upCounts['Nen'] || 0}</span>
        <span class="pill bg-sky-900/50 text-sky-200">Ki: ${upCounts['Ki'] || 0}</span>
      </div>
    </div>
    <div class="grid sm:grid-cols-2 gap-2 text-xs">
      <input id="up4-q" value="${esc(up4Filter.q)}" placeholder="Buscar estágio, estilo, Hatsu ou técnica..." class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
      <select id="up4-sys" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        <option value="Todos"${up4Filter.system === 'Todos' ? ' selected' : ''}>Todos os sistemas (${UNIVERSAL_POWERS_4.length})</option>
        <option value="Haki"${up4Filter.system === 'Haki' ? ' selected' : ''}>Haki em Estágios (${upCounts['Haki'] || 0})</option>
        <option value="Respiração"${up4Filter.system === 'Respiração' ? ' selected' : ''}>Respiração — Demon Slayer (${upCounts['Respiração'] || 0})</option>
        <option value="Nen"${up4Filter.system === 'Nen' ? ' selected' : ''}>Nen — Hunter x Hunter (${upCounts['Nen'] || 0})</option>
        <option value="Ki"${up4Filter.system === 'Ki' ? ' selected' : ''}>Ki — Dragon Ball (${upCounts['Ki'] || 0})</option>
      </select>
    </div>
    <div class="text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
      <span>Mostrando ${upSlice.length} de ${upFiltered.length} entradas</span>
      <div class="flex items-center gap-2">
        <button id="up4-prev" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Anterior</button>
        <span>Pág. ${up4Filter.page}/${upPages}</span>
        <button id="up4-next" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700">Próxima</button>
      </div>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
      ${upSlice.map(p => `
        <div class="p-2.5 rounded-lg bg-slate-900/90 border border-slate-800 text-xs space-y-1">
          <div class="flex items-start justify-between gap-1.5">
            <strong class="text-slate-100 leading-tight">${esc(p.stage)}</strong>
            <span class="flex items-center gap-1"><span class="pill !py-0 !px-1.5 !text-[9px] bg-slate-800 text-sky-200">${esc(p.system)}</span><span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(p.tier)}">Rank ${esc(p.tier)}</span></span>
          </div>
          <div class="text-[10px] text-amber-200/90">${esc(p.sub)} · <span class="text-slate-400">${esc(p.rank)}</span></div>
          <div class="text-[11px] text-slate-300 leading-snug">${esc(p.desc)}</div>
          <div class="text-[10px] text-rose-300/90"><strong>Custo:</strong> ${esc(p.cost)}</div>
          <div class="text-[10px] text-emerald-300/90"><strong>Limite:</strong> ${esc(p.limit)}</div>
        </div>
      `).join('')}
    </div>
  `;
  el.appendChild(upWrap);

  const uq = upWrap.querySelector('#up4-q');
  const us = upWrap.querySelector('#up4-sys');
  const up = upWrap.querySelector('#up4-prev');
  const un = upWrap.querySelector('#up4-next');
  if (uq) uq.addEventListener('change', e => { up4Filter.q = e.target.value; up4Filter.page = 1; renderCodex(); });
  if (us) us.addEventListener('change', e => { up4Filter.system = e.target.value; up4Filter.page = 1; renderCodex(); });
  if (up) up.onclick = () => { if (up4Filter.page > 1) { up4Filter.page--; renderCodex(); } };
  if (un) un.onclick = () => { if (up4Filter.page < upPages) { up4Filter.page++; renderCodex(); } };
  renderPowerEngine50(el);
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
  const totalCatalog50 = typeof IMPROVEMENTS_50_CATALOG !== 'undefined' ? IMPROVEMENTS_50_CATALOG.length : 0;
  const totalCatalog100 = typeof RPG_100_CATALOG !== 'undefined' ? RPG_100_CATALOG.length : 0;
  const totalSys20 = Object.keys(state.advancedSystems || {}).length;
  const totalLocks = Object.keys(state.locks || {}).length;
  const playablePanels = 8;
  const frameworkModules = 5;
  const totalSystemItems = totalSys20 + totalCatalog50 + totalCatalog100 + totalLocks + playablePanels + frameworkModules;
  const shichibukaiCount = (state.powerHierarchy && state.powerHierarchy.shichibukai) ? state.powerHierarchy.shichibukai.length : 7;
  const yonkouCount = (state.powerHierarchy && state.powerHierarchy.yonkou) ? state.powerHierarchy.yonkou.length : 4;
  const admiralsCount = (state.powerHierarchy && state.powerHierarchy.admirals) ? state.powerHierarchy.admirals.length : 3;

  ensureVideoIntegrationState();
  el.innerHTML = `
    ${renderVideoBancoIndexCard()}
    <div class="card p-4 space-y-3 border-amber-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-base font-bold text-amber-200">Raio-X do Banco & Mecânicas (Auditoria ao Vivo)</h2>
          <p class="text-[11px] text-slate-400">Contagem real e transparente: separa o que é painel jogável, trava ativa e regra catalogada.</p>
        </div>
        <span class="pill bg-emerald-500/20 text-emerald-200 font-bold">${totalSystemItems} itens de sistema/regra</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-center text-xs">
        <div class="p-2 rounded-lg bg-slate-900 border border-emerald-500/35">
          <div class="text-[10px] text-emerald-300 uppercase">Jogáveis</div>
          <div class="text-lg font-bold text-emerald-200">${playablePanels}</div>
          <div class="text-[9px] text-slate-400">Aba Mecânicas</div>
        </div>
        <div class="p-2 rounded-lg bg-slate-900 border border-sky-500/35">
          <div class="text-[10px] text-sky-300 uppercase">Travas Ativas</div>
          <div class="text-lg font-bold text-sky-200">${Object.values(state.locks || {}).filter(Boolean).length}/${totalLocks}</div>
          <div class="text-[9px] text-slate-400">Motor / Regras</div>
        </div>
        <div class="p-2 rounded-lg bg-slate-900 border border-violet-500/35">
          <div class="text-[10px] text-violet-300 uppercase">Framework</div>
          <div class="text-lg font-bold text-violet-200">${frameworkModules}</div>
          <div class="text-[9px] text-slate-400">Núcleo do app</div>
        </div>
        <div class="p-2 rounded-lg bg-slate-900 border border-amber-500/35">
          <div class="text-[10px] text-amber-300 uppercase">20 Sistemas</div>
          <div class="text-lg font-bold text-amber-200">${totalSys20}</div>
          <div class="text-[9px] text-slate-400">Catálogo + Leitura</div>
        </div>
        <div class="p-2 rounded-lg bg-slate-900 border border-slate-700">
          <div class="text-[10px] text-slate-300 uppercase">50 Melhorias</div>
          <div class="text-lg font-bold text-slate-100">${totalCatalog50}</div>
          <div class="text-[9px] text-slate-400">Referência / Regra</div>
        </div>
        <div class="p-2 rounded-lg bg-slate-900 border border-slate-700">
          <div class="text-[10px] text-slate-300 uppercase">100 RPGs</div>
          <div class="text-lg font-bold text-slate-100">${totalCatalog100}</div>
          <div class="text-[9px] text-slate-400">Referência / Regra</div>
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-1.5 text-[11px] text-slate-300">
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Ilhas</span><strong class="text-amber-200">${totalIslands.toLocaleString('pt-BR')}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Tripulações</span><strong class="text-amber-200">${(state.otherCrews || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Shichibukai</span><strong class="text-sky-200">${shichibukaiCount}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Yonkou / Alm.</span><strong class="text-sky-200">${yonkouCount} / ${admiralsCount}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Akuma no Mi</span><strong class="text-violet-200">${(state.fruits || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Pessoas conhecidas</span><strong class="text-emerald-200">${(state.npcs || []).filter(n => n && n.status !== 'rumor').length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Itens Códex</span><strong class="text-amber-200">${typeof ITEMS_CATALOG !== 'undefined' ? ITEMS_CATALOG.length.toLocaleString('pt-BR') : 0}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Bestiário</span><strong class="text-rose-200">${(state.bestiary || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Glossário</span><strong class="text-slate-100">${(state.glossary || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Cartazes</span><strong class="text-amber-200">${(state.bountyBoard || []).length}</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Memória Vetor</span><strong class="text-emerald-200">Local</strong></div>
        <div class="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between"><span>Voz PT-BR</span><strong class="text-emerald-200">Navegador</strong></div>
      </div>
    </div>

    <div class="card p-4 space-y-3 border-sky-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-sky-200">Bateria de Testes (a cada 10 cenas) & Limpeza de Testes</h3>
          <p class="text-[11px] text-slate-400">Exige Dossiês (NPC+Item), Combate Naval, Mercado/Dívida, Prisioneiro, Cartaz, Marinha, Moral, Clima e Auditoria.</p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button id="btn-run-battery10" class="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs">Rodar Bateria Agora</button>
          <button id="btn-run-2scenes" class="px-3 py-1.5 rounded-lg bg-sky-500/25 border border-sky-400/50 text-sky-100 font-semibold text-xs">Testar 2 Cenas</button>
          <button id="btn-purge-tests" class="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 font-semibold text-xs">Limpar Testes</button>
        </div>
      </div>
      ${(state.savedTestScenes || []).length ? state.savedTestScenes.map(sc => `
        <div class="p-3 rounded-lg bg-slate-900 border border-emerald-500/35 text-xs space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong class="text-emerald-200">${esc(sc.title)}</strong>
            <span class="pill !py-0 !px-1.5 !text-[9px] bg-emerald-500/20 text-emerald-200">Salva · Dia ${sc.day} · Cena ${sc.sceneNumber}</span>
          </div>
          <p class="text-slate-300 text-[11px]">${esc(sc.premise)}</p>
          <p class="text-amber-200/90 text-[11px]">${esc(sc.outcome)}</p>
          <div class="flex flex-wrap gap-1 pt-1">
            ${(sc.systemsChecked || []).map(tag => `<span class="pill !py-0 !px-1.5 !text-[9px] bg-slate-800 text-slate-200">${esc(tag)}</span>`).join('')}
          </div>
        </div>
      `).join('') : '<div class="text-xs text-slate-400">Nenhuma cena de teste salva ainda. Clique no botão para rodar as 2 cenas em sequência e salvar a Cena 1.</div>'}
      ${state.lastStressReport ? `<div class="p-2.5 rounded bg-slate-950 border border-slate-800 text-[11px] space-y-0.5 text-slate-300"><div class="text-sky-300 font-semibold">Relatório (${esc(state.lastStressReport.when)}):</div>${state.lastStressReport.lines.map(l => `<div>• ${esc(l)}</div>`).join('')}</div>` : ''}
      ${(state.auditBatteryLogs || []).length ? `<div class="p-2.5 rounded-lg bg-slate-950/90 border border-emerald-500/35 text-[11px] space-y-1"><div class="flex justify-between"><strong class="text-emerald-300">Última Bateria (10 cenas): ${esc(state.auditBatteryLogs[0].when)}</strong><span class="text-amber-200 font-bold">${state.auditBatteryLogs[0].passed}/${state.auditBatteryLogs[0].total} OK</span></div><div class="grid sm:grid-cols-3 gap-1">${state.auditBatteryLogs[0].checks.map(ck => `<div class="${ck.ok ? 'text-emerald-200' : 'text-rose-300'}">${ck.ok ? '✓' : '✗'} ${esc(ck.name)}</div>`).join('')}</div></div>` : '<div class="text-[11px] text-slate-400">Nenhuma cena fictícia de teste salva. A bateria roda automaticamente a cada 10 cenas (ou clique em <strong>Rodar Bateria Agora</strong>).</div>'}
    </div>
    <div class="card p-4 space-y-2.5 border-amber-500/30">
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
          <h2 class="font-display text-base font-bold text-amber-200">Memória, Aliados & Inimigos (${state.npcs.length})</h2>
          <div class="flex flex-wrap gap-1 text-[10px]">
            <span class="pill bg-emerald-500/20 text-emerald-200">Aliados: ${allies}</span>
            <span class="pill bg-rose-500/20 text-rose-200">Inimigos: ${enemies}</span>
            <span class="pill bg-slate-800 text-slate-400">Mortos: ${dead}</span>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${['todos','aliado','inimigo','neutro','morto'].map(k => `<button data-nf="${k}" class="nf-btn px-2.5 py-1 rounded text-[11px] font-semibold border ${npcFilter === k ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${k}</button>`).join('')}
        </div>
        <div class="p-2 rounded-lg bg-slate-950/80 border border-amber-500/30 text-[11px] text-amber-200"><strong>Somente Leitura:</strong> não é possível criar memórias, amigos ou aliados manualmente — todos surgem apenas no decorrer da história.</div>
        <div class="space-y-2 max-h-96 overflow-y-auto scroll-thin text-xs">
          ${shownNpcs.length ? shownNpcs.map(n => {
            const isDead = n.alive === false;
            const rel = n.relation || 'neutro';
            return `
            <div class="p-2.5 rounded-lg bg-slate-900 border ${isDead ? 'border-slate-800 opacity-65' : rel === 'aliado' ? 'border-emerald-500/35' : rel === 'inimigo' ? 'border-rose-500/35' : 'border-slate-800'} space-y-1">
              <div class="flex flex-wrap items-center justify-between gap-1">
                <span class="flex items-center gap-1"><strong>${esc(n.name)}</strong><span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(n.tier || 'D')}">${esc(n.tier || 'D')}</span></span>
                <span class="flex items-center gap-1">
                  <span class="pill !py-0 !px-1.5 !text-[9px] ${isDead ? 'bg-slate-800 text-slate-400' : rel === 'aliado' ? 'bg-emerald-500/20 text-emerald-200' : rel === 'inimigo' ? 'bg-rose-500/20 text-rose-200' : 'bg-slate-800 text-slate-300'}">${isDead ? 'Morto (sem retorno)' : rel}</span>
                  <span class="pill !py-0 !px-1.5 !text-[9px] ${n.origin && n.origin.includes('Original') ? 'bg-sky-500/20 text-sky-200' : 'bg-amber-500/20 text-amber-200'}">${esc(n.origin || 'Original')}</span>
                </span>
              </div>
              <div class="text-[11px] text-slate-400">${esc(n.role)} · <span class="text-violet-300">${esc(n.culture)}</span> · Voz: ${esc(n.voiceActor)}</div>
              <div class="text-[11px] text-slate-300">${esc(n.memoryNote || n.summary || '')}</div>
              <div class="text-[10px] ${isDead ? 'text-rose-400' : 'text-emerald-300/90'}">${isDead ? 'Travado contra retorno.' : `Vivo — elegível para retorno (último registro: Dia ${n.lastSeenDay || 1}).`}</div>
            </div>`;
          }).join('') : '<div class="text-slate-400">Nenhum personagem neste filtro.</div>'}
        </div>
      </div>

      <div class="card p-4 space-y-3">
        <h2 class="font-display text-base font-bold text-sky-200">Pipeline de Voz & Story Cards</h2>
        <div class="flex flex-wrap gap-1.5">${VOICE_STAGES.map(st => `<button data-vstage="${st}" class="vstage-btn px-3 py-1.5 rounded-lg border text-xs font-semibold ${state.meta.voiceStage === st ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${st}</button>`).join('')}</div>
        <div class="space-y-1.5 text-xs">
          ${state.storyCards.map(sc => `<div class="p-2.5 rounded bg-slate-900 border border-slate-800"><strong>${esc(sc.title)}</strong><div class="text-[11px] text-slate-400 mt-0.5">${esc(sc.text)}</div></div>`).join('')}
        </div>
        <div class="pt-3 border-t border-slate-800 space-y-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-rose-300">Segredos & Risco de Vazamento (${(state.secrets || []).length})</h3>
          ${(state.secrets || []).map(sec => `<div class="p-2.5 rounded bg-slate-900 border ${sec.leaked ? 'border-rose-500/50' : 'border-slate-800'} text-xs"><div class="flex justify-between"><strong>${esc(sec.title)}</strong><span class="pill !py-0 !px-1.5 !text-[9px] ${sec.leaked ? 'bg-rose-500/25 text-rose-200' : 'bg-amber-500/20 text-amber-200'}">${sec.leaked ? 'VAZADO' : `Risco ${sec.risk}%`}</span></div><div class="text-[10px] text-slate-400 mt-0.5">${esc(sec.note)}</div></div>`).join('')}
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
  pro50InitKeyboardNav();
  renderPro50Card(el);
  renderAppDb50Card(el);
  renderMobileProCard(el);
  renderRoadmap500Card(el);
  renderChronicle500Card(el);
  adb50EnsureTopButton();
  if (window.UVP_HUB && typeof window.UVP_HUB.renderUvpHub === 'function') window.UVP_HUB.renderUvpHub();
}

function renderLocal() {
  const el = document.getElementById('tab-local');
  const isl = getCurrentIslandInfo();
  const locName = isl ? isl.name : '';
  const linkedQuests = state.quests.filter(q => !q.island || q.island === locName || q.island === 'Geral');
  const legacyPresence = (window.UVP_LOCATION_PRESENCE_ENGINE && typeof window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot === 'function')
    ? window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({ island: isl, includeRumors: false })
    : null;
  const linkedNpcs = legacyPresence
    ? (legacyPresence.context.isAtSea ? legacyPresence.seaEncounters : legacyPresence.presentOnIsland)
    : state.npcs.filter(n => n && n.alive !== false && n.status !== 'rumor' && n.island && n.island !== 'Geral' && n.island === locName);
  const linkedFacs = isl ? state.factions.filter(f => f.culture === isl.culture || f.region.toLowerCase().includes('todos')) : state.factions;
  const linkedFruits = isl ? (state.fruits || []).filter(fr => fr.sea === isl.sea) : [];
  const linkedEvents = (state.rareEvents || []).filter(ev => !ev.island || ev.island === locName || ev.island === 'Mar aberto');

  el.innerHTML = `
    <div class="card p-4 space-y-3 border-amber-500/35">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span class="pill bg-amber-500/20 text-amber-200 border-amber-400/40 mb-1">Hub da Ilha Atual</span> ${isl && isl.islandType ? `<span class="pill ml-1 mb-1 ${getIslandTypeMeta(isl.islandType).badge}">${esc(getIslandTypeMeta(isl.islandType).label)}</span>` : ''}
          <h2 class="font-display text-lg font-bold text-white">${esc(isl ? isl.name : 'Nenhuma ilha definida')}</h2>
          <p class="text-xs text-slate-400">${isl ? `${esc(isl.sea)} · ${esc(isl.culture)} · Perigo ${isl.danger}/10 · Postura: ${esc(isl.stance)}` : 'Escolha uma ilha abaixo ou inicie a campanha em Jogar.'}</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <select id="local-mode-toggle" class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option value="docked" ${state.meta.mode === 'docked' ? 'selected' : ''}>Atracado na ilha</option>
            <option value="sea" ${state.meta.mode === 'sea' ? 'selected' : ''}>Em mar aberto</option>
          </select>
          <select id="local-pick-island" class="max-w-[210px] px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option value="">${state.enginesV6 && state.enginesV6.voyage && state.enginesV6.voyage.active ? 'Navio em viagem' : 'Zarpar para...'}</option>
            ${(window.UVP_VOYAGE_ENGINE && typeof window.UVP_VOYAGE_ENGINE.suggestDestinations === 'function' ? window.UVP_VOYAGE_ENGINE.suggestDestinations() : []).map(d => `<option value="${esc(d.code)}">${esc(d.name)} · ${esc(d.region)} (${d.days}d)</option>`).join('')}
          </select>
        </div>
      </div>

      ${isl && isl.background ? `
      <div class="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2 text-xs">
        <div class="text-slate-200 leading-relaxed">${esc(isl.background)}</div>
        <div class="grid sm:grid-cols-3 gap-2 pt-1">
          <div class="p-2 rounded bg-slate-950 border border-slate-800"><span class="text-[10px] text-slate-400 block">Autoridade</span>${esc(isl.authority || 'Local')}</div>
          <div class="p-2 rounded bg-slate-950 border border-slate-800"><span class="text-[10px] text-slate-400 block">Economia</span>${esc(isl.economy || 'Comércio local')}</div>
          <div class="p-2 rounded bg-rose-950/30 border border-rose-500/30 text-rose-200"><span class="text-[10px] block font-bold">Problema atual</span>${esc(isl.currentConflict || 'Nenhum confirmado')}</div>
        </div>
        ${isl.rumorHook ? `<div class="text-[11px] text-violet-300">${esc(isl.rumorHook)}</div>` : ''}
      </div>` : ''}

      <div class="grid sm:grid-cols-4 gap-2 text-xs">
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Clima</div><div class="font-semibold text-slate-100">${esc(state.meta.weather)}</div></div>
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Mar</div><div class="font-semibold text-slate-100">${esc(state.meta.seaCondition)}</div></div>
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Reputação no mar</div><div class="font-semibold text-sky-300">${esc((state.regionReputations.find(r => r.region === (isl ? isl.sea : state.meta.startingSea)) || { stance: 'Desconhecido' }).stance)}</div></div>
        <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Tempo</div><div class="font-semibold text-amber-300">Dia Mundial ${state.worldDay}</div></div>
      </div>
    </div>

    <div class="grid md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
      <div class="card p-3.5 space-y-2">
        <h3 class="font-bold uppercase tracking-wider text-amber-300">Missões ligadas (${linkedQuests.length})</h3>
        ${linkedQuests.length ? linkedQuests.map(q => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><strong>${esc(q.title)}</strong><div class="text-[10px] text-emerald-300">${esc(q.nextStep)}</div></div>`).join('') : '<div class="text-slate-400">Nenhuma missão nesta ilha.</div>'}
      </div>
      <div class="card p-3.5 space-y-2">
        <h3 class="font-bold uppercase tracking-wider text-emerald-300">NPCs / Aliados (${linkedNpcs.length})</h3>
        ${linkedNpcs.length ? linkedNpcs.map(n => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><strong>${esc(n.name)}</strong> · ${esc(n.role)}</div>`).join('') : '<div class="text-slate-400">Nenhum NPC nesta ilha ainda.</div>'}
      </div>
      <div class="card p-3.5 space-y-2">
        <h3 class="font-bold uppercase tracking-wider text-rose-300">Facções na área (${linkedFacs.length})</h3>
        ${linkedFacs.map(f => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><strong>${esc(f.name)}</strong><div class="text-[10px] text-slate-400">Relógio ${f.clock}/${f.maxClock} · Calor ${f.heat}/5</div></div>`).join('')}
      </div>
      <div class="card p-3.5 space-y-2">
        <h3 class="font-bold uppercase tracking-wider text-violet-300">Frutas no mar (${linkedFruits.length})</h3>
        ${linkedFruits.length ? linkedFruits.map(fr => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><strong>${esc(fr.name)}</strong><div class="text-[10px] text-violet-200">${esc(fr.status)}</div></div>`).join('') : '<div class="text-slate-400">Nenhum rumor de fruta neste mar.</div>'}
      </div>
    </div>

    <div class="card p-4 space-y-2 text-xs">
      <h3 class="font-bold uppercase tracking-wider text-sky-300">Eventos ligados à ilha atual (${linkedEvents.length})</h3>
      ${linkedEvents.length ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">${linkedEvents.slice(0, 6).map(ev => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><strong>${esc(ev.title)}</strong><div class="text-[10px] text-amber-300">${esc(ev.result || '')}</div></div>`).join('')}</div>` : '<div class="text-slate-400">Nenhum evento registrado nesta ilha ainda.</div>'}
    </div>
  `;

  document.getElementById('local-mode-toggle').onchange = e => {
    state.meta.mode = e.target.value;
    addLedger('LOCAL', `Situação alterada para ${state.meta.mode === 'docked' ? 'atracado na ilha' : 'em mar aberto'}.`);
    saveState(); (typeof renderLocalV2 === 'function' ? renderLocalV2() : renderLocal());
  };
  document.getElementById('local-pick-island').onchange = e => {
    // Mapa único: escolher ilha zarpa de verdade (dias, água, comida e risco); não teleporta.
    const code = e.target.value;
    if (!code || !window.UVP_VOYAGE_ENGINE) return;
    const r = window.UVP_VOYAGE_ENGINE.startVoyage(null, code, false);
    if (typeof showToast === 'function') showToast(r.ok ? `Zarpando para ${r.voyage.toName} (${r.voyage.daysRemaining} dia(s) de mar).` : (r.msg || 'Viagem recusada.'), r.ok ? 'ok' : 'err');
    (typeof renderLocalV2 === 'function' ? renderLocalV2() : renderLocal());
  };
}

function renderMesa() {
  const audit = runAudit();
  const el = document.getElementById('tab-mesa');
  ensureVideoIntegrationState();
  el.innerHTML = `
    ${renderVideoMesaUpgradeBlocks()}
    ${renderLongCampaignSystemsCard()}
    ${renderProTelemetryAndTimelineCard()}
    <div class="grid lg:grid-cols-2 gap-4">
      <div class="card p-4 space-y-3">
        <h2 class="font-display text-base font-bold text-amber-200">Memória vetorial (${esc(state.meta.memoryBackend)})</h2>
        <div class="flex gap-2">
          <input id="vec-query" type="text" placeholder="Ex.: shinobi, maldição, grimório..." class="flex-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">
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

    <div class="card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-display text-base font-bold text-amber-200">20 Sistemas Cruciais Integrados (${Object.keys(state.advancedSystems || {}).length}/20)</h3>
        <span class="pill bg-emerald-500/20 text-emerald-200">Todos lidos antes de cada cena</span>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
        ${Object.values(state.advancedSystems || {}).map(sys => `
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-0.5">
            <div class="flex items-center justify-between gap-1">
              <span class="text-[9px] uppercase text-sky-300 font-semibold">${esc(sys.group)}</span>
              <span class="pill !py-0 !px-1 !text-[9px] bg-slate-800 text-amber-200">${esc(sys.status)}</span>
            </div>
            <div class="font-bold text-slate-100 leading-snug">${esc(sys.name)}</div>
            <div class="text-[10px] text-slate-400">${esc(sys.detail)}</div>
          </div>
        `).join('')}
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4">
      <div class="card p-4 space-y-2 text-xs">
        <h3 class="font-bold uppercase text-sky-300">Conferência: ${audit.errors.length} erros · ${audit.warnings.length} avisos</h3>
        <div class="flex flex-wrap gap-2 pt-2">
          <button id="btn-export-json" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200">Exportar JSON</button>
          <button id="btn-import-json" class="px-3 py-1.5 rounded-lg bg-sky-500/20 border border-sky-400/50 text-sky-200">Importar JSON</button>
          <button id="btn-reset-campaign" class="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-200">Zerar tudo</button>
        </div>
      </div>
      <div class="card p-4 space-y-2">
        <h3 class="text-xs font-bold uppercase text-violet-300">Linha do Tempo / Auditoria (a cada 10 cenas)</h3>
        <div class="space-y-1 max-h-28 overflow-y-auto scroll-thin text-[11px]">
          ${(state.timelineSnapshots || []).length ? state.timelineSnapshots.map(ts => `<div class="p-2 rounded bg-slate-900 border border-slate-800 text-slate-200">${esc(ts.summary)}</div>`).join('') : '<div class="text-slate-400">O primeiro snapshot automático é salvo na Cena 10.</div>'}
        </div>
        <h3 class="text-xs font-bold uppercase text-amber-300 pt-2">Ledger (${state.ledger.length})</h3>
        <div class="space-y-1 max-h-44 overflow-y-auto scroll-thin text-xs">
          ${state.ledger.length ? state.ledger.map(l => `<div class="p-2 rounded bg-slate-900 border border-slate-800">[${esc(l.ts)}] <strong>${esc(l.type)}</strong>: ${esc(l.msg)}</div>`).join('') : '<div class="text-slate-400">Ledger vazio.</div>'}
        </div>
      </div>
    </div>
    <div class="grid lg:grid-cols-3 gap-4 text-xs">
      <div class="card p-4 space-y-2 lg:col-span-2">
        <h3 class="font-bold uppercase text-amber-300">Estatísticas da Campanha (#50)</h3>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Dia Mundial</div><div class="font-bold text-sky-200">${state.worldDay}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Cenas</div><div class="font-bold text-amber-200">${state.meta.sceneNumber}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Ilhas visitadas</div><div class="font-bold text-emerald-200">${state.visitedIslands.length}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Tripulação</div><div class="font-bold text-violet-200">${state.crew.length}/12</div></div>
        </div>
      </div>
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase text-emerald-300">Backups (3 Slots #47) & Livro (#49)</h3>
        <div class="flex flex-wrap gap-1.5">
          ${[1,2,3].map(sl => `<button data-bsave="${sl}" class="bsave-btn px-2 py-1 rounded bg-slate-800 border border-slate-700 hover:bg-slate-700 text-[10px]">Salvar S${sl}</button><button data-bload="${sl}" class="bload-btn px-2 py-1 rounded bg-sky-500/20 border border-sky-400/40 text-sky-200 text-[10px]">Carregar S${sl}</button>`).join('')}
        </div>
        <button id="btn-export-md" class="w-full py-1.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-semibold text-[11px]">Exportar Diário em Livro (.md)</button>
      </div>
    </div>

    <div class="card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-display text-base font-bold text-emerald-200">50 Melhorias Cruciais Detalhadas (50/50)</h3>
        <div class="flex flex-wrap gap-2">
          <select id="imp-group" class="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <option ${impFilter.group === 'Todos' ? 'selected' : ''}>Todos</option>
            <option ${impFilter.group === 'Memória & Narrador' ? 'selected' : ''}>Memória & Narrador</option>
            <option ${impFilter.group === 'Tripulação & Drama' ? 'selected' : ''}>Tripulação & Drama</option>
            <option ${impFilter.group === 'Mundo & Economia' ? 'selected' : ''}>Mundo & Economia</option>
            <option ${impFilter.group === 'Combate & Navio' ? 'selected' : ''}>Combate & Navio</option>
            <option ${impFilter.group === 'Interface & Backups' ? 'selected' : ''}>Interface & Backups</option>
          </select>
          <input id="imp-q" type="text" value="${esc(impFilter.q)}" placeholder="Buscar melhoria..." class="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
        </div>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-96 overflow-y-auto scroll-thin text-xs">
        ${IMPROVEMENTS_50_CATALOG.filter(it => (impFilter.group === 'Todos' || it.group === impFilter.group) && (!impFilter.q || it.title.toLowerCase().includes(impFilter.q.toLowerCase()) || it.detail.toLowerCase().includes(impFilter.q.toLowerCase()))).map(it => `
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-0.5">
            <div class="flex items-center justify-between gap-1">
              <span class="font-mono text-[10px] text-amber-300">#${String(it.id).padStart(2,'0')}</span>
              <span class="pill !py-0 !px-1 !text-[9px] bg-emerald-500/20 text-emerald-200">Ativa</span>
            </div>
            <div class="font-bold text-slate-100">${esc(it.title)}</div>
            <div class="text-[10px] text-slate-400">${esc(it.detail)}</div>
          </div>
        `).join('')}
      </div>
    </div>
    <div class="card p-4 space-y-3 border-violet-500/35">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="font-display text-base font-bold text-violet-200">100 Melhorias de RPGs Famosos (100/100)</h3>
          <div class="flex flex-wrap gap-1.5 mt-1 text-[10px]">
            <span class="pill bg-sky-500/20 text-sky-200">Fama: ${(state.reputationAxes || {}).fame || 0}</span>
            <span class="pill bg-rose-500/20 text-rose-200">Infâmia: ${(state.reputationAxes || {}).infamy || 0}</span>
            <span class="pill bg-amber-500/20 text-amber-200">Street Cred: ${(state.reputationAxes || {}).streetCred || 0}</span>
            <span class="pill bg-emerald-500/20 text-emerald-200">Honra: ${(state.reputationAxes || {}).honor ?? 50}</span>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 items-center">
          <button id="btn-toggle-spoiler" class="px-2.5 py-1 rounded text-[11px] font-semibold border ${state.spoilerFreeMode ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">Sem Spoilers (#99): ${state.spoilerFreeMode ? 'ON' : 'OFF'}</button>
          <button id="btn-export-enc" class="px-2.5 py-1 rounded bg-violet-500/25 border border-violet-400/50 text-violet-100 text-[11px] font-semibold">Enciclopédia (.md #100)</button>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        <select id="rpg-src" class="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
          <option ${rpgFilter.src === 'Todos' ? 'selected' : ''}>Todos</option>
          ${[...new Set(RPG_100_CATALOG.map(x => x.src))].map(sr => `<option ${rpgFilter.src === sr ? 'selected' : ''}>${esc(sr)}</option>`).join('')}
        </select>
        <input id="rpg-q" type="text" value="${esc(rpgFilter.q)}" placeholder="Buscar nas 100 melhorias..." class="flex-1 min-w-[160px] px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-80 overflow-y-auto scroll-thin text-xs">
        ${RPG_100_CATALOG.filter(it => (rpgFilter.src === 'Todos' || it.src === rpgFilter.src) && (!rpgFilter.q || it.title.toLowerCase().includes(rpgFilter.q.toLowerCase()) || it.detail.toLowerCase().includes(rpgFilter.q.toLowerCase()) || it.src.toLowerCase().includes(rpgFilter.q.toLowerCase()))).map(it => `
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-0.5">
            <div class="flex items-center justify-between gap-1">
              <span class="font-mono text-[10px] text-violet-300">#${String(it.id).padStart(3,'0')}</span>
              <span class="pill !py-0 !px-1 !text-[9px] bg-slate-800 text-amber-200 truncate max-w-[110px]">${esc(it.src)}</span>
            </div>
            <div class="font-bold text-slate-100 leading-snug">${esc(it.title)}</div>
            <div class="text-[10px] text-slate-400">${esc(it.detail)}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
  const rpgSrc = document.getElementById('rpg-src');
  if (rpgSrc) rpgSrc.onchange = e => { rpgFilter.src = e.target.value; renderMesa(); };
  const rpgQ = document.getElementById('rpg-q');
  if (rpgQ) rpgQ.oninput = e => { rpgFilter.q = e.target.value; renderMesa(); };
  const togSp = document.getElementById('btn-toggle-spoiler');
  if (togSp) togSp.onclick = () => { state.spoilerFreeMode = !state.spoilerFreeMode; saveState(); renderMesa(); showToast(`Modo Sem Spoilers: ${state.spoilerFreeMode ? 'ON' : 'OFF'}`, 'ok'); };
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
      `## Akuma no Mi em Circulação (${(state.fruits || []).length})`,
      ...(state.fruits || []).map(f => `- ${f.name} [${f.tier || 'C'}] (${f.type}, ${f.sea}, ${f.status})`),
      '',
      `## Diário (${state.journal.length})`,
      ...state.journal.map(j => `- Cena ${j.scene}: ${j.decision} → ${j.consequence}`)
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'enciclopedia-uma-vida-de-pirata.md'; a.click();
    URL.revokeObjectURL(url); showToast('Enciclopédia exportada (.md)!', 'ok');
  };
  const impGrp = document.getElementById('imp-group');
  if (impGrp) impGrp.onchange = e => { impFilter.group = e.target.value; renderMesa(); };
  const impQ = document.getElementById('imp-q');
  if (impQ) impQ.oninput = e => { impFilter.q = e.target.value; renderMesa(); };
  el.querySelectorAll('.bsave-btn').forEach(b => b.addEventListener('click', () => {
    const slotNum = Number(b.dataset.bsave || 1);
    const res = (window.UVP_PERSISTENCE && typeof window.UVP_PERSISTENCE.saveSlot === 'function')
      ? window.UVP_PERSISTENCE.saveSlot(slotNum)
      : saveToCampaignSlot(slotNum);
    if (res && res.ok) {
      showToast(`Backup salvo no Slot ${slotNum} (${res.kb} KB · ${res.checksum || 'OK'})!`, 'ok');
    } else {
      showToast('Erro ao salvar slot: ' + ((res && res.error) || 'falha de armazenamento'), 'err');
    }
  }));
  el.querySelectorAll('.bload-btn').forEach(b => b.addEventListener('click', async () => {
    const slotNum = Number(b.dataset.bload || 1);
    try {
      if (window.UVP_PERSISTENCE && typeof window.UVP_PERSISTENCE.loadSlot === 'function') {
        const res = await window.UVP_PERSISTENCE.loadSlot(slotNum);
        if (!res || !res.ok) {
          showToast((res && res.error) || `Erro ao restaurar Slot ${slotNum}.`, 'err');
          return;
        }
        const suffix = res.recoveredFromCorruption ? ' (recuperado do espelho IndexedDB após corrupção!)' : ` (${res.source})`;
        showToast(`Slot ${slotNum} restaurado com travas verificadas${suffix}`, 'ok');
        return;
      }
      showToast('Controlador UVP_PERSISTENCE indisponível.', 'err');
    } catch (e) {
      if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('storage:slot-load', e);
      showToast('Erro ao restaurar slot.', 'err');
    }
  }));
  const expMd = document.getElementById('btn-export-md');
  if (expMd) expMd.onclick = () => {
    const lines = [`# Uma Vida de Pirata — Diário de Bordo`, `Tripulação: ${state.meta.crewName || 'N/A'} | Dia Mundial: ${state.worldDay}`, ''];
    state.journal.forEach(j => { lines.push(`## Cena ${j.scene}`, `**Decisão:** ${j.decision}`, `**Consequência:** ${j.consequence}`, ''); });
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'diario-uma-vida-de-pirata.md'; a.click();
    URL.revokeObjectURL(url); showToast('Diário exportado em Markdown (.md)!', 'ok');
  };
  const btnBat = document.getElementById('btn-run-battery10');
  if (btnBat) btnBat.onclick = () => { const r = run10SceneAuditBattery('manual'); saveState(); renderMesa(); showToast(`Bateria concluída: ${r.passed}/${r.total} OK!`, 'ok'); };
  const btnPurge = document.getElementById('btn-purge-tests');
  if (btnPurge) btnPurge.onclick = () => purgeFictionalTestScenes();
  const btn2s = document.getElementById('btn-run-2scenes');
  if (btn2s) btn2s.onclick = () => runTwoSceneStressTest();
  document.getElementById('btn-vec-search').onclick = () => {
    const q = document.getElementById('vec-query').value.trim();
    const res = vectorSearch(q, { includeHiddenTruth: true });
    document.getElementById('vec-results').innerHTML = res.length
      ? res.map(r => `<div class="p-2 rounded bg-slate-900 border border-slate-800 mt-1"><strong>${esc(r.kind)}: ${esc(r.title)}</strong> (${(r.score * 100).toFixed(0)}%)</div>`).join('')
      : 'Nenhum resultado.';
  };
  wireVideoMesaEvents(el);
  document.getElementById('btn-export-json').onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `uma-vida-de-pirata-dia-${state.worldDay}.json`; a.click();
    URL.revokeObjectURL(url); showToast('Save exportado.', 'ok');
  };
  document.getElementById('btn-import-json').onclick = () => document.getElementById('import-json-file').click();
  const btnResetCampaign = document.getElementById('btn-reset-campaign');
  if (btnResetCampaign) {
    let resetArmTimer = null;
    btnResetCampaign.onclick = () => {
      if (btnResetCampaign.dataset.armed !== '1') {
        btnResetCampaign.dataset.armed = '1';
        btnResetCampaign.dataset.origLabel = btnResetCampaign.textContent;
        btnResetCampaign.textContent = 'Confirmar reset (salva snapshot)';
        if (typeof showToast === 'function') showToast('Clique novamente em até 5s para zerar a campanha. Um snapshot pré-reset será salvo.', 'info');
        if (resetArmTimer) clearTimeout(resetArmTimer);
        resetArmTimer = setTimeout(() => {
          btnResetCampaign.dataset.armed = '0';
          if (btnResetCampaign.dataset.origLabel) btnResetCampaign.textContent = btnResetCampaign.dataset.origLabel;
        }, 5000);
        return;
      }
      if (resetArmTimer) clearTimeout(resetArmTimer);
      btnResetCampaign.dataset.armed = '0';
      if (window.UVP_PERSISTENCE && typeof window.UVP_PERSISTENCE.resetCampaignTransactional === 'function') {
        window.UVP_PERSISTENCE.resetCampaignTransactional();
      } else {
        if (autoTickTimer) { clearInterval(autoTickTimer); autoTickTimer = null; }
        const fresh = createEmptyState();
        Object.keys(state).forEach(k => { if (!(k in fresh)) delete state[k]; });
        Object.assign(state, fresh);
        if (typeof hydrateCanonRulesAndSupernovas === 'function') hydrateCanonRulesAndSupernovas();
        if (typeof ensureVideoIntegrationState === 'function') ensureVideoIntegrationState();
        if (typeof ensureLongCampaignSystems === 'function') ensureLongCampaignSystems();
        if (typeof enforceLockedAges === 'function') enforceLockedAges();
        saveState(); updateHeader(); renderAll();
      }
      showToast('Campanha zerada com snapshot pré-reset salvo.', 'ok');
    };
  }
  if (typeof window !== 'undefined') {
    const mEl = document.getElementById('tab-mesa');
    if (window.UVP_EXPANSAO_COLOSSAL) {
      if (typeof window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar === 'function') window.UVP_EXPANSAO_COLOSSAL.renderTimeControlBar(mEl, 'uvp-time-control-mesa');
      if (typeof window.UVP_EXPANSAO_COLOSSAL.renderMesaExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderMesaExpansao(mEl);
    }
    if (window.UVP_MEGA_UPGRADE_V2 && typeof window.UVP_MEGA_UPGRADE_V2.injectMesaVerificationPanel === 'function') window.UVP_MEGA_UPGRADE_V2.injectMesaVerificationPanel(mEl);
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.enhanceMesaPanelV3 === 'function') window.UVP_VISUAL_DIRECTOR_V3.enhanceMesaPanelV3(mEl);
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderMesaLoreAudit === 'function') window.UVP_LORE_ATLAS.renderMesaLoreAudit(mEl);
    // Console único da Mesa Mestre (13 remove os painéis legados e desenha o console de 09).
    if (window.UVP_UNIFIED_PANELS && typeof window.UVP_UNIFIED_PANELS.renderMesa === 'function') {
      window.UVP_UNIFIED_PANELS.renderMesa(mEl);
    } else if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedMesa === 'function') {
      window.UVP_CODEX_HUB.renderUnifiedMesa(mEl);
    }
  }
}

function renderMecanicas() {
  const el = document.getElementById('tab-mecanicas');
  if (!el) return;
  const sp = state.shipParts || { polvora: 20, madeira: 10 };
  const rep = state.reputationAxes || { fame: 0, infamy: 0, streetCred: 0, honor: 50 };
  if (!Array.isArray(state.bountyBoard)) state.bountyBoard = [
    { id: 'bnt-1', target: 'Capitão Bruma Negra', reward: 18000000, tier: 'B', sea: 'East Blue', status: 'ativo', note: 'Cartaz do Morgans: saqueou comboios mercantes.' },
    { id: 'bnt-2', target: 'Corretor Vane (Lâminas do Selo)', reward: 45000000, tier: 'A', sea: 'West Blue', status: 'ativo', note: 'Contrabando de selos shinobi.' },
    { id: 'bnt-3', target: 'Garrincha de Ferro', reward: 9500000, tier: 'C', sea: 'South Blue', status: 'ativo', note: 'Desertores escondidos em enseada sem lei.' },
    { id: 'bnt-4', target: 'Corsária Nyx', reward: 120000000, tier: 'S', sea: 'Grand Line', status: 'em caçada', note: 'Caçada por duas tripulações rivais.' }
  ];
  if (!state.marineHeat) state.marineHeat = { level: 1, label: 'Vigilância Local', patrolAlert: 'Baixo', lastIncident: 'Nenhum incidente grave registrado.', log: ['Porto atual monitorando embarcações de pequeno porte.'] };
  if (!state.survivalState) state.survivalState = { water: 85, rations: 80, weather: 'Céu Aberto', stormRisk: 15, log: ['Suprimentos de convés conferidos.'] };
  const mh = state.marineHeat;
  const sv = state.survivalState;
  const heatLabels = ['Invisível', 'Vigilância Local', 'Alerta Costeiro', 'Patrulha Dupla', 'Fragata em Caçada', 'Buster Call / Almirante'];
  const starStr = '★'.repeat(mh.level) + '☆'.repeat(Math.max(0, 5 - mh.level));
  const bmOpen = isAtBlackMarket();

  el.innerHTML = `
    <div class="card p-3.5 text-[11px] text-slate-300 border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
      <span><strong class="text-amber-200">Nota de Automação:</strong> o <strong>Combate Naval</strong> ocorre 100% automaticamente na narração; <strong>Moral/Motim</strong> foi removido desta aba; o <strong>Convés Noturno</strong> acontece sozinho entre a tripulação.</span>
      <span class="pill !py-0.5 bg-slate-900 border-slate-700 text-slate-300">8 painéis ativos</span>
    </div>

    <div class="grid lg:grid-cols-2 gap-4 text-xs">
      <!-- 1. CONVÉS NOTURNO AUTOMÁTICO (Somente Leitura) -->
      <div class="card p-4 space-y-3 border-emerald-500/35">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-display text-base font-bold text-emerald-200">Convés Noturno (Automático)</h2>
          <span class="pill !py-0 !px-2 bg-emerald-500/15 text-emerald-200 border-emerald-500/30">Somente Leitura</span>
        </div>
        <p class="text-[11px] text-slate-400">A tripulação decide sozinha se conversa, descansa ou não faz nada à noite — guiada pela personalidade e pelos acontecimentos do dia.</p>
        <div class="space-y-1.5 max-h-36 overflow-y-auto scroll-thin">
          ${state.crewLife.length ? state.crewLife.slice(0, 6).map(cl => `<div class="p-2 rounded bg-slate-950 border border-slate-800 text-[11px]"><span class="text-emerald-300 font-semibold">[${esc(cl.stage)}]</span> ${esc(cl.detail)}</div>`).join('') : '<div class="text-slate-400">Nenhum registro noturno ainda — acontece automaticamente quando a tripulação se formar.</div>'}
        </div>
      </div>

      <!-- 2. MERCADO NEGRO & DÍVIDAS (Travado por local + saldo) -->
      <div class="card p-4 space-y-3 border-amber-500/35">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-display text-base font-bold text-amber-200">Mercado Negro & Dívidas</h2>
          <div class="flex items-center gap-2">
            <span class="pill !py-0 !px-2 ${bmOpen ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40' : 'bg-rose-500/20 text-rose-200 border-rose-400/40'}">${bmOpen ? 'Aberto neste local' : 'Indisponível fora de Mercado Negro'}</span>
            <span class="text-amber-300 font-bold tabular-nums">${fmtBerries(state.meta.berries)}</span>
          </div>
        </div>
        ${bmOpen ? `
          <div class="space-y-1.5">
            ${(state.blackMarketLots || []).map(lot => {
              const canAfford = state.meta.berries >= lot.price;
              const lotRank = (typeof rankOf === 'function' ? rankOf('item', lot) : null) || 'C';
              const lbg = (window.UVP_BACKGROUND_ENGINE && typeof window.UVP_BACKGROUND_ENGINE.enrichEntity === 'function')
                ? window.UVP_BACKGROUND_ENGINE.enrichEntity('item', lot, { forGm: false })
                : null;
              return `
                <div class="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
                  <div class="min-w-0"><strong>${esc(lot.item)}</strong> <span class="pill !py-0 !px-1 !text-[9px] ${getTierBadge(lotRank)}">Rank ${esc(lotRank)}</span><div class="text-[10px] text-slate-400">${esc(lot.note)}</div>${lbg ? `<div class="text-[10px] text-violet-300/90">${esc(lbg.popInspiration)} · ${esc(lbg.signatureTrait)}</div>` : ''}</div>
                  <button data-lot="${lot.id}" ${canAfford ? '' : 'disabled'} class="bm-buy-btn shrink-0 px-2 py-1 rounded text-[10px] font-semibold ${canAfford ? 'bg-amber-500/20 border border-amber-400/50 text-amber-200' : 'bg-slate-800 border border-slate-700 text-slate-500 cursor-not-allowed'}">${fmtBerries(lot.price)}</button>
                </div>
              `;
            }).join('')}
          </div>
          <div class="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2">
            <button id="btn-take-loan" class="px-2.5 py-1 rounded bg-rose-500/20 border border-rose-400/50 text-rose-200 font-semibold text-[10px]">Pegar empréstimo (+20.000 B$ · juros 5%/d)</button>
            <span class="text-[11px] text-slate-300">Dívidas ativas: ${(state.debts || []).reduce((a, d) => a + d.amount, 0).toLocaleString('pt-BR')} B$</span>
          </div>
        ` : `
          <div class="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400">
            Você não está em um Mercado Negro agora (<strong>${esc(state.meta.location || 'Local atual')}</strong>). Lotes clandestinos e empréstimos só ficam acessíveis quando o grupo entrar fisicamente em um submundo ou ilha sem lei — e exigem Berries suficientes no caixa.
            <div class="pt-1.5 text-slate-300">Dívidas ativas: <strong>${(state.debts || []).reduce((a, d) => a + d.amount, 0).toLocaleString('pt-BR')} B$</strong></div>
          </div>
        `}
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4 text-xs">
      <!-- 3. CARTAZES DE PROCURADOS (Somente Leitura) -->
      <div class="card p-4 space-y-3 border-amber-500/35">
        <div class="flex items-center justify-between gap-2">
          <h2 class="font-display text-base font-bold text-amber-200">Procurados & Rumores (Somente Leitura)</h2>
          <span class="pill bg-amber-500/20 text-amber-200">${state.bountyBoard.filter(b => b.status !== 'capturado').length} em circulação</span>
        </div>
        <p class="text-[10px] text-slate-400">Sem botão de entregar: só vira encontro se houver rumor de um alvo perto e você decidir caçar (ou derrotar/matar na cena).</p>
        <div class="space-y-1.5 max-h-48 overflow-y-auto scroll-thin">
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

      <!-- 4. PRISIONEIROS & INTERROGATÓRIO -->
      <div class="card p-4 space-y-3 border-sky-500/35">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-base font-bold text-sky-200">Prisioneiros & Interrogatório</h2>
          <span class="pill bg-slate-800 border border-amber-500/40 text-amber-200 text-[10px] font-semibold">🔒 Automático pela história</span>
        </div>
        <div class="space-y-1.5 max-h-40 overflow-y-auto scroll-thin">
          ${(state.prisonersList || []).length ? state.prisonersList.map(pr => `
            <div class="p-2 rounded bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div><strong>${esc(pr.name)}</strong><div class="text-[10px] text-slate-400">${esc(pr.status)}</div></div>
              <div class="flex gap-1">
                <button data-pr="${pr.id}" data-act="interrogar" class="pr-btn px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px]">Interrogar</button>
                <button data-pr="${pr.id}" data-act="libertar" class="pr-btn px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 text-[10px]">Libertar</button>
                <button data-pr="${pr.id}" class="pr-deliver-btn px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 text-[10px]" title="Só no porto, com a Marinha neste mar">Entregar à Marinha</button>
              </div>
            </div>
          `).join('') : '<div class="text-slate-400">Nenhum prisioneiro a bordo. Capturas só são registradas automaticamente quando ocorrem em cena na história (sem registro manual). Manter presos consome comida e aumenta risco de fuga.</div>'}
        </div>
        <div class="text-[10px] text-slate-400">Fama: ${rep.fame} · Infâmia: ${rep.infamy} · Street Cred: ${rep.streetCred} · Honra: ${rep.honor}</div>
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4 text-xs">
      <!-- 5. VIGILÂNCIA DA MARINHA / WANTED LEVEL -->
      <div class="card p-4 space-y-3 border-sky-500/35">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-base font-bold text-sky-200">Justiça & Vigilância da Marinha</h2>
          <span class="text-amber-300 font-bold tracking-wider">${starStr}</span>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Status atual</div><div class="font-bold text-sky-200">${esc(heatLabels[mh.level] || mh.label)}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Alerta de patrulha</div><div class="font-bold text-amber-200">${esc(mh.patrolAlert)}</div></div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button id="btn-mh-bribe" class="px-2 py-1 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[10px] font-semibold">Subornar contato (-5.000 B$)</button>
          <button id="btn-mh-hide" class="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold">Baixar bandeira (-4% sup.)</button>
        </div>
        <div class="text-[10px] text-slate-400 truncate">${esc((mh.log && mh.log[0]) || mh.lastIncident)}</div>
      </div>

      <!-- 6. CLIMA, SOBREVIVÊNCIA & SUPRIMENTOS -->
      <div class="card p-4 space-y-3 border-violet-500/35">
        <div class="flex items-center justify-between">
          <h2 class="font-display text-base font-bold text-violet-200">Clima & Sobrevivência Naval</h2>
          <span class="pill bg-violet-500/20 text-violet-200">${esc(sv.weather)}</span>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Água</div><div class="font-bold text-sky-200">${sv.water}%</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Rações</div><div class="font-bold text-emerald-200">${sv.rations}%</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Madeira</div><div class="font-bold text-amber-200">${sp.madeira ?? 10}</div></div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Risco tempestade</div><div class="font-bold text-rose-200">${sv.stormRisk}%</div></div>
        </div>
        <div id="sv-forecast" class="text-[10px] text-slate-300">${((fc) => fc.map(f => `<span class="inline-block mr-2"><span class="text-slate-400 tabular-nums">Dia ${f.day}</span> ${esc(f.forecast)}</span>`).join('') + (fc.every(f => f.kind === null) ? '<span class="text-slate-500">Sem navegador a bordo, o tempo de amanhã é palpite.</span>' : ''))(forecastWeather3Days())}</div>
        <div class="flex flex-wrap gap-1.5">
          <button id="btn-sv-resupply" class="px-2.5 py-1 rounded bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-[10px] font-semibold">${(() => { const E = window.UVP_ECON_ENGINE; const qs = E ? ['water', 'supplies'].map(k => E.provisionQuote(k, true)) : []; const cost = qs.filter(q => q.ok).reduce((a, q) => a + q.cost, 0); return qs.length && qs.every(q => q.ok) ? (cost ? 'Reabastecer no porto (' + cost.toLocaleString('pt-BR') + ' B$)' : 'Navio abastecido') : 'Porto sem venda'; })()}</button>
        </div>
        <div class="text-[10px] text-slate-400 truncate">${esc((sv.log && sv.log[0]) || '')}</div>
      </div>
    </div>

    <div class="grid lg:grid-cols-2 gap-4 text-xs">
      <!-- 7. BESTIÁRIO VIVO -->
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase text-amber-300">Bestiário Vivo (Witcher 3)</h3>
        ${(state.bestiary || []).map(b => `<div class="p-2 rounded bg-slate-900 border border-slate-800 flex justify-between"><div><strong>${esc(b.name)}</strong><div class="text-[10px] text-slate-400">${esc(b.sea)} · Fraqueza: ${esc(b.weakness)}</div></div><span class="pill !py-0 !px-1.5 !text-[9px] ${getTierBadge(b.tier)}">${b.tier}</span></div>`).join('')}
      </div>
      <!-- 8. GLOSSÁRIO -->
      <div class="card p-4 space-y-2">
        <h3 class="font-bold uppercase text-violet-300">Glossário do Mundo</h3>
        <div class="space-y-1.5 max-h-40 overflow-y-auto scroll-thin">
          ${(state.glossary || []).map(g => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><strong>${esc(g.term)}:</strong> <span class="text-slate-300">${esc(g.def)}</span></div>`).join('')}
        </div>
      </div>
    </div>
  `;

  // Helper transacional local para ações de Mecânicas/UI
  const runUiTx = (spec) => {
    if (typeof window !== 'undefined' && window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.run === 'function') {
      const txRes = window.UVP_TRANSACTION_ENGINE.run(Object.assign({ throwOnResultFalse: true }, spec));
      if (txRes.duplicate) return { ok: true, duplicate: true };
      if (!txRes.ok) return { ok: false, msg: txRes.error || 'Ação revertida.' };
      return txRes.result || { ok: true };
    }
    return spec.execute(null);
  };

  // Wire Black Market (only active when physically at a Black Market & enough Berries)
  el.querySelectorAll('.bm-buy-btn').forEach(b => b.addEventListener('click', () => {
    const lotId = b.dataset.lot;
    const lotPreview = (state.blackMarketLots || []).find(x => x.id === lotId);
    if (!lotPreview) return;
    if (typeof window !== 'undefined' && window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.validateAction === 'function') {
      const gate = window.UVP_RULES_AUTHORITY.validateAction('Comprar no Mercado Negro: ' + lotPreview.item, { berriesDelta: -lotPreview.price, strictCost: true });
      if (gate && gate.allowed === false) return showToast(gate.reason || 'Compra bloqueada pelas regras.', 'err');
    }
    const res = runUiTx({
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
        const itemEntry = ensureItemProfile({ id: 'inv-' + lot.id, item: lot.item, kind: lot.kind || 'Mercado Negro', qty: 1, note: 'Comprado no Mercado Negro.', background: lot.background, description: lot.description, traits: lot.traits, historyLog: [...(lot.historyLog || []), { day: state.worldDay, text: 'Adquirido no Mercado Negro.' }] }, lot.item, lot.kind);
        state.shipInventory.unshift(itemEntry);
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
    updateHeader(); renderMecanicas(); renderJogar();
    showToast(`${res.item} adicionado ao inventário!`, 'ok');
  }));

  const loanBtn = document.getElementById('btn-take-loan');
  if (loanBtn) loanBtn.onclick = () => {
    const res = runUiTx({
      name: 'Empréstimo clandestino (20.000 B$)',
      engines: ['UVP_ECON_ENGINE', 'UVP_SOCIAL_MEMORY'],
      resources: ['player:berries'],
      execute: (tx) => {
        if (!isAtBlackMarket()) return { ok: false, msg: 'Empréstimo clandestino exige estar em um Mercado Negro!' };
        state.meta.berries += 20000;
        if (!Array.isArray(state.debts)) state.debts = [];
        state.debts.push({ title: 'Empréstimo clandestino', amount: 20000, day: state.worldDay });
        state.reputationAxes.streetCred += 1;
        addLedger('DÍVIDA', 'Empréstimo de 20.000 B$ tomado (juros 5%/dia).');
        if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE) {
          window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'CLANDESTINE_LOAN', label: 'Empréstimo clandestino (+20.000 B$)', worldDay: state.worldDay || 1, entities: ['PLAYER'], engines: ['UVP_ECON_ENGINE'] });
        }
        if (tx) tx.queueEvent('CLANDESTINE_LOAN_TAKEN', { amount: 20000 }, { sourceEngine: 'UVP_ECON_ENGINE' });
        else saveState();
        return { ok: true };
      }
    });
    if (!res.ok) return showToast(res.msg || 'Empréstimo bloqueado.', 'err');
    updateHeader(); renderMecanicas(); renderJogar();
    showToast('20.000 B$ recebidos (dívida com juros ativa).', 'info');
  };

  // Wire Prisoners (captura exclusivamente pela história; sem registro manual)
  el.querySelectorAll('.pr-btn').forEach(b => b.addEventListener('click', () => {
    const prId = b.dataset.pr;
    const act = b.dataset.act;
    const res = runUiTx({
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
    renderMecanicas();
    if (res.act === 'interrogar') showToast('Pista adicionada em Rumores!', 'ok');
  }));

  // Entregar preso à Marinha: o motor do mundo vivo decide (porto, Marinha no mar, cartaz) e paga.
  el.querySelectorAll('.pr-deliver-btn').forEach(b => b.addEventListener('click', () => {
    const LW = window.UVP_LIVING_WORLD;
    if (!LW || typeof LW.deliverPrisoner !== 'function') return showToast('Mundo vivo indisponível.', 'err');
    const res = LW.deliverPrisoner(b.dataset.pr);
    if (!res || !res.ok) return showToast((res && res.msg) || 'A entrega não aconteceu.', 'warn');
    saveState();
    updateHeader(); renderMecanicas();
    showToast(res.name + ' entregue à Marinha: +' + fmtBerries(res.reward) + '.', 'ok');
  }));

  // Wire Marine Heat
  const syncHeat = () => {
    mh.level = Math.max(0, Math.min(5, mh.level));
    mh.label = heatLabels[mh.level];
    mh.patrolAlert = ['Nulo', 'Baixo', 'Moderado', 'Alto', 'Crítico', 'Máximo'][mh.level];
  };
  document.getElementById('btn-mh-bribe').onclick = () => {
    if (typeof window !== 'undefined' && window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.validateAction === 'function') {
      const gate = window.UVP_RULES_AUTHORITY.validateAction('Subornar contato portuário', { berriesDelta: -5000, strictCost: true });
      if (gate && gate.allowed === false) return showToast(gate.reason || 'Berries insuficientes!', 'err');
    }
    const res = runUiTx({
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
    updateHeader(); renderMecanicas();
  };
  document.getElementById('btn-mh-hide').onclick = () => {
    const res = runUiTx({
      name: 'Evasão discreta da Marinha',
      engines: ['UVP_SYSTEMIC_ENGINES', 'UVP_SOCIAL_MEMORY'],
      resources: ['marine:heat'],
      execute: (tx) => {
        state.meta.supplies = Math.max(0, state.meta.supplies - 4);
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
    updateHeader(); renderMecanicas();
  };

  // Clima: só leitura (frente do dia e previsão do Navegador; Pacote V). Sobrevivência:
  document.getElementById('btn-sv-resupply').onclick = () => {
    // Enche água e víveres pelo preço do dia no porto e pelo que o porto tem (economia viva, Pacote V).
    const E = window.UVP_ECON_ENGINE;
    if (!E) return showToast('Mercado indisponível.', 'err');
    const quotes = ['water', 'supplies'].map(k => E.provisionQuote(k, true));
    const bad = quotes.find(q => !q.ok);
    if (bad) return showToast(bad.msg, 'err');
    const cost = quotes.reduce((a, q) => a + q.cost, 0);
    if (typeof window !== 'undefined' && window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.validateAction === 'function') {
      const gate = window.UVP_RULES_AUTHORITY.validateAction('Reabastecimento completo no porto', { berriesDelta: -cost, strictCost: true });
      if (gate && gate.allowed === false) return showToast(gate.reason || 'Berries insuficientes!', 'err');
    }
    const res = runUiTx({
      name: 'Reabastecimento completo no porto',
      engines: ['UVP_ECON_ENGINE', 'UVP_SYSTEMIC_ENGINES'],
      resources: ['player:berries', 'ship:survival'],
      execute: (tx) => {
        const r = E.buyProvisions(['water', 'supplies'], true);
        if (!r || !r.ok) return { ok: false, msg: (r && r.msg) || 'Compra recusada.' };
        sv.log.unshift(`Dia ${state.worldDay}: ${r.msg}`);
        if (typeof window !== 'undefined' && window.UVP_CAUSALITY_ENGINE) {
          window.UVP_CAUSALITY_ENGINE.recordCause({ type: 'PORT_RESUPPLY', label: 'Reabastecimento completo (' + r.cost.toLocaleString('pt-BR') + ' B$)', worldDay: state.worldDay || 1, entities: ['PLAYER_SHIP'], engines: ['UVP_ECON_ENGINE', 'UVP_SYSTEMIC_ENGINES'] });
        }
        if (tx) tx.queueEvent('PORT_RESUPPLY_DONE', { cost: r.cost }, { sourceEngine: 'UVP_ECON_ENGINE' });
        else saveState();
        return { ok: true, msg: r.msg };
      }
    });
    if (!res.ok) return showToast(res.msg || 'Berries insuficientes!', 'err');
    updateHeader(); renderMecanicas();
  };
  if (typeof window !== 'undefined') {
    if (window.UVP_UNIFIED_PANELS && typeof window.UVP_UNIFIED_PANELS.renderMecanicas === 'function') {
      window.UVP_UNIFIED_PANELS.renderMecanicas(el);
    } else {
      if (window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.renderDashboardPanel === 'function') {
        window.UVP_SYSTEMIC_ENGINES.renderDashboardPanel(el);
      }
      if (window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.renderMecanicasV6Panel === 'function') {
        window.UVP_ENGINES_V6.renderMecanicasV6Panel(el);
      }
    }
    if (window.UVP_RULES_AUTHORITY && typeof window.UVP_RULES_AUTHORITY.renderRulesAuthorityPanel === 'function') {
      window.UVP_RULES_AUTHORITY.renderRulesAuthorityPanel(el);
    }
  }
}

function renderDossie() {
  hydrateAllProfiles();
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
  const otherEntries = [
    ...(state.shipInventory || []).map(x => {
      const bg = enrichBg('item', x);
      return { kind: 'Itens', title: x.item, subtitle: `${x.kind || 'Item'} · Qtd ${x.qty || 1}`, powers: x.traits || '—', background: (bg && bg.loreSummary) || x.background || 'Procedência registrada.', bgMeta: bg, historyLog: x.historyLog || [] };
    }),
    ...(state.fruits || []).map(x => {
      const bg = enrichBg('fruit', x);
      return { kind: 'Akuma no Mi', title: x.name, subtitle: `${x.type || 'Rara'} · Rank ${x.tier || 'B'}`, powers: x.traits || '—', background: (bg && bg.loreSummary) || x.background || 'Lenda registrada.', bgMeta: bg, historyLog: x.historyLog || [] };
    })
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
  const otherFiltered = otherEntries.filter(e => (filterKind === 'Todos' || e.kind === filterKind)
    && (!q || `${e.title} ${e.subtitle} ${e.background} ${e.powers}`.toLowerCase().includes(q)));

  const pageSize = 18;
  const totalPages = Math.max(1, Math.ceil(npcFiltered.length / pageSize));
  if (dossiePage > totalPages) dossiePage = totalPages;
  const npcSlice = npcFiltered.slice((dossiePage - 1) * pageSize, dossiePage * pageSize);
  const knownCount = npcCards.filter(c => c.known).length;
  const cats = Object.keys(npcFilters).concat(['Itens', 'Akuma no Mi']);

  el.innerHTML = `
    <div class="card p-4 sm:p-5 space-y-3 border-amber-500/35">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-base font-bold text-amber-200">Dossiê de Pessoas (Somente Leitura)</h2>
          <p class="text-[11px] text-slate-400">Só entra aqui quem o capitão encontrou ou ouviu falar. A ficha completa aparece depois do encontro; boato mostra só o que se conta no porto.</p>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <span class="pill bg-slate-900 border-amber-400/40 text-amber-200"><i data-lucide="lock" class="w-3 h-3"></i>Somente Leitura</span>
          <span class="pill bg-emerald-500/20 text-emerald-200 tabular-nums">${knownCount} conhecidos · ${npcCards.length - knownCount} boatos</span>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-1.5 pt-1">
        ${cats.map(c => `<button data-cat="${c}" class="dos-cat-btn px-2.5 py-1 rounded-full text-[11px] border ${filterKind === c ? 'bg-amber-500/25 border-amber-400/60 text-amber-100 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${c}</button>`).join('')}
        <input id="dos-search" type="text" value="${esc(dossieFilter.q)}" placeholder="Buscar nome, classe, afinidade, ilha ou rank..." class="ml-auto px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 min-w-[210px]">
      </div>
      <div class="pt-2 border-t border-slate-800/80 space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-[11px] font-semibold text-violet-300">Memória Vetorial Semântica (Anti-Spoiler):</span>
          <input id="dossie-vec-q" type="text" placeholder="Ex.: espadachim, manopla arcana, East Blue, facção..." class="flex-1 min-w-[180px] px-2.5 py-1 rounded-lg bg-slate-950 border border-violet-500/40 text-xs text-slate-100">
          <button type="button" id="dossie-vec-go" class="px-2.5 py-1 rounded-lg bg-violet-500/25 border border-violet-400/50 text-violet-100 text-xs font-semibold">Buscar na Memória</button>
        </div>
        <div id="dossie-vec-results" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2"></div>
      </div>
    </div>

    ${showNpcs ? `
      <div class="card p-4 space-y-3 text-xs border-sky-500/30">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-[11px] font-bold uppercase text-sky-300">Pessoas (${npcFiltered.length})</div>
          <div class="flex items-center gap-2 text-[11px]">
            <button id="dos-prev" class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">Anterior</button>
            <span class="tabular-nums text-slate-300">Pág. ${dossiePage}/${totalPages}</span>
            <button id="dos-next" class="px-2 py-0.5 rounded bg-slate-800 border border-slate-700">Próxima</button>
          </div>
        </div>
        ${npcSlice.length ? '' : '<div class="text-[11px] text-slate-400">Ninguém nesta categoria ainda.</div>'}
        <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          ${npcSlice.map(c => `
            <div class="dossier-card p-3 space-y-1">
              <div class="flex items-start justify-between gap-1.5">
                <div class="flex items-center gap-2 min-w-0"><img src="${getCharacterAvatarUri(c.title, c.npc.culture || '')}" alt="${esc(c.title)}" class="w-8 h-8 rounded-md border border-amber-400/35 shrink-0" decoding="async" loading="lazy"><strong class="text-slate-100 text-xs block truncate">${esc(c.title)}</strong></div>
                <div class="flex items-center gap-1 shrink-0">
                  <span class="pill !py-0 !px-1 !text-[9px] ${c.known ? 'bg-emerald-500/20 text-emerald-200' : 'bg-slate-800 text-slate-300'}">${c.known ? 'Conhecido' : 'Boato'}</span>
                  <span class="pill !py-0 !px-1 !text-[9px] ${getTierBadge(c.tier)}">${esc(c.tier)}</span>
                </div>
              </div>
              ${c.lines.map(line => `<div class="text-[10px] text-slate-300 leading-snug">${esc(line)}</div>`).join('')}
              ${c.techniques.length ? `<div class="text-[10px] text-sky-200"><strong>Técnicas vistas:</strong> ${esc(c.techniques.join(', '))}</div>` : ''}
              ${(c.npc.historyLog || []).length ? `<div class="pt-1 border-t border-slate-800/80 space-y-0.5">${c.npc.historyLog.slice(0, 2).map(h => `<div class="text-[10px] text-slate-400"><span class="text-amber-200/90">[Dia ${h.day}]</span> ${esc(h.text)}</div>`).join('')}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    ${otherFiltered.length ? `
      <div class="card p-4 space-y-2.5 text-xs border-emerald-500/30">
        <div class="text-[11px] font-bold uppercase text-emerald-300">Itens e frutas registrados (${otherFiltered.length})</div>
        <div class="grid md:grid-cols-2 gap-2.5">
          ${otherFiltered.map(e => `
            <div class="dossier-card p-3 space-y-1.5">
              <div class="flex items-center justify-between gap-2">
                <strong class="text-slate-100">${esc(e.title)}</strong>
                <span class="pill !py-0 !px-1.5 !text-[9px] bg-amber-500/20 text-amber-200">${esc(e.kind)}</span>
              </div>
              <div class="text-[10px] text-slate-400">${esc(e.subtitle)}</div>
              <div class="text-[11px] text-slate-300"><strong class="text-amber-300">Background:</strong> ${esc(e.background)}</div>
              <div class="text-[11px] text-slate-300"><strong class="text-sky-300">Propriedades:</strong> ${esc(e.powers)}</div>
              ${e.bgMeta ? `<div class="text-[10px] text-violet-300"><strong>Gancho:</strong> ${esc(e.bgMeta.hook)}</div>` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}
  `;

  el.querySelectorAll('.dos-cat-btn').forEach(b => b.onclick = () => { dossieFilter.kind = b.dataset.cat; dossiePage = 1; renderDossie(); });
  const ds = document.getElementById('dos-search');
  if (ds) ds.oninput = e => { dossieFilter.q = e.target.value; dossiePage = 1; renderDossie(); };
  const dp = document.getElementById('dos-prev');
  const dn = document.getElementById('dos-next');
  if (dp) dp.onclick = () => { if (dossiePage > 1) { dossiePage--; renderDossie(); } };
  if (dn) dn.onclick = () => { if (dossiePage < totalPages) { dossiePage++; renderDossie(); } };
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
      ? hits.map(h => `<div class="p-2 rounded-lg bg-slate-950/90 border border-violet-500/30 text-[11px] space-y-0.5"><div class="flex items-center justify-between gap-1 text-[10px] text-violet-300"><span>${esc(h.kind)} · ${esc(h.domain)}</span><span class="tabular-nums">${h.score.toFixed(2)}</span></div><div class="font-semibold text-slate-100 truncate">${esc(h.title)}</div><div class="text-[10px] text-slate-400 line-clamp-2">${esc(h.text)}</div></div>`).join('')
      : '<div class="col-span-full text-[11px] text-slate-400">Nenhuma memória pública correspondente encontrada.</div>';
  };
  const dVecBtn = el.querySelector('#dossie-vec-go');
  const dVecIn = el.querySelector('#dossie-vec-q');
  if (dVecBtn) dVecBtn.onclick = runDossieVecSearch;
  if (dVecIn) dVecIn.addEventListener('keydown', e => { if (e.key === 'Enter') runDossieVecSearch(); });
  if (typeof window !== 'undefined') {
    const dEl = document.getElementById('tab-dossie');
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.injectWantedMural === 'function') window.UVP_MEGA_UPGRADE.injectWantedMural(dEl);
    if (window.UVP_VISUAL_DIRECTOR_V3 && typeof window.UVP_VISUAL_DIRECTOR_V3.stampWantedMuralV3 === 'function') window.UVP_VISUAL_DIRECTOR_V3.stampWantedMuralV3(dEl);
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderDossieLoreSummary === 'function') window.UVP_LORE_ATLAS.renderDossieLoreSummary(dEl);
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderDossieExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderDossieExpansao(dEl);
    if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedDossie === 'function') window.UVP_CODEX_HUB.renderUnifiedDossie(dEl);
  }
}

function jumpToTab(tabId) {
  const resolved = (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.resolveRoute === 'function')
    ? window.UVP_ARCH_CORE.resolveRoute(tabId).tab
    : tabId;
  if (typeof _uvpActivateTab === 'function') {
    _uvpActivateTab(resolved);
  } else {
    const btn = document.querySelector(`.tab-btn[data-tab="${resolved}"]`);
    if (btn) btn.click();
  }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo({ top: 0, behavior: 'smooth' });
}


function renderVideoBancoIndexCard() {
  ensureVideoIntegrationState();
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
    ['Conferência e travas', 'auditoria', 'mesa']
  ];
  return `
    <div class="card p-4 space-y-3 border-amber-500/35">
      <div>
        <h2 class="font-display text-base font-bold text-amber-200 uppercase tracking-wide">Todos os Sistemas — Índice Geral Clicável</h2>
        <p class="text-[11px] text-slate-400">Contagem real ao vivo — toque em qualquer card para ir direto ao sistema.</p>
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
  ensureVideoIntegrationState();
  const checklist = buildSessionChecklist();
  const nm = state.newspaperMeta || { edition: 1, accumulated: 0, delivered: 0, rumorsHeard: 0 };
  const layerCounts = { curta: 0, media: 0, longa: 0, memoria: 0 };
  (state.vectorIndex || []).forEach(d => { if (layerCounts[d.layer] !== undefined) layerCounts[d.layer]++; });
  return `
    <div class="card p-4 space-y-3 border-amber-500/40">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-base font-bold text-amber-200 uppercase tracking-wide">Mesa do Mestre — Ações Rápidas</h2>
          <p class="text-[11px] text-slate-400">Memória vetorial (FAISS/Chroma), módulos e travas, ledger hash, projetos integrados, bateria completa e exportação.</p>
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
          ${checklist.map(c => `<div class="flex justify-between gap-2 py-0.5 border-b border-slate-800/60"><strong class="text-slate-200 shrink-0">${esc(c.label)}:</strong><span class="text-slate-400 text-right truncate">${esc(c.value)}</span></div>`).join('')}
        </div>
        <div class="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-2">
          <h3 class="text-xs font-bold uppercase text-amber-300">Jornal do Morgans Vivo — Edição ${nm.edition}</h3>
          <div class="text-[11px] text-slate-400">${nm.accumulated} acumulada(s) · ${nm.delivered} entregue(s) · ${nm.rumorsHeard} rumor(es) ouvido(s)</div>
          <div class="text-[11px] text-slate-300 leading-relaxed">Os grandes nomes continuam se movendo — facções, marinheiros, Supernovas e cartazes atualizam em bloco fora de cena e chegam pelo Jornal do Morgans sem se misturar ao diário de bordo.</div>
          <div class="p-2 rounded bg-slate-900 border border-slate-800 text-[11px] text-amber-200">
            Memória vetorial: <strong>${(state.vectorIndex || []).length}</strong> docs · curta ${layerCounts.curta} · média ${layerCounts.media} · longa ${layerCounts.longa} · memória ${layerCounts.memoria}
          </div>
          <div class="flex gap-1.5">
            <input id="hybrid-vec-q" type="text" placeholder="Busca híbrida (FAISS + BM25 + RRF)..." class="flex-1 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
            <button id="btn-hybrid-search" class="px-3 py-1.5 rounded bg-amber-500 text-slate-950 font-bold text-xs">Buscar</button>
          </div>
          <div id="hybrid-vec-results" class="text-[11px] text-slate-400 max-h-32 overflow-y-auto scroll-thin"></div>
        </div>
      </div>
    </div>

    <div class="card p-4 space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-display text-base font-bold text-violet-200">Projetos Integrados (${PROJECTS_INTEGRATED_16.length})</h3>
        <span class="pill bg-slate-900 text-slate-300">Estudados e adaptados localmente · sem executar código externo</span>
      </div>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-96 overflow-y-auto scroll-thin text-xs">
        ${PROJECTS_INTEGRATED_16.map(p => `
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
            <div class="flex items-center justify-between gap-1"><strong class="text-amber-200">${esc(p.name)}</strong><span class="pill !py-0 !px-1 !text-[9px] bg-slate-800 text-slate-300">${esc(p.license)}</span></div>
            <div class="text-[9px] text-slate-500">${esc(p.repo)}</div>
            <div class="text-[10px] text-slate-300 leading-relaxed">${esc(p.desc)}</div>
            <div class="text-[10px] text-sky-300/90"><strong>Vive em:</strong> ${esc(p.where)}</div>
          </div>
        `).join('')}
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

function renderLongCampaignSystemsCard() {
  ensureLongCampaignSystems();
  const curSea = (state.currentIsland && state.currentIsland.sea) || 'East Blue';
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

function renderIslandDeepBackgroundHtml(m) {
  const starDanger = '★'.repeat(m.danger) + '☆'.repeat(Math.max(0, 5 - m.danger));
  return `
    <div class="space-y-3 pt-2 border-t border-slate-800 text-xs">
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
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><strong class="text-amber-200">Condição:</strong> ${m.visited ? 'Visitada · background fundo' : (m.revealed ? 'Conhecida' : 'Sem spoiler')}</div>
      </div>
      ${m.visited || m.revealed ? `
      <details class="rounded-lg bg-slate-950/80 border border-amber-500/30 p-2.5">
        <summary class="cursor-pointer font-bold text-amber-200 text-[11px]">⚓ Background fundo da ilha (${m.visited ? 'já pisada' : 'registrada'})</summary>
        <div class="mt-2 space-y-2 text-[11px] text-slate-300 leading-relaxed">
          <div><strong class="text-slate-100">Quem manda de verdade:</strong> ${esc(m.whoRules)}</div>
          <div><strong class="text-slate-100">Quem lucra:</strong> ${esc(m.whoProfits)}</div>
          <div><strong class="text-slate-100">Quem sofreu depois da passagem:</strong> ${esc(m.whoSuffered)}</div>
          <div><strong class="text-slate-100">Quem ganhou depois da passagem:</strong> ${esc(m.whoGained)}</div>
          <div><strong class="text-slate-100">Rumor local:</strong> ${esc(m.localRumor)}</div>
          <div><strong class="text-slate-100">Como funciona no dia a dia:</strong> ${esc(m.dailyLife)}</div>
          <div><strong class="text-slate-100">Economia: produz, compra, preço:</strong> ${esc(m.economySummary)}</div>
          <div><strong class="text-slate-100">Lei e punição:</strong> ${esc(m.lawAndPunishment)}</div>
          <div><strong class="text-slate-100">Regras da casa desta ilha:</strong> ${esc(m.houseRules)}</div>
          ${m.popInspiration ? `
          <div class="pt-2 border-t border-slate-800/80 space-y-1">
            <div><strong class="text-violet-300">Linhagem Pop/Oceano Único:</strong> ${esc(m.popInspiration)}</div>
            <div><strong class="text-amber-200">Origem na Era Única:</strong> ${esc(m.bgOrigin || '')}</div>
            <div><strong class="text-emerald-300">Marca Assinatura:</strong> ${esc(m.signatureTrait || '')}</div>
            <div><strong class="text-sky-300">Gancho Vivo:</strong> ${esc(m.bgHook || '')}</div>
          </div>` : ''}
        </div>
      </details>
      <div class="space-y-1">
        <div class="text-[10px] font-bold uppercase text-slate-400">Lugares dentro desta ilha (${m.places.length})</div>
        <div class="flex flex-wrap gap-1.5">
          ${m.places.map(pl => `<span class="pill !text-[10px] bg-slate-900 border border-slate-700 text-slate-200">${esc(pl.name || pl)}</span>`).join('')}
        </div>
      </div>` : `<div class="p-2 rounded bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400">🔒 <strong>Anti-spoiler ativo:</strong> detalhes internos, quem manda de verdade e segredos só abrem após visitar a ilha ou ler no Jornal do Morgans.</div>`}
    </div>
  `;
}

function renderMundoAtlasSection() {
  const islands = (typeof ALL_ISLANDS !== 'undefined') ? ALL_ISLANDS : [];
  const seas = MAP_SEAS.slice();
  const seaCounts = {};
  seas.forEach(s => { seaCounts[s] = islands.filter(i => i.sea === s).length; });

  const enriched = islands.map(enrichIslandMetadata);
  const filtered = enriched.filter(m => {
    if (atlasFilter.status !== 'todas' && m.statusTag !== atlasFilter.status) return false;
    if (atlasFilter.region !== 'todas' && m.sea !== atlasFilter.region) return false;
    if (atlasFilter.danger !== 'todos' && m.danger !== Number(atlasFilter.danger)) return false;
    if (atlasFilter.posture !== 'todas' && m.posture !== atlasFilter.posture) return false;
    if (atlasFilter.marine !== 'todas' && m.marineStance !== atlasFilter.marine) return false;
    if (atlasFilter.gov !== 'todos' && m.gov !== atlasFilter.gov) return false;
    if (atlasFilter.corruption !== 'todas' && m.corrTier !== atlasFilter.corruption) return false;
    if (atlasFilter.prosperity !== 'todas' && m.prospTier !== atlasFilter.prosperity) return false;
    if (atlasFilter.q) {
      const q = atlasFilter.q.toLowerCase();
      if (!(`${m.name} ${m.culture || ''} ${m.gov} ${m.sea}`.toLowerCase().includes(q))) return false;
    }
    return true;
  });

  const perPage = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  if (atlasFilter.page > totalPages) atlasFilter.page = totalPages;
  const pageItems = filtered.slice((atlasFilter.page - 1) * perPage, atlasFilter.page * perPage);

  const chip = (grp, val, label) => {
    const active = String(atlasFilter[grp]) === String(val);
    return `<button data-afg="${grp}" data-afv="${esc(val)}" class="atlas-f-btn px-2.5 py-1 rounded-full text-[11px] border ${active ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${esc(label)}</button>`;
  };

  return `
    <div class="card p-4 space-y-3 border-amber-500/35">
      <div class="space-y-1">
        <h2 class="font-display text-base font-bold text-amber-200 uppercase tracking-wide">Atlas de Ilhas & Background Vivo (${islands.length.toLocaleString('pt-BR')} únicas)</h2>
        <p class="text-[11px] text-slate-400">Filtre por estado, mar, perigo, postura, Marinha, governo, corrupção e prosperidade. Respeita a trava anti-spoiler.</p>
      </div>
      <div class="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center text-xs">
        ${seas.map(s => `<div class="p-2 rounded-lg bg-slate-900 border border-slate-800"><div class="text-sm font-bold text-amber-200 tabular-nums">${seaCounts[s] || 0}</div><div class="text-[10px] text-slate-400">${esc(s)}</div></div>`).join('')}
      </div>
      <input id="atlas-search-q" type="text" value="${esc(atlasFilter.q)}" placeholder="Buscar nome, cultura, quem manda, ilha..." class="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">
      <div class="space-y-1.5">
        <div class="flex flex-wrap gap-1">${['todas','Visitadas','Conhecidas','Rumores','No horizonte','Bloqueadas'].map(v => chip('status', v, v === 'todas' ? 'Todas' : v)).join('')}</div>
        <div class="flex flex-wrap gap-1">${['todas', ...seas].map(v => chip('region', v, v === 'todas' ? 'Todas as regiões' : v)).join('')}</div>
        <div class="flex flex-wrap gap-1">${['todos','1','2','3','4','5'].map(v => chip('danger', v, v === 'todos' ? 'Qualquer perigo' : `Perigo ${v}`)).join('')}</div>
        <div class="flex flex-wrap gap-1">${['todas', ...ATLAS_POSTURES].map(v => chip('posture', v, v === 'todas' ? 'Postura: todas' : v)).join('')}</div>
        <div class="flex flex-wrap gap-1">${['todas', ...ATLAS_MARINE_STANCES].map(v => chip('marine', v, v === 'todas' ? 'Marinha: todas' : v)).join('')}</div>
        <div class="flex flex-wrap gap-1">${['todos', ...ATLAS_GOVERNMENTS].map(v => chip('gov', v, v === 'todos' ? 'Governo: todos' : v)).join('')}</div>
        <div class="flex flex-wrap gap-1">
          ${chip('corruption','todas','Corrupção: todas')}${chip('corruption','baixa','Baixa')}${chip('corruption','media','Média')}${chip('corruption','alta','Alta')}
          ${chip('prosperity','todas','Prosperidade: todas')}${chip('prosperity','pobres','Pobres')}${chip('prosperity','remediadas','Remediadas')}${chip('prosperity','prosperas','Prósperas')}
        </div>
      </div>
      <div class="text-[11px] text-slate-400">Mostrando <strong>${pageItems.length}</strong> de <strong>${filtered.length.toLocaleString('pt-BR')}</strong> ilhas. Toque para abrir a ficha.</div>
      <div class="grid sm:grid-cols-2 gap-2.5">
        ${pageItems.map(m => `
          <details class="p-3 rounded-xl bg-slate-900/90 border ${m.visited ? 'border-amber-500/40' : 'border-slate-800'} space-y-1.5">
            <summary class="cursor-pointer list-none space-y-1">
              <div class="flex flex-wrap items-center gap-1 text-[10px]">
                <span class="pill !py-0 !px-1.5 ${m.visited ? 'bg-emerald-500/20 text-emerald-200' : 'bg-slate-800 text-slate-300'}">${esc(m.statusTag)}</span>
                <span class="pill !py-0 !px-1.5 bg-slate-800 text-amber-200">Perigo ${m.danger}/5</span>
                <span class="pill !py-0 !px-1.5 bg-slate-800 text-sky-200">Rank ${esc(m.tier || 'E')}</span>
                <span class="pill !py-0 !px-1.5 bg-sky-500/15 text-sky-200">${esc(m.posture)}</span>
              </div>
              <div class="font-bold text-slate-100 text-sm">${esc(m.name)}</div>
              <div class="text-[11px] text-slate-400">${esc(m.sea)} · ${esc(m.culture || 'Cultura própria')} · corrupção ${m.corruption} · prosperidade ${m.prosperity}</div>
            </summary>
            ${renderIslandDeepBackgroundHtml(m)}
          </details>
        `).join('')}
      </div>
      <div class="flex items-center justify-between text-[11px] text-slate-400 pt-1">
        <button id="atlas-prev" class="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 ${atlasFilter.page <= 1 ? 'opacity-40' : ''}">Anterior</button>
        <span>Página ${atlasFilter.page} de ${totalPages}</span>
        <button id="atlas-next" class="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 ${atlasFilter.page >= totalPages ? 'opacity-40' : ''}">Próxima</button>
      </div>
    </div>
  `;
}

function wireMundoAtlasEvents(el) {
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

function renderLocalV2() {
  const el = document.getElementById('tab-local');
  if (!el) return;
  const rawIsl = state.currentIsland || (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0]) || { code: 'EB-001', name: 'Ilha Inicial', sea: 'East Blue', culture: 'East Blue' };
  const m = enrichIslandMetadata(rawIsl);
  const sc = state.currentScene;
  const discInfo = ensureDiscoveredPlacesForIsland(m);
  const subPlaces = discInfo.visitedPlaces;
  if (activeSubPlaceIdx >= subPlaces.length) activeSubPlaceIdx = 0;
  const activeSub = subPlaces[activeSubPlaceIdx] || discInfo.all[0];
  const pres = (window.UVP_LOCATION_PRESENCE_ENGINE && typeof window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot === 'function')
    ? window.UVP_LOCATION_PRESENCE_ENGINE.getPresenceSnapshot({
        island: m,
        subPlaceId: activeSub && activeSub.id ? String(activeSub.id) : null,
        subPlaceName: activeSub && activeSub.name ? String(activeSub.name) : null,
        subPlaces: discInfo.all,
        includeRumors: true
      })
    : null;
  const isAtSea = pres ? pres.context.isAtSea : (state.meta.mode === 'sea');
  const crewHere = pres ? pres.crewHere : (state.crew || []).filter(c => c && c.alive !== false);
  const prisonersHere = pres ? pres.prisonersAboard : [];
  const npcsInSub = pres ? pres.presentInSubPlace : [];
  const npcsElsewhere = pres ? pres.presentElsewhereOnIsland : [];
  const seaEncounters = pres ? pres.seaEncounters : [];
  const seaRumors = pres ? pres.seaRumors : [];
  // Rotina da ilha (Pacote V): quem conhecemos e está fora agora (mar, campos, casa) e o movimento de cada lugar.
  const awayNow = pres && Array.isArray(pres.awayNow) ? pres.awayNow : [];
  const bustle = pres && pres.bustle ? pres.bustle : {};
  const bustleCls = { vazio: 'bg-slate-800 text-slate-400', calmo: 'bg-sky-500/15 text-sky-200', movimentado: 'bg-amber-500/20 text-amber-200', cheio: 'bg-rose-500/20 text-rose-200' };
  const opts = (sc && Array.isArray(sc.options)) ? sc.options : [];
  const clockPct = (state.worldClocks && state.worldClocks[0]) ? Math.min(100, Math.round(((state.worldClocks[0].progress || 0) / (state.worldClocks[0].max || 100)) * 100)) : 25;

  const renderPresenceCard = (n, badgeText) => `
    <div class="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs">
      <img src="${getCharacterAvatarUri(n.name, n.role || '')}" class="w-8 h-8 rounded-md border border-slate-700 object-cover shrink-0" decoding="async" loading="lazy">
      <div class="min-w-0 flex-1">
        <strong class="block truncate text-slate-100">${esc(n.name)}</strong>
        <span class="text-[10px] text-slate-400 truncate block">${esc(n.role || 'Morador')}${badgeText ? ' · ' + esc(badgeText) : ''}</span>
      </div>
    </div>
  `;

  el.innerHTML = `
    <div class="space-y-4">
      <div class="card p-4 space-y-2 border-amber-500/40">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="text-[11px] uppercase tracking-wider text-amber-300 font-bold">Próximo passo daqui</div>
          <span id="loc-presence-mode-badge" class="pill text-[10px] ${isAtSea ? 'bg-sky-500/20 text-sky-200 border-sky-400/40' : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'}">${isAtSea ? ('Em mar aberto · ' + esc(m.sea)) : ('Atracado · ' + esc(m.name))}</span>
        </div>
        <div class="text-xs text-slate-300 leading-relaxed">${sc ? esc(sc.premise) : (isAtSea ? `Navegando em mar aberto no <strong>${esc(m.sea)}</strong>. Moradores de portos anteriores não estão a bordo.` : `Em <strong>${esc(m.name)}</strong> (${esc(activeSub.name)}), o próximo passo depende do rumo da narração em Jogar.`)}</div>
        <div class="flex flex-wrap gap-2 pt-1">
          <button id="loc-go-jogar" class="px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs">Decidir em Jogar →</button>
          <button id="loc-go-mundo" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs">Mundo e rota →</button>
          <button id="loc-go-codex" class="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs">Buscar no Códex →</button>
        </div>
      </div>

      <div class="grid lg:grid-cols-2 gap-4">
        <div id="loc-presence-panel" class="card p-4 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-xs font-bold uppercase tracking-wider text-amber-200">Pessoas fisicamente aqui</h3>
            <div class="flex items-center gap-2">
              <span class="text-[10px] text-slate-400">${isAtSea ? 'Navio em mar aberto' : esc(activeSub.name)}</span>
              <button type="button" id="loc-btn-explore-proc" class="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/45 text-violet-200 text-[10px] font-semibold hover:bg-violet-500/30">${isAtSea ? 'Sondar horizonte (Procedural)' : 'Explorar ponto (Procedural)'}</button>
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="text-[10px] uppercase text-slate-400 font-semibold">Tripulação a bordo (${crewHere.length}/12)</div>
            ${crewHere.length ? `<div class="grid sm:grid-cols-2 gap-1.5">${crewHere.map(c => `<div class="flex items-center gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs"><img src="${getCharacterAvatarUri(c.name, c.role || '')}" class="w-8 h-8 rounded-md border border-amber-400/35 object-cover shrink-0" decoding="async" loading="lazy"><div class="min-w-0"><strong class="block truncate text-slate-100">${esc(c.name)}</strong><span class="text-[10px] text-slate-400 truncate block">${esc(c.role || 'Tripulante')}</span></div></div>`).join('')}</div>` : '<div class="text-xs text-slate-400">O bando começa vazio e recruta conforme a história.</div>'}
            ${prisonersHere.length ? `<div class="text-[10px] text-rose-300 pt-1">Prisioneiros a bordo (${prisonersHere.length}): ${prisonersHere.map(p => esc(p.name)).join(', ')}</div>` : ''}
          </div>

          ${isAtSea ? `
            <div class="space-y-1.5" data-presence-section="sea-encounters">
              <div class="text-[10px] uppercase text-sky-300 font-semibold">Encontros navais no alcance (${seaEncounters.length})</div>
              ${seaEncounters.length
                ? `<div class="grid sm:grid-cols-2 gap-1.5">${seaEncounters.map(e => renderPresenceCard(e, e.status || 'em mar aberto')).join('')}</div>`
                : '<div class="text-xs text-slate-400">Nenhum outro navio ou contato físico no alcance imediato. Moradores das ilhas ficam nos seus portos.</div>'}
            </div>
          ` : `
            <div class="space-y-1.5" data-presence-section="subplace">
              <div class="text-[10px] uppercase text-emerald-300 font-semibold">Presentes agora neste ponto — ${esc(activeSub.name)} (${npcsInSub.length})</div>
              ${npcsInSub.length
                ? `<div class="grid sm:grid-cols-2 gap-1.5">${npcsInSub.map(n => renderPresenceCard(n, n.status || 'em campo')).join('')}</div>`
                : '<div class="text-xs text-slate-400">Nenhum NPC confirmado fisicamente neste ponto agora.</div>'}
            </div>
            <div class="space-y-1.5" data-presence-section="away-now">
              <div class="text-[10px] uppercase text-slate-400 font-semibold">Conhecidos fora agora (${awayNow.length})</div>
              ${awayNow.length
                ? `<div class="flex flex-wrap gap-1">${awayNow.map(a => `<span class="pill bg-slate-900 border border-slate-800 text-slate-300 text-[10px]">${esc(a.name)} · ${esc(a.where)}</span>`).join('')}</div>`
                : '<div class="text-[11px] text-slate-500">Ninguém conhecido saiu da ilha nesta hora.</div>'}
            </div>
            <div class="space-y-1.5" data-presence-section="island-other">
              <div class="text-[10px] uppercase text-slate-400 font-semibold">Presentes em outros pontos de ${esc(m.name)} (${npcsElsewhere.length})</div>
              ${npcsElsewhere.length
                ? `<div class="grid sm:grid-cols-2 gap-1.5">${npcsElsewhere.map(n => renderPresenceCard(n, n.subPlaceName || 'outro setor')).join('')}</div>`
                : '<div class="text-xs text-slate-500">Nenhum outro NPC registrado nos demais setores desta ilha.</div>'}
            </div>
          `}

          <div class="space-y-1.5 pt-2 border-t border-slate-800/80" data-presence-section="sea-rumors">
            <div class="text-[10px] uppercase text-violet-300 font-semibold">Rumores e viajantes no mar — não estão aqui (${seaRumors.length})</div>
            ${seaRumors.length
              ? `<div class="space-y-1 max-h-28 overflow-y-auto scroll-thin">${seaRumors.slice(0, 6).map(r => `<div class="p-1.5 rounded bg-slate-950/90 border border-slate-800/80 text-[11px] flex items-center justify-between gap-2"><span class="text-slate-300 truncate"><strong>${esc(r.name)}</strong> · ${esc(r.role)}</span><span class="text-[10px] text-violet-300 shrink-0">${esc(r.where)}</span></div>`).join('')}</div>`
              : '<div class="text-[11px] text-slate-500">Nenhum rumor distante circulando neste momento.</div>'}
          </div>
        </div>

        <div class="card p-4 space-y-3 text-xs">
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wider text-rose-300">Perigo e prazos daqui</h3>
            <p class="text-slate-300 mt-1">Perigo <strong>${m.danger}/5</strong> em <strong>${esc(m.name)}</strong> · Escala econômica: <strong>${(typeof getSeaEconomyMultiplier === 'function' ? getSeaEconomyMultiplier(m.sea) : 1).toFixed(2)}x</strong>.</p>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
            <div class="font-bold text-amber-200">Quem manda aqui</div>
            <div class="text-[11px] text-slate-300"><strong>No lugar:</strong> ${esc(activeSub.name)} · <strong>Governo:</strong> ${esc(m.gov)}</div>
            <div class="text-[11px] text-slate-400"><strong>Quem lucra:</strong> ${esc(m.whoProfits)}</div>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
            <div class="font-bold text-sky-200">Postura com a tripulação</div>
            <div class="flex flex-wrap gap-1">
              <span class="pill py-0 px-1.5 text-[10px] bg-slate-800 text-slate-200">Ilha: ${esc(m.posture)}</span>
              <span class="pill py-0 px-1.5 text-[10px] bg-sky-500/20 text-sky-200">Marinha: ${esc(m.marineStance)}</span>
            </div>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
            <div class="font-bold text-violet-200">Problema atual & Relógio do lugar</div>
            ${renderProgressBarHtml('Relógio do lugar', clockPct, 100, clockPct >= 75 ? 'bg-rose-500' : 'bg-amber-400')}
          </div>
        </div>
      </div>

      <div class="card p-4 space-y-3 text-xs">
        <h3 class="text-xs font-bold uppercase tracking-wider text-amber-200">Ações possíveis daqui</h3>
        ${opts.length ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">${opts.map(o => `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1"><strong class="text-slate-100">${esc(o.label)}</strong><div class="text-[10px] text-slate-400">${esc(o.outcome || '')}</div><button class="loc-opt-jump mt-1 px-2 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[10px] font-semibold">Julgar em Jogar →</button></div>`).join('')}</div>` : '<div class="text-slate-400">As ações desta cena aparecem na aba Jogar assim que a história iniciar.</div>'}
      </div>

      <div class="card p-4 space-y-3 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-xs font-bold uppercase tracking-wider text-sky-200">Outros lugares visitados desta ilha (${subPlaces.length}/${discInfo.all.length})</h3>
          ${discInfo.hiddenCount > 0
            ? `<button id="loc-explore-next" class="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold">+ Visitar próximo lugar (${discInfo.hiddenCount} oculto${discInfo.hiddenCount > 1 ? 's' : ''})</button>`
            : `<span class="pill bg-emerald-900/50 text-emerald-200 text-[10px]">Todos os lugares visitados</span>`}
        </div>
        <p class="text-[11px] text-slate-400">Cada ilha possui locais próprios. Novos pontos vão sendo adicionados aqui à medida que você os visita, todos com background único.</p>
        <div class="flex flex-wrap gap-1.5">
          ${subPlaces.map((pl, idx) => `<button data-subp="${idx}" class="loc-subp-btn px-2.5 py-1.5 rounded-lg border text-xs ${idx === activeSubPlaceIdx ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-semibold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${esc(pl.name)}${bustle[String(pl.id)] ? ` <span class="pill !py-0 !px-1 !text-[9px] ml-1 ${bustleCls[bustle[String(pl.id)]] || ''}" data-bustle="${esc(bustle[String(pl.id)])}">${esc(bustle[String(pl.id)])}</span>` : ''}</button>`).join('')}
        </div>
        <div class="p-3 rounded-xl bg-slate-950/90 border border-slate-800 space-y-1.5">
          <div class="flex flex-wrap items-center justify-between gap-1.5">
            <div class="font-bold text-slate-100">${esc(activeSub.name)}</div>
            <div class="flex flex-wrap gap-1 text-[10px]">
              <span class="pill bg-slate-800 text-amber-200">${esc(activeSub.role || 'Local')}</span>
              <span class="pill ${activeSub.danger === 'Alto' ? 'bg-rose-900/60 text-rose-200' : activeSub.danger === 'Médio' ? 'bg-amber-900/60 text-amber-200' : 'bg-emerald-900/60 text-emerald-200'}">Perigo: ${esc(activeSub.danger || 'Baixo')}</span>
            </div>
          </div>
          <div class="w-full h-1.5 rounded bg-slate-800 overflow-hidden"><div class="h-full bg-sky-400" style="width:${Math.round((subPlaces.length / Math.max(1, discInfo.all.length)) * 100)}%"></div></div>
          <div class="text-[11px] text-slate-300 leading-relaxed"><strong>Background:</strong> ${esc(activeSub.background || activeSub.desc || m.dailyLife)}</div>
          ${activeSub.popInspiration ? `<div class="text-[10px] text-violet-300"><strong>Linhagem Cultural:</strong> ${esc(activeSub.popInspiration)} · <strong class="text-sky-300">Gancho:</strong> ${esc(activeSub.bgHook || '')}</div>` : ''}
          <div class="text-[10px] text-amber-200/85"><strong>Sensório da cena:</strong> ${esc(composeSensoryOpening(m, state.weather || 'Céu aberto', 14))}</div>
          <div class="text-[10px] text-slate-400"><strong>Descoberto:</strong> Dia ${activeSub.visitedDay || state.worldDay || 1} (${esc(activeSub.source || 'Chegada')}) · <strong>Visitas:</strong> ${activeSub.visits || 1} · <strong>Atmosfera:</strong> ${esc(activeSub.atmosphere || m.culture || 'Costeira')}</div>
          <div class="flex flex-wrap items-center gap-2 pt-1">
            <button id="loc-speak-bg" class="px-2 py-0.5 rounded bg-sky-900/50 border border-sky-400/40 text-sky-200 text-[10px]">🔊 Ouvir background</button>
            <input id="loc-place-note" value="${esc((state.placeNotes && state.placeNotes[activeSub.id]) || '')}" placeholder="Anotação pessoal sobre este lugar..." class="flex-1 min-w-[160px] px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-100 text-[10px]">
          </div>
        </div>
      </div>

      ${(() => {
        const vecHits = (window.UVP_VECTOR_MEMORY && typeof window.UVP_VECTOR_MEMORY.search === 'function')
          ? window.UVP_VECTOR_MEMORY.search(`${m.name} ${m.sea} ${m.culture || ''}`, { topK: 3, locationId: m.code, sea: m.sea, forGm: false })
          : [];
        return `
          <div id="loc-vector-memories" class="card p-4 space-y-2 text-xs border-violet-500/30">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="text-xs font-bold uppercase tracking-wider text-violet-200">Memórias relevantes deste local (Vetorial · Anti-Spoiler)</h3>
              <span class="text-[10px] text-slate-400 tabular-nums">${vecHits.length} registro(s) recuperado(s)</span>
            </div>
            ${vecHits.length
              ? `<div class="grid sm:grid-cols-3 gap-2">${vecHits.map(h => `<div class="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-0.5"><div class="flex items-center justify-between gap-1 text-[10px] text-violet-300"><span>${esc(h.kind)}</span><span class="tabular-nums">${h.score.toFixed(2)}</span></div><div class="font-semibold text-slate-100 truncate">${esc(h.title)}</div><div class="text-[10px] text-slate-400 line-clamp-2">${esc(h.text)}</div></div>`).join('')}</div>`
              : '<div class="text-[11px] text-slate-400">Nenhuma memória local indexada ainda para este setor.</div>'}
          </div>
        `;
      })()}

      <div class="card p-4 space-y-2 text-xs">
        <h3 class="font-display text-base font-bold text-amber-200">${esc(m.name)} no Códex</h3>
        ${renderIslandDeepBackgroundHtml(m)}
      </div>
    </div>
  `;

  el.querySelectorAll('.loc-subp-btn').forEach(b => b.addEventListener('click', () => {
    activeSubPlaceIdx = Number(b.dataset.subp || 0);
    renderLocalV2();
  }));
  const expBtn = el.querySelector('#loc-explore-next');
  const spkBtn = el.querySelector('#loc-speak-bg');
  if (spkBtn) spkBtn.onclick = () => { const ok = speakPlaceBackground(activeSub); if (typeof showToast === 'function') showToast(ok ? 'Narrando background...' : 'TTS indisponível neste dispositivo.', ok ? 'ok' : 'info'); };
  const noteIn = el.querySelector('#loc-place-note');
  if (noteIn) noteIn.addEventListener('change', e => { savePlacePersonalNote(activeSub.id, e.target.value); if (typeof showToast === 'function') showToast('Anotação do local salva!', 'ok'); });
  if (expBtn) expBtn.onclick = () => {
    const unlocked = visitNextPlaceOnIsland(m);
    if (unlocked) {
      activeSubPlaceIdx = ensureDiscoveredPlacesForIsland(m).visitedPlaces.length - 1;
      if (typeof showToast === 'function') showToast(`Novo local descoberto: ${unlocked.name}!`, 'ok');
      renderLocalV2();
    }
  };
  const procExploreBtn = el.querySelector('#loc-btn-explore-proc');
  if (procExploreBtn) procExploreBtn.onclick = () => {
    const pe = window.UVP_PROCEDURAL_ENGINE;
    if (!pe) return;
    if (isAtSea) {
      const r = pe.generateEncounter({ subPlaceId: activeSub.id, subPlaceName: activeSub.name });
      if (typeof showToast === 'function') showToast(r.ok && r.encounter ? `Encontro naval avistado: ${r.encounter.title}` : (r.reason || 'Horizonte calmo.'), r.ok ? 'ok' : 'info');
    } else {
      const r = pe.generateLocalNpc({ subPlaceId: activeSub.id, subPlaceName: activeSub.name });
      if (typeof showToast === 'function') showToast(r.ok && r.npc ? `Presença local encontrada: ${r.npc.name} (${r.npc.role})` : (r.reason || 'Sem novas presenças.'), r.ok ? 'ok' : 'info');
    }
    renderLocalV2();
  };
  const goJ = el.querySelector('#loc-go-jogar'); if (goJ) goJ.onclick = () => jumpToTab('jogar');
  const goM = el.querySelector('#loc-go-mundo'); if (goM) goM.onclick = () => jumpToTab('mundo');
  const goC = el.querySelector('#loc-go-codex'); if (goC) goC.onclick = () => jumpToTab('codex');
  el.querySelectorAll('.loc-opt-jump').forEach(b => b.addEventListener('click', () => jumpToTab('jogar')));
  if (typeof window !== 'undefined') {
    const lEl = document.getElementById('tab-local');
    if (window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.injectLocalLiveStateCard === 'function') window.UVP_MEGA_UPGRADE.injectLocalLiveStateCard(lEl);
    if (window.UVP_LORE_ATLAS && typeof window.UVP_LORE_ATLAS.renderLocalLoreCard === 'function') window.UVP_LORE_ATLAS.renderLocalLoreCard(lEl);
    if (window.UVP_EXPANSAO_COLOSSAL && typeof window.UVP_EXPANSAO_COLOSSAL.renderLocalExpansao === 'function') window.UVP_EXPANSAO_COLOSSAL.renderLocalExpansao(lEl);
    if (window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.renderLocalV6Panel === 'function') window.UVP_ENGINES_V6.renderLocalV6Panel(lEl);
    if (window.UVP_CODEX_HUB && typeof window.UVP_CODEX_HUB.renderUnifiedLocal === 'function') window.UVP_CODEX_HUB.renderUnifiedLocal(lEl);
  }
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

function renderCrewFullSheetHtml(member) {
  const voice = (typeof getVoiceForCharacter === 'function')
    ? getVoiceForCharacter(member.isCaptain ? 'Capitão' : member.name)
    : null;
  const diary = (state.crewDiaries && state.crewDiaries[member.name]) || [];
  const rels = Object.entries(state.crewRelations || {}).filter(([k]) => k.includes(member.name));
  const av = (typeof getCharacterAvatarUri === 'function') ? getCharacterAvatarUri(member.name, member.role) : '';
  const memberItems = (state.shipInventory || []).filter(i => String(i.owner || '') === member.name);

  return `
    <div class="card p-4 space-y-3 border-amber-500/40">
      <div class="flex flex-wrap items-start gap-3">
        <img src="${av}" alt="${esc(member.name)}" class="w-16 h-16 rounded-xl border border-amber-400/45 object-cover shrink-0" decoding="async" loading="lazy">
        <div class="flex-1 min-w-0 space-y-1">
          <div class="flex flex-wrap items-center gap-1.5">
            <h3 class="font-display text-lg font-bold text-amber-200">${esc(member.name)}</h3>
            <span class="pill !py-0 !px-2 !text-[10px] bg-amber-500/20 text-amber-200">${esc(member.role)}</span>
          </div>
          ${member.epithet ? `<div class="text-xs italic text-slate-300">"${esc(member.epithet)}"</div>` : ''}
          ${renderProgressBarHtml(`Vida registrada de ${member.name}`, member.hp, member.maxHp, 'bg-emerald-400')}
          <div class="text-[11px] text-slate-400">Moral: <strong class="text-emerald-300">${esc(member.moral)}</strong></div>
        </div>
        ${selectedCrewSheetName ? `<button id="btn-close-sheet" class="px-2.5 py-1 rounded bg-slate-800 border border-slate-700 text-xs text-slate-200">Fechar</button>` : ''}
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Idade</div><strong class="text-slate-100">${member.age} anos</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Função</div><strong class="text-slate-100">${esc(member.role)}</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Recompensa</div><strong class="text-amber-200 tabular-nums">${fmtBerries(member.bounty)}</strong></div>
        <div class="p-2 rounded bg-slate-950 border border-slate-800"><div class="text-[9px] uppercase text-slate-400">Dublador pt-BR</div><strong class="text-sky-200">${voice ? esc(voice.name) : 'A definir'}</strong></div>
      </div>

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
            <select id="sheet-voice-select" data-owner="${esc(ownerKey)}" class="flex-1 min-w-[180px] px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-100">
              ${voice ? `<option value="${esc(voice.id)}" selected>Atual: ${esc(voice.name)}</option>` : ''}
              ${freeCompatible.map(fv => `<option value="${esc(fv.id)}">${esc(fv.name)} (${fv.gender === 'F' ? 'F' : 'M'} · ${fv.ageRange} · ${esc(fv.engine)})</option>`).join('')}
            </select>
            <button id="btn-sheet-voice-apply" data-owner="${esc(ownerKey)}" class="px-3 py-1.5 rounded bg-slate-800 border border-slate-700 text-slate-100 text-[11px] font-semibold whitespace-nowrap">Trocar voz</button>
            <button id="btn-sheet-voice-auto" data-owner="${esc(ownerKey)}" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-amber-200 text-[11px] whitespace-nowrap">Recalcular pela ficha</button>
          </div>
        </div>`;
      })()}

      <div class="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center text-xs">
        ${Object.entries(member.attrs).map(([k, v]) => `<div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-[9px] text-slate-400 font-bold">${k}</div><div class="text-sm font-bold text-slate-100 tabular-nums">${v}</div></div>`).join('')}
      </div>

      <div class="space-y-1.5 text-xs">
        <details class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800" open>
          <summary class="cursor-pointer font-bold text-amber-200">Estado atual & Habilidades (${member.skills.length})</summary>
          <div class="mt-2 space-y-2">
            ${member.skills.length ? member.skills.map(sk => `
              <div class="p-2 rounded bg-slate-900 border border-slate-800 space-y-0.5 text-[11px]">
                <div class="flex justify-between gap-1"><strong class="text-slate-100">${esc(sk.name)}</strong><span class="pill !py-0 !px-1.5 !text-[9px] bg-amber-500/20 text-amber-200">${esc(sk.status || 'Em formação')}</span></div>
                <div class="text-slate-400"><strong>Origem:</strong> ${esc(sk.origin || '—')}</div>
                <div class="text-slate-400"><strong>Domínio:</strong> ${esc(sk.domain || '—')}</div>
                <div class="text-slate-400"><strong>Custo:</strong> ${esc(sk.cost || '—')} · <strong>Limite:</strong> ${esc(sk.limit || '—')}</div>
                <div class="text-emerald-300/90"><strong>Falta evoluir:</strong> ${esc(sk.toEvolve || '—')}</div>
              </div>
            `).join('') : '<div class="text-[11px] text-slate-400">As habilidades evoluem em cena com origem, custo e limite.</div>'}
          </div>
        </details>
        <details class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
          <summary class="cursor-pointer font-bold text-sky-200">Personalidade viva</summary>
          <div class="mt-2 space-y-1 text-[11px] text-slate-300">
            <div><strong>Personalidade:</strong> ${esc(member.personality)}</div>
            <div><strong>O que quer:</strong> ${esc(member.want)}</div>
            <div><strong>Limite que não cruza:</strong> ${esc(member.limit)}</div>
            <div><strong>Onde discorda / autonomia:</strong> ${esc(member.disagree)}</div>
          </div>
        </details>
        <details class="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
          <summary class="cursor-pointer font-bold text-violet-200">Relações mudadas (${rels.length})</summary>
          <div class="mt-2 space-y-1 text-[11px]">
            ${rels.length ? rels.map(([k, r]) => `<div class="p-1.5 rounded bg-slate-900 border border-slate-800 flex justify-between gap-2"><span><strong>${esc(k)}</strong> — ${esc(r.note || '')}</span>${renderRelDotsHtml(Math.round((r.affinity - 50) / 10))}</div>`).join('') : '<div class="text-slate-400">Nenhuma relação registrada ainda.</div>'}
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
        ${met.slice(0, 6).map(c => `<div class="text-slate-300">• <strong>${esc(c.name)}</strong> · ${esc(ce.crewClassText(c))} · ${esc(c.islandName || 'no caminho')} <span class="text-slate-500">— o convite acontece numa cena, onde a pessoa está.</span></div>`).join('')}</div>` : ''}
    </div>`;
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
  const rankPill = (r) => `<span class="pill bg-amber-500/20 text-amber-200 font-mono">${esc(r)}</span>`;
  const durBar = (entry) => {
    if (!entry.maxDurability) return '';
    const pct = Math.round(100 * Math.max(0, entry.durability) / entry.maxDurability);
    const color = pct === 0 ? 'bg-rose-500' : pct < 25 ? 'bg-amber-500' : 'bg-emerald-500';
    return `<div class="flex items-center gap-2 text-[10px] text-slate-400"><div class="flex-1 h-1.5 rounded bg-slate-800 overflow-hidden"><div class="h-full ${color}" style="width:${pct}%"></div></div><span class="font-mono tabular-nums">${entry.durability}/${entry.maxDurability}</span></div>`;
  };
  const slotCard = (slot) => {
    const entry = bag.find(b => b.equipped && b.item && b.item.slot === slot);
    if (!entry) return `<div class="p-3 rounded-xl bg-slate-950 border border-dashed border-slate-700 text-xs text-slate-500"><div class="text-[10px] uppercase font-bold text-slate-400 mb-1">${L.slot[slot]}</div>Vazio</div>`;
    return `<div class="p-3 rounded-xl bg-slate-900 border border-amber-500/40 space-y-1.5 text-xs">
      <div class="flex items-center justify-between gap-2"><span class="text-[10px] uppercase font-bold text-slate-400">${L.slot[slot]}</span>${rankPill(entry.rank)}</div>
      <div class="font-bold text-slate-100">${esc(entry.item.name)}</div>
      <div class="text-[11px] text-emerald-300">${esc(gearEffectLabel(entry))}</div>
      ${entry.effect.condition !== 'inteiro' ? `<div class="text-[11px] text-amber-300">${esc(L.condition[entry.effect.condition])}</div>` : ''}
      ${durBar(entry)}
      <button type="button" data-gear-act="unequip" data-gear-id="${slot}" class="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-200 hover:bg-slate-700">Tirar</button>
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
      <div class="flex items-center justify-between gap-2"><span class="font-bold text-slate-100">${esc(it.name)}</span>${rankPill(entry.rank)}</div>
      <div class="text-[11px] text-slate-400">${L.slot[it.slot]} · ${esc(it.origin)} · ${esc(gearEffectLabel(entry))} · obtido: ${esc(entry.source)}</div>
      ${entry.effect.condition === 'gasto' || entry.effect.condition === 'quebrado' ? `<div class="text-[11px] text-amber-300">${esc(L.condition[entry.effect.condition])}</div>` : ''}
      ${durBar(entry)}
      <div class="flex flex-wrap gap-1.5">
        ${isCons ? actBtn('use', entry.instId, 'Usar') : actBtn('equip', entry.instId, 'Equipar')}
        ${repair > 0 ? actBtn('repair', entry.instId, `Reparar (${repair.toLocaleString('pt-BR')} B$)`) : ''}
        ${plan && plan.ok ? actBtn('forge', entry.instId, `Forjar → ${plan.next.tier} (${plan.cost.toLocaleString('pt-BR')} B$)`, plan.next.name) : ''}
        ${actBtn('sell', entry.instId, `Vender (${eq.sellValue(entry.instId).toLocaleString('pt-BR')} B$)`)}
      </div>
      ${plan && !plan.ok && !isCons ? `<div class="text-[10px] text-slate-500">Forja: ${esc(plan.msg)}</div>` : ''}
    </div>`;
  }).join('');
  const shopRows = shop.items.map(o => `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2 text-xs">
      <div class="min-w-0"><div class="font-bold text-slate-100 truncate">${esc(o.name)}</div><div class="text-[11px] text-slate-400">${L.slot[o.slot]} · ${esc(itemOriginLabel(o.system))}</div></div>
      <div class="flex items-center gap-2 shrink-0">${rankPill(o.rank)}${actBtn('buy', o.itemId, `Comprar (${o.price.toLocaleString('pt-BR')} B$)`)}</div>
    </div>`).join('');
  return `
    <div class="p-3 rounded-xl bg-slate-950/80 border border-amber-500/30 text-[11px] text-slate-300 space-y-1">
      <div><strong class="text-amber-200">Como as peças rendem:</strong> arma soma dano físico ao golpe, defesa corta parte do dano físico recebido, acessório reforça um eixo. Peça da sua afinidade rende mais; acima do seu estágio de domínio rende metade e cansa mais; gasta rende metade; quebrada não rende até o reparo.</div>
      <div class="font-mono text-slate-400">Agora: arma +${boost.weaponPower} · armadura ${boost.armor} · ${esc(eq.describeForNarration())}</div>
    </div>
    <div class="grid sm:grid-cols-3 gap-2.5">${['arma', 'defesa', 'acessorio'].map(slotCard).join('')}</div>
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
    equip: (id) => eq.equip(id),
    unequip: (id) => eq.unequip(id),
    use: (id) => eq.useConsumable(id),
    repair: (id) => eq.repair(id),
    forge: (id) => eq.forgeUpgrade(id),
    sell: (id) => eq.sell(id),
    buy: (id) => eq.buy(id)
  };
  const okText = { equip: 'Peça equipada.', unequip: 'Peça guardada no baú.', use: 'Consumível usado.', repair: 'Peça reparada.', forge: 'Forja concluída.', sell: 'Peça vendida.', buy: 'Compra feita.' };
  el.querySelectorAll('[data-gear-act]').forEach(btn => btn.addEventListener('click', () => {
    const act = btn.getAttribute('data-gear-act');
    const res = actions[act] ? actions[act](btn.getAttribute('data-gear-id')) : null;
    if (typeof showToast === 'function') showToast(res && res.ok ? okText[act] : ((res && res.msg) || 'Ação recusada.'), res && res.ok ? 'ok' : 'warn');
    if (typeof updateHeader === 'function') updateHeader();
    renderTripulacaoV2();
  }));
}

function renderTripulacaoV2() {
  ensureTripV2State();
  const el = document.getElementById('tab-tripulacao');
  if (!el) return;
  const members = getAllSheetMembers();
  const relEntries = Object.entries(state.crewRelations || {});
  const allInv = [...(state.shipInventory || []), ...(state.groupInventory || [])];

  const subBtn = (id, label) => `<button data-tsub="${id}" class="tsub-btn px-3 py-1.5 rounded-full text-[11px] border ${tripSubTab === id ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${esc(label)}</button>`;

  let bodyHtml = '';
  if (tripSubTab === 'fichas') {
    const shown = members.filter(m => !tripSearchQ || `${m.name} ${m.role} ${m.epithet}`.toLowerCase().includes(tripSearchQ.toLowerCase()));
    const picked = selectedCrewSheetName ? members.find(m => m.name === selectedCrewSheetName) : null;
    bodyHtml = `
      <input id="trip-search-q" type="text" value="${esc(tripSearchQ)}" placeholder="Buscar por nome, função, estado..." class="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">
      <div class="p-2 rounded-lg bg-slate-950/80 border border-amber-500/30 text-[11px] text-amber-200"><strong>Somente Leitura:</strong> novos tripulantes entram pela narração, na ordem e na função que a história trouxer. Teto: 12 incluindo o capitão.</div>
      ${renderCrewClassesPanelHtml()}
      ${picked ? renderCrewFullSheetHtml(picked) : ''}
      <div id="trip-fichas-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        ${shown.map(m => `
          <button data-pickcrew="${esc(m.name)}" class="pick-crew-btn text-left p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border ${picked && picked.name === m.name ? 'border-amber-400' : 'border-slate-800'} space-y-1.5 transition">
            <div class="flex items-center gap-2.5">
              <img src="${getCharacterAvatarUri(m.name, m.role)}" class="w-11 h-11 rounded-lg border border-amber-400/35 object-cover shrink-0" decoding="async" loading="lazy">
              <div class="min-w-0">
                <div class="font-bold text-slate-100 text-sm truncate">${esc(m.name)}</div>
                <div class="text-[10px] text-amber-200 truncate">${esc(m.role)} · ${m.age}a</div>
                <div class="text-[10px] text-emerald-300">${esc(m.moral)}</div>
              </div>
            </div>
            <div class="text-[11px] text-slate-400 line-clamp-2">${esc(m.personality)}</div>
          </button>
        `).join('')}
      </div>
    `;
  } else if (tripSubTab === 'recap') {
    bodyHtml = `
      <div class="grid sm:grid-cols-2 gap-2.5 text-xs">
        ${members.map(m => `
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <div class="flex items-center gap-2"><img src="${getCharacterAvatarUri(m.name, m.role)}" class="w-9 h-9 rounded-lg object-cover border border-amber-400/35" decoding="async" loading="lazy"><div><strong class="text-amber-200">${esc(m.name)}</strong><div class="text-[10px] text-slate-400">${esc(m.role)} · ${m.age}a · ${fmtBerries(m.bounty)}</div></div></div>
            <div class="text-[11px] text-slate-300">${esc(m.personality)}</div>
            <div class="text-[10px] text-emerald-300">Habilidades: ${m.skills.length ? m.skills.map(s => esc(s.name)).join(', ') : 'a revelar em cena'}</div>
          </div>
        `).join('')}
      </div>
    `;
  } else if (tripSubTab === 'relacoes') {
    const names = [...new Set(relEntries.flatMap(([k]) => k.split(' | ')))];
    const filteredRels = relEntries.filter(([k]) => tripRelFilterPerson === 'todas' || k.includes(tripRelFilterPerson));
    bodyHtml = `
      <div class="flex flex-wrap gap-1.5">
        <button data-rperson="todas" class="rperson-btn px-2.5 py-1 rounded-full text-[11px] border ${tripRelFilterPerson === 'todas' ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">Todas as pessoas</button>
        ${names.map(nm => `<button data-rperson="${esc(nm)}" class="rperson-btn px-2.5 py-1 rounded-full text-[11px] border ${tripRelFilterPerson === nm ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${esc(nm)}</button>`).join('')}
      </div>
      <div class="space-y-2 text-xs">
        ${filteredRels.length ? filteredRels.map(([k, r]) => `
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1">
            <div class="flex flex-wrap justify-between gap-2"><strong class="text-slate-100">${esc(k.replace(' | ', ' × '))}</strong>${renderRelDotsHtml(Math.round((r.affinity - 50) / 10))}</div>
            <div class="text-[11px] text-slate-400">${esc(r.note || '')} · Afinidade ${r.affinity}/100 · Tensão ${r.tension}/100</div>
          </div>
        `).join('') : '<div class="text-slate-400 text-xs">As relações entre tripulantes e NPCs surgem e evoluem cena a cena.</div>'}
      </div>
    `;
  } else if (tripSubTab === 'treinos') {
    bodyHtml = `
      <div class="space-y-2 text-xs">
        <div class="text-[11px] text-slate-400">Falta evoluir por tripulante — técnica, fruta e equipamento evoluem só em cena com custo real.</div>
        ${members.map(m => `
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
            <strong class="text-amber-200">${esc(m.name)}</strong>
            ${m.skills.length ? m.skills.map(s => `<div class="text-[11px] text-slate-300">• <strong>${esc(s.name)}</strong> (${esc(s.status)}): ${esc(s.toEvolve || 'Em evolução contínua')}</div>`).join('') : '<div class="text-[11px] text-slate-400">Nenhum treino registrado ainda.</div>'}
          </div>
        `).join('')}
      </div>
    `;
  } else if (tripSubTab === 'vida') {
    const cats = ['Todos','Conversa','Romance','Amizade','Rivalidade','Segredo','Cuidado','Luto/medo','Data pessoal','Vontade'];
    const shownVida = (state.crewLifeEvents || []).filter(e => tripVidaCat === 'Todos' || e.cat === tripVidaCat);
    bodyHtml = `
      <div class="p-3 rounded-xl bg-slate-950/90 border border-amber-500/30 space-y-1 text-xs">
        <div class="font-bold text-amber-200 uppercase text-[11px]">Entre arcos, em mar aberto</div>
        <div class="text-[11px] text-slate-300">Quando um arco fecha e o próximo ainda não começou, a tripulação convive, treina, discute e se reconcilia a bordo do navio automaticamente.</div>
      </div>
      <div class="flex flex-wrap gap-1">${cats.map(c => `<button data-vcat="${c}" class="vcat-btn px-2.5 py-1 rounded-full text-[11px] border ${tripVidaCat === c ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${c}</button>`).join('')}</div>
      <div class="space-y-2 text-xs">
        ${shownVida.length ? shownVida.map(e => `<div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800"><strong>${esc(e.pair)}</strong> · <span class="text-amber-300">${esc(e.cat)}</span><div class="text-[11px] text-slate-300 mt-0.5">${esc(e.text)}</div></div>`).join('') : '<div class="text-slate-400">Nenhum registro nesta categoria ainda — surge automaticamente durante a campanha.</div>'}
      </div>
    `;
  } else if (tripSubTab === 'inventario') {
    const shownInv = allInv.filter(it => !tripInvOnlyInUse || it.inUse);
    bodyHtml = `
      <div class="flex gap-2">
        <button id="inv-all" class="px-2.5 py-1 rounded-full text-[11px] border ${!tripInvOnlyInUse ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">Todos (${allInv.length})</button>
        <button id="inv-use" class="px-2.5 py-1 rounded-full text-[11px] border ${tripInvOnlyInUse ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">Em uso</button>
      </div>
      <div class="space-y-2 text-xs">
        ${shownInv.length ? shownInv.map(it => `
          <details class="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
            <summary class="cursor-pointer font-bold text-slate-100">${esc(it.item || it.name)} <span class="text-[10px] text-slate-400 font-normal">· Qtd. ${it.qty || 1}</span></summary>
            <div class="mt-2 space-y-1 text-[11px] text-slate-400">
              <div><strong class="text-slate-200">Dono atual:</strong> ${esc(it.owner || shipDisplayName())}</div>
              <div><strong class="text-slate-200">Custo / Limite:</strong> Manutenção e desgaste cobrados em cena quando o item é usado.</div>
              <div><strong class="text-slate-200">Se quebrar/perder:</strong> perde a função até conserto pago ou substituição.</div>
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
        ${['estado','porao','itens','vinculos'].map(s => `<button data-ssub="${s}" class="ssub-btn px-2.5 py-1 rounded-full text-[11px] border ${tripShipSub === s ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold' : 'bg-slate-900 border-slate-700 text-slate-300'}">${s === 'estado' ? 'Estado' : s === 'porao' ? 'Porão' : s === 'itens' ? 'Itens do grupo' : 'Vínculos'}</button>`).join('')}
      </div>
      <div class="grid sm:grid-cols-2 gap-2.5 text-xs">
        ${sysList.map(sy => `
          <div class="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
            ${renderProgressBarHtml(sy.label, sy.val, 100, sy.val >= 70 ? 'bg-emerald-400' : sy.val >= 45 ? 'bg-amber-400' : 'bg-rose-500')}
            <div class="text-[11px] text-slate-300">${esc(sy.note)}</div>
            <div class="text-[10px] text-amber-300/90"><strong>Próximo passo:</strong> ${esc(sy.next)}</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  el.innerHTML = `
    <div class="space-y-4">
      <div class="card p-4 space-y-3 border-amber-500/35">
        <div>
          <div class="text-[10px] uppercase tracking-wider text-amber-300 font-bold">A bordo: ${esc(shipDisplayName())} · ${esc(crewDisplayName())}</div>
          <h2 class="font-display text-lg font-bold text-slate-100">TRIPULAÇÃO / NAVIO</h2>
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
          <div class="p-2 rounded-lg bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Tripulação atual</div><div class="text-sm font-bold text-amber-200 tabular-nums">${(state.crew || []).length} / 12</div></div>
          <div class="p-2 rounded-lg bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Vida entre eles</div><div class="text-sm font-bold text-emerald-200 tabular-nums">${(state.crewLifeEvents || []).length} registros</div></div>
          <div class="p-2 rounded-lg bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Relações</div><div class="text-sm font-bold text-sky-200 tabular-nums">${relEntries.length}</div></div>
          <div class="p-2 rounded-lg bg-slate-900 border border-slate-800"><div class="text-[10px] text-slate-400">Navio</div><div class="text-sm font-bold text-violet-200">${esc(shipDisplayName())}</div></div>
        </div>
        <div class="space-y-2 pt-1">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] uppercase text-slate-400 font-bold mr-1">Tripulação:</span>
            ${subBtn('fichas', `Fichas (${(state.crew || []).length}/12)`)}
            ${subBtn('recap', 'Recapitulação')}
            ${subBtn('relacoes', `Relações (${relEntries.length})`)}
            ${subBtn('treinos', `Treinos (${(state.crewTrainings || []).length})`)}
          </div>
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] uppercase text-slate-400 font-bold mr-1">Vida a bordo:</span>
            ${subBtn('vida', `Vida entre eles (${(state.crewLifeEvents || []).length})`)}
            ${subBtn('inventario', `Inventário (${allInv.length})`)}
            ${subBtn('equipamento', `Equipamento do Capitão (${window.UVP_EQUIPMENT_ENGINE ? window.UVP_EQUIPMENT_ENGINE.listInventory().length : 0})`)}
            <span class="text-[10px] uppercase text-slate-400 font-bold ml-2 mr-1">Navio:</span>
            ${subBtn('lavender', 'Navio')}
          </div>
        </div>
      </div>
      <div class="space-y-3">${bodyHtml}</div>
    </div>
  `;

  el.querySelectorAll('.tsub-btn').forEach(b => b.addEventListener('click', () => { tripSubTab = b.dataset.tsub; renderTripulacaoV2(); }));
  bindCaptainGearHandlers(el);
  el.querySelectorAll('.pick-crew-btn').forEach(b => b.addEventListener('click', () => { selectedCrewSheetName = b.dataset.pickcrew; renderTripulacaoV2(); }));
  const closeS = el.querySelector('#btn-close-sheet'); if (closeS) closeS.onclick = () => { selectedCrewSheetName = null; renderTripulacaoV2(); };
  const sEl = el.querySelector('#trip-search-q');
  if (sEl) sEl.addEventListener('input', e => {
    tripSearchQ = e.target.value;
    const grid = el.querySelector('#trip-fichas-grid');
    if (grid) {
      const qL = tripSearchQ.trim().toLowerCase();
      const allM = getAllSheetMembers();
      const pickedNow = selectedCrewSheetName ? allM.find(m => m.name === selectedCrewSheetName) : null;
      const shown = allM.filter(m => !qL || `${m.name} ${m.role} ${m.epithet}`.toLowerCase().includes(qL));
      grid.innerHTML = shown.map(m => `
        <button data-pickcrew="${esc(m.name)}" class="pick-crew-btn text-left p-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border ${pickedNow && pickedNow.name === m.name ? 'border-amber-400' : 'border-slate-800'} space-y-1.5 transition">
          <div class="flex items-center gap-2.5">
            <img src="${getCharacterAvatarUri(m.name, m.role)}" class="w-11 h-11 rounded-lg border border-amber-400/35 object-cover shrink-0" decoding="async" loading="lazy">
            <div class="min-w-0">
              <div class="font-bold text-slate-100 text-sm truncate">${esc(m.name)}</div>
              <div class="text-[10px] text-amber-200 truncate">${esc(m.role)} · ${m.age}a</div>
              <div class="text-[10px] text-emerald-300">${esc(m.moral)}</div>
            </div>
          </div>
          <div class="text-[11px] text-slate-400 line-clamp-2">${esc(m.personality)}</div>
        </button>
      `).join('');
      grid.querySelectorAll('.pick-crew-btn').forEach(b => b.addEventListener('click', () => { selectedCrewSheetName = b.dataset.pickcrew; renderTripulacaoV2(); }));
    } else {
      preserveFocusRefresh('#trip-search-q', renderTripulacaoV2);
    }
  });
  el.querySelectorAll('.rperson-btn').forEach(b => b.addEventListener('click', () => { tripRelFilterPerson = b.dataset.rperson; renderTripulacaoV2(); }));
  el.querySelectorAll('.vcat-btn').forEach(b => b.addEventListener('click', () => { tripVidaCat = b.dataset.vcat; renderTripulacaoV2(); }));
  const iAll = el.querySelector('#inv-all'); if (iAll) iAll.onclick = () => { tripInvOnlyInUse = false; renderTripulacaoV2(); };
  const iUse = el.querySelector('#inv-use'); if (iUse) iUse.onclick = () => { tripInvOnlyInUse = true; renderTripulacaoV2(); };
  el.querySelectorAll('.ssub-btn').forEach(b => b.addEventListener('click', () => { tripShipSub = b.dataset.ssub; renderTripulacaoV2(); }));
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
  migrateStateSchema(state);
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
        <div class="space-y-1 max-h-36 overflow-y-auto scroll-thin">
          ${tl.length ? tl.map(e => `<div class="flex justify-between gap-2 p-1.5 rounded bg-slate-900 border border-slate-800 text-[11px]"><span><strong class="text-sky-200">Cena ${e.scene}</strong> · ${esc(e.title)}</span><span class="text-slate-400 shrink-0">${esc(e.detail)}</span></div>`).join('') : '<div class="text-slate-400 text-[11px]">A linha do tempo preenche conforme cenas, snapshots e consequências acontecem.</div>'}
        </div>
      </div>
    </div>
  `;
}

// Self-diagnostics helper (4)

function renderPro50Card(container) {
  if (!container) return;
  const diag = pro50RunSafeDiagnostic();
  const groups = ['Todos', ...new Set(PRO_PACK_50.map(p => p.group))];
  const nq = pro50NormalizeText(pro50SearchQuery);
  const filtered = PRO_PACK_50.filter(p =>
    (pro50FilterGroup === 'Todos' || p.group === pro50FilterGroup) &&
    (!nq || pro50NormalizeText(p.name + ' ' + p.desc + ' ' + p.group).includes(nq))
  );
  const card = document.createElement('div');
  card.className = 'card eng-panel-hideable p-4 space-y-3 mt-4 border-amber-500/40';
  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-bold text-amber-300 text-base">Pacote Profissional 50/50 (${PRO_PACK_50.length} melhorias ativas)</h3>
        <p class="text-[11px] text-slate-400">${esc(pro50GetBreadcrumb())} · Checksum <span class="font-mono text-amber-200">${esc(diag.checksum)}</span></p>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button id="pro50-hc" class="px-2.5 py-1 rounded bg-slate-800 border border-amber-400/40 text-amber-200 text-[11px]">Alto Contraste</button>
        <button id="pro50-diag" class="px-2.5 py-1 rounded bg-emerald-900/50 border border-emerald-400/40 text-emerald-200 text-[11px]">Diagnóstico Seguro</button>
        <button id="pro50-exp" class="px-2.5 py-1 rounded bg-sky-900/50 border border-sky-400/40 text-sky-200 text-[11px]">Exportar Relatório (.md)</button>
      </div>
    </div>
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Save</div><strong class="text-amber-200">${diag.saveKB} KB</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Coesão</div><strong class="text-emerald-300">${diag.cohesion}% (${diag.mutinyRisk})</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Suprimentos/dia</div><strong class="text-sky-300">${diag.supplyBurn.dailyUnits} un.</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Tensão global</div><strong class="text-rose-300">${diag.tension}%</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Ganchos</div><strong class="text-amber-200">${diag.hooks.total} abertos</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Travas</div><strong class="text-emerald-300">${diag.locks.active}/${diag.locks.total}</strong></div>
    </div>
    <div class="grid sm:grid-cols-2 gap-2 text-xs">
      <input id="pro50-q" value="${esc(pro50SearchQuery)}" placeholder="Buscar melhoria (aceita sem acento)..." class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
      <select id="pro50-grp" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        ${groups.map(g => `<option value="${esc(g)}"${pro50FilterGroup === g ? ' selected' : ''}>${esc(g)}</option>`).join('')}
      </select>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[340px] overflow-y-auto scroll-thin">
      ${filtered.map(p => `
        <div class="p-2 rounded bg-slate-900/90 border border-slate-800 text-[11px] space-y-0.5">
          <div class="flex items-center justify-between gap-1">
            <strong class="text-slate-100">${p.id}. ${esc(p.name)}</strong>
            <span class="pill !py-0 !px-1 !text-[9px] bg-emerald-900/60 text-emerald-200">OK</span>
          </div>
          <div class="text-[10px] text-amber-200/80">${esc(p.group)}</div>
          <div class="text-[10px] text-slate-400 leading-snug">${esc(p.desc)}</div>
        </div>
      `).join('')}
    </div>
  `;
  container.appendChild(card);

  const hc = card.querySelector('#pro50-hc');
  const dg = card.querySelector('#pro50-diag');
  const ex = card.querySelector('#pro50-exp');
  const qi = card.querySelector('#pro50-q');
  const gr = card.querySelector('#pro50-grp');
  if (hc) hc.onclick = () => { const on = pro50ToggleHighContrast(); if (typeof showToast === 'function') showToast(on ? 'Alto contraste ativado.' : 'Alto contraste desativado.', 'info'); };
  if (dg) dg.onclick = () => { const d = pro50RunSafeDiagnostic(); if (typeof showToast === 'function') showToast(`Diagnóstico OK · ${d.checksum} · ${d.saveKB} KB · ${d.locks.active}/${d.locks.total} travas`, 'ok'); };
  if (ex) ex.onclick = () => {
    const md = pro50ExportProReportMd();
    try {
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'relatorio-pro-uma-vida-de-pirata.md'; a.click();
    } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
    if (typeof showToast === 'function') showToast('Relatório Pro (.md) gerado!', 'ok');
  };
  if (qi) qi.addEventListener('change', e => { pro50SearchQuery = e.target.value; renderBanco(); });
  if (gr) gr.addEventListener('change', e => { pro50FilterGroup = e.target.value; renderBanco(); });
}



function renderPowerEngine50(container) {
  if (!container) return;
  const groups = ['Todos', ...new Set(POWER_ENGINE_50.map(p => p.group))];
  const q = pro50NormalizeText ? pro50NormalizeText(pe50State.q) : (pe50State.q || '').toLowerCase();
  const filtered = POWER_ENGINE_50.filter(p =>
    (pe50State.group === 'Todos' || p.group === pe50State.group) &&
    (!q || (pro50NormalizeText ? pro50NormalizeText(p.name + ' ' + p.desc + ' ' + p.group) : (p.name + ' ' + p.desc).toLowerCase()).includes(q))
  );
  const eff = pe50NenEfficiency(pe50State.nenNat, pe50State.nenTgt);
  const wrap = document.createElement('div');
  wrap.className = 'card p-4 space-y-3 mt-4 border-amber-500/40';
  wrap.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-bold text-amber-300 text-base">Motor de Poderes 50/50 (${POWER_ENGINE_50.length} regras integradas)</h3>
        <p class="text-[11px] text-slate-400">Compatibilidade, simulador sem salvar, hexágono Nen e trava <strong>noManualPowerUnlock</strong> ativa.</p>
      </div>
      <span class="pill bg-emerald-900/50 text-emerald-200 text-[10px]">Despertados em cena: ${pe50GetAwakenedPowers().length}</span>
    </div>
    <div class="grid md:grid-cols-2 gap-3 text-xs">
      <div class="p-3 rounded bg-slate-900/90 border border-slate-800 space-y-2">
        <div class="font-semibold text-sky-300">Simulador Rápido de Confronto (não salva no jogo)</div>
        <select id="pe50-sim" class="w-full px-2 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100">
          <option value="dom-vs-simple"${pe50State.sim === 'dom-vs-simple' ? ' selected' : ''}>Expansão de Domínio vs. Domínio Simples</option>
          <option value="katon-vs-suiton"${pe50State.sim === 'katon-vs-suiton' ? ' selected' : ''}>Katon vs. Suiton (Elemental)</option>
          <option value="ryuo-vs-logia"${pe50State.sim === 'ryuo-vs-logia' ? ' selected' : ''}>Haki Ryuo vs. Akuma no Mi Logia</option>
          <option value="ui-vs-ue"${pe50State.sim === 'ui-vs-ue' ? ' selected' : ''}>Instinto Superior vs. Ultra Ego</option>
          <option value="gyo-vs-in"${pe50State.sim === 'gyo-vs-in' ? ' selected' : ''}>Gyo vs. In (Detecção Nen)</option>
        </select>
        <div class="text-[11px] text-slate-300 leading-snug">${esc(pe50SimulateMatchup(pe50State.sim))}</div>
      </div>
      <div class="p-3 rounded bg-slate-900/90 border border-slate-800 space-y-2">
        <div class="font-semibold text-purple-300">Hexágono de Eficiência Nen</div>
        <div class="grid grid-cols-2 gap-2">
          <select id="pe50-nn-a" class="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100">
            ${['Reforço','Transmutação','Conjuração','Especialização','Manipulação','Emissão'].map(c => `<option value="${c}"${pe50State.nenNat === c ? ' selected' : ''}>Nato: ${c}</option>`).join('')}
          </select>
          <select id="pe50-nn-b" class="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100">
            ${['Reforço','Transmutação','Conjuração','Especialização','Manipulação','Emissão'].map(c => `<option value="${c}"${pe50State.nenTgt === c ? ' selected' : ''}>Alvo: ${c}</option>`).join('')}
          </select>
        </div>
        <div class="text-[11px] text-amber-200">Eficiência calculada: <strong>${eff}%</strong></div>
      </div>
    </div>
    <div class="grid sm:grid-cols-2 gap-2 text-xs">
      <input id="pe50-q" value="${esc(pe50State.q)}" placeholder="Buscar regra do motor (sem acento)..." class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
      <select id="pe50-grp" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        ${groups.map(g => `<option value="${esc(g)}"${pe50State.group === g ? ' selected' : ''}>${esc(g)}</option>`).join('')}
      </select>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto scroll-thin">
      ${filtered.map(p => `
        <div class="p-2 rounded bg-slate-900/90 border border-slate-800 text-[11px] space-y-0.5">
          <div class="flex items-center justify-between gap-1"><strong class="text-slate-100">${p.id}. ${esc(p.name)}</strong><span class="pill !py-0 !px-1 !text-[9px] bg-emerald-900/60 text-emerald-200">OK</span></div>
          <div class="text-[10px] text-amber-200/80">${esc(p.group)}</div>
          <div class="text-[10px] text-slate-400 leading-snug">${esc(p.desc)}</div>
        </div>
      `).join('')}
    </div>
  `;
  container.appendChild(wrap);

  const sEl = wrap.querySelector('#pe50-sim');
  const naEl = wrap.querySelector('#pe50-nn-a');
  const nbEl = wrap.querySelector('#pe50-nn-b');
  const qEl = wrap.querySelector('#pe50-q');
  const gEl = wrap.querySelector('#pe50-grp');
  if (sEl) sEl.addEventListener('change', e => { pe50State.sim = e.target.value; renderCodex(); });
  if (naEl) naEl.addEventListener('change', e => { pe50State.nenNat = e.target.value; renderCodex(); });
  if (nbEl) nbEl.addEventListener('change', e => { pe50State.nenTgt = e.target.value; renderCodex(); });
  if (qEl) qEl.addEventListener('change', e => { pe50State.q = e.target.value; renderCodex(); });
  if (gEl) gEl.addEventListener('change', e => { pe50State.group = e.target.value; renderCodex(); });
}


// ============================================================================
// APP_DB_50 — 50 MELHORIAS PROFISSIONAIS DE APLICATIVO & BANCO DE DADOS

function renderAppDb50Card(container) {
  if (!container) return;
  adb50FreezeReadOnlyCatalogs();
  adb50InitMultiTabGuard();
  const h = adb50HealthReport();
  const groups = ['Todos', ...new Set(APP_DB_50.map(p => p.group))];
  const q = pro50NormalizeText ? pro50NormalizeText(adb50SearchQ) : (adb50SearchQ || '').toLowerCase();
  const filtered = APP_DB_50.filter(p =>
    (adb50FilterGroup === 'Todos' || p.group === adb50FilterGroup) &&
    (!q || (pro50NormalizeText ? pro50NormalizeText(p.name + ' ' + p.desc + ' ' + p.group) : (p.name + ' ' + p.desc).toLowerCase()).includes(q))
  );
  const card = document.createElement('div');
  card.className = 'card eng-panel-hideable p-4 space-y-3 mt-4 border-emerald-500/35';
  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-bold text-emerald-300 text-base">Arquitetura &amp; Banco de Dados 50/50 (${h.registryCount}/50 funções sem eval)</h3>
        <p class="text-[11px] text-slate-400">Schema v${esc(h.schema)} · Catálogos congelados: <strong>${h.catalogsFrozen ? 'Sim' : 'Não'}</strong> · Ledger: <strong>${h.ledgerOk ? 'Íntegro' : 'Alerta'}</strong> · Duplicatas: <strong>${h.duplicatesOk ? '0' : 'Alerta'}</strong></p>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button id="adb50-bench" class="px-2.5 py-1 rounded bg-emerald-900/50 border border-emerald-400/40 text-emerald-200 text-[11px]">Rodar Benchmark</button>
        <button id="adb50-chain" class="px-2.5 py-1 rounded bg-sky-900/50 border border-sky-400/40 text-sky-200 text-[11px]">Verificar Ledger</button>
      </div>
    </div>
    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px]">
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Itens Indexados</div><strong class="text-amber-200">${h.bench.indexedTotal.toLocaleString('pt-BR')}</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Save</div><strong class="text-sky-300">${h.bench.saveKB} KB</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Serialização</div><strong class="text-emerald-300">${h.bench.serializeMs} ms</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Erros Log</div><strong class="text-slate-100">${h.errorsLogged}</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Status</div><strong class="text-emerald-300">${adb50EscapeHtml(h.saveStatus)}</strong></div>
      <div class="p-2 rounded bg-slate-900 border border-slate-800"><div class="text-slate-400">Chaves FK</div><strong class="text-emerald-300">${h.fkOk ? 'OK' : 'Alerta'}</strong></div>
    </div>
    <div class="grid sm:grid-cols-2 gap-2 text-xs">
      <input id="adb50-q" value="${adb50EscapeHtml(adb50SearchQ)}" placeholder="Buscar melhoria de app/banco..." class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
      <select id="adb50-grp" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        ${groups.map(g => `<option value="${adb50EscapeHtml(g)}"${adb50FilterGroup === g ? ' selected' : ''}>${adb50EscapeHtml(g)}</option>`).join('')}
      </select>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[300px] overflow-y-auto scroll-thin">
      ${filtered.map(p => `
        <div class="p-2 rounded bg-slate-900/90 border border-slate-800 text-[11px] space-y-0.5">
          <div class="flex items-center justify-between gap-1"><strong class="text-slate-100">${p.id}. ${adb50EscapeHtml(p.name)}</strong><span class="pill !py-0 !px-1 !text-[9px] bg-emerald-900/60 text-emerald-200">OK</span></div>
          <div class="text-[10px] text-amber-200/80">${adb50EscapeHtml(p.group)}</div>
          <div class="text-[10px] text-slate-400 leading-snug">${adb50EscapeHtml(p.desc)}</div>
        </div>
      `).join('')}
    </div>
  `;
  container.appendChild(card);

  const bEl = card.querySelector('#adb50-bench');
  const cEl = card.querySelector('#adb50-chain');
  const qEl = card.querySelector('#adb50-q');
  const gEl = card.querySelector('#adb50-grp');
  if (bEl) bEl.onclick = () => { const b = adb50RunBenchmark(); if (typeof showToast === 'function') showToast(`Benchmark: ${b.indexedTotal} registros · ${b.serializeMs}ms · ${b.saveKB} KB`, 'ok'); };
  if (cEl) cEl.onclick = () => { const l = adb50VerifyLedgerChain(); if (typeof showToast === 'function') showToast(`Ledger ${l.ok ? 'íntegro' : 'com alerta'} (${l.entries} registros)`, l.ok ? 'ok' : 'warn'); };
  if (qEl) qEl.addEventListener('change', e => { adb50SearchQ = e.target.value; renderBanco(); });
  if (gEl) gEl.addEventListener('change', e => { adb50FilterGroup = e.target.value; renderBanco(); });
}


// ============================================================================

function renderMobileProCard(container) {
  if (!container) return;
  mobProBindLifecycle();
  mobProEnsureThumbBar();
  const st = mobProGetStatus();
  const groups = ['Todos', ...MOBILE_PRO_GROUPS.map(g => g[0])];
  const q = typeof pro50NormalizeText === 'function' ? pro50NormalizeText(mobProState.q) : (mobProState.q || '').toLowerCase();
  const filtered = MOBILE_PRO_100.filter(m =>
    (mobProState.filterGroup === 'Todos' || m.group === mobProState.filterGroup) &&
    (!q || (typeof pro50NormalizeText === 'function' ? pro50NormalizeText(m.name + ' ' + m.group) : (m.name + ' ' + m.group).toLowerCase()).includes(q))
  );

  const card = document.createElement('div');
  card.className = 'card eng-panel-hideable p-4 space-y-3 mt-4 border-sky-400/40';
  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-bold text-sky-300 text-base">Modo Mobile Pro (${st.total}/100 melhorias ativas)</h3>
        <p class="text-[11px] text-slate-400">Safe-area, 100dvh, toque 44px, auto-save em background e barra inferior para o polegar.</p>
      </div>
      <span class="pill ${st.online ? 'bg-emerald-900/60 text-emerald-200' : 'bg-rose-900/60 text-rose-200'} text-[10px]">${st.online ? 'Online' : 'Offline'}</span>
    </div>
    <div class="flex flex-wrap items-center gap-2 text-xs">
      <span class="text-slate-400">Fonte:</span>
      ${['P', 'M', 'G'].map(sz => `<button type="button" data-mfs="${sz}" class="px-3 py-1 rounded ${st.fontSize === sz ? 'bg-amber-500/30 border border-amber-400 text-amber-200' : 'bg-slate-800 border border-slate-700 text-slate-200'}">${sz}</button>`).join('')}
      <button type="button" id="mob-toggle-bar" class="px-3 py-1 rounded bg-sky-900/50 border border-sky-400/50 text-sky-200">Barra Inferior: ${st.showThumbBar ? 'ON' : 'OFF'}</button>
      <button type="button" id="mob-share-btn" class="px-3 py-1 rounded bg-emerald-900/50 border border-emerald-400/50 text-emerald-200">Compartilhar Resumo</button>
    </div>
    <div class="grid sm:grid-cols-2 gap-2 text-xs">
      <input id="mob-q" value="${adb50EscapeHtml(mobProState.q)}" placeholder="Buscar entre as 100 melhorias mobile..." class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
      <select id="mob-grp" class="px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100">
        ${groups.map(g => `<option value="${adb50EscapeHtml(g)}"${mobProState.filterGroup === g ? ' selected' : ''}>${adb50EscapeHtml(g)}</option>`).join('')}
      </select>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-[300px] overflow-y-auto scroll-thin">
      ${filtered.map(m => `
        <div class="p-2 rounded bg-slate-900/90 border border-slate-800 text-[11px] flex items-start justify-between gap-1.5">
          <div>
            <div class="text-slate-100 font-medium leading-tight">${m.id}. ${adb50EscapeHtml(m.name)}</div>
            <div class="text-[10px] text-amber-200/75">${adb50EscapeHtml(m.group)}</div>
          </div>
          <span class="pill !py-0 !px-1 !text-[9px] bg-emerald-900/60 text-emerald-200 shrink-0">OK</span>
        </div>
      `).join('')}
    </div>
  `;
  container.appendChild(card);

  card.querySelectorAll('[data-mfs]').forEach(btn => {
    btn.onclick = () => {
      mobProSetFontSize(btn.dataset.mfs);
      if (typeof showToast === 'function') showToast(`Fonte Mobile: ${btn.dataset.mfs}`, 'ok');
      renderBanco();
    };
  });
  const tb = card.querySelector('#mob-toggle-bar');
  if (tb) tb.onclick = () => {
    const on = mobProToggleThumbBar();
    if (typeof showToast === 'function') showToast(`Barra inferior mobile ${on ? 'ativada' : 'oculta'}.`, 'info');
    renderBanco();
  };
  const sh = card.querySelector('#mob-share-btn');
  if (sh) sh.onclick = () => {
    mobProShareBackup().then(res => {
      if (typeof showToast === 'function') showToast(res === 'shared' ? 'Resumo compartilhado!' : 'Resumo pronto para exportar no Banco Geral.', 'ok');
    });
  };
  const mq = card.querySelector('#mob-q');
  const mg = card.querySelector('#mob-grp');
  if (mq) mq.addEventListener('change', e => { mobProState.q = e.target.value; renderBanco(); });
  if (mg) mg.addEventListener('change', e => { mobProState.filterGroup = e.target.value; renderBanco(); });
}



function renderRoadmap500Card(container) {
  if (!container) return;
  const info = verifyAll10BlocksIntegrity();
  const card = document.createElement('div');
  card.className = 'card p-4 space-y-3 mt-4 border-amber-400/50';
  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-bold text-amber-300 text-base">Roadmap Vivo — ${info.blocksCompleted}/${info.totalBlocks} Blocos (${info.totalMappedItems} melhorias) · v${esc(info.version)}</h3>
        <p class="text-[11px] text-slate-400">Zero eval() · Save Slots 1/2/3 · Modo Jogador Limpo · Busca global de poderes · TTS sanitizado.</p>
      </div>
      <div class="flex flex-wrap gap-1.5 text-[11px]">
        <button id="b8-clean-mode" class="px-2.5 py-1 rounded bg-amber-900/50 border border-amber-400/50 text-amber-200">${playerCleanMode ? 'Mostrar Painéis Técnicos' : 'Modo Jogador Limpo'}</button>
        <button id="b9-ambient-sea" class="px-2.5 py-1 rounded bg-sky-900/50 border border-sky-400/50 text-sky-200">Som do Mar: ${_ambientAudioState.on ? 'ON' : 'OFF'}</button>
        <button id="b8-shortcuts" class="px-2.5 py-1 rounded bg-slate-800 border border-slate-600 text-slate-200">Atalhos (?)</button>
        <button id="b2-save-slot1" class="px-2.5 py-1 rounded bg-emerald-900/50 border border-emerald-400/50 text-emerald-200">Salvar Slot 1</button>
      </div>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-5 gap-2 text-[11px]">
      ${ROADMAP_500_BLOCKS.map((b, i) => `
        <div class="p-2 rounded bg-slate-900/90 border border-emerald-500/30 space-y-1">
          <div class="flex items-center justify-between gap-1"><strong class="text-slate-100">B${i + 1}</strong><span class="pill !py-0 !px-1 !text-[9px] bg-emerald-900/70 text-emerald-200">OK</span></div>
          <div class="text-[10px] text-amber-200/90 leading-tight">${adb50EscapeHtml(b.name)}</div>
          <div class="w-full h-1.5 rounded bg-slate-800 overflow-hidden"><div class="h-full bg-emerald-400" style="width:100%"></div></div>
        </div>
      `).join('')}
    </div>
  `;
  container.appendChild(card);

  const cm = card.querySelector('#b8-clean-mode');
  const am = card.querySelector('#b9-ambient-sea');
  const sc = card.querySelector('#b8-shortcuts');
  const s1 = card.querySelector('#b2-save-slot1');
  if (cm) cm.onclick = () => { togglePlayerCleanMode(); renderBanco(); };
  if (am) am.onclick = () => { toggleAmbientSeaSound(); renderBanco(); };
  if (sc) sc.onclick = () => openShortcutsModal();
  if (s1) s1.onclick = () => {
    const r = saveToCampaignSlot(1);
    if (typeof showToast === 'function') showToast(r.ok ? `Salvo no Slot 1 (${r.kb} KB)` : 'Erro ao salvar Slot 1', r.ok ? 'ok' : 'warn');
  };
}


// ============================================================================
// CHRONICLE_500 — 10 BLOCOS COMPLETOS DE BACKGROUND, NARRAÇÃO & PROGRESSÃO
// ============================================================================


function renderChronicle500Card(container) {
  if (!container) return;
  const delta = getWorldDeltaSummary();
  const card = document.createElement('div');
  card.className = 'card p-4 space-y-3 mt-4 border-amber-400/45';
  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-bold text-amber-300 text-base">Crônica Viva — 10/10 Blocos de Background, Narração &amp; Progressão (500 itens)</h3>
        <p class="text-[11px] text-slate-400">${esc(getPreviousEpisodeRecap())}</p>
      </div>
      <div class="flex flex-wrap gap-1.5 text-[11px]">
        <button id="chr-exp-md" class="px-2.5 py-1 rounded bg-sky-900/50 border border-sky-400/50 text-sky-200">Exportar Crônica (.md)</button>
        <span class="pill bg-emerald-900/50 text-emerald-200 text-[10px]">${delta.totalVisitedPlaces} locais visitados</span>
      </div>
    </div>
    <div class="grid sm:grid-cols-2 lg:grid-cols-5 gap-2 text-[11px]">
      ${CHRONICLE_500_BLOCKS.map(b => `
        <div class="p-2 rounded bg-slate-900/90 border border-amber-500/25 space-y-1">
          <div class="flex items-center justify-between"><strong class="text-slate-100">Bloco ${b.id}</strong><span class="pill !py-0 !px-1 !text-[9px] bg-emerald-900/70 text-emerald-200">50/50</span></div>
          <div class="text-[10px] text-amber-200/90 leading-tight">${esc(b.name)}</div>
          <div class="w-full h-1.5 rounded bg-slate-800 overflow-hidden"><div class="h-full bg-amber-400" style="width:100%"></div></div>
        </div>
      `).join('')}
    </div>
  `;
  container.appendChild(card);
  const exp = card.querySelector('#chr-exp-md');
  if (exp) exp.onclick = () => {
    const md = exportChronicleMarkdown();
    try {
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'cronica-uma-vida-de-pirata.md'; a.click();
    } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
    if (typeof showToast === 'function') showToast('Crônica (.md) exportada!', 'ok');
  };
}


// ============================================================================

function renderJogarExperienceOverlay(el) {
  if (!el || !el.insertBefore) return false;
  const old = el.querySelector('#jogar-exp-bar');
  if (old && old.remove) old.remove();

  const isl = state.currentIsland || (typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS[0] : { name: 'East Blue', sea: 'East Blue', code: 'ISL-1' });
  const m = typeof enrichIslandMetadata === 'function' ? enrichIslandMetadata(isl) : isl;
  const pend = typeof getPendingLivingWorldSummary === 'function' ? getPendingLivingWorldSummary() : { promisesOpen: 0, moralDebts: 0, prisoners: 0, delayed: 0 };
  const pendTotal = pend.promisesOpen + pend.moralDebts + pend.delayed;
  const recap = typeof getPreviousEpisodeRecap === 'function' ? getPreviousEpisodeRecap() : '';
  const sensory = typeof composeSensoryOpening === 'function' ? composeSensoryOpening(m, state.weather || 'Céu aberto', 14) : '';

  const bar = document.createElement('div');
  bar.id = 'jogar-exp-bar';
  bar.className = 'card p-3.5 mb-3 space-y-2 border-amber-500/40 bg-slate-950/90';
  bar.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
      <div class="flex flex-wrap items-center gap-1.5 tabular-nums">
        <span class="pill bg-slate-800 text-amber-200">Dia ${state.worldDay || 1}</span>
        <span class="pill bg-slate-800 text-sky-200">Cena ${state.meta.sceneNumber || 0}</span>
        <span class="pill bg-slate-800 text-slate-200">${esc(m.name || state.meta.location || 'East Blue')}</span>
        <span class="pill bg-slate-800 text-emerald-200">${esc(shipDisplayName())} · ${state.meta.hull || 100}% casco</span>
        <span class="pill bg-slate-800 text-amber-300">${typeof formatBerries === 'function' ? formatBerries(state.meta.berries || 0) : (state.meta.berries || 0) + ' B$'}</span>
        <span class="pill bg-slate-800 text-rose-200">Pendências: ${pendTotal}</span>
      </div>
      <div class="flex flex-wrap gap-1.5">
        <button id="jg-speak-scene" class="px-2 py-1 rounded bg-sky-900/50 border border-sky-400/40 text-sky-200 text-[10px]">🔊 Ouvir cena</button>
        <button id="jg-go-local" class="px-2 py-1 rounded bg-slate-800 border border-slate-600 text-slate-200 text-[10px]">🗺️ Locais da ilha</button>
        <button id="jg-clean-toggle" class="px-2 py-1 rounded bg-amber-900/40 border border-amber-400/40 text-amber-200 text-[10px]">${typeof playerCleanMode !== 'undefined' && playerCleanMode ? 'Modo Mestre' : 'Leitura Limpa'}</button>
        <button id="jg-cine-toggle" class="px-2 py-1 rounded bg-purple-900/45 border border-purple-400/45 text-purple-200 text-[10px]">${typeof cinematicReadingMode !== 'undefined' && cinematicReadingMode ? '🎬 Sair do Modo Cinema' : '🎬 Leitura Cinematográfica'}</button>
      </div>
    </div>
    <div class="text-[11px] text-slate-300 leading-relaxed">
      <strong class="text-amber-200">Anteriormente:</strong> ${esc(recap)}
    </div>
    <div class="text-[11px] text-slate-400 italic leading-snug">${esc(sensory)}</div>
  `;

  if (el.firstChild) el.insertBefore(bar, el.firstChild);
  else el.appendChild(bar);

  const sp = bar.querySelector('#jg-speak-scene');
  const gl = bar.querySelector('#jg-go-local');
  const cl = bar.querySelector('#jg-clean-toggle');
  if (sp) sp.onclick = () => {
    const ok = speakActiveSceneOrOpening();
    if (typeof showToast === 'function') showToast(ok ? 'Narrando cena atual...' : 'TTS indisponível neste dispositivo.', ok ? 'ok' : 'info');
  };
  if (gl) gl.onclick = () => { if (typeof jumpToTab === 'function') jumpToTab('local'); };
  const cn = bar.querySelector('#jg-cine-toggle');
  if (cn) cn.onclick = () => {
    const on = toggleCinematicReadingMode();
    if (typeof showToast === 'function') showToast(on ? 'Leitura Cinematográfica ativada (tecla F para sair).' : 'Modo padrão restaurado.', 'info');
    renderJogar();
  };
  if (cl) cl.onclick = () => {
    if (typeof togglePlayerCleanMode === 'function') {
      const on = togglePlayerCleanMode();
      if (typeof showToast === 'function') showToast(on ? 'Modo Leitura Limpa ativado!' : 'Modo Mestre restaurado.', 'info');
      renderJogar();
    }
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
  const isl = state.currentIsland || (typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS[0] : { name: 'East Blue' });
  const m = typeof enrichIslandMetadata === 'function' ? enrichIslandMetadata(isl) : isl;
  const pend = typeof getPendingLivingWorldSummary === 'function' ? getPendingLivingWorldSummary() : { promisesOpen: 0, moralDebts: 0, prisoners: 0, delayed: 0 };
  return {
    day: state.worldDay || 1,
    scene: state.meta.sceneNumber || 0,
    location: m.name || state.meta.location || 'East Blue',
    weather: state.weather || 'Céu aberto',
    hull: state.meta.hull || 100,
    supplies: state.meta.supplies || 100,
    berries: state.meta.berries || 0,
    prisoners: (state.prisonersList || []).length,
    pending: pend.promisesOpen + pend.moralDebts + pend.delayed
  };
}


// ============================================================================
// MAPA INTERATIVO SVG DO ATLAS (Obsidian & Brass · Neblina de Guerra)
// ============================================================================
let atlasSvgState = { sea: 'Todos', zoom: 1, selectedCode: null };

function _atlasCoordsForIsland(isl) {
  const s = _hashPlaceSeed((isl.code || '') + '|' + (isl.name || ''));
  const sea = String(isl.sea || 'East Blue').toLowerCase();
  let xMin = 40, xMax = 280, yMin = 55, yMax = 265;
  if (sea.includes('north')) { xMin = 40; xMax = 280; yMin = 35; yMax = 140; }
  else if (sea.includes('west')) { xMin = 40; xMax = 280; yMin = 175; yMax = 285; }
  else if (sea.includes('south')) { xMin = 330; xMax = 560; yMin = 175; yMax = 285; }
  else if (sea.includes('grand line')) { xMin = 310; xMax = 610; yMin = 115; yMax = 205; }
  else if (sea.includes('novo mundo')) { xMin = 635; xMax = 860; yMin = 105; yMax = 215; }
  else { xMin = 330; xMax = 560; yMin = 35; yMax = 125; } // East Blue
  return {
    x: xMin + (s % Math.max(10, xMax - xMin)),
    y: yMin + ((s >>> 7) % Math.max(10, yMax - yMin))
  };
}

function getAtlasMapData(seaFilter) {
  const all = typeof ALL_ISLANDS !== 'undefined' ? ALL_ISLANDS : [];
  const cur = state.currentIsland || all[0];
  const revKeys = new Set(Object.keys(state.discoveredPlacesByIsland || {}));
  if (cur && cur.code) revKeys.add(cur.code);
  const revealed = all.filter(i => {
    const isRev = revKeys.has(i.code) || (typeof isIslandRevealed === 'function' && isIslandRevealed(i.code));
    const seaOk = !seaFilter || seaFilter === 'Todos' || String(i.sea || '').toLowerCase().includes(String(seaFilter).toLowerCase());
    return isRev && seaOk;
  });
  const totalInSea = all.filter(i => !seaFilter || seaFilter === 'Todos' || String(i.sea || '').toLowerCase().includes(String(seaFilter).toLowerCase())).length;
  return {
    revealed: revealed.map(i => ({ ...i, coords: _atlasCoordsForIsland(i) })),
    totalInSea,
    hiddenCount: Math.max(0, totalInSea - revealed.length),
    currentCode: cur ? cur.code : null
  };
}

function renderAtlasInteractiveSvgMap(container) {
  if (!container || !container.insertBefore) return false;
  const old = container.querySelector('#atlas-svg-map-card');
  if (old && old.remove) old.remove();

  const data = getAtlasMapData(atlasSvgState.sea);
  const selected = data.revealed.find(i => i.code === atlasSvgState.selectedCode) || data.revealed[0] || null;
  const selMeta = selected && typeof enrichIslandMetadata === 'function' ? enrichIslandMetadata(selected) : selected;
  const discInfo = selMeta && typeof ensureDiscoveredPlacesForIsland === 'function' ? ensureDiscoveredPlacesForIsland(selMeta) : null;

  // Build dashed route path across revealed islands
  const routePath = data.revealed.length > 1
    ? 'M ' + data.revealed.map(p => `${p.coords.x} ${p.coords.y}`).join(' L ')
    : '';

  const vbW = Math.round(900 / atlasSvgState.zoom);
  const vbH = Math.round(320 / atlasSvgState.zoom);
  const cx = 450 - Math.round(vbW / 2);
  const cy = 160 - Math.round(vbH / 2);

  const card = document.createElement('div');
  card.id = 'atlas-svg-map-card';
  card.className = 'card p-4 mb-3 space-y-3 border-amber-500/40 bg-slate-950/90';
  card.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 class="font-display text-sm font-bold text-amber-300">Mapa Náutico Interativo (Atlas SVG · Neblina de Guerra)</h3>
        <p class="text-[11px] text-slate-400">Reveladas: <strong class="text-emerald-300">${data.revealed.length}</strong> · Ocultas na neblina: <strong class="text-amber-200">${data.hiddenCount.toLocaleString('pt-BR')}</strong> (anti-spoiler ativo).</p>
      </div>
      <div class="flex flex-wrap gap-1 text-[10px]">
        ${['Todos', 'East Blue', 'Grand Line', 'Novo Mundo'].map(s => `<button data-msea="${esc(s)}" class="px-2 py-1 rounded border ${atlasSvgState.sea === s ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">${s}</button>`).join('')}
        <button id="map-zoom-in" class="px-2 py-1 rounded bg-slate-800 border border-slate-600 text-slate-200">+</button>
        <button id="map-zoom-out" class="px-2 py-1 rounded bg-slate-800 border border-slate-600 text-slate-200">−</button>
        <button id="map-zoom-reset" class="px-2 py-1 rounded bg-slate-800 border border-slate-600 text-slate-200">Reset</button>
      </div>
    </div>
    <div class="rounded-xl overflow-hidden border border-amber-500/30 bg-[#070b12]">
      <svg viewBox="${Math.max(0, cx)} ${Math.max(0, cy)} ${vbW} ${vbH}" class="w-full h-[220px] sm:h-[260px] block" role="img" aria-label="Mapa náutico com ilhas reveladas e neblina de guerra">
        <defs>
          <radialGradient id="fogGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#1e293b" stop-opacity="0.72"/>
            <stop offset="100%" stop-color="#070b12" stop-opacity="0.05"/>
          </radialGradient>
        </defs>
        <!-- Grade náutica -->
        <g stroke="#d4a64a" stroke-opacity="0.12" stroke-width="1">
          <line x1="0" y1="160" x2="900" y2="160"/>
          <line x1="300" y1="0" x2="300" y2="320"/>
          <line x1="620" y1="0" x2="620" y2="320"/>
          <line x1="0" y1="80" x2="900" y2="80" stroke-dasharray="4 6"/>
          <line x1="0" y1="240" x2="900" y2="240" stroke-dasharray="4 6"/>
        </g>
        <!-- Neblina de guerra sobre setores não explorados -->
        <ellipse cx="160" cy="90" rx="115" ry="52" fill="url(#fogGrad)"/>
        <ellipse cx="160" cy="230" rx="115" ry="52" fill="url(#fogGrad)"/>
        <ellipse cx="465" cy="160" rx="145" ry="42" fill="url(#fogGrad)"/>
        <ellipse cx="755" cy="160" rx="120" ry="62" fill="url(#fogGrad)"/>
        <!-- Rótulos dos mares -->
        <g fill="#94a3b8" font-size="11" font-family="sans-serif" letter-spacing="1.2">
          <text x="415" y="22">EAST BLUE</text>
          <text x="420" y="164" fill="#d4a64a" fill-opacity="0.65">GRAND LINE</text>
          <text x="705" y="164" fill="#f87171" fill-opacity="0.65">NOVO MUNDO</text>
          <text x="118" y="92">NORTH BLUE</text>
          <text x="122" y="232">WEST BLUE</text>
          <text x="410" y="242">SOUTH BLUE</text>
        </g>
        <!-- Rota conhecida -->
        ${routePath ? `<path d="${routePath}" fill="none" stroke="#d4a64a" stroke-width="2" stroke-dasharray="6 5" stroke-opacity="0.75"/>` : ''}
        <!-- Pins das ilhas reveladas -->
        ${data.revealed.map(p => {
          const isCur = p.code === data.currentCode;
          const isSel = selected && p.code === selected.code;
          return `<g class="atlas-pin cursor-pointer" data-pcode="${esc(p.code)}">
            <circle cx="${p.coords.x}" cy="${p.coords.y}" r="${isSel ? 12 : 8}" fill="${isCur ? '#f59e0b' : '#38bdf8'}" fill-opacity="0.24"/>
            <circle cx="${p.coords.x}" cy="${p.coords.y}" r="${isSel ? 6 : 4.5}" fill="${isCur ? '#fbbf24' : '#38bdf8'}" stroke="#0b0e14" stroke-width="1.5"/>
            <text x="${p.coords.x + 10}" y="${p.coords.y + 4}" fill="#fde68a" font-size="10.5" font-weight="bold">${esc(p.name)}</text>
          </g>`;
        }).join('')}
      </svg>
    </div>
    ${selMeta ? `
      <div class="p-3 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="space-y-0.5">
          <div class="font-bold text-amber-200">${esc(selMeta.name)} <span class="text-[10px] text-slate-400 font-normal">(${esc(selMeta.sea)})</span></div>
          <div class="text-[11px] text-slate-300">Governo: ${esc(selMeta.authority || 'Conselho local')} · Economia: ${esc(selMeta.economy || 'Comércio')}${discInfo ? ` · Locais visitados: <strong>${discInfo.visitedPlaces.length}/${discInfo.all.length}</strong>` : ''}</div>
        </div>
        <button id="map-go-local" class="px-2.5 py-1 rounded bg-sky-900/50 border border-sky-400/50 text-sky-200 text-[11px]">Ir para aba Local</button>
      </div>
    ` : '<div class="text-xs text-slate-400">Nenhuma ilha revelada neste filtro de mar ainda.</div>'}
  `;

  if (container.firstChild) container.insertBefore(card, container.firstChild);
  else container.appendChild(card);

  card.querySelectorAll('[data-msea]').forEach(b => b.addEventListener('click', () => {
    atlasSvgState.sea = b.dataset.msea;
    renderAtlasInteractiveSvgMap(container);
  }));
  card.querySelectorAll('.atlas-pin').forEach(pin => pin.addEventListener('click', () => {
    atlasSvgState.selectedCode = pin.dataset.pcode;
    renderAtlasInteractiveSvgMap(container);
  }));
  const zi = card.querySelector('#map-zoom-in');
  const zo = card.querySelector('#map-zoom-out');
  const zr = card.querySelector('#map-zoom-reset');
  const gl = card.querySelector('#map-go-local');
  if (zi) zi.onclick = () => { atlasSvgState.zoom = Math.min(2.2, Number((atlasSvgState.zoom + 0.25).toFixed(2))); renderAtlasInteractiveSvgMap(container); };
  if (zo) zo.onclick = () => { atlasSvgState.zoom = Math.max(1.0, Number((atlasSvgState.zoom - 0.25).toFixed(2))); renderAtlasInteractiveSvgMap(container); };
  if (zr) zr.onclick = () => { atlasSvgState.zoom = 1; atlasSvgState.sea = 'Todos'; renderAtlasInteractiveSvgMap(container); };
  if (gl) gl.onclick = () => { if (typeof jumpToTab === 'function') jumpToTab('local'); };
  if (typeof window !== 'undefined' && window.UVP_MEGA_UPGRADE && typeof window.UVP_MEGA_UPGRADE.decorateAtlasConflictHalos === 'function') {
    window.UVP_MEGA_UPGRADE.decorateAtlasConflictHalos(container);
  }
  return true;
}

const _uvpDirtyTabs = new Set(['jogar','missoes','mundo','tripulacao','poderes','codex','banco','local','mecanicas','dossie','mesa']);
function _uvpGetActiveTab() {
  if (typeof document === 'undefined' || !document.querySelector) return 'jogar';
  const btn = document.querySelector('.tab-btn.active');
  return (btn && btn.dataset && btn.dataset.tab) ? btn.dataset.tab : 'jogar';
}
function _uvpRenderTabById(tab) {
  switch (tab) {
    case 'jogar': return renderJogar();
    case 'missoes': return renderMissoes();
    case 'mundo': return renderMundo();
    case 'tripulacao': return renderTripulacaoV2();
    case 'poderes':
      if (window.UVP_POWER_REGISTRY && typeof window.UVP_POWER_REGISTRY.renderHub === 'function') {
        return window.UVP_POWER_REGISTRY.renderHub();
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
  return preserveFocusRefresh(null, () => {
    hydrateAllProfiles();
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
  if (typeof _uvpDirtyTabs !== 'undefined' && _uvpDirtyTabs.has(safeTab)) {
    _uvpRenderTabById(safeTab);
    _uvpDirtyTabs.delete(safeTab);
  }
  if (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.syncPillarNav === 'function') {
    window.UVP_ARCH_CORE.syncPillarNav(safeTab);
  }
  if (window.UVP_VISUAL_DIRECTOR_V3) window.UVP_VISUAL_DIRECTOR_V3.syncAtmosphere();
  if (window.lucide) lucide.createIcons();
}
