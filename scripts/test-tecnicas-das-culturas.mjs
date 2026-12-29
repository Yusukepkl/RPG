#!/usr/bin/env node
// Técnicas das 12 culturas (ADR 0017): as 288 do códex têm regra, caminho e hora de abrir; chegam em pacote por
// cultura, entram na luta, na criação, na ficha e no narrador, e a IA só recebe texto.
// TC_ONLY=ID[,ID] roda só os testes com esses prefixos.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { brotliCompressSync, constants } from 'node:zlib';
import { bootGameInIsolatedVm } from './update-engine.mjs';
import { openRealBrowser } from './lib/real-browser.mjs';

const ROOT = process.cwd();
const html = fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8');
const ONLY = (process.env.TC_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
/** Prosa: sem número, código nem palavra de sistema. */
const FORBIDDEN = /\d|%|\b[A-Z]{3}-TEC\b|\brank\b|\bestágio\b|\bmaestria\b|\bmissão\b|\bobjetivo\b|\[|\{|undefined|null|—/i;

const DRIVER = String.raw`(() => {
  const H = window.TC = {};
  H.pe = UVP_POWER_ENGINE;
  H.ps = () => state.captainCanon.powerSheet;
  H.sheet = (sys, xp, path) => {
    const r = H.pe.setupPowerSheet({ affinityId: sys, path: path || null, fruit: null });
    if (!r.ok) throw new Error(r.msg);
    Object.assign(H.ps(), { potential: 'comum', birthright: null, birthrightAwake: false });
    H.ps().mastery[sys] = xp; H.ps().energy[sys] = 100;
    return H.ps();
  };
  H.calm = () => { const c = state.enginesV6.combat; c.actorVitals = {}; c.playerFatigue = 0; c.playerStamina = 100; c.opening = null; state.injuries = []; };
  H.campaign = (seed, aff, p) => {
    const st = UVP_CHARACTER_CREATION.startCampaign(Object.assign({ name: 'Rui Maré', age: 22, description: 'Arpoador.', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: aff || 'haki', seed }, p), null);
    if (!st.ok) throw new Error(JSON.stringify(st));
  };
  H.known = () => H.pe.getPowerSheet().systems[0].techniques.filter(t => t.culture && t.unlocked).map(t => t.id);
  H.play = (o) => { const n = state.meta.sceneNumber; return advanceScene(o.label, o.outcome || 'O capitão age.', { silentRender: true, expectedSceneNumber: n, idempotencyKey: 'tc-' + n, engineAction: o.engineAction }); };
  H.all = () => POWER_SYSTEMS_12.flatMap(s => systemCultureTechniques(s.id));
  return true;
})()`;

function boot(opts) {
  const r = bootGameInIsolatedVm(html, opts);
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  vm.runInContext(DRIVER, r.sandbox);
  return r.sandbox;
}
const run = (sb, code) => JSON.parse(JSON.stringify(vm.runInContext(`(() => { const H = window.TC; ${code} })()`, sb)) ?? 'null');

let passed = 0, total = 0;
async function t(name, fn) {
  if (ONLY.length && !ONLY.some(id => name.startsWith(id))) return;
  total += 1;
  try { await fn(); passed += 1; console.log('PASS:', name); }
  catch (e) { process.exitCode = 1; console.log('FAIL:', name, '\n  ->', e && e.stack ? e.stack.split('\n').slice(0, 20).join('\n') : e); }
}

await t('TC-01: as 288 do códex estão no jogo, 24 por cultura, com força, custo e pelo menos um caminho', () => {
  const inCodex = fs.readdirSync(path.join(ROOT, 'docs/lore/codex/poderes')).filter(f => f.startsWith('tecnicas-'))
    .flatMap(f => [...fs.readFileSync(path.join(ROOT, 'docs/lore/codex/poderes', f), 'utf8').matchAll(/^## ([A-Z]{3}-TEC-\d{2}) — /gm)].map(m => m[1])).sort();
  const r = run(boot(), `return { ids: H.all().map(t => t.id), each: POWER_SYSTEMS_12.map(s => systemCultureTechniques(s.id).length),
    bad: H.all().filter(t => !(t.cost > 0 && t.power >= 0) || (t.kind === 'ataque' && !t.power) || (t.kind === 'cura' && !t.heal) || (t.nullifier && !POWER_NULLIFIERS[t.nullifier]) || (t.element && !POWER_ELEMENT_CYCLE.includes(t.element)) || (t.natureOverride && !POWER_NATURES[t.natureOverride]) || !(POWER_KIND_EFFECTS[t.kind] || t.kind === 'ataque') || techniqueRank(t) !== t.rank).map(t => t.id),
    orphans: H.all().filter(t => !t.paths.some(p => powerPathById(p))).map(t => t.id) };`);
  assert.equal(inCodex.length, 288);
  assert.deepEqual(r.ids.sort(), inCodex);
  assert.deepEqual(r.each, Array(12).fill(24));
  assert.deepEqual([r.bad, r.orphans], [[], []]);
});

await t('TC-02: nome, frase curta e primeira frase da assinatura são prosa limpa, e nenhuma frase curta se repete', () => {
  const r = run(boot(), `return H.all().map(t => [t.id, t.name, t.note, t.sign.split(/(?<=[.!?])\\s+/)[0]]);`);
  assert.deepEqual(r.filter(x => x.slice(1).some(s => FORBIDDEN.test(s) || s.length > 180)), []);
  assert.equal(new Set(r.map(x => x[2])).size, 288);
});

await t('TC-03: todo caminho oferecido ensina pelo menos três técnicas, e alguma nos dois primeiros estágios', () => {
  const r = run(boot(), `return POWER_PATHS.filter(p => p.rarity !== 'lendaria').map(p => { const l = pathCultureTechniques(p); return [p.id, l.length, l[0] && l[0].stage]; });`);
  assert.deepEqual(r.filter(x => x[1] < 3 || x[2] > 2), []);
});

await t('TC-04: aprende uma por vez: campanha nova não sabe nenhuma, e subir de estágio não entrega o pacote', () => {
  const r = run(boot(), `
    const out = [];
    POWER_PATHS.filter(p => p.rarity !== 'lendaria').forEach(p => {
      const list = pathCultureTechniques(p), at = list.map(t => t.opensAt);
      H.sheet(p.systemId, 0, p.id); const none = H.known().length;
      const jump = Math.max(...POWER_STAGES.map(s => list.filter(t => t.opensAt <= s.xp).length - list.filter(t => t.opensAt < s.xp).length));
      const inStage = list.every(t => t.opensAt > POWER_STAGES[t.stage - 1].xp && (t.stage === 5 || t.opensAt < POWER_STAGES[t.stage].xp - 1));
      if (none || jump || !inStage || new Set(at).size !== at.length || Math.min(...at) < 10) out.push([p.id, none, jump, inStage, at]);
    });
    return out;`);
  assert.deepEqual(r, []);
});

await t('TC-05: técnica que ainda não abriu é recusada, a de outro caminho também, e a aberta gasta energia e só isso', () => {
  const r = run(boot(), `
    H.campaign('uso'); const p = powerPathById('VIA-HAK-ARMAMENTO'), list = pathCultureTechniques(p);
    H.sheet('haki', list[0].opensAt - 1, p.id); const early = H.pe.checkTechnique(list[0].id).blockedByRule;
    H.sheet('haki', list[0].opensAt, p.id); const e = H.ps().energy.haki; const u = H.pe.useTechnique(list[0].id);
    const other = systemCultureTechniques('haki').find(t => !t.paths.includes(p.id));
    return { early, ok: u.ok, spent: e - H.ps().energy.haki === list[0].cost, other: H.pe.checkTechnique(other.id).blockedByRule, foreign: H.pe.checkTechnique('SEL-TEC-01').blockedByRule, extra: H.ps().learnedExtra };`);
  assert.deepEqual(r, { early: 'POWER-LEARNING', ok: true, spent: true, other: 'POWER-PATH', foreign: 'POWER-NOT-OWNED', extra: [] });
});

await t('TC-06: segundo caminho e dom de nascença abrem as técnicas aos poucos, mais tarde e mais caras', () => {
  const r = run(boot(), `
    const p2 = powerPathsOf('haki').find(p => p.rarity === 'comum' && p.id !== 'VIA-HAK-ARMAMENTO');
    H.sheet('haki', 400, 'VIA-HAK-ARMAMENTO'); const before = H.known().length; H.ps().secondPath = p2.id; const at400 = H.known().length;
    const mine = H.pe.getPowerSheet().systems[0].techniques.filter(t => t.culture && t.secondPath);
    const own = systemCultureTechniques('haki');
    H.ps().mastery.haki = 480; const at480 = H.known().length;
    H.ps().secondPath = null; H.ps().mastery.haki = 180; const lone = H.known().length; const L = powerPathsOf('haki').find(p => p.rarity === 'lendaria');
    Object.assign(H.ps(), { birthright: L.id, birthrightAwake: true });
    return { same: before === at400, grows: at480 > at400, some: mine.length > 0, dear: mine.every(t => t.cost > own.find(o => o.id === t.id).cost && t.stage > own.find(o => o.id === t.id).stage), lone: H.known().length === lone };`);
  assert.deepEqual(r, { same: true, grows: true, some: true, dear: true, lone: true });
});

await t('TC-07: equilíbrio: em cada estágio, com tudo aberto, nenhum caminho fere mais de 1,6 vez o outro', () => {
  const r = run(boot(), `
    H.campaign('peso'); const rows = [];
    POWER_PATHS.filter(p => p.rarity !== 'lendaria').forEach(p => [59, 179, 399, 799, 2000].forEach((xp, i) => {
      H.sheet(p.systemId, xp, p.id); H.ps().energy[p.systemId] = 999; H.calm();
      const best = H.pe.combatTechniques().filter(t => t.kind === 'ataque').sort((a, b) => b.power - a.power)[0];
      rows.push([p.id, i + 1, UVP_COMBAT_RESOLVER.resolveTurn({ attackerId: 'PLAYER', defenderId: 'NPC-004', powerTechniqueId: best.id, defenderNature: 'FISICO' }).result.totalDamage, best.id]);
    }));
    return rows;`);
  [1, 2, 3, 4, 5].forEach(s => {
    const list = r.filter(x => x[1] === s).sort((a, b) => a[2] - b[2]);
    assert.ok(list.at(-1)[2] / list[0][2] <= 1.6, `estágio ${s}: ${list[0]} contra ${list.at(-1)}`);
  });
});

await t('TC-08: a luta reveza as técnicas, e a cena conta o que se vê, em prosa limpa', () => {
  const r = run(boot(), `
    const used = {}, guards = new Set(), prose = [], fails = []; let signs = 0;
    ['haki', 'chakra', 'arsenal_vigilante', 'mana'].forEach(sys => {
      H.campaign('briga-' + sys, sys); state.enginesV6.arc1.status = 'concluido'; H.sheet(sys, 380); H.calm();
      for (let i = 0; i < 24; i++) {
        H.calm(); state.meta.supplies = 100; H.ps().energy[sys] = 200;
        const opts = state.currentScene.options.filter(o => o.engineAction && o.engineAction.powerTechniqueId);
        const o = opts.find(x => x.id.endsWith('-guarda')) || opts[0];
        const text0 = state.currentScene.paragraphs.length;
        const x = H.play(o || state.currentScene.options[0]); if (!x || x.ok === false) fails.push(x);
        if (o) { used[o.engineAction.powerTechniqueId] = 1; prose.push(o.label, o.prioridade); if (o.id.endsWith('-guarda')) guards.add(o.label.split(' ')[0]); const lore = H.pe.techniqueLore(o.engineAction.powerTechniqueId); if (lore && state.currentScene.paragraphs.some(p => p.text.includes(lore.sign.split(/(?<=[.!?])\\s+/)[0]))) signs++; }
        prose.push(...state.currentScene.paragraphs.map(p => p.text));
      }
    });
    return { used: Object.keys(used), guards: [...guards], signs, prose, fails };`);
  assert.deepEqual(r.fails, []);
  assert.ok(r.used.filter(id => /-TEC-/.test(id)).length >= 6, 'usadas: ' + r.used);
  assert.ok(r.signs >= 4, 'assinaturas contadas: ' + r.signs);
  assert.deepEqual(r.prose.filter(p => FORBIDDEN.test(p)), []);
});

await t('TC-09: treinar abre a técnica, a cena conta em uma frase e o registro guarda o nome', () => {
  const r = run(boot(), `
    H.campaign('treino', 'haki'); const first = pathCultureTechniques(powerPathById('VIA-HAK-ARMAMENTO'))[0];
    H.sheet('haki', first.opensAt - 1, 'VIA-HAK-ARMAMENTO');
    const x = H.play({ label: 'Treinar', outcome: 'O capitão treina.', engineAction: { type: 'train_power', systemId: 'haki' } });
    return { ok: x && x.ok !== false, known: H.known(), id: first.id, name: first.name, note: first.note, text: state.currentScene.paragraphs.map(p => p.text).join(' '), saved: JSON.stringify(state).includes('Técnica nova: ' + first.name) };`);
  assert.ok(r.ok && r.saved);
  assert.deepEqual(r.known, [r.id]);
  assert.ok(r.text.includes(r.name) && r.text.includes(r.note), r.text);
  assert.ok(!FORBIDDEN.test(r.text), r.text);
});

await t('TC-10: a IA recebe o texto da técnica usada, no limite de 600 letras, e nada do que ela devolve muda a ficha', async () => {
  const sb = boot();
  vm.runInContext(`window.__sent = []; fetch = window.fetch = async (u, o) => { window.__sent.push(JSON.parse(o.body)); return { ok: true, status: 200, json: async () => ({ ok: true, narration: 'O mar cala.' }) }; };`, sb);
  const name = run(sb, `
    H.campaign('ia', 'haki'); const f = pathCultureTechniques(powerPathById('VIA-HAK-ARMAMENTO'))[0]; H.sheet('haki', f.opensAt, 'VIA-HAK-ARMAMENTO');
    H.pe.useTechnique(f.id); window.__before = JSON.stringify(H.ps()); window.__label = 'Usar ' + f.name + ' contra alguém'; return f.name;`);
  await vm.runInContext('UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene, { actionLabel: window.__label })', sb);
  await vm.runInContext('UVP_NARRATIVE_ENGINE.requestAiEnrichment(state.currentScene, { actionLabel: "Olhar o porto", actionOutcome: "Nada." })', sb);
  const r = run(sb, `return { sent: window.__sent.map(x => x.codexLore), same: window.__before === JSON.stringify(H.ps()) };`);
  assert.ok(r.sent[0][0].startsWith(name + ': '), String(r.sent[0][0]));
  assert.ok(r.sent.every(l => l.length <= 4 && l.every(x => x.length <= 600)));
  assert.ok(!r.sent[1].some(x => x.startsWith(name + ': ')), 'sem uso na cena, a técnica não vai');
  assert.ok(r.same);
});

await t('TC-11: sem o pacote, o jogo segue com as técnicas de sempre; save antigo abre e não ganha campo', () => {
  const r = run(boot({ soAbertura: true }), `
    H.campaign('semrede'); H.sheet('haki', 300); const keys = Object.keys(H.ps()).sort(); const f = H.pe.fightChoices('NPC-004', 3);
    return { culture: H.known().length, technique: Boolean(f.technique), missing: H.pe.checkTechnique('COR-TEC-01').ok, sheet: captainSheetSkills().length, keys };`);
  assert.deepEqual([r.culture, r.technique, r.missing, r.sheet > 0], [0, true, false, true]);
  const full = run(boot(), `H.campaign('semrede'); H.sheet('haki', 300); H.pe.getPowerSheet(); return Object.keys(H.ps()).sort();`);
  assert.deepEqual(full, r.keys, 'a ficha gravada tem os mesmos campos');
});

await t('TC-12: cada pacote cabe em 45 KB e em 15 KB na rede; a abertura leva só a lista vazia', () => {
  const dir = path.join(ROOT, 'public/js/codex');
  const packs = fs.readdirSync(dir).filter(f => f.startsWith('tecnicas_'));
  assert.equal(packs.length, 12);
  packs.forEach(f => {
    const b = fs.readFileSync(path.join(dir, f));
    const net = brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }).length;
    assert.ok(b.length < 45000 && net < 15000, `${f}: ${b.length} bytes, ${net} na rede`);
  });
  assert.ok(!fs.readFileSync(path.join(ROOT, 'public/js/00-codex-dados.js'), 'utf8').includes('-TEC-'));
});

if (!ONLY.length || ONLY.some(id => id === 'TC-13')) {
  const { page, close } = await openRealBrowser();
  try {
    await page.send('Network.enable');
    await page.size(390, 844, true);
    const asked = () => page.eval(`performance.getEntriesByType('resource').map(r => /codex\\/(tecnicas_\\w+)\\.js/.exec(r.name)).filter(Boolean).map(m => m[1])`);
    const until = async (expr, what) => {
      for (let i = 0; i < 100; i++) { if (await page.eval(expr)) return; await new Promise(r => setTimeout(r, 50)); }
      throw new Error('não aconteceu: ' + what);
    };
    await t('TC-13: no celular, a criação só baixa a cultura que a pessoa olha, e o caminho diz o que ensina', async () => {
      await page.openGame(); await page.eval('localStorage.clear()'); await page.openGame();
      await until(`UVP_PACOTES.pronto('mundo')`, 'mundo');
      assert.deepEqual(await asked(), []);
      await page.eval(`(document.querySelector('details[data-fold="caminho"] > summary').click(), 1)`);
      await until(`[...document.querySelectorAll('[data-path-teaches]')].every(e => /Ensina:/.test(e.textContent))`, 'lista do que cada caminho ensina');
      assert.match(await page.eval(`document.getElementById('init-paths').innerText`), /Primeira lição:/);
      assert.equal((await asked()).length, 1);
      assert.ok(await page.eval(`document.documentElement.scrollWidth <= innerWidth`), 'nada passa da largura da tela');
    });
    await t('TC-14: sem rede para as técnicas, o toque vale e o jogo anda; quando a rede volta, elas chegam', async () => {
      await page.send('Network.setBlockedURLs', { urls: ['*/js/codex/tecnicas_*'] });
      await page.openGame();
      await until(`UVP_PACOTES.pronto('mundo')`, 'mundo');
      await page.eval(`(UVP_CHARACTER_CREATION.startCampaign({ name: 'Nara', age: 20, description: 'x', classId: 'combatente', subclass: 'Espadachim', mode: 'so_afinidade', affinityId: 'nen', fruit: '' }, null), renderAll(), window.__n = 0, window.__b = document.createElement('button'), __b.onclick = () => __n++, document.body.appendChild(__b), __b.click(), 1)`);
      await until('__n === 1', 'toque sem as técnicas');
      await page.send('Network.setBlockedURLs', { urls: [] });
      await page.eval('(__b.click(), 1)');
      assert.equal(await page.eval('__n'), 2);
      await until(`UVP_PACOTES.pronto('tecnicas_nen')`, 'técnicas depois que a rede volta');
    });
    await t('TC-15: a ficha do capitão mostra cada técnica aprendida, fechada, e a próxima', async () => {
      await page.eval(`(() => { const ps = state.captainCanon.powerSheet; ps.mastery.nen = 170; jumpToTab('tripulacao'); return 1; })()`);
      const skills = await page.eval(`JSON.stringify(captainSheetSkills()[0])`).then(JSON.parse);
      assert.ok(skills.lessons.length >= 1 && /Próxima técnica: /.test(skills.toEvolve), JSON.stringify(skills));
      const h = await page.eval(`renderLessonsHtml(captainSheetSkills()[0].lessons)`);
      assert.equal((h.match(/<details/g) || []).length, skills.lessons.length);
      assert.match(h, /Contramedida/);
    });
    await t('TC-16: nenhuma exceção na página', () => assert.deepEqual(page.exceptions, []));
  } finally { close(); }
}

console.log(`\nTécnicas das culturas: ${passed}/${total} testes passaram.`);
if (passed !== total) process.exitCode = 1;
