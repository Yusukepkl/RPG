#!/usr/bin/env node
// Textos fixos do narrador (sem IA) seguem docs/lore/codex/guias/narrador-tom-e-falas.md: a prosa do
// Narrador não traz número (fora de aspas), porcentagem, nós, hPa, código interno (NPC-001, EVT-001, GL-013),
// nem palavra de sistema ("cena", "arco", "motor", "nível", "rank", "Iniciativa própria").
// O resultado mecânico da ação (dano, pista, reputação) fica no registro da cena.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { bootGameInIsolatedVm } from './update-engine.mjs';

const html = fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8');
/** Quantas cenas avançar seguindo as opções oferecidas (rodízio fixo, determinístico). */
const SCENES = 8;
/** Palavras e marcas que não podem aparecer na fala do Narrador (guia, seção 8). */
const FORBIDDEN = /\d|%|\d\s*nós|hPa|\b(?:NPC|CHAR|EVT|MYS|LOC|ORG|TEC|ANT)-\d|\b[A-Z]{2}-\d{3}\b|\bcena\b|\barco\b|\bmotor\b|\bnível\b|\brank\b|\bestágio\b|ritmo sugerido|iniciativa própria|oceano não perdoa|\bHP\b|\bXP\b|multiverso|\[/i;

let passed = 0;
let total = 0;
function t(name, fn) {
  total += 1;
  try {
    fn();
    passed += 1;
    console.log('PASS:', name);
  } catch (e) {
    console.log('FAIL:', name);
    console.log('  ->', e && e.stack ? e.stack.split('\n').slice(0, 6).join('\n') : e);
  }
}

t('NT-01: prosa do Narrador sem números, códigos nem palavras de sistema em várias cenas', () => {
  const r = bootGameInIsolatedVm(html);
  assert.deepEqual(r.runtimeErrors, []);
  const out = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    cc.startCampaign({ name: 'Rui Maré', age: 22, description: 'Ex-arpoador.', classId: 'combatente', subclass: 'Lutador', mode: 'so_afinidade', affinityId: 'haki' }, cc.drawFruitOptions());
    window.UVP_PROCEDURAL_ENGINE.generateLocalNpc({ salt: 'tom-1' });
    state.crew.push({ id: 'tom-c', name: 'Lina', role: 'Navegador/Cartógrafo', classId: 'navegador', subclass: 'Cartógrafo', age: 20 });
    const scenes = [];
    for (let k = 0; k < ${SCENES}; k++) {
      const sc = state.currentScene;
      const opt = sc.options[k % sc.options.length];
      const res = advanceScene(opt.label, opt.outcome, { engineAction: opt.engineAction, silentRender: true });
      scenes.push({ ok: res && res.ok, paragraphs: state.currentScene.paragraphs, notes: state.currentScene.mechanicalNotes || [] });
    }
    return scenes;
  })()`, r.sandbox)));
  const bad = [];
  let notes = 0;
  out.forEach((s, i) => {
    assert.equal(s.ok, true, 'cena ' + i + ' avançou');
    notes += s.notes.length;
    s.paragraphs.filter(p => p.speaker === 'Narrador').forEach(p => {
      // O que está entre aspas é a gazeta ou alguém falando: lá número redondo pode (guia, regra 3).
      const prose = p.text.replace(/"[^"]*"/g, '""');
      if (FORBIDDEN.test(prose)) bad.push(i + ': ' + prose.match(FORBIDDEN)[0] + ' ← ' + p.text.slice(0, 120));
      if (/\?\./.test(p.text)) bad.push(i + ': pontuação "?." ← ' + p.text.slice(0, 80));
    });
  });
  assert.deepEqual(bad, []);
  assert.ok(notes > 0, 'resultado mecânico foi para o registro da cena');
});

t('NT-02: fala de tripulante pela classe, sem "Iniciativa própria" e sem número na boca de quem não conta', () => {
  const r = bootGameInIsolatedVm(html);
  const out = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    const classes = ['combatente', 'artilheiro', 'navegador', 'inventor', 'carpinteiro', 'cozinheiro', 'medico', 'timoneiro', 'vigia', 'musico', 'especialista'];
    // A voz do ofício entra em cena sim, cena não, e espera quando alguém puxa conversa (ADR 0035).
    return classes.map((classId, i) => {
      const cls = CREW_CLASSES.find(c => c.id === classId);
      const side = { id: 'side-' + i, name: 'Tripulante ' + i, role: cls.label + '/' + cls.subclasses[0], classId, subclass: cls.subclasses[0] };
      const sc = window.UVP_NARRATIVE_ENGINE.generateScene({ sceneNumber: 2 * i + 2, worldDay: 1, label: 'Olhar o porto', outcome: 'O bando desce.', state, cap: 'Rui', sideCrew: side, snap: {} });
      return sc.paragraphs.find(p => p.speaker.startsWith(side.name));
    });
  })()`, r.sandbox)));
  out.forEach((p, i) => {
    assert.ok(p, 'tripulante ' + i + ' falou');
    assert.notEqual(p.emotion, 'Iniciativa própria');
    assert.notEqual(p.emotion, 'A bordo', 'classe sem voz própria: ' + p.speaker);
    assert.doesNotMatch(p.text, /\d\s*nós|%|hPa/);
  });
});

t('NT-03: confronto oferecido nunca mira civil nem criança', () => {
  const r = bootGameInIsolatedVm(html);
  const out = JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    const cc = window.UVP_CHARACTER_CREATION;
    cc.startCampaign({ name: 'Rui Maré', age: 22, description: 'x', classId: 'combatente', subclass: 'Lutador', mode: 'so_afinidade', affinityId: 'haki' }, cc.drawFruitOptions());
    const pe = window.UVP_PROCEDURAL_ENGINE;
    pe.generateLocalNpc({ salt: 'kid', profession: 'crianca' });
    pe.generateLocalNpc({ salt: 'fisher', profession: 'pescador' });
    const targets = [];
    for (let k = 0; k < 6; k++) {
      const sc = window.UVP_NARRATIVE_ENGINE.generateScene({ sceneNumber: k + 1, worldDay: 1, label: 'Olhar o porto', outcome: 'O bando desce.', state, cap: 'Rui', sideCrew: null, snap: {} });
      sc.options.filter(o => o.engineAction && o.engineAction.type === 'combat').forEach(o => {
        const rec = window.UVP_NPC_ENGINE.findKnown(o.engineAction.defenderId);
        targets.push({ id: o.engineAction.defenderId, kind: rec ? rec.kind : 'db', age: rec ? rec.ageGroup : null });
      });
    }
    return targets;
  })()`, r.sandbox)));
  out.forEach(x => {
    assert.notEqual(x.kind, 'civil', 'civil como alvo: ' + x.id);
    assert.notEqual(x.age, 'crianca', 'criança como alvo: ' + x.id);
  });
});

console.log(`\nResumo: ${passed}/${total} testes passaram.`);
if (passed !== total) process.exit(1);
