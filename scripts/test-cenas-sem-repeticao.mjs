#!/usr/bin/env node
// Cenas sem repetição (31/12, pedido do Jhon: "os arcos e escolhas tá tudo confuso e muita coisa nada haver se repetindo").
// Uma campanha nova de 50 cenas, escolhas sorteadas: nenhuma escolha oferecida trava, o mistério e o gesto do rival
// não trocam de assunto a cada cena, o título diz o que foi feito, o cofre fica na ilha do dono e a prosa não repete frase.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { bootGameInIsolatedVm } from './update-engine.mjs';

let fails = 0;
const t = (name, fn) => { try { fn(); console.log('PASS: ' + name); } catch (e) { fails++; console.log('FAIL: ' + name + '\n  -> ' + (e && e.message)); } };

function play(seed, n) {
  const r = bootGameInIsolatedVm(fs.readFileSync(path.join(process.cwd(), 'public', 'game.html'), 'utf8'));
  assert.deepEqual(r.runtimeErrors, [], 'boot sem erros');
  return JSON.parse(JSON.stringify(vm.runInContext(`(() => {
    renderAll = function () {}; updateHeader = function () {};
    const st = UVP_CHARACTER_CREATION.startCampaign({ age: 22, description: 'Arpoador.', name: 'Rui Maré', classId: 'vigia', subclass: 'Batedor', mode: 'so_afinidade', affinityId: 'haki' });
    if (!st.ok) throw new Error(JSON.stringify(st));
    let rnd = ${seed};
    const R = () => { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; };
    const log = [];
    for (let i = 0; i < ${n}; i++) {
      const sc = state.currentScene, opts = sc.options || [];
      log.push({ n: state.meta.sceneNumber, day: state.worldDay, island: state.currentIsland && state.currentIsland.code, voyage: Boolean(state.enginesV6.voyage.active), title: sc.title,
        prose: (sc.paragraphs || []).map(p => p.text).join(' '), premise: String(sc.premise || ''), opts: opts.map(o => ({ id: o.id, label: o.label, step: o.prioridade })) });
      if (!opts.length) break;
      const o = opts[Math.floor(R() * opts.length)], before = state.meta.sceneNumber;
      log[log.length - 1].picked = o.id;
      const res = advanceScene(o.label, o.outcome, Object.assign({}, o, { silentRender: true, expectedSceneNumber: before, idempotencyKey: 'rep-' + before }));
      if (state.meta.sceneNumber === before) log.push({ stuck: o.label, error: res && res.error });
    }
    return log;
  })()`, r.sandbox)));
}

const runs = [play(11, 50), play(97, 50)];
const scenes = runs.flat().filter(s => s.n);

t('REP-01 toda escolha oferecida faz a cena andar', () => {
  assert.deepEqual(runs.flat().filter(s => s.stuck), []);
});

t('REP-02 na mesma ilha, a opção de investigar fala sempre do mesmo mistério até ele andar', () => {
  const bad = [];
  runs.forEach(log => {
    let last = null;
    log.filter(s => s.n && !s.voyage).forEach(s => {
      const o = s.opts.find(x => /^Investigar pistas sobre/.test(x.label));
      if (!o) return;
      assert.ok(/^Pista \d+ de \d+$/.test(o.step), 'a opção diz qual é a pista: ' + o.step);
      const topic = o.label;
      if (last && last.island === s.island && last.topic !== topic && last.count === o.step) bad.push(last.topic + ' -> ' + topic);
      last = { island: s.island, topic, count: o.step };
    });
  });
  assert.deepEqual(bad, []);
});

t('REP-03 o gesto do rival só muda de uma cena para a outra quando algo mudou (dia novo, briga, trato com o rival)', () => {
  const bad = [];
  runs.forEach(log => {
    const list = log.filter(s => s.n);
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1], b = list[i];
      const ra = a.opts.find(x => /-arc-rival$/.test(x.id)), rb = b.opts.find(x => /-arc-rival$/.test(x.id));
      if (!ra || !rb || ra.label === rb.label || a.day !== b.day) continue;
      if (/-(arc-rival|arc-antagonista|arc-porto|arc-acordo|luta-[a-z]+|a)$|-arc-antagonista-/.test(a.picked || '')) continue;
      bad.push('cena ' + b.n + ': ' + ra.label + ' -> ' + rb.label + ' (escolha: ' + a.picked + ')');
    }
  });
  assert.deepEqual(bad, []);
});

t('REP-04 o título conta o que foi feito, sem os começos sorteados de antes', () => {
  const old = scenes.filter(s => /^(Os Segredos de|A Névoa Sobre|Maré Agitada em|Passos Firmes em|Entre o Aço e a Salmoura em)/.test(s.title));
  assert.deepEqual(old.map(s => s.title), []);
});

t('REP-05 fora da luta, o dono do cais tem no máximo duas opções de briga (enfrentar e abrir com a técnica)', () => {
  const bad = scenes.filter(s => s.opts.filter(o => /-arc-antagonista/.test(o.id)).length > 2);
  assert.deepEqual(bad.map(s => s.n), []);
});

t('REP-06 fora da luta, nenhuma frase da prosa aparece mais de 4 vezes em 50 cenas', () => {
  const bad = [];
  runs.forEach(log => {
    const c = new Map();
    // O que o capitão escolheu fazer volta com a mesma frase quando ele repete a escolha: isso não conta.
    // Dentro da luta o golpe escolhido conta o que o capitão fez (e a luta tem a regra dela de não repetir); aqui vale o resto.
    log.filter(s => s.n && !/^(Frente a frente com|Longe de)/.test(s.title)).forEach(s => s.prose.split(/(?<=[.!?"])\s+/).map(x => x.trim()).filter(x => x.length > 30 && !s.premise.includes(x)).forEach(x => c.set(x, (c.get(x) || 0) + 1)));
    c.forEach((v, k) => { if (v > 4) bad.push(v + 'x ' + k); });
  });
  assert.deepEqual(bad, []);
});

console.log(fails ? `CENAS SEM REPETIÇÃO: ${fails} falha(s)` : 'CENAS SEM REPETIÇÃO: 6/6 aprovados');
process.exit(fails ? 1 : 0);
