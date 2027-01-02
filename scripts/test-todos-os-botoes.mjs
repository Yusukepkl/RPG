#!/usr/bin/env node
// Todos os botões (estresse de interface): no Chromium de verdade, no tamanho do iPhone (390x844) e do computador (1440x900),
// abre cada aba do jogador com uma campanha andando e toca em cada botão, aba, dobra e seletor visível.
// Falha quando: a página lança erro, o console mostra erro, ou um botão não muda nada (nem a tela, nem o estado, nem um aviso).
// Relatório completo em production/qa/evidence/todos-os-botoes.json. TB_ONLY=iphone|computador roda só um tamanho.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { ARCS_DRIVER } from './lib/arcs-driver.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const ONLY = (process.env.TB_ONLY || '').trim();
const pause = (ms) => new Promise(ok => setTimeout(ok, ms));
/** Abas do jogador (as de mestre ficam de fora: pedem o modo mestre). */
const TABS = ['jogar', 'local', 'missoes', 'mundo', 'tripulacao', 'poderes', 'codex', 'dossie'];
/** O que não se toca: apaga a campanha, abre arquivo do aparelho ou sai do jogo. */
const SKIP = /apagar|excluir|nova campanha|começar de novo|recomeçar|resetar|importar|carregar arquivo|escolher arquivo|sair do jogo|choose file/i;
const MAX_PER_TAB = 60;

let passed = 0;
let total = 0;
const report = { geradoEm: new Date().toISOString(), tamanhos: {} };
async function t(name, fn) {
  total += 1;
  try { await fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { console.log('FAIL:', name); console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 14).join('\n') : e); }
}

/** Código da página: lista os alvos visíveis de uma aba com uma chave estável e mede a "impressão digital" da tela. */
const PAGE_HELPERS = String.raw`(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden]'); };
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  const keyOf = (el) => { const a = ['id', 'data-opt', 'data-tab', 'data-sub', 'data-sheet', 'data-fold', 'data-move-tab', 'data-fight-move', 'data-act', 'data-action', 'name'].map(k => el.getAttribute(k) ? k + '=' + el.getAttribute(k) : '').filter(Boolean).join('|'); return el.tagName + '|' + (a || label(el)); };
  window.__tb = {
    targets(scope) {
      const root = document.querySelector(scope) || document.body;
      const els = [...root.querySelectorAll('button, [role=tab], summary, select, [role=button], a[href="#"]')].filter(el => vis(el) && !el.disabled && el.getAttribute('aria-disabled') !== 'true');
      const seen = new Set();
      return els.map(el => ({ key: keyOf(el), label: label(el), tag: el.tagName })).filter(x => !seen.has(x.key) && seen.add(x.key));
    },
    find(scope, key) {
      const root = document.querySelector(scope) || document.body;
      return [...root.querySelectorAll('button, [role=tab], summary, select, [role=button], a[href="#"]')].find(el => keyOf(el) === key && vis(el)) || null;
    },
    print() {
      let h = 0; const s = document.body.innerHTML + '§' + (typeof state === 'object' ? JSON.stringify(state).length + ':' + (state.meta && state.meta.sceneNumber) : '') + '§' + [...document.querySelectorAll('details[open], dialog[open]')].length + '§' + (document.activeElement && document.activeElement.id);
      for (let i = 0; i < s.length; i += 7) h = (h * 31 + s.charCodeAt(i)) | 0;
      return h + ':' + s.length;
    },
    activate(key, scope) {
      const el = this.find(scope, key);
      if (!el) return 'sumiu';
      if (el.tagName === 'SELECT') { const opts = [...el.options].filter(o => !o.disabled); if (opts.length < 2) return 'seletor de uma opção'; el.value = opts[(el.selectedIndex + 1) % opts.length].value; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return 'ok'; }
      el.scrollIntoView({ block: 'center', behavior: 'instant' });
      el.click();
      return 'ok';
    }
  };
  return true;
})()`;

async function runSize(label, w, h, mobile) {
  const { page, close } = await openRealBrowser();
  const consoleErrors = [];
  page.ws.addEventListener('message', ev => {
    const msg = JSON.parse(String(ev.data));
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') consoleErrors.push(msg.params.args.map(a => a.value || a.description || '').join(' ').slice(0, 300));
    if (msg.method === 'Page.javascriptDialogOpening') page.send('Page.handleJavaScriptDialog', { accept: false }).catch(() => {});
  });
  const out = { tamanho: `${w}x${h}`, abas: {}, semEfeito: [], erros: [], errosConsole: consoleErrors, tocados: 0 };
  try {
    await page.size(w, h, mobile);
    await page.openGame();
    if (await page.eval(`Boolean(window.UVP_PACOTES && window.UVP_PACOTES.pedir)`)) await page.eval(`window.UVP_PACOTES.pedir('mundo')`);
    await page.eval(`${ARCS_DRIVER}; H.start('todos-os-botoes-${label}', { crew: ['combatente', 'navegador', 'medico'] }); H.scene(); H.scene(); renderAll(); jumpToTab('jogar'); 1`);
    await page.eval(PAGE_HELPERS);
    await pause(400);
    for (const tab of TABS) {
      await page.eval(`jumpToTab('${tab}'); 1`);
      await pause(300);
      const scope = `#tab-${tab}`;
      const list = (await page.eval(`__tb.targets('${scope}')`)).filter(x => !SKIP.test(x.label)).slice(0, MAX_PER_TAB);
      out.abas[tab] = { alvos: list.length, semEfeito: 0 };
      for (const item of list) {
        await page.eval(`(typeof closeSheets === 'function' && closeSheets(), jumpToTab('${tab}'), 1)`);
        await pause(120);
        const before = await page.eval(`__tb.print()`);
        const exBefore = page.exceptions.length;
        const res = await page.eval(`__tb.activate(${JSON.stringify(item.key)}, '${scope}')`).catch(e => 'erro: ' + e.message);
        if (res !== 'ok') continue;
        out.tocados += 1;
        await pause(250);
        const after = await page.eval(`__tb.print()`).catch(() => 'erro');
        if (page.exceptions.length > exBefore) out.erros.push({ aba: tab, alvo: item.label, erro: page.exceptions.slice(exBefore).join(' | ').slice(0, 400) });
        if (after === before) { out.semEfeito.push({ aba: tab, alvo: item.label, chave: item.key }); out.abas[tab].semEfeito += 1; }
      }
    }
  } finally { close(); }
  return out;
}

const sizes = [['iphone', 390, 844, true], ['computador', 1440, 900, false]].filter(s => !ONLY || s[0] === ONLY);
for (const [label, w, h, mobile] of sizes) {
  const out = await runSize(label, w, h, mobile);
  report.tamanhos[label] = out;
  console.log(`[${label}] ${out.tocados} toques; ${out.erros.length} erros; ${out.errosConsole.length} erros no console; ${out.semEfeito.length} sem efeito`);
  out.semEfeito.forEach(x => console.log(`  sem efeito: ${x.aba} · ${x.alvo} (${x.chave})`));
  out.erros.forEach(x => console.log(`  erro: ${x.aba} · ${x.alvo}: ${x.erro}`));
  out.errosConsole.slice(0, 20).forEach(x => console.log(`  console: ${x}`));
  await t(`TB-${label} nenhum erro na página nem no console`, () => {
    assert.deepEqual(out.erros, []);
    assert.deepEqual(out.errosConsole, []);
  });
  await t(`TB-${label} todo botão tocado muda alguma coisa`, () => {
    assert.ok(out.tocados > 50, 'tocou em poucos alvos: ' + out.tocados);
    assert.deepEqual(out.semEfeito.map(x => x.aba + ' · ' + x.alvo), []);
  });
}
fs.mkdirSync(path.join('production', 'qa', 'evidence'), { recursive: true });
fs.writeFileSync(path.join('production', 'qa', 'evidence', 'todos-os-botoes.json'), JSON.stringify(report, null, 1));
console.log(`[test-todos-os-botoes] ${passed}/${total}`);
if (passed !== total) process.exitCode = 1;
