// === UVP MODULE 10: BOOTSTRAP DA APLICAÇÃO, EVENTOS DE DOM, ATALHOS & AUDIO UNLOCK ===
(function initUvpAppBootstrapV5() {
  'use strict';

  function bindUiBootstrapEvents() {
    if (typeof document === 'undefined') return;

    // 1. Unlock Web Audio on first user gesture (zero audio blocking)
    const unlockOnce = () => {
      if (typeof unlockAudioContext === 'function') unlockAudioContext();
    };
    ['pointerdown', 'keydown'].forEach(ev => {
      document.addEventListener(ev, unlockOnce, { once: true, passive: true });
    });

    // 2. Modal listeners
    document.getElementById('modal-close').addEventListener('click', () => document.getElementById('modal-overlay').classList.add('hidden'));
    document.getElementById('modal-overlay').addEventListener('click', e => {
      if (e.target.id === 'modal-overlay') document.getElementById('modal-overlay').classList.add('hidden');
    });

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
              snapshotName: 'pre-import-json',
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
    

    // 5. Atalhos globais de teclado (F = modo cinema, Esc = fechar modal)
    document.addEventListener('keydown', (ev) => {
      const tag = (ev.target && ev.target.tagName) ? ev.target.tagName.toLowerCase() : '';
      if (ev.key === 'Escape') {
        const mo = document.getElementById('modal-overlay');
        if (mo && !mo.classList.contains('hidden')) mo.classList.add('hidden');
        return;
      }
      if ((ev.key === 'f' || ev.key === 'F') && tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
        if (typeof toggleCinematicReadingMode === 'function') toggleCinematicReadingMode();
      }
    });
  }

  // Scroll listener for cinematic reading bar
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('scroll', () => { if (cinematicReadingMode) updateCinematicProgressBar(); }, { passive: true });
  }

  // Bind UI & hydrate on DOMContentLoaded
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('DOMContentLoaded', () => {
      if (typeof ensureItemsCatalog === 'function') ensureItemsCatalog();
      if (typeof hydrateCanonRulesAndSupernovas === 'function') hydrateCanonRulesAndSupernovas();
      if (typeof hydrateAllProfiles === 'function') hydrateAllProfiles();
      if (typeof ensureVideoIntegrationState === 'function') ensureVideoIntegrationState();
      if (typeof ensureLongCampaignSystems === 'function') ensureLongCampaignSystems();
      if (window.UVP_SYSTEMIC_ENGINES && typeof window.UVP_SYSTEMIC_ENGINES.ensureState === 'function') {
        window.UVP_SYSTEMIC_ENGINES.ensureState();
      }
      if (window.UVP_ENGINES_V6 && typeof window.UVP_ENGINES_V6.ensureState === 'function') {
        window.UVP_ENGINES_V6.ensureState();
      }
      if (window.UVP_WORLD_SYNC && typeof window.UVP_WORLD_SYNC.reconcileAll === 'function') {
        window.UVP_WORLD_SYNC.reconcileAll();
      }
      if (window.UVP_TRANSACTION_ENGINE && typeof window.UVP_TRANSACTION_ENGINE.getStats === 'function') {
        window.UVP_TRANSACTION_ENGINE.getStats();
      }
      bindUiBootstrapEvents();
      if (typeof updateHeader === 'function') updateHeader();
      if (typeof renderAll === 'function') renderAll();
      if (window.UVP_ARCH_CORE && typeof window.UVP_ARCH_CORE.syncPillarNav === 'function' && typeof _uvpGetActiveTab === 'function') {
        window.UVP_ARCH_CORE.syncPillarNav(_uvpGetActiveTab());
      }
      if (window.UVP_HUB && typeof window.UVP_HUB.renderUvpHub === 'function') {
        window.UVP_HUB.renderUvpHub();
      }
      // Auto-recuperação transparente via IndexedDB caso localStorage tenha sido limpo ou corrompido
      if (window.UVP_PERSISTENCE && typeof window.UVP_PERSISTENCE.attemptBootAutoRecovery === 'function') {
        window.UVP_PERSISTENCE.attemptBootAutoRecovery();
      }
    });
  }
})();
