// Motorista dos arcos 2 a 5 para testes: código que roda dentro da página do jogo (VM ou navegador)
// e cria window.H com atalhos (campanha pronta, ir a uma ilha, uma cena do diretor, dias, clímax).
// Só monta a situação; quem decide e escreve é sempre o jogo.
export const ARCS_DRIVER = String.raw`(() => {
  const H = {};
  /** Uma campanha por página: começar outra na mesma página não zera a partida. */
  H.start = (seed, o) => {
    if (state.enginesV6 && state.enginesV6.arc1) throw new Error('H.start só uma vez por página');
    const p = o || {};
    const cc = UVP_CHARACTER_CREATION;
    const draw = cc.drawFruitOptions(() => 0.3);
    const st = cc.startCampaign({ age: 22, description: 'Arpoador.', name: 'Rui Maré', classId: p.classId || 'vigia', subclass: p.subclass || 'Batedor', mode: 'so_afinidade', affinityId: p.affinityId || 'haki', path: p.path, race: p.race, pace: p.pace, crewDeath: p.crewDeath, seed }, draw);
    if (!st.ok) throw new Error(JSON.stringify(st));
    const a1 = state.enginesV6.arc1;
    a1.status = 'concluido'; a1.completedDay = state.worldDay;
    state.meta.shipName = 'Maré Alta'; // o arco 1 termina com navio próprio
    state.logPose = 'Ponteiro de Rota'; // quem segue a Grande Linha leva a agulha
    (p.crew === undefined ? ['combatente', 'navegador', 'medico'] : p.crew).forEach((c, i) => H.join(c, i));
    return st;
  };
  H.join = (classId, i) => {
    const id = 'CREW-T' + i + '-' + classId;
    const cls = CREW_CLASSES.find(c => c.id === classId);
    const names = ['Bia Corda', 'Téo Farol', 'Nina Sal', 'Davi Proa', 'Lia Brisa', 'Gil Âncora'];
    state.crew.push({ id, name: names[i], role: cls.label, classId, subclass: cls.subclasses[0], age: 24, lockedAge: 24, combatant: classId === 'combatente', title: i === 0 && classId === 'combatente' ? 'Braço direito' : '', joinedDay: state.worldDay, stamina: 100 });
    return id;
  };
  H.go = (code) => { state.enginesV6.voyage.active = null; const r = setCurrentIsland(code); if (!r || r.ok === false) throw new Error('go ' + code + ' ' + JSON.stringify(r)); };
  H.scene = () => {
    state.meta.sceneNumber += 1; let notes = [];
    const r = UVP_TRANSACTION_ENGINE.run({ name: 'cena de teste', engines: ['UVP_NARRATOR'], execute: (tx) => { notes = UVP_ARCS.tick(state.meta.sceneNumber, tx); return { ok: true }; } });
    if (!r.ok) throw new Error('cena: ' + r.error);
    return notes;
  };
  /** O relógio aceita até 30 dias por chamada. */
  H.days = (n) => { for (let left = n; left > 0; left -= 30) { const r = UVP_WORLD_SIM.advanceDays(Math.min(30, left), 'teste'); if (!r || r.ok === false) throw new Error('dias: ' + JSON.stringify(r)); } };
  H.A = () => state.enginesV6.arcs;
  H.beats = () => UVP_ARCS.beats(state.meta.sceneNumber + 1);
  /** Vai até o clímax: Blues, Paraíso, passagem, sinais. */
  H.toCrisis = (o) => {
    const p = o || {}; const notes = [];
    const push = (x) => x.forEach(n => notes.push(n));
    push(H.scene()); push(H.scene()); push(H.scene());
    H.go('GL-010'); for (let i = 0; i < 6; i++) push(H.scene());
    if (p.contract !== false && H.beats().contractOffer) { const r = UVP_ARCS.contract('aceitar'); notes.push(r.prose || r.msg); }
    H.go('GL-230'); for (let i = 0; i < 8; i++) push(H.scene());
    H.go(p.stage || H.A().stage.code);
    push(H.scene());
    (p.prep || []).forEach(x => { const r = UVP_ARCS.prepare(x); notes.push(r.prose || r.msg); });
    for (let i = 0; i < 8 && H.A().phase !== 'crise'; i++) push(H.scene());
    return notes;
  };
  window.H = H; return true;
})()`;
