import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';

function makeEl(tag = 'div', id = '') {
  const el = {
    tagName: tag.toUpperCase(),
    id,
    style: {},
    dataset: {},
    innerHTML: '',
    textContent: '',
    className: '',
    value: 'LOC-002',
    children: [],
    parentNode: null,
    get firstChild() { return this.children[0] || null; },
    get firstElementChild() { return this.children[0] || null; },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    appendChild(child) {
      if (!child) return child;
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    insertBefore(child, ref) {
      if (!child) return child;
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      const idx = ref ? this.children.indexOf(ref) : -1;
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.unshift(child);
      return child;
    },
    prepend(child) {
      return this.insertBefore(child, this.children[0] || null);
    },
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    },
    setAttribute(k, v) { if (k === 'id') this.id = String(v); },
    getAttribute() { return ''; },
    addEventListener() {},
    focus() {},
    querySelector(sel) {
      if (sel === '#uni-cbt-run') {
        const match = /<button\b([^>]*)\bid="uni-cbt-run"([^>]*)>([\s\S]*?)<\/button>/i.exec(this.innerHTML);
        if (!match) return null;
        const markup = match[0];
        if (this._uniCbtMarkup !== markup) {
          const attrs = match[1] + match[2];
          this._uniCbtMarkup = markup;
          this._uniCbtButton = {
            disabled: /\sdisabled(?:\s|$)/.test(attrs),
            title: (attrs.match(/\btitle="([^"]*)"/i) || [])[1] || '',
            textContent: match[3],
            onclick: null,
            click() { return this.disabled ? undefined : this.onclick && this.onclick(); }
          };
        }
        return this._uniCbtButton;
      }
      if (typeof sel === 'string' && sel.startsWith('#')) {
        const target = sel.slice(1);
        for (const c of this.children) {
          if (c.id === target) return c;
          const found = c.querySelector(sel);
          if (found) return found;
        }
      }
      return null;
    },
    querySelectorAll() { return []; }
  };
  return el;
}

const byId = new Map();
function getEl(id) {
  if (!byId.has(id)) byId.set(id, makeEl('div', id));
  return byId.get(id);
}

const sb = {
  console,
  setTimeout: () => 0,
  clearTimeout: () => {},
  performance: { now: () => Date.now() },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  document: {
    body: makeEl('body'),
    head: makeEl('head'),
    documentElement: makeEl('html'),
    addEventListener() {},
    getElementById: (id) => getEl(id),
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: (tag) => makeEl(tag)
  },
  location: { href: 'http://localhost:3000/game.html', pathname: '/game.html', search: '' },
  navigator: { userAgent: 'node-test' },
  fetch: async () => ({ ok: true, json: async () => ({}) }),
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  requestAnimationFrame: () => 0
};
sb.window = sb;
sb.globalThis = sb;
vm.createContext(sb);

const files = [
  'public/js/00-codex-dados.js',
  'public/js/codex/mundo.js',
  'public/js/codex/jutsus.js',
  'public/js/codex/lore.js',
  'public/js/01-state-and-world-catalogs.js',
  'public/js/02-rules-and-power-catalogs.js',
  'public/js/03-rules-authority.js',
  'public/js/04-core-engines.js',
  'public/js/05-systemic-engines-v5.js',
  'public/js/06-voice-audio-engine.js',
  'public/js/07-narrative-engine.js',
  'public/js/08-ui-renderers.js',
  'public/js/09-hubs-and-architecture.js',
  'public/js/12-core-infra-v5.js',
  'public/js/11-expansion-engines-v6.js',
  'public/js/13-unified-ui-and-aliases.js',
  'public/js/10-app-bootstrap.js'
];
for (const f of files) {
  vm.runInContext(fs.readFileSync(f, 'utf8'), sb, { filename: f });
}
vm.runInContext(ARCS_DRIVER, sb);

vm.runInContext(`
  state = createEmptyState();
  state.meta.berries = 500000;
  ensureVideoIntegrationState();
  ensureLongCampaignSystems();
  UVP_SYSTEMIC_ENGINES.ensureState();
  UVP_ENGINES_V6.ensureState();
`, sb);

const passed = [];
function t(name, fn) {
  fn();
  passed.push(name);
  console.log('APROVADO:', name);
}

t('01. UVP_ALIASES congelado com 7 pilares, 11 rotas e regra Era Única', () => {
  const aliases = sb.window.UVP_ALIASES;
  assert.ok(aliases);
  assert.equal(sb.window.UVP_NOMENCLATURE, undefined);
  assert.equal(Object.isFrozen(aliases), true);
  assert.equal(Object.keys(aliases.pillars).length, 7);
  assert.equal(Object.keys(aliases.legacyTabToPillar).length, 11);
  // 16 aliases originais + 4 motores estendidos (presença, background, procedural, memória vetorial)
  assert.deepEqual(Object.keys(aliases.engines).sort(), [
    'agendaNpcs', 'autoridadeRegras', 'backgroundVivo', 'barramentoEventos', 'baseCanonica', 'codexUnificado',
    'combateTatico', 'direcaoNarrativa', 'economiaPortuaria', 'forjaManutencao', 'geracaoProcedural', 'grafoCausal',
    'memoriaSocial', 'memoriaVetorial', 'misterios', 'motoresSistemicosV5', 'navegacaoRotas', 'nucleoTransacional',
    'presencaViva', 'relogioMundial'
  ]);
  Object.entries(aliases.engines).forEach(([alias, engineName]) => {
    assert.ok(sb.window[engineName], 'alias ' + alias + ' aponta para motor inexistente: ' + engineName);
  });
  assert.match(aliases.temporalRule, /TIMELESS_SINGLE_ERA/);
  assert.match(aliases.temporalRule, /EXCL-CM-DATES/);
  assert.equal(/1522|\bCM\b/.test(aliases.temporalRule.replace('EXCL-CM-DATES', '')), false);
  assert.ok(aliases.temporalPolicy);
  assert.equal(Object.isFrozen(aliases.temporalPolicy), true);
  assert.equal(aliases.temporalPolicy.mode, 'TIMELESS_SINGLE_ERA');
  assert.equal(aliases.temporalPolicy.agesLocked, true);
  assert.equal(aliases.temporalPolicy.calendarNumbersBlocked, true);
  assert.equal(aliases.temporalPolicy.relativeClockOnly, true);
  assert.equal(aliases.temporalPolicy.legacyReferenceScope, 'MESA_MESTRE_ONLY');
  assert.equal(/1522|\bCM\b/.test(JSON.stringify(aliases.temporalPolicy).replace('EXCL-CM-DATES', '')), false);
});

t('02. resolveEngine e resolvePillar mapeiam aliases PT-BR e legados', () => {
  const aliases = sb.window.UVP_ALIASES;
  assert.equal(aliases.resolveEngine('relogioMundial'), sb.window.UVP_WORLD_SIM);
  assert.equal(aliases.resolveEngine('combateTatico'), sb.window.UVP_COMBAT_RESOLVER);
  assert.equal(aliases.resolveEngine('misterios'), sb.window.UVP_MYSTERY_ENGINE);
  assert.equal(aliases.resolveEngine('nucleoTransacional'), sb.window.UVP_TRANSACTION_ENGINE);
  assert.equal(aliases.resolveEngine('grafoCausal'), sb.window.UVP_CAUSALITY_ENGINE);
  assert.equal(aliases.resolveEngine('codexUnificado'), sb.window.UVP_WORLD_CODEX);
  assert.equal(aliases.resolvePillar('mecanicas'), 'enciclopedia');
  assert.equal(aliases.resolvePillar('codex'), 'enciclopedia');
  assert.equal(aliases.resolvePillar('dossie'), 'enciclopedia');
  assert.equal(aliases.resolvePillar('banco'), 'enciclopedia');
  assert.equal(aliases.resolvePillar('local'), 'jogar');
  assert.equal(aliases.resolvePillar('missoes'), 'campanha');
});

t('03. renderMecanicas renderiza os 3 segmentos sem spoiler', () => {
  const container = makeEl('div', 'mecanicas-root');

  const secrets = sb.window.UVP_EXPANSAO_COLOSSAL.db.mysteries
    .map(m => m.authorTruth)
    .filter(Boolean);
  assert.ok(secrets.length > 0);

  for (const seg of ['combate', 'misterios', 'sistemico']) {
    sb.window.UVP_UNIFIED_PANELS.setSegment('mecanicas', seg);
    sb.window.UVP_UNIFIED_PANELS.renderMecanicas(container);
    const host = container.querySelector('#uvp-unified-mecanicas-host');
    assert.ok(host, 'host unificado de mecânicas deve existir');
    assert.ok(host.innerHTML.length > 100, `segmento ${seg} vazio`);
    assert.equal(sb.window.UVP_UNIFIED_PANELS.getActiveSegments().mecanicas, seg);
    for (const s of secrets) {
      assert.equal(host.innerHTML.includes(s), false, `spoiler vazado no segmento ${seg}`);
    }
    assert.equal(/\b1522\b|\bCM\b/.test(host.innerHTML), false, `data legada vazada no segmento ${seg}`);
  }
});

t('04. renderMesa renderiza todos os 4 segmentos', () => {
  const container = makeEl('div', 'mesa-root');

  for (const seg of ['agentes', 'verdade', 'causal', 'saude']) {
    sb.window.UVP_UNIFIED_PANELS.setSegment('mesa', seg);
    sb.window.UVP_UNIFIED_PANELS.renderMesa(container);
    const host = container.querySelector('#uvp-unified-mesa-host');
    assert.ok(host, 'host unificado da mesa deve existir');
    assert.ok(host.innerHTML.length > 100, `segmento ${seg} vazio`);
    assert.equal(sb.window.UVP_UNIFIED_PANELS.getActiveSegments().mesa, seg);
    if (seg === 'saude') {
      assert.match(host.innerHTML, /118/);
      assert.match(host.innerHTML, /Era Única sem datas/);
      assert.match(host.innerHTML, /Nota Histórica de Cronologia/);
      assert.match(host.innerHTML, /1522 CM/);
      assert.match(host.innerHTML, /agesLocked: true/);
      assert.match(host.innerHTML, /idades s[oó] mudam no salto escolhido pelo jogador/i);
      assert.match(host.innerHTML, /13\/13/);
    } else {
      assert.equal(/\b1522\b/.test(host.innerHTML), false, `nota histórica não deve vazar fora da aba saude (${seg})`);
    }
  }
});

t('05. renderMecanicas() e renderMesa() globais delegam para UVP_UNIFIED_PANELS', () => {
  const uiSrc = fs.readFileSync('public/js/08-ui-renderers.js', 'utf8');
  assert.match(uiSrc, /UVP_UNIFIED_PANELS\.renderMecanicas/);
  assert.match(uiSrc, /UVP_UNIFIED_PANELS\.renderMesa/);
});

t('06. Resolver turno exige luta ativa e usa o combate da cena atual', () => {
  const container = makeEl('div', 'combat-root');
  sb.window.UVP_UNIFIED_PANELS.setSegment('mecanicas', 'combate');
  vm.runInContext('state.currentScene = { combatState: { active: false } }; state.enginesV6.combat.fight = null;', sb);
  sb.window.UVP_UNIFIED_PANELS.renderMecanicas(container);
  let host = container.querySelector('#uvp-unified-mecanicas-host');
  let button = host.querySelector('#uni-cbt-run');
  assert.ok(button.disabled, 'sem luta, não pode resolver turno');
  assert.match(button.title, /combate ativo/i);

  vm.runInContext(`
    renderAll = function () {};
    H.start('ui-combat');
    const foe = UVP_EXPANSAO_COLOSSAL.db.npcs[0];
    const sceneNumber = state.meta.sceneNumber;
    advanceScene('Enfrentar ' + foe.name, '', {
      engineAction: { type: 'combat', defenderId: foe.id, defenderName: foe.name, techniqueId: 'TEC-001' },
      expectedSceneNumber: sceneNumber
    });
  `, sb);
  const before = JSON.parse(vm.runInContext('JSON.stringify({ scene: state.meta.sceneNumber, foe: state.enginesV6.combat.fight.foeId, round: state.enginesV6.combat.fight.round })', sb));
  sb.window.UVP_UNIFIED_PANELS.renderMecanicas(container);
  host = container.querySelector('#uvp-unified-mecanicas-host');
  button = host.querySelector('#uni-cbt-run');
  assert.equal(button.disabled, false, 'com luta atual, o turno fica disponível');
  button.click();
  const after = JSON.parse(vm.runInContext('JSON.stringify({ scene: state.meta.sceneNumber, foe: state.enginesV6.combat.fight.foeId, round: state.enginesV6.combat.fight.round })', sb));
  assert.equal(after.scene, before.scene + 1, 'o clique avança pela cena real de combate');
  assert.equal(after.foe, before.foe, 'o turno continua contra o defensor da luta atual');
  assert.equal(after.round, before.round + 1, 'o motor real resolve a próxima rodada');
});

console.log(`\nRESULTADO UNIFIED UI: ${passed.length}/6 APROVADOS`);
