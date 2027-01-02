// Preparo das suítes de luta: roda dentro do jogo (VM ou navegador), depois de ARCS_DRIVER.

/** Campanha com o arco 1 fechado, três tripulantes (combatente, navegador, médico) e dois inimigos de rua, que brigam sozinhos (T.gang dá gente a um deles). start: mais escolhas da criação (raça, caminho). */
export const FIGHT_SETUP = (crew = "['combatente', 'navegador', 'medico']", start = {}) => `(() => {
  H.start('rodadas', Object.assign(${JSON.stringify(start)}, { crew: ${crew} })); H.scene(); H.scene(); H.scene();
  const engine = UVP_TRANSACTION_ENGINE;
  const tx = (fn) => engine.run({ name: 'Preparo do teste', engines: ['TESTE'], persist: false, throwOnResultFalse: false, execute: () => { fn(); return { ok: true }; } });
  const F = UVP_COMBAT_RESOLVER;
  window.T = {
    tx,
    foe: { id: 'NPC-MAR-T', name: 'Sargento Fole' },
    hp: (id) => F.getActorVitals(id).hp,
    set: (id, hp) => { F.getActorVitals(id); tx(() => { state.enginesV6.combat.actorVitals[id].hp = hp; }); },
    /** Joga a rodada e desfaz tudo: serve para achar um sorteio com o resultado procurado. */
    probe: (k, input) => { let out = null; engine.run({ name: 'Sonda', engines: ['TESTE'], persist: false, throwOnResultFalse: true, execute: () => { state.enginesV6.combat.turnCount = 1000 + k; out = JSON.parse(JSON.stringify(F.exchange(Object.assign({ defenderId: T.foe.id }, input)))); return { ok: false, msg: 'sonda' }; } }); return out; },
    /** A primeira rodada de verdade em que o resultado serve. */
    until: (input, good) => { for (let k = 0; k < 120; k++) { const o = T.probe(k, input); if (o && o.ok && good(o)) { tx(() => { state.enginesV6.combat.turnCount = 1000 + k; }); return F.exchange(Object.assign({ defenderId: T.foe.id }, input)); } } throw new Error('nenhum sorteio serviu'); },
    many: (input, n) => Array.from({ length: n || 60 }, (_, k) => T.probe(k, input)),
    scene: (engineAction) => { const r = advanceScene('Teste', 'Rui Maré age.', { engineAction: Object.assign({ defenderId: T.foe.id, defenderName: T.foe.name }, engineAction), silentRender: true }); if (!r.ok) throw new Error(JSON.stringify(r)); return state.currentScene; },
    /** Anda os dias até a luta com T.foe cair onde o teste precisa. good recebe {ground, goal, skies, minute}. */
    seek: (good, days) => { for (let d = 0; d < (days || 1500); d++) { const s = Object.assign({ skies: F.roundChoices(T.foe.id).skies }, F.battleSetting(T.foe.id)); if (good(s)) return s; tx(() => { state.enginesV6.worldSim.day += 1; }); } throw new Error('nenhum dia serviu'); },
    hour: (h) => tx(() => { UVP_CLOCK.setMinute(h * 60); }),
    /** Abre a luta de verdade (uma rodada) e muda nela o que o teste pedir. */
    fight: (patch) => { if (!state.enginesV6.combat.fight) F.exchange({ defenderId: T.foe.id }); tx(() => { Object.assign(state.enginesV6.combat.fight, patch || {}); }); return state.enginesV6.combat.fight; },
    go: (input) => F.exchange(Object.assign({ defenderId: T.foe.id }, input)),
    rank: (rank, id) => tx(() => { state.npcs.find(n => n.id === (id || T.foe.id)).rank = rank; }),
    /** O inimigo passa a ter o caminho de um elemento, pelo mesmo sorteio do jogo (o nome dele decide o caminho). null: nenhum poder. */
    element: (el) => tx(() => {
      const n = state.npcs.find(x => x.id === T.foe.id);
      if (!el) { n.affinityId = null; return; }
      n.affinityId = 'mana';
      for (let k = 0; k < 400 && (npcPathOf(n) || {}).element !== el; k++) { n.name = 'Sargento Fole ' + 'IVXLCDM'[k % 7] + 'IVXLCDM'[Math.floor(k / 7) % 7]; }
      if ((npcPathOf(n) || {}).element !== el) throw new Error('nenhum nome deu ' + el);
      T.foe.name = n.name;
    }),
    /** O capitão com o poder no estágio pedido e a energia cheia. */
    stage: (n) => tx(() => { const ps = state.captainCanon.powerSheet; ps.mastery[ps.affinityId] = POWER_STAGES[n - 1].xp; ps.energy[ps.affinityId] = POWER_STAGES[n - 1].energy; }),
    civil: () => tx(() => { if (!state.npcs.some(n => n.id === 'NPC-CIV-T')) state.npcs.push({ id: 'NPC-CIV-T', name: 'Dona Benta', role: 'Padeira', kind: 'civil', origin: 'Original', rank: 'E', alive: true, islandCode: state.islandCode, relationScore: 0 }); }),
    /** O inimigo passa a andar com gente (ADR 0045), como qualquer pessoa do mundo. */
    gang: (id) => tx(() => { delete state.npcs.find(n => n.id === (id || T.foe.id)).sozinho; }),
    /** Vence a luta com essa pessoa e com quem veio junto: um golpe em cada. */
    finish: (id) => { for (let k = 0; k < 60; k++) { const f = state.enginesV6.combat.fight; const at = f && f.round ? f.foeId : id; const me = F.getActorVitals('PLAYER'); T.set('PLAYER', me.maxHp); T.set(at, 1); const o = F.exchange({ defenderId: at }); if (!o.ok || o.ended) return o; } throw new Error('a luta não acabou'); },
    hunted: () => tx(() => { UVP_LIVING_WORLD.ensure(); state.enginesV6.living.pursuit = { npcId: T.foe.id }; }),
    breath: (n) => tx(() => { state.enginesV6.combat.playerStamina = n; }),
    poster: (valor) => tx(() => { UVP_LIVING_WORLD.ensure(); state.enginesV6.living.posters['BNT-900'] = { id: 'BNT-900', alvo: 'crew:capitao', nomeImpresso: 'Rui Maré', alcunha: null, valor, valorAntigo: null, condicao: 'vivo-ou-morto', estado: 'ativo', erro: null, rank: 'C', mar: 'Mar do Leste', bando: '', diaEmissao: 1, diaAtualizado: 1, retrato: null }; })
  };
  tx(() => {
    state.meta.berries = 10000;
    const base = { kind: 'combatente', origin: 'Original', relationScore: -2, alive: true, islandCode: state.islandCode };
    state.npcs.push(Object.assign({ id: 'NPC-MAR-T', name: 'Sargento Fole', role: 'Sargento da Marinha', rank: 'C', sozinho: true }, base));
    state.npcs.push(Object.assign({ id: 'NPC-CAC-T', name: 'Dona Fisga', role: 'Caçadora de recompensas', rank: 'D', sozinho: true }, base));
  });
  F.getActorVitals('PLAYER');
})()`;
