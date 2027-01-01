// === UVP MODULE 14: IMAGENS (só o acervo pronto) ===
// As telas põem etiquetas <img data-ilu> com a silhueta (módulo 07). Aqui a silhueta vira a imagem pronta do
// repositório (public/assets/img). Nada é gerado durante o jogo (ADR 0022).
// O arquivo só baixa quando a etiqueta chega perto da tela (loading="lazy"): o acervo inteiro passa de 250 MB.
// Quem gerou imagens neste aparelho antes de 2026-12-30 continua a vê-las; nada novo é guardado.
(function initUvpIllustrations() {
  'use strict';
  if (typeof window === 'undefined') return;

  const normal = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  // ---------- Acervo do repositório ----------

  /** "tipo:nome", "tipo:#código" e "tipo:~nome sem parênteses" → endereço. Vazio até a lista chegar. */
  const acervo = new Map();
  let loading = null;
  let indexLoaded = false;

  /** Baixa a lista do acervo uma vez e troca as silhuetas que já estão na tela. Sem rede, dá para chamar de novo. */
  function carregar() {
    if (!loading) {
      loading = fetch('/assets/img/indice.json')
        .then(r => { if (!r.ok) throw new Error('lista do acervo: ' + r.status); return r.json(); })
        .then(list => {
          for (const e of list) {
            // Nome ou código repetido: vale a primeira ficha.
            for (const key of [`${e.kind}:${normal(e.name)}`, e.id && `${e.kind}:#${e.id}`, `${e.kind}:~${normal(illustrationPlainName(e.name))}`]) {
              if (key && !acervo.has(key)) acervo.set(key, e.src);
            }
          }
          indexLoaded = true;
          clearNegativeFound();
          paintAll(document);
        })
        .catch(err => { loading = null; window.UVP.diag.log('imagens:acervo', err); });
    }
    return loading;
  }

  /** O código do códex não muda quando o nome muda, por isso vem antes. */
  const srcOf = (kind, name, code) => (code && acervo.get(`${kind}:#${code}`))
    || acervo.get(`${kind}:${normal(name)}`) || acervo.get(`${kind}:~${normal(illustrationPlainName(name))}`) || '';

  /** Cena não tem desenho próprio: mostra a ilha que o texto cita, a de nome mais comprido se citar várias. */
  function sceneSrc(subject) {
    const text = `${subject.name} ${subject.data.look || ''}`;
    const islandsByCode = new Map();
    [...ALL_ISLANDS, ...(typeof ATLAS_NOVAS !== 'undefined' ? ATLAS_NOVAS : [])].forEach(island => {
      const identity = island.code || normal(island.name);
      if (!islandsByCode.has(identity)) islandsByCode.set(identity, island);
    });
    const cited = [...islandsByCode.values()].filter(i => {
      const at = text.indexOf(i.name);
      return at >= 0 && !/\p{L}/u.test((text[at - 1] || '') + (text[at + i.name.length] || ''));
    }).sort((a, b) => b.name.length - a.name.length);
    return cited.map(i => srcOf('ilha', i.name)).find(Boolean) || '';
  }

  function acervoSrc(subject) {
    if (subject.kind === 'cena') return sceneSrc(subject);
    // Fruta também pode estar no lote de poderes.
    const kinds = subject.mark === 'fruta' ? ['item', 'poder'] : [subject.kind];
    return kinds.map(kind => srcOf(kind, subject.name, subject.data.id)).find(Boolean) || '';
  }

  // ---------- Imagens antigas deste aparelho (só leitura) ----------

  /** Identidade → endereço da imagem que o jogador gerou quando o jogo ainda gerava. */
  const kept = new Map();

  function readKept() {
    return new Promise(resolve => {
      const fail = (err) => { window.UVP.diag.log('imagens:aparelho', err); resolve(); };
      try {
        const open = indexedDB.open('uma-vida-de-pirata-imagens', 1);
        // O banco não existia: desfaz a criação e segue sem ele.
        let fresh = false;
        open.onupgradeneeded = () => { fresh = true; open.transaction.abort(); };
        open.onerror = (ev) => { ev.preventDefault(); if (fresh) resolve(); else fail(open.error); };
        open.onsuccess = () => {
          const db = open.result;
          const all = db.transaction('imagens').objectStore('imagens').getAll();
          all.onerror = () => { db.close(); fail(all.error); };
          all.onsuccess = () => {
            all.result.filter(row => row.blob).forEach(row => kept.set(row.key, URL.createObjectURL(row.blob)));
            db.close();
            resolve();
          };
        };
      } catch (err) { fail(err); }
    });
  }

  // ---------- O que vai na tela ----------

  /** Identidade → endereço já achado: a mesma pessoa aparece em muitas telas. */
  const found = new Map();
  /** Endereços que não abriram nesta visita: fica a silhueta em vez do ícone quebrado. */
  const broken = new Set();

  function clearNegativeFound() {
    for (const [key, src] of found) if (!src) found.delete(key);
  }

  /** Endereço da imagem pronta, ou '' (silhueta). De quem só se ouviu falar, o rosto do acervo não aparece. */
  function readySrc(subject) {
    const { key } = subject;
    if (!found.has(key)) {
      const src = acervoSrc(subject);
      if (src || indexLoaded) found.set(key, src);
    }
    const src = (subject.rumor ? '' : found.get(key)) || kept.get(key) || '';
    return broken.has(src) ? '' : src;
  }

  function paint(img) {
    const subject = ILLUSTRATION_SUBJECTS.get(img.dataset.ilu);
    const src = subject ? readySrc(subject) : '';
    if (!src || img.getAttribute('src') === src) return;
    img.src = src;
    markReady(img, true);
  }

  /** Sem imagem não há o que abrir: o botão só funciona quando ela existe. */
  function markReady(img, ready) {
    const button = img.closest('.ilu-botao');
    if (!button) return;
    button.classList.toggle('ilu-pronta', ready);
    button.disabled = !ready;
  }

  const paintAll = (root) => root.querySelectorAll('img[data-ilu]').forEach(paint);

  /** Sem rede ou arquivo que sumiu: volta a silhueta. */
  function onImageError(ev) {
    const img = ev.target;
    if (!(img instanceof HTMLImageElement) || !img.dataset.ilu) return;
    const subject = ILLUSTRATION_SUBJECTS.get(img.dataset.ilu);
    const src = img.getAttribute('src');
    if (!subject || src.startsWith('data:')) return;
    broken.add(src);
    img.src = illustrationPlaceholder(subject);
    markReady(img, false);
  }

  function openViewer(key) {
    const subject = ILLUSTRATION_SUBJECTS.get(key);
    if (!subject || !readySrc(subject)) return;
    const shape = ILLUSTRATION_WIDE.includes(subject.kind) ? 'w-full aspect-video' : 'w-full max-w-sm mx-auto aspect-square';
    openModal(subject.name, `<div id="ilu-janela">${illustrationImg(subject.kind, subject.data, shape + ' rounded-xl border border-amber-400/45 object-cover', { alt: subject.name })}</div>`);
  }

  window.UVP_ILLUSTRATIONS = Object.freeze({ readySrc, carregar });

  window.addEventListener('DOMContentLoaded', () => {
    document.addEventListener('error', onImageError, true);
    document.addEventListener('click', ev => {
      const opener = ev.target.closest('[data-ilu-abrir]');
      if (!opener) return;
      ev.preventDefault();
      openViewer(opener.getAttribute('data-ilu-abrir'));
    });
    // Ao voltar para o jogo a rede pode ter voltado também: tenta a lista e os arquivos que falharam.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      broken.clear();
      clearNegativeFound();
      void carregar().then(() => paintAll(document));
    });
    void readKept().then(() => paintAll(document));
  });
  // A lista espera a página abrir: a primeira tela não divide a rede com ela.
  window.addEventListener('load', () => { void carregar(); });
})();
