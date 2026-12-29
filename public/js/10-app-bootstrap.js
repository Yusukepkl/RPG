// === UVP MODULE 10: BOOTSTRAP DA APLICAÇÃO, EVENTOS DE DOM, ATALHOS & AUDIO UNLOCK ===
(function initUvpAppBootstrapV5() {
  'use strict';

  function bindUiBootstrapEvents() {
    if (typeof document === 'undefined') return;

    // 1. Unlock Web Audio on first user gesture (zero audio blocking)
    const unlockOnce = () => {
      window.UVP_AUDIO.unlock();
    };
    ['pointerdown', 'keydown'].forEach(ev => {
      document.addEventListener(ev, unlockOnce, { once: true, passive: true });
    });

    // 2. Modal listeners
    document.getElementById('modal-close').addEventListener('click', () => closeDialog(document.getElementById('modal-overlay')));
    document.addEventListener('keydown', handleDialogKeys, true);
    bindFocusKeeper();

    // 3. Import JSON save listener (transacional com snapshot de rollback e re-hidratação completa)
    document.getElementById('import-json-file').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const rawStr = String(reader.result || '');
          if (window.UVP_PERSISTENCE && typeof window.UVP_PERSISTENCE.applyStateTransactional === 'function') {
            const res = window.UVP_PERSISTENCE.applyStateTransactional(rawStr, {
              causeType: 'SAVE_IMPORTED',
              eventType: 'SAVE_IMPORTED',
              label: 'Importação de save JSON validada',
              entity: 'SAVE_IMPORT',
              source: 'json-file',
              resource: 'save:import',
              forceIdb: true,
              render: true
            });
            if (!res.ok) throw new Error(res.error || 'Formato inválido');
          } else {
            throw new Error('Controlador UVP_PERSISTENCE indisponível');
          }
          showToast('Save JSON importado e validado com travas canônicas!', 'ok');
        } catch (err) {
          showToast('Erro ao importar JSON: ' + ((err && err.message) || 'formato inválido'), 'err');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // 4. Nav & Search listeners
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => _uvpActivateTab(btn.dataset.tab));
    });
    
    const _uvpBrandHome = document.getElementById('uvp-brand-home');
    if (_uvpBrandHome) _uvpBrandHome.addEventListener('click', () => jumpToTab('jogar'));
    
    document.querySelectorAll('.uvp-pillar-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pillarId = btn.dataset.pillar;
        const targetTab = (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.getDefaultTabForPillar === 'function')
          ? window.UVP_ARCH_CORE.getDefaultTabForPillar(pillarId)
          : pillarId;
        jumpToTab(targetTab);
      });
    });
    
    const btnTopQf = document.getElementById('btn-top-qf');
    if (btnTopQf) btnTopQf.onclick = () => { if (typeof openQuickFinderModal === 'function') openQuickFinderModal(); };
    document.getElementById('btn-options').onclick = openOptionsModal;
    document.getElementById('btn-audit-top').onclick = () => {
      const res = runAudit();
      openModal('Conferência de Integridade', `<div class="text-xs space-y-2"><p><strong>${res.errors.length} erros</strong> · ${res.warnings.length} avisos · ${res.islands} ilhas · ${res.uniqueVoices} vozes únicas.</p>${res.warnings.map(w => `<div class="text-amber-300">• ${esc(w)}</div>`).join('')}</div>`);
    };
    document.getElementById('global-search').addEventListener('input', e => {
      const q = e.target.value.trim();
      const bar = document.getElementById('search-results-bar');
      if (q.length < 2) { bar.classList.add('hidden'); return; }
      const res = vectorSearch(q);
      bar.classList.remove('hidden');
      document.getElementById('search-results-title').textContent = `Resultados para "${q}" (${res.length})`;
      document.getElementById('search-results-list').innerHTML = res.length
        ? res.map(r => `<div class="p-2 rounded bg-slate-900 border border-slate-800 text-xs"><strong>${esc(r.kind)}: ${esc(r.title)}</strong></div>`).join('')
        : '<div class="text-xs text-slate-400">Nenhum resultado.</div>';
    });
    document.getElementById('btn-clear-search').onclick = () => {
      document.getElementById('global-search').value = '';
      document.getElementById('search-results-bar').classList.add('hidden');
    };
    

    // 5. Atalhos globais de teclado: ?, F e Alt+1 a 9 em pro50InitKeyboardNav (02); Esc e Tab nas janelas em handleDialogKeys (01)
    pro50InitKeyboardNav();
    window.UVP_AUDIO.listen();
  }

  /**
   * O texto do mundo chega logo depois da primeira tela. Até lá, um toque que faria o jogo andar fica guardado e
   * acontece quando ele chega: motor nenhum roda sem a ilha inteira. Escrever e escolher nos campos já funciona.
   */
  function holdTapsUntilWorldArrives() {
    if (window.UVP_PACOTES.pronto('mundo')) return;
    /** @type {HTMLElement|null} */
    let held = null;
    const onTap = (ev) => {
      const at = ev.target instanceof Element ? ev.target : null;
      if (!at || at.closest('input, select, textarea, label, summary')) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      const first = !held;
      held = at.closest('button, a, [role="button"]') || at;
      if (!first) return;
      showToast('Abrindo o mundo…', 'info');
      askForWorld();
    };
    const askForWorld = () => window.UVP_PACOTES.pedir('mundo').then(ok => {
      const tapped = held;
      held = null;
      if (ok) document.removeEventListener('click', onTap, true);
      else if (tapped) showToast('O resto do mundo não chegou. Veja a conexão e toque de novo.', 'err');
      if (ok && tapped && tapped.isConnected) tapped.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    });
    document.addEventListener('click', onTap, true);
    askForWorld();
  }

  // Scroll listener for cinematic reading bar
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('scroll', () => { if (cinematicReadingMode) updateCinematicProgressBar(); }, { passive: true });
  }

  // Bind UI & hydrate on DOMContentLoaded
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('DOMContentLoaded', () => {
      hydrateGameState();
      window.UVP_STORE.applyPrefs();
      bindUiBootstrapEvents();
      watchScreenText();
      mobProBindLifecycle();
      mobProEnsureThumbBar();
      adb50EnsureTopButton();
      checkAiNarrator();
      checkLocalTtsStatus();
      if (typeof updateHeader === 'function') updateHeader();
      if (typeof renderAll === 'function') renderAll();
      if (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.syncPillarNav === 'function' && typeof _uvpGetActiveTab === 'function') {
        window.UVP_ARCH_CORE.syncPillarNav(_uvpGetActiveTab());
      }
      // Auto-recuperação transparente via IndexedDB caso localStorage tenha sido limpo ou corrompido
      if (window.UVP_PERSISTENCE && typeof window.UVP_PERSISTENCE.attemptBootAutoRecovery === 'function') {
        window.UVP_PERSISTENCE.attemptBootAutoRecovery();
      }
      holdTapsUntilWorldArrives();
    });
  }
})();
