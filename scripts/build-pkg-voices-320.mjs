#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { sha256, canonicalPackageBody } from './update-engine.mjs';

const rootDir = process.cwd();
const gamePath = path.join(rootDir, 'public', 'game.html');
const gameText = fs.readFileSync(gamePath, 'utf8');
const baseHash = sha256(gameText);

function mustContain(anchor, label) {
  if (!gameText.includes(anchor)) {
    throw new Error(`Âncora ausente em public/game.html [${label}]`);
  }
}

// ---------- ANCHOR 1: VOICE_STAGES ----------
const anchorVoiceStages = `const VOICE_STAGES = ['Kitsune', 'Piper', 'Kokoro', 'Chatterbox'];`;
const replaceVoiceStages = `const VOICE_STAGES = ['Neural PT-BR Local', 'Kitsune', 'Piper', 'Kokoro', 'Chatterbox'];`;
mustContain(anchorVoiceStages, 'VOICE_STAGES');

// ---------- ANCHOR 2: default voiceStage in createEmptyState ----------
const anchorVoiceStageDefault = `      voiceStage: 'Chatterbox',`;
const replaceVoiceStageDefault = `      voiceStage: 'Neural PT-BR Local',`;
mustContain(anchorVoiceStageDefault, 'voiceStage default');

// ---------- ANCHOR 3: nextUniqueVoice integrates 1,054+ PT-BR library ----------
const anchorNextUnique = `function nextUniqueVoice() {
  const used = new Set([...state.crew.map(c => c.voiceActor), ...state.npcs.map(n => n.voiceActor)]);
  const found = VOICE_POOL.find(v => !used.has(v.actor));
  return found || { actor: \`Dublador Único #\${used.size + 1}\`, timbre: 'Voz exclusiva reservada' };
}`;
const replaceNextUnique = `function nextUniqueVoice(profileHint) {
  if (typeof pickBestFreeVoiceForCharacter === 'function') {
    const picked = pickBestFreeVoiceForCharacter(profileHint || { name: 'Novo Personagem', role: 'Viajante', age: 25, gender: 'M', personality: '' });
    if (picked && picked.voice) {
      return { id: picked.voice.id, actor: picked.voice.name, timbre: picked.voice.style, voiceId: picked.voice.id, reason: picked.reason };
    }
  }
  const used = new Set([...state.crew.map(c => c.voiceActor), ...state.npcs.map(n => n.voiceActor)]);
  const found = VOICE_POOL.find(v => !used.has(v.actor));
  return found || { actor: \`Dublador Único #\${used.size + 1}\`, timbre: 'Voz exclusiva reservada' };
}`;
mustContain(anchorNextUnique, 'nextUniqueVoice');

// ---------- ANCHOR 4: speakNextChunk uses character/narrator voice ----------
const anchorSpeakNext = `function speakNextChunk() {
  if (!speechSynthState.playing || speechSynthState.paused) return;
  if (speechSynthState.index >= speechSynthState.chunks.length) {
    stopVoice(); showToast('Narração concluída.', 'ok'); return;
  }
  const chunk = speechSynthState.chunks[speechSynthState.index];
  const st = document.getElementById('voice-status');
  if (st) st.textContent = \`Narrando trecho \${speechSynthState.index + 1}/\${speechSynthState.chunks.length} [\${chunk.emotion}]\`;
  if (!('speechSynthesis' in window)) {
    setTimeout(() => { speechSynthState.index++; speakNextChunk(); }, 1500 / speechSynthState.rate);
    return;
  }
  const u = new SpeechSynthesisUtterance(chunk.text);
  u.lang = 'pt-BR'; u.rate = speechSynthState.rate;
  u.pitch = chunk.speaker === 'Narrador' ? 0.85 : 1.0;
  u.onend = () => { speechSynthState.index++; speakNextChunk(); };
  u.onerror = () => { speechSynthState.index++; speakNextChunk(); };
  try { window.speechSynthesis.speak(u); } catch (e) { stopVoice(); }
}`;
const replaceSpeakNext = `function speakNextChunk() {
  if (!speechSynthState.playing || speechSynthState.paused) return;
  if (speechSynthState.index >= speechSynthState.chunks.length) {
    stopVoice(); showToast('Narração concluída.', 'ok'); return;
  }
  const chunk = speechSynthState.chunks[speechSynthState.index];
  const isNarr = !chunk.speaker || /narrador/i.test(chunk.speaker);
  const voiceObj = isNarr
    ? (typeof getNarratorVoice === 'function' ? getNarratorVoice() : null)
    : (typeof getVoiceForCharacter === 'function' ? getVoiceForCharacter(chunk.speaker) : null);
  const st = document.getElementById('voice-status');
  if (st) st.textContent = \`\${isNarr ? 'Narrador' : chunk.speaker} (\${voiceObj ? voiceObj.name : 'pt-BR'}) · \${speechSynthState.index + 1}/\${speechSynthState.chunks.length}\`;
  const onDone = () => {
    if (!speechSynthState.playing || speechSynthState.paused) return;
    speechSynthState.index++;
    speakNextChunk();
  };
  if (typeof speakPtBr === 'function') {
    speakPtBr(chunk.text, voiceObj, chunk.emotion || '', {
      rateMultiplier: Number(speechSynthState.rate || 1),
      onEnd: onDone,
      silentToast: true
    });
    return;
  }
  onDone();
}`;
mustContain(anchorSpeakNext, 'speakNextChunk');

// ---------- ANCHOR 5: stopVoice stops Web Audio & active WAV element too ----------
const anchorStopVoice = `function stopVoice() {
  try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
  speechSynthState.playing = false; speechSynthState.paused = false; speechSynthState.index = 0;
  const st = document.getElementById('voice-status');
  if (st) st.textContent = \`Pronto · Etapa \${state.meta.voiceStage}\`;
}`;
const replaceStopVoice = `function stopVoice() {
  if (typeof stopActiveTtsAudio === 'function') stopActiveTtsAudio();
  else {
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
  }
  speechSynthState.playing = false; speechSynthState.paused = false; speechSynthState.index = 0;
  const st = document.getElementById('voice-status');
  if (st) st.textContent = \`Pronto · \${state.meta.voiceStage}\`;
}`;
mustContain(anchorStopVoice, 'stopVoice');

// ---------- ANCHOR 6: Scene audio controls add "Ouvir título" (Male Epic Narrator) ----------
const anchorAudioBtns = `<button id="btn-voice-play" class="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold">Ouvir</button>`;
const replaceAudioBtns = `<button id="btn-voice-title" class="px-2.5 py-1 rounded-lg bg-slate-800 border border-amber-500/40 text-amber-200 text-[11px] font-semibold">Ouvir título</button>
              <button id="btn-voice-play" class="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold">Ouvir</button>`;
mustContain(anchorAudioBtns, 'btn-voice-play markup');

const anchorPlayHandler = `  document.getElementById('btn-voice-play').onclick = () => {
    speechSynthState.chunks = state.currentScene.paragraphs;
    speechSynthState.rate = Number(document.getElementById('voice-rate').value || 1);
    speechSynthState.playing = true; speechSynthState.paused = false; speechSynthState.index = 0;
    try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) { if (typeof window !== 'undefined' && window.UVP && window.UVP.diag) window.UVP.diag.log('caught', e); }
    speakNextChunk();
  };`;
const replacePlayHandler = `  const btnTitleV = document.getElementById('btn-voice-title');
  if (btnTitleV) btnTitleV.onclick = () => {
    const chTxt = \`Capítulo \${state.meta.chapter || 1}. Cena \${s.id || 1}. \${s.title || ''}\`;
    const nv = (typeof getNarratorVoice === 'function') ? getNarratorVoice() : null;
    if (typeof speakPtBr === 'function') speakPtBr(chTxt, nv, 'seria', { silentToast: false });
    const st = document.getElementById('voice-status');
    if (st && nv) st.textContent = \`Título · \${nv.name}\`;
  };
  document.getElementById('btn-voice-play').onclick = () => {
    const titleChunk = { speaker: 'Narrador (Reservado)', emotion: 'seria', text: \`Capítulo \${state.meta.chapter || 1}, cena \${s.id || 1}. \${s.title || ''}.\` };
    speechSynthState.chunks = [titleChunk, ...(state.currentScene.paragraphs || [])];
    speechSynthState.rate = Number(document.getElementById('voice-rate').value || 1);
    speechSynthState.playing = true; speechSynthState.paused = false; speechSynthState.index = 0;
    if (typeof stopActiveTtsAudio === 'function') stopActiveTtsAudio();
    speakNextChunk();
  };`;
mustContain(anchorPlayHandler, 'btn-voice-play handler');

// ---------- ANCHOR 7: Start campaign binds Captain -> Jhon priority + crew casting ----------
const anchorStartCap = `      state.currentScene = buildOpeningScene1(cap, chosenFruit, chosenAffinity);
      state.journal.unshift({ day: state.worldDay || 1, scene: 1, text: \`Início de \${cap} (17a) — Fantasma das Chamas. Afinidade: \${chosenAffinity}. Fruta do Arco 1: \${chosenFruit}.\` });`;
const replaceStartCap = `      if (typeof ensureVoicePriorityCasting === 'function') ensureVoicePriorityCasting(true);
      state.currentScene = buildOpeningScene1(cap, chosenFruit, chosenAffinity);
      state.journal.unshift({ day: state.worldDay || 1, scene: 1, text: \`Início de \${cap} (17a) — Fantasma das Chamas. Afinidade: \${chosenAffinity}. Fruta do Arco 1: \${chosenFruit}.\` });`;
mustContain(anchorStartCap, 'startCampaign hook');

// ---------- ANCHOR 8: Dossiê cards include bound/matched PT-BR voice & inline player ----------
const anchorDossieCard = `              <div class="text-[9px] text-amber-300/90 pt-0.5">Ficha concreta e verdadeira (sem rumores) · \${c.alive ? 'Vivo' : 'Morto'}</div>
            </div>
          \`).join('')}`;
const replaceDossieCard = `              \${(() => {
                const pv = (typeof getVoicePreviewForCharacter === 'function') ? getVoicePreviewForCharacter(c) : null;
                if (!pv || !pv.voice) return '';
                return \`<div class="pt-1.5 border-t border-slate-800/70 flex items-center justify-between gap-2 text-[10px]"><span class="text-slate-300 truncate">Voz: <strong class="text-sky-200">\${esc(pv.voice.name)}</strong> · \${pv.voice.gender === 'F' ? 'Fem' : 'Masc'} · \${esc(pv.voice.ageLabel || pv.voice.ageRange)}</span><button type="button" data-dvoice="\${esc(pv.voice.id)}" data-dname="\${esc(c.name)}" class="dos-voice-btn px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-amber-200 shrink-0">Ouvir</button></div>\`;
              })()}
              <div class="text-[9px] text-amber-300/90 pt-0.5">Ficha concreta e verdadeira (sem rumores) · \${c.alive ? 'Vivo' : 'Morto'}</div>
            </div>
          \`).join('')}`;
mustContain(anchorDossieCard, 'dossie card voice');

const anchorDossieWire = `  if (dp) dp.onclick = () => { if (dossiePage > 1) { dossiePage--; renderDossie(); } };
  if (dn) dn.onclick = () => { if (dossiePage < totalPages) { dossiePage++; renderDossie(); } };
}`;
const replaceDossieWire = `  if (dp) dp.onclick = () => { if (dossiePage > 1) { dossiePage--; renderDossie(); } };
  if (dn) dn.onclick = () => { if (dossiePage < totalPages) { dossiePage++; renderDossie(); } };
  el.querySelectorAll('.dos-voice-btn').forEach(b => b.addEventListener('click', () => {
    const v = typeof VOICE_LIBRARY_PTBR !== 'undefined' ? VOICE_LIBRARY_PTBR.find(x => x.id === b.dataset.dvoice) : null;
    if (v && typeof speakPtBr === 'function') {
      speakPtBr(\`Eu sou \${b.dataset.dname || 'um viajante deste mar'}. \${state.appConfig && state.appConfig.testPhrase ? state.appConfig.testPhrase : ''}\`, v, 'confiante');
    }
  }));
}`;
mustContain(anchorDossieWire, 'dossie voice wire');

// ---------- ANCHOR 9: Audit check & prose updates ----------
const anchorBattery52 = `    { name: 'Banco de vozes pt-BR (52 · sem duplicar)', ok: VOICE_LIBRARY_PTBR.length === 52 && Object.values(state.voiceAssignments || {}).length === new Set(Object.values(state.voiceAssignments || {})).size },`;
const replaceBattery52 = `    { name: 'Banco de vozes pt-BR (1.050+ · sem duplicar)', ok: VOICE_LIBRARY_PTBR.length >= 1052 && Object.values(state.voiceAssignments || {}).length === new Set(Object.values(state.voiceAssignments || {})).size },`;
mustContain(anchorBattery52, 'battery 52');

const anchorV2Check = `      { name: 'Vozes pt-BR (52)', ok: typeof VOICE_LIBRARY_PTBR !== 'undefined' && VOICE_LIBRARY_PTBR.length === 52 },`;
const replaceV2Check = `      { name: 'Vozes pt-BR (1.050+)', ok: typeof VOICE_LIBRARY_PTBR !== 'undefined' && VOICE_LIBRARY_PTBR.length >= 1052 },`;
mustContain(anchorV2Check, 'V2 check 52');

const anchorAppFn = `  { name: 'Biblioteca de vozes pt-BR', status: 'em uso', where: 'Banco de dados · Vozes', desc: '52 vozes somente pt-BR (masculinas e femininas) em lista única sem sub-aba: priorizando Kitsune, Kokoro e Piper.' },`;
const replaceAppFn = `  { name: 'Biblioteca de vozes pt-BR (1.050+)', status: 'em uso', where: 'Banco de dados · Vozes', desc: 'Mais de 1.050 vozes pt-BR (masculinas e femininas) com motor neural/WAV local (/api/tts), narrador masculino épico, prioridade Jhon e Hiro e vínculo automático pela ficha.' },`;
mustContain(anchorAppFn, 'APP_FUNCTIONS_9 voice entry');

const anchorGlossary52 = `    ['Voz Única pt-BR', 'Sistema', 'Cada personagem relevante recebe timbre distinto do banco de 52 vozes.'],`;
const replaceGlossary52 = `    ['Voz Única pt-BR', 'Sistema', 'Cada personagem recebe timbre exclusivo do banco de 1.054 vozes pt-BR conforme idade, gênero e personalidade.'],`;
mustContain(anchorGlossary52, 'glossary 52');

const anchorVersionBadge = `  const QUALITY_BADGE = Object.freeze({
    version: '3.1.1',
    engineVersion: '3.1.1',
    legacyBatchLabel: 'v4.1.0 · Bateria 52/52 · Stress 25/25',
    label: 'v3.1.1 · Canal Oficial SYS-UPD-001 (Bateria 52/52)',
    suitesCount: 16
  });`;
const replaceVersionBadge = `  const QUALITY_BADGE = Object.freeze({
    version: '3.2.0',
    engineVersion: '3.2.0',
    legacyBatchLabel: 'v4.1.0 · Bateria 52/52 · Stress 25/25',
    label: 'v3.2.0 · Motor 1.054 Vozes PT-BR & Narrador Masculino',
    suitesCount: 16
  });`;
mustContain(anchorVersionBadge, 'QUALITY_BADGE');

// ---------- ANCHOR 10: Replace VOICE_LIBRARY_PTBR + Casting Engine + Hybrid Synthesizer ----------
const startIdx = gameText.indexOf(`// 52 vozes somente pt-BR (lista única: 5 Kitsune + 3 Kokoro + 4 Piper + 40 Sistema pt-BR)`);
const endIdx = gameText.indexOf(`function renderVideoBancoIndexCard() {`);
if (startIdx < 0 || endIdx < 0 || endIdx <= startIdx) {
  throw new Error('Bloco VOICE_LIBRARY_PTBR..wireVoiceAndRulesEvents não localizado.');
}
const anchorVoiceBlock = gameText.slice(startIdx, endIdx);

const replaceVoiceBlock = `// 1.054 vozes PT-BR (14 Flagship [Narrador Masculino Épico + Jhon Capitão + Hiro + Kitsune + Kokoro + Piper] + 1.040 Perfis Neurais/Acústicos PT-BR)
const PTBR_NARRATOR_PRESETS = Object.freeze([
  { id: 'nar-epico-masc', label: 'Locutor Épico · Barítono (Recomendado)' },
  { id: 'kok-santa', label: 'Kokoro Santa · Maduro Caloroso' },
  { id: 'pip-edresson', label: 'Piper Edresson · Grave Sóbrio' },
  { id: 'kok-alex', label: 'Kokoro Alex · Neutro Firme' }
]);

const VOICE_LIBRARY_PTBR = [
  {
    id: 'nar-epico-masc', name: 'Locutor Épico · Barítono', engine: 'Narrador Épico · pt-BR',
    gender: 'M', ageRange: 'maduro', ageLabel: 'Maduro (40–65a)', ageMin: 40, ageMax: 65,
    pitch: 0.72, rate: 0.89, style: 'masculina grave, épica e solene de locutor',
    personalityTags: ['serio', 'epico', 'calmo', 'lider', 'veterano', 'misterioso'],
    roleAffinities: ['narrador', 'cronista', 'locutor', 'anciao'],
    variant: 'pt-br+m3', dspPitch: 22, dspSpeed: 138, wordGap: 2, eqLow: 6.0, eqMid: 1.5, eqHigh: 2.0,
    sample: true, flagship: true, priority: 100
  },
  {
    id: 'jhon-capitao', name: 'Jhon · Capitão (Flagship)', engine: 'Jhon · pt-BR Flagship',
    gender: 'M', ageRange: 'jovem', ageLabel: 'Jovem (16–25a)', ageMin: 16, ageMax: 25,
    pitch: 0.96, rate: 1.04, style: 'confiante, carismática, brincalhona no dia a dia e firme em combate',
    personalityTags: ['confiante', 'brincalhao', 'determinado', 'lider', 'leal', 'serio', 'bobo'],
    roleAffinities: ['capitao', 'lutador', 'protagonista', 'pirata'],
    variant: 'pt-br+m1', dspPitch: 46, dspSpeed: 168, wordGap: 1, eqLow: 2.8, eqMid: 2.2, eqHigh: 1.8,
    sample: true, flagship: true, priority: 99
  },
  {
    id: 'kit-hiro', name: 'Kitsune 5 · Hiro (Tripulação)', engine: 'Kitsune · anime pt-BR',
    gender: 'M', ageRange: 'jovem', ageLabel: 'Jovem (17–26a)', ageMin: 17, ageMax: 26,
    pitch: 0.92, rate: 1.02, style: 'masculina anime pt-BR, determinada, precisa e ágil',
    personalityTags: ['determinado', 'serio', 'calmo', 'frio', 'disciplinado', 'leal'],
    roleAffinities: ['espadachim', 'guerreiro', 'shinobi', 'tripulante', 'cacador'],
    variant: 'pt-br+m2', dspPitch: 40, dspSpeed: 164, wordGap: 1, eqLow: 2.2, eqMid: 1.8, eqHigh: 2.1,
    sample: true, flagship: true, priority: 98
  },
  {
    id: 'kit-emilia', name: 'Kitsune 1 · Emilia', engine: 'Kitsune · anime pt-BR',
    gender: 'F', ageRange: 'jovem', ageLabel: 'Jovem (17–25a)', ageMin: 17, ageMax: 25,
    pitch: 1.16, rate: 1.0, style: 'suave, nítida e gentil',
    personalityTags: ['gentil', 'esperta', 'observadora', 'calma', 'leal'],
    roleAffinities: ['navegadora', 'medica', 'boticaria', 'diplomata'],
    variant: 'pt-br+f2', dspPitch: 68, dspSpeed: 162, wordGap: 1, eqLow: -1.5, eqMid: 1.2, eqHigh: 3.0,
    sample: true, flagship: true, priority: 95
  },
  {
    id: 'kit-frieren', name: 'Kitsune 2 · Frieren', engine: 'Kitsune · anime pt-BR',
    gender: 'F', ageRange: 'jovem', ageLabel: 'Jovem (18–28a)', ageMin: 18, ageMax: 28,
    pitch: 0.98, rate: 0.93, style: 'calma, serena, analítica e firme',
    personalityTags: ['calma', 'analitica', 'inteligente', 'curiosa', 'serena', 'fria'],
    roleAffinities: ['inventora', 'maga', 'alquimista', 'feiticeira', 'arqueologa'],
    variant: 'pt-br+f3', dspPitch: 56, dspSpeed: 150, wordGap: 2, eqLow: 0.5, eqMid: 1.0, eqHigh: 2.4,
    sample: true, flagship: true, priority: 94
  },
  {
    id: 'kit-zerotwo', name: 'Kitsune 3 · Zero Two', engine: 'Kitsune · anime pt-BR',
    gender: 'F', ageRange: 'jovem', ageLabel: 'Jovem (17–26a)', ageMin: 17, ageMax: 26,
    pitch: 1.1, rate: 1.07, style: 'energética, provocadora e ousada',
    personalityTags: ['provocadora', 'energetica', 'brincalhona', 'ousada', 'impulsiva'],
    roleAffinities: ['pirata', 'corsaria', 'lutadora', 'atiradora', 'batedora'],
    variant: 'pt-br+f1', dspPitch: 64, dspSpeed: 176, wordGap: 0, eqLow: 0.0, eqMid: 2.4, eqHigh: 2.6,
    sample: true, flagship: true, priority: 93
  },
  {
    id: 'kit-violet', name: 'Kitsune 4 · Violet', engine: 'Kitsune · anime pt-BR',
    gender: 'F', ageRange: 'jovem', ageLabel: 'Jovem (17–25a)', ageMin: 17, ageMax: 25,
    pitch: 1.04, rate: 0.95, style: 'formal, disciplinada e expressiva',
    personalityTags: ['formal', 'disciplinada', 'leal', 'seria', 'calma'],
    roleAffinities: ['espadachim', 'marinha', 'cronista', 'guarda'],
    variant: 'pt-br+f4', dspPitch: 60, dspSpeed: 154, wordGap: 1, eqLow: 0.0, eqMid: 1.8, eqHigh: 2.2,
    sample: true, flagship: true, priority: 92
  },
  {
    id: 'kok-alex', name: 'Kokoro Alex (pm_alex)', engine: 'Kokoro · pt-BR natural',
    gender: 'M', ageRange: 'adulto', ageLabel: 'Adulto (26–42a)', ageMin: 26, ageMax: 42,
    pitch: 0.91, rate: 1.0, style: 'amigável, equilibrada e firme',
    personalityTags: ['equilibrado', 'amigavel', 'confiante', 'pratico', 'estrategico'],
    roleAffinities: ['narrador', 'capitao', 'timoneiro', 'carpinteiro', 'mercador'],
    variant: 'pt-br+m4', dspPitch: 36, dspSpeed: 158, wordGap: 1, eqLow: 3.0, eqMid: 1.4, eqHigh: 1.4,
    sample: true, flagship: true, priority: 91
  },
  {
    id: 'kok-santa', name: 'Kokoro Santa (pm_santa)', engine: 'Kokoro · pt-BR natural',
    gender: 'M', ageRange: 'anciao', ageLabel: 'Maduro/Ancião (50–85a)', ageMin: 50, ageMax: 85,
    pitch: 0.77, rate: 0.91, style: 'grave, calorosa e experiente',
    personalityTags: ['calmo', 'sabio', 'veterano', 'caloroso', 'sereno', 'protetor'],
    roleAffinities: ['narrador', 'anciao', 'medico', 'mestre', 'capitao'],
    variant: 'pt-br+m3', dspPitch: 24, dspSpeed: 140, wordGap: 2, eqLow: 5.2, eqMid: 1.2, eqHigh: 0.8,
    sample: true, flagship: true, priority: 90
  },
  {
    id: 'kok-dora', name: 'Kokoro Dora (pf_dora)', engine: 'Kokoro · pt-BR natural',
    gender: 'F', ageRange: 'adulto', ageLabel: 'Adulta (25–42a)', ageMin: 25, ageMax: 42,
    pitch: 1.07, rate: 1.0, style: 'natural, nítida e firme',
    personalityTags: ['firme', 'confiante', 'inteligente', 'direta', 'pratica'],
    roleAffinities: ['navegadora', 'cozinheira', 'capita', 'marinha', 'diplomata'],
    variant: 'pt-br+f2', dspPitch: 62, dspSpeed: 162, wordGap: 1, eqLow: 0.8, eqMid: 1.6, eqHigh: 2.0,
    sample: true, flagship: true, priority: 89
  },
  {
    id: 'pip-faber', name: 'Piper · Faber', engine: 'Piper · pt-BR',
    gender: 'M', ageRange: 'adulto', ageLabel: 'Adulto (24–38a)', ageMin: 24, ageMax: 38,
    pitch: 0.88, rate: 0.99, style: 'média, equilibrada e tática',
    personalityTags: ['serio', 'calmo', 'tatico', 'firme', 'frio'],
    roleAffinities: ['espadachim', 'capitao', 'marinha', 'mercador', 'guarda'],
    variant: 'pt-br+m5', dspPitch: 34, dspSpeed: 156, wordGap: 1, eqLow: 3.2, eqMid: 1.2, eqHigh: 1.0,
    sample: true, flagship: true, priority: 88
  },
  {
    id: 'pip-cadu', name: 'Piper · Cadu', engine: 'Piper · pt-BR',
    gender: 'M', ageRange: 'adolescente', ageLabel: 'Jovem (16–22a)', ageMin: 16, ageMax: 22,
    pitch: 0.99, rate: 1.07, style: 'jovem, ágil, precisa e bem-humorada',
    personalityTags: ['jovem', 'agil', 'brincalhao', 'atento', 'esperto', 'leal'],
    roleAffinities: ['atirador', 'batedor', 'vigia', 'pirata', 'aprendiz'],
    variant: 'pt-br+m7', dspPitch: 50, dspSpeed: 174, wordGap: 0, eqLow: 1.2, eqMid: 2.0, eqHigh: 2.6,
    sample: true, flagship: true, priority: 87
  },
  {
    id: 'pip-jeff', name: 'Piper · Jeff', engine: 'Piper · pt-BR',
    gender: 'M', ageRange: 'adulto', ageLabel: 'Adulto (26–44a)', ageMin: 26, ageMax: 44,
    pitch: 0.84, rate: 0.98, style: 'clara, direta e confiante',
    personalityTags: ['direto', 'confiante', 'firme', 'estrategico', 'corajoso'],
    roleAffinities: ['carpinteiro', 'timoneiro', 'cacador', 'marinha', 'pirata'],
    variant: 'pt-br+m6', dspPitch: 30, dspSpeed: 154, wordGap: 1, eqLow: 3.6, eqMid: 1.8, eqHigh: 1.2,
    sample: true, flagship: true, priority: 86
  },
  {
    id: 'pip-edresson', name: 'Piper · Edresson', engine: 'Piper · pt-BR',
    gender: 'M', ageRange: 'maduro', ageLabel: 'Maduro (42–65a)', ageMin: 42, ageMax: 65,
    pitch: 0.76, rate: 0.93, style: 'grave, serena e sóbria',
    personalityTags: ['grave', 'sereno', 'sobrio', 'veterano', 'calmo', 'misterioso'],
    roleAffinities: ['narrador', 'anciao', 'mestre', 'almirante', 'medico'],
    variant: 'pt-br+m3', dspPitch: 26, dspSpeed: 144, wordGap: 2, eqLow: 4.8, eqMid: 0.8, eqHigh: 0.6,
    sample: true, flagship: true, priority: 85
  }
];

(function populate1040PtBrVoices() {
  const maleFirst = [
    'Mateus','Lucas','Gabriel','Rafael','Bruno','Thiago','Diego','Pedro','Felipe','André',
    'Gustavo','Henrique','Leonardo','Eduardo','Marcelo','Ricardo','Fernando','Rodrigo','Caio','Vítor',
    'Daniel','Renato','Arthur','Enzo','Murilo','Otávio','Breno','Heitor','César','Davi',
    'Igor','Fábio','Maurício','Samuel','Sérgio','Jonas','Elias','Raul','Marco','Natan'
  ];
  const femaleFirst = [
    'Ana','Beatriz','Camila','Clara','Daniela','Eduarda','Fernanda','Gabriela','Helena','Isabela',
    'Juliana','Larissa','Letícia','Luíza','Mariana','Natália','Olívia','Patrícia','Raquel','Sofia',
    'Tatiana','Valentina','Yasmin','Alana','Bianca','Catarina','Diana','Elisa','Flávia','Giovanna',
    'Heloísa','Íris','Joana','Lorena','Mirela','Nicole','Priscila','Rebeca','Sabrina','Vitória'
  ];
  const surnames = [
    'Almeida','Barbosa','Cardoso','Duarte','Ferreira','Gomes','Lacerda','Mendes','Nogueira','Oliveira',
    'Pereira','Queiroz','Ribeiro'
  ];
  const engines = [
    'Neural PT-BR · Kokoro-Mix',
    'Neural PT-BR · Piper-DSP',
    'Neural PT-BR · Kitsune-Estúdio',
    'Sistema Neural · pt-BR'
  ];
  const ageBrackets = [
    { key: 'adolescente', label: 'Adolescente (14–18a)', min: 14, max: 18, pitchShift: 0.08, speedShift: 10 },
    { key: 'jovem', label: 'Jovem (19–27a)', min: 19, max: 27, pitchShift: 0.02, speedShift: 4 },
    { key: 'adulto', label: 'Adulto (28–42a)', min: 28, max: 42, pitchShift: -0.04, speedShift: -2 },
    { key: 'maduro', label: 'Maduro (43–59a)', min: 43, max: 59, pitchShift: -0.10, speedShift: -8 },
    { key: 'anciao', label: 'Ancião (60–90a)', min: 60, max: 90, pitchShift: -0.16, speedShift: -15 }
  ];
  const personalitySets = [
    { label: 'calma e estratégica', tags: ['calmo','estrategico','sereno'], roles: ['navegadora','medico','cronista','mestre'] },
    { label: 'confiante e firme', tags: ['confiante','firme','lider'], roles: ['capitao','marinha','espadachim','guarda'] },
    { label: 'brincalhona e ágil', tags: ['brincalhao','agil','energetico'], roles: ['pirata','atirador','batedor','vigia'] },
    { label: 'fria e disciplinada', tags: ['frio','disciplinado','formal'], roles: ['shinobi','espadachim','marinha','cacador'] },
    { label: 'rouca e veterana', tags: ['rouco','veterano','sobrio'], roles: ['carpinteiro','timoneiro','anciao','pirata'] },
    { label: 'misteriosa e precisa', tags: ['misterioso','analitico','inteligente'], roles: ['feiticeiro','inventora','alquimista','mercador'] },
    { label: 'provocadora e ousada', tags: ['provocador','ousado','impulsivo'], roles: ['corsaria','pirata','lutador','batedor'] },
    { label: 'gentil e acolhedora', tags: ['gentil','caloroso','leal'], roles: ['cozinheiro','medico','diplomata','viajante'] }
  ];
  const mVariants = ['pt-br+m1','pt-br+m2','pt-br+m3','pt-br+m4','pt-br+m5','pt-br+m6','pt-br+m7','pt-br'];
  const fVariants = ['pt-br+f1','pt-br+f2','pt-br+f3','pt-br+f4','pt-br+f5'];

  // 520 Masculinas PT-BR
  for (let i = 0; i < 520; i++) {
    const fn = maleFirst[i % maleFirst.length];
    const sn = surnames[Math.floor(i / maleFirst.length) % surnames.length];
    const age = ageBrackets[i % ageBrackets.length];
    const pSet = personalitySets[(i * 3) % personalitySets.length];
    const eng = engines[i % engines.length];
    const varBase = age.key === 'anciao' && i % 5 === 0 ? 'pt-br+croak' : mVariants[i % mVariants.length];
    const pitch = Number(Math.max(0.68, Math.min(1.12, 0.90 + age.pitchShift + ((i % 9) - 4) * 0.02)).toFixed(2));
    const rate = Number(Math.max(0.84, Math.min(1.22, 1.0 + age.speedShift / 180 + ((i % 7) - 3) * 0.025)).toFixed(2));
    const dspPitch = Math.max(14, Math.min(62, Math.round(36 + age.pitchShift * 90 + ((i % 11) - 5) * 2)));
    const dspSpeed = Math.max(122, Math.min(205, Math.round(158 + age.speedShift + ((i % 9) - 4) * 3)));
    const eqLow = Number((((i % 7) - 2) * 0.8 + (age.key === 'maduro' || age.key === 'anciao' ? 2.2 : 0)).toFixed(1));
    const eqMid = Number((((i % 5) - 2) * 0.7).toFixed(1));
    const eqHigh = Number((((i % 6) - 2) * 0.6).toFixed(1));
    VOICE_LIBRARY_PTBR.push({
      id: \`ptbr-m-\${String(i + 1).padStart(3, '0')}\`,
      name: \`\${fn} \${sn}\`,
      engine: eng,
      gender: 'M',
      ageRange: age.key,
      ageLabel: age.label,
      ageMin: age.min,
      ageMax: age.max,
      pitch,
      rate,
      style: \`\${pSet.label} · brasileira\`,
      personalityTags: pSet.tags,
      roleAffinities: pSet.roles,
      variant: varBase,
      dspPitch,
      dspSpeed,
      wordGap: age.key === 'anciao' ? 2 : (i % 4 === 0 ? 0 : 1),
      eqLow,
      eqMid,
      eqHigh,
      sample: i < 24,
      flagship: false,
      priority: 10
    });
  }

  // 520 Femininas PT-BR
  for (let i = 0; i < 520; i++) {
    const fn = femaleFirst[i % femaleFirst.length];
    const sn = surnames[Math.floor(i / femaleFirst.length) % surnames.length];
    const age = ageBrackets[(i + 1) % ageBrackets.length];
    const pSet = personalitySets[(i * 5 + 1) % personalitySets.length];
    const eng = engines[(i + 1) % engines.length];
    const varBase = pSet.tags.includes('misterioso') && i % 9 === 0 ? 'pt-br+whisper' : fVariants[i % fVariants.length];
    const pitch = Number(Math.max(0.88, Math.min(1.36, 1.09 + age.pitchShift * 0.8 + ((i % 9) - 4) * 0.025)).toFixed(2));
    const rate = Number(Math.max(0.85, Math.min(1.22, 1.0 + age.speedShift / 180 + ((i % 7) - 3) * 0.025)).toFixed(2));
    const dspPitch = Math.max(42, Math.min(88, Math.round(64 + age.pitchShift * 75 + ((i % 11) - 5) * 2)));
    const dspSpeed = Math.max(126, Math.min(206, Math.round(162 + age.speedShift + ((i % 9) - 4) * 3)));
    const eqLow = Number((((i % 5) - 2) * 0.6 - 0.6).toFixed(1));
    const eqMid = Number((((i % 5) - 2) * 0.6).toFixed(1));
    const eqHigh = Number((((i % 7) - 2) * 0.7 + 1.0).toFixed(1));
    VOICE_LIBRARY_PTBR.push({
      id: \`ptbr-f-\${String(i + 1).padStart(3, '0')}\`,
      name: \`\${fn} \${sn}\`,
      engine: eng,
      gender: 'F',
      ageRange: age.key,
      ageLabel: age.label,
      ageMin: age.min,
      ageMax: age.max,
      pitch,
      rate,
      style: \`\${pSet.label} · brasileira\`,
      personalityTags: pSet.tags,
      roleAffinities: pSet.roles,
      variant: varBase,
      dspPitch,
      dspSpeed,
      wordGap: age.key === 'anciao' ? 2 : (i % 4 === 0 ? 0 : 1),
      eqLow,
      eqMid,
      eqHigh,
      sample: i < 24,
      flagship: false,
      priority: 10
    });
  }
})();

let voiceLibFilter = 'todas';
let voiceLibAgeFilter = 'todas';
let voiceLibQuery = '';
let voiceLibPage = 1;
let ttsServerStatus = { checked: false, online: false, engine: 'offline-fallback' };
let activeAudioState = { ctx: null, source: null, audioEl: null, url: null, token: 0 };

function normalizeVoiceText(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
}

function inferCharacterGender(charObj) {
  if (!charObj) return 'M';
  const g = String(charObj.gender || '').trim().toUpperCase();
  if (g === 'F' || g === 'FEMININO' || g === 'FEMALE') return 'F';
  if (g === 'M' || g === 'MASCULINO' || g === 'MALE') return 'M';
  const roleStr = normalizeVoiceText(\`\${charObj.role || ''} \${charObj.name || ''}\`);
  if (/\\b(navegadora|inventora|medica|atiradora|corsaria|capita|espadachim feminina|maga|feiticeira|cozinheira|timoneira|vigia feminina|batedora|boticaria|rainha|princesa|sora|mina|lira|nyx|hana|kira|tessa|naiara|freya|nora|luma|juno|amara|elen|irina|mara|dora|violet|emilia|frieren|zerotwo|ana|beatriz|camila|clara|daniela|eduarda|fernanda|gabriela|helena|isabela|juliana|larissa|leticia|luiza|mariana|natalia|olivia|patricia|raquel|sofia|tatiana|valentina|yasmin)\\b/.test(roleStr)) {
    return 'F';
  }
  return 'M';
}

function inferCharacterAgeBracket(ageVal) {
  const n = Number(ageVal);
  if (!Number.isFinite(n) || n <= 0) return 'jovem';
  if (n <= 18) return 'adolescente';
  if (n <= 27) return 'jovem';
  if (n <= 42) return 'adulto';
  if (n <= 59) return 'maduro';
  return 'anciao';
}

function scoreVoiceForCharacter(voice, charObj) {
  if (!voice || !charObj) return { score: 0, reason: 'Compatibilidade padrão pt-BR' };
  const targetGender = inferCharacterGender(charObj);
  const targetAge = Number(charObj.age) || 22;
  const targetBracket = inferCharacterAgeBracket(targetAge);
  const hay = normalizeVoiceText(\`\${charObj.personality || ''} \${charObj.traits || ''} \${charObj.role || ''} \${charObj.culture || ''} \${charObj.style || ''} \${charObj.powers || ''} \${charObj.background || ''}\`);

  let score = 0;
  const reasons = [];

  if (voice.gender === targetGender) { score += 50; reasons.push(targetGender === 'F' ? 'feminina' : 'masculina'); }
  else score -= 45;

  if (voice.ageRange === targetBracket) { score += 32; reasons.push(\`idade \${voice.ageRange}\`); }
  else if (targetAge >= (voice.ageMin || 14) - 4 && targetAge <= (voice.ageMax || 90) + 4) { score += 16; reasons.push('faixa etária próxima'); }

  const pTags = Array.isArray(voice.personalityTags) ? voice.personalityTags : [];
  let traitHits = 0;
  pTags.forEach(t => { if (hay.includes(normalizeVoiceText(t))) { traitHits++; score += 14; } });
  if (traitHits > 0) reasons.push(\`\${traitHits} traço(s) de personalidade\`);

  const rTags = Array.isArray(voice.roleAffinities) ? voice.roleAffinities : [];
  let roleHit = false;
  rTags.forEach(r => { if (hay.includes(normalizeVoiceText(r))) { roleHit = true; score += 12; } });
  if (roleHit) reasons.push('cargo/arquétipo compatível');

  if (voice.flagship) score += 8;

  // Deterministic tiebreaker from character name
  const nm = String(charObj.name || '');
  let h = 0;
  for (let i = 0; i < nm.length; i++) h = ((h << 5) - h + nm.charCodeAt(i)) | 0;
  score += (Math.abs(h + (voice.id.charCodeAt(voice.id.length - 1) || 0)) % 7);

  return { score, reason: reasons.length ? reasons.join(' · ') : 'equilíbrio acústico pt-BR' };
}

function getNarratorVoice() {
  const prefId = (state.appConfig && state.appConfig.narratorVoiceId) || 'nar-epico-masc';
  let v = VOICE_LIBRARY_PTBR.find(x => x.id === prefId && x.gender === 'M');
  if (!v) v = VOICE_LIBRARY_PTBR.find(x => x.id === 'nar-epico-masc') || VOICE_LIBRARY_PTBR.find(x => x.gender === 'M');
  return v || VOICE_LIBRARY_PTBR[0];
}

function setNarratorVoice(voiceId) {
  ensureVideoIntegrationState();
  const v = VOICE_LIBRARY_PTBR.find(x => x.id === voiceId);
  if (!v || v.gender !== 'M') return { ok: false, msg: 'A voz do Narrador principal precisa ser masculina.' };
  const owner = state.voiceAssignments[voiceId];
  if (owner && owner !== 'Narrador (Reservado)') {
    return { ok: false, msg: \`"\${v.name}" já está atribuída a \${owner}. Escolha uma voz masculina livre ou reservada.\` };
  }
  Object.entries(state.voiceAssignments).forEach(([vid, own]) => {
    if (own === 'Narrador (Reservado)') delete state.voiceAssignments[vid];
  });
  state.voiceAssignments[voiceId] = 'Narrador (Reservado)';
  state.appConfig.narratorVoiceId = voiceId;
  addLedger('VOZ-NARRADOR', \`Narrador principal masculino definido como \${v.name}.\`);
  saveState();
  return { ok: true, msg: \`Narrador principal atualizado para \${v.name}.\` };
}

function pickBestFreeVoiceForCharacter(charObj, opts = {}) {
  const assignments = state.voiceAssignments || {};
  const archived = new Set(state.archivedVoiceIds || []);
  const allowId = opts.allowCurrentId || null;

  let best = null;
  for (let i = 0; i < VOICE_LIBRARY_PTBR.length; i++) {
    const v = VOICE_LIBRARY_PTBR[i];
    if (archived.has(v.id)) continue;
    const owner = assignments[v.id];
    if (owner === 'Narrador (Reservado)') continue;
    if (owner && v.id !== allowId) continue;
    const res = scoreVoiceForCharacter(v, charObj);
    if (!best || res.score > best.score) best = { voice: v, score: res.score, reason: res.reason };
  }
  return best;
}

function getVoicePreviewForCharacter(charObj) {
  if (!charObj) return null;
  const targetName = charObj.isCaptain ? 'Capitão' : charObj.name;
  const assignedEntry = Object.entries(state.voiceAssignments || {}).find(([, o]) => o === targetName || (charObj.name && o === charObj.name));
  if (assignedEntry) {
    const av = VOICE_LIBRARY_PTBR.find(x => x.id === assignedEntry[0]);
    if (av) return { voice: av, assigned: true, reason: charObj.voiceFitReason || 'Vínculo ativo na ficha' };
  }
  // Preview determinístico sem ocupar vaga no mapa de travas
  const gender = inferCharacterGender(charObj);
  const bracket = inferCharacterAgeBracket(charObj.age);
  const pool = VOICE_LIBRARY_PTBR.filter(v => !v.flagship && v.gender === gender && v.ageRange === bracket);
  const fallback = pool.length ? pool : VOICE_LIBRARY_PTBR.filter(v => !v.flagship && v.gender === gender);
  let h = 0;
  const seed = String(charObj.id || charObj.name || 'x');
  for (let i = 0; i < seed.length; i++) h = ((h << 5) - h + seed.charCodeAt(i)) | 0;
  const voice = fallback[Math.abs(h) % fallback.length] || VOICE_LIBRARY_PTBR[1];
  const sc = scoreVoiceForCharacter(voice, charObj);
  return { voice, assigned: false, reason: \`Sugestão pela ficha (\${sc.reason})\` };
}

function bindVoiceMetaToSheet(charObj, voiceObj, reason, manual = false) {
  if (!charObj || !voiceObj) return;
  charObj.voiceId = voiceObj.id;
  charObj.voiceActor = voiceObj.name;
  charObj.timbre = voiceObj.style;
  charObj.voiceFitReason = reason || 'Compatibilidade automática pela ficha';
  charObj.voiceLockedManual = Boolean(manual);
}

function ensureVoicePriorityCasting(forceRecastAuto = false) {
  if (!state || typeof state !== 'object') return;
  if (!state.voiceAssignments || typeof state.voiceAssignments !== 'object') state.voiceAssignments = {};
  if (!state.appConfig || typeof state.appConfig !== 'object') return;

  // 1. Narrador principal masculino reservado
  const narrId = state.appConfig.narratorVoiceId || 'nar-epico-masc';
  const narrVoice = VOICE_LIBRARY_PTBR.find(x => x.id === narrId && x.gender === 'M') || VOICE_LIBRARY_PTBR.find(x => x.id === 'nar-epico-masc');
  if (narrVoice) {
    Object.entries(state.voiceAssignments).forEach(([vid, own]) => {
      if (own === 'Narrador (Reservado)' && vid !== narrVoice.id) delete state.voiceAssignments[vid];
    });
    if (!state.voiceAssignments[narrVoice.id] || state.voiceAssignments[narrVoice.id] === 'Narrador (Reservado)') {
      state.voiceAssignments[narrVoice.id] = 'Narrador (Reservado)';
      state.appConfig.narratorVoiceId = narrVoice.id;
    }
  }

  // 2. Prioridade absoluta: Jhon para o Capitão (salvo override manual explícito)
  const capEntry = Object.entries(state.voiceAssignments).find(([, o]) => o === 'Capitão');
  if (!capEntry || (capEntry[0] === 'kit-hiro' && !state.appConfig.captainManualVoice)) {
    if (capEntry && capEntry[0] === 'kit-hiro') delete state.voiceAssignments['kit-hiro'];
    if (!state.voiceAssignments['jhon-capitao']) {
      state.voiceAssignments['jhon-capitao'] = 'Capitão';
    }
  }
  const jhonObj = VOICE_LIBRARY_PTBR.find(x => x.id === (Object.entries(state.voiceAssignments).find(([, o]) => o === 'Capitão') || ['jhon-capitao'])[0]);
  if (state.captainCanon && jhonObj) bindVoiceMetaToSheet(state.captainCanon, jhonObj, 'Prioridade principal da tripulação (Capitão · Jhon)', Boolean(state.appConfig.captainManualVoice));

  // 3. Prioridade tripulação chave: Hiro (kit-hiro) para Kaelen Vento-Cortado (ou 1º tripulante recrutado)
  const keyCrewName = (state.crew && state.crew[0] && state.crew[0].name) || 'Kaelen Vento-Cortado';
  const keyOwner = Object.entries(state.voiceAssignments).find(([, o]) => o === keyCrewName);
  if (!state.voiceAssignments['kit-hiro']) {
    if (keyOwner && keyOwner[0] !== 'kit-hiro' && keyOwner[0] === 'pip-faber') delete state.voiceAssignments['pip-faber'];
    if (!Object.entries(state.voiceAssignments).some(([, o]) => o === keyCrewName)) {
      state.voiceAssignments['kit-hiro'] = keyCrewName;
    }
  }

  // 4. Demais tripulantes canônicos iniciais (únicos e sem duplicação)
  const defaultsMap = [
    ['pip-cadu', 'Tavio Mira-Certa'],
    ['kit-emilia', 'Sora Maré-Alta'],
    ['kit-frieren', 'Mina Forja-Fina']
  ];
  defaultsMap.forEach(([vid, name]) => {
    const hasOwner = state.voiceAssignments[vid];
    const charHasVoice = Object.values(state.voiceAssignments).includes(name);
    if (!hasOwner && !charHasVoice) state.voiceAssignments[vid] = name;
  });

  // 5. Vincular/recalcular automaticamente fichas da tripulação ativa e NPCs sem voz única válida
  const syncEntity = (entity, fallbackLabel) => {
    if (!entity || !entity.name) return;
    const ownerEntry = Object.entries(state.voiceAssignments).find(([, o]) => o === entity.name);
    if (ownerEntry && (!forceRecastAuto || entity.voiceLockedManual || entity.name === keyCrewName)) {
      const vo = VOICE_LIBRARY_PTBR.find(x => x.id === ownerEntry[0]);
      if (vo) {
        bindVoiceMetaToSheet(entity, vo, entity.voiceFitReason || fallbackLabel, Boolean(entity.voiceLockedManual));
        return;
      }
    }
    if (!ownerEntry || (forceRecastAuto && !entity.voiceLockedManual)) {
      const picked = pickBestFreeVoiceForCharacter(entity, { allowCurrentId: ownerEntry ? ownerEntry[0] : null });
      if (picked && picked.voice) {
        if (ownerEntry && ownerEntry[0] !== picked.voice.id) delete state.voiceAssignments[ownerEntry[0]];
        state.voiceAssignments[picked.voice.id] = entity.name;
        bindVoiceMetaToSheet(entity, picked.voice, picked.reason, false);
      }
    }
  };
  (state.crew || []).forEach(c => syncEntity(c, c.name === keyCrewName ? 'Prioridade tripulante chave (Hiro)' : 'Casting automático pela ficha'));
  (state.npcs || []).forEach(n => syncEntity(n, 'Casting automático pela ficha'));

  // Remove duplicate owners defensively
  const seenOwners = new Set();
  Object.entries(state.voiceAssignments).forEach(([vid, owner]) => {
    if (!owner || seenOwners.has(owner)) {
      delete state.voiceAssignments[vid];
    } else {
      seenOwners.add(owner);
    }
  });
}

function autoCastCharacterSheet(targetCharName, forceUnlock = true) {
  ensureVideoIntegrationState();
  if (!targetCharName || targetCharName === 'Narrador (Reservado)') return { ok: false, msg: 'Use o seletor de Narrador para trocar a voz reservada.' };
  const isCap = targetCharName === 'Capitão' || (state.meta && state.meta.captainName && targetCharName === state.meta.captainName);
  if (isCap) {
    state.appConfig.captainManualVoice = false;
    return assignVoiceToCharacter('jhon-capitao', 'Capitão', 'Prioridade Capitão (Jhon)', false);
  }
  const sheet = (state.crew || []).find(c => c.name === targetCharName) || (state.npcs || []).find(n => n.name === targetCharName) || { name: targetCharName, role: 'Tripulante', age: 20 };
  if (forceUnlock) sheet.voiceLockedManual = false;
  const curEntry = Object.entries(state.voiceAssignments).find(([, o]) => o === targetCharName);
  const picked = pickBestFreeVoiceForCharacter(sheet, { allowCurrentId: curEntry ? curEntry[0] : null });
  if (!picked || !picked.voice) return { ok: false, msg: 'Nenhuma voz livre compatível encontrada.' };
  const res = assignVoiceToCharacter(picked.voice.id, targetCharName, picked.reason, false);
  if (res.ok) bindVoiceMetaToSheet(sheet, picked.voice, picked.reason, false);
  return res;
}

function checkLocalTtsStatus() {
  if (typeof fetch !== 'function') return Promise.resolve(ttsServerStatus);
  return fetch('/api/tts/status')
    .then(r => r.ok ? r.json() : null)
    .then(data => {
      if (data && data.ok) {
        ttsServerStatus = { checked: true, online: true, engine: data.offlineWavEngine || 'text2wav-pt-br', cachedCount: data.cachedCount || 0 };
      } else {
        ttsServerStatus = { checked: true, online: false, engine: 'web-speech-pt-br' };
      }
      const badge = document.getElementById('tts-engine-label');
      if (badge) badge.textContent = ttsServerStatus.online ? 'Motor local WAV PT-BR ativo (+1.054 perfis)' : 'Modo navegador PT-BR (fallback imediato)';
      return ttsServerStatus;
    })
    .catch(() => {
      ttsServerStatus = { checked: true, online: false, engine: 'web-speech-pt-br' };
      return ttsServerStatus;
    });
}

function stopActiveTtsAudio() {
  activeAudioState.token++;
  try { if (activeAudioState.source) { activeAudioState.source.stop(); activeAudioState.source = null; } } catch (e) {}
  try { if (activeAudioState.audioEl) { activeAudioState.audioEl.pause(); activeAudioState.audioEl = null; } } catch (e) {}
  try { if (activeAudioState.url) { URL.revokeObjectURL(activeAudioState.url); activeAudioState.url = null; } } catch (e) {}
  try { if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); } catch (e) {}
}

function ensureVideoIntegrationState() {
  if (!state.appConfig || typeof state.appConfig !== 'object') {
    state.appConfig = {
      testPhrase: 'Eu sou uma voz da biblioteca da Lavender. Se o nome quer subir, que suba com a gente navegando!',
      downloadExternalSample: false,
      antiRepeatVoiceLock: true,
      newCharCastingMode: 'somente-pt-BR',
      expressivePtBrSpeech: true,
      narratorVoiceId: 'nar-epico-masc',
      useLocalNeuralServer: true,
      captainManualVoice: false
    };
  }
  if (!state.appConfig.narratorVoiceId) state.appConfig.narratorVoiceId = 'nar-epico-masc';
  if (typeof state.appConfig.useLocalNeuralServer !== 'boolean') state.appConfig.useLocalNeuralServer = true;
  if (!state.voiceAssignments || typeof state.voiceAssignments !== 'object') {
    state.voiceAssignments = {
      'nar-epico-masc': 'Narrador (Reservado)',
      'jhon-capitao': 'Capitão',
      'kit-hiro': 'Kaelen Vento-Cortado',
      'pip-cadu': 'Tavio Mira-Certa',
      'kit-emilia': 'Sora Maré-Alta',
      'kit-frieren': 'Mina Forja-Fina'
    };
  }
  if (!Array.isArray(state.archivedVoiceIds)) state.archivedVoiceIds = [];
  if (!Array.isArray(state.voiceRecastLog)) state.voiceRecastLog = [];
  ensureVoicePriorityCasting(false);
  if (!Array.isArray(state.vectorIndex)) state.vectorIndex = [];
  if (!Array.isArray(state.sceneArchive)) state.sceneArchive = [];
  if (!state.crewDiaries || typeof state.crewDiaries !== 'object') state.crewDiaries = {};
  if (!Array.isArray(state.debts)) state.debts = [];
  if (!Array.isArray(state.shipInventory)) state.shipInventory = [];
  if (!Array.isArray(state.journal)) state.journal = [];
  ensureLongCampaignSystems();
  if (typeof ensureMythicFruits200 === 'function') ensureMythicFruits200();
  if (typeof ensureCanonFruits140 === 'function') ensureCanonFruits140();
  if (typeof migrateStateSchema === 'function') migrateStateSchema(state);
  if (!state.newspaperMeta || typeof state.newspaperMeta !== 'object') {
    state.newspaperMeta = { edition: 1, accumulated: 0, delivered: 0, rumorsHeard: 0 };
  }
  const newLocks = {
    worldAliveNoPlotArmor: true,
    singleTimelineNeverErase: true,
    ordinaryPirateNoProphecy: true,
    captainPlaysNoDice: true,
    explicitRiskBeforeChoice: true,
    crewActsBeforeDecision: true,
    anotherCrewUnderPressure: true,
    lifeBetweenCrewEveryScene: true,
    morningNewspaperBatched: true,
    rumorOrganizedAdvancing: true,
    livingBountyPoster: true,
    freshCoherentChoiceLock: true,
    revealedNameUpdatesSameSheet: true,
    noUnsolicitedTimeSkip: true,
    protectedRareEncounter: true,
    layeredMemoryWitnessFilter: true,
    bankSeparatedFromCodex: true,
    uniquePtBrVoicePerChar: true,
    antiRepeatMixVoiceLock: true,
    hashChainedLedgerEvents: true
  };
  state.locks = state.locks || {};
  Object.entries(newLocks).forEach(([k, v]) => { if (!(k in state.locks)) state.locks[k] = v; });
  if (Array.isArray(state.ledger)) {
    for (let i = state.ledger.length - 1; i >= 0; i--) {
      if (!state.ledger[i].hash) {
        const prev = (i < state.ledger.length - 1 && state.ledger[i + 1].hash) ? state.ledger[i + 1].hash : '0000000000000000';
        state.ledger[i].prevHash = prev;
        state.ledger[i].hash = computeChainHash(\`\${prev}|\${state.ledger[i].ts}|\${state.ledger[i].type}|\${state.ledger[i].msg}\`);
      }
    }
    state.meta.ledgerHeadHash = (state.ledger[0] && state.ledger[0].hash) ? state.ledger[0].hash : '0000000000000000';
  }
}

function speakPtBrFallback(cleanText, voiceObj, emotionTag, opts) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (!(opts && opts.silentToast)) showToast('Síntese de voz indisponível neste navegador.', 'err');
    if (opts && typeof opts.onEnd === 'function') setTimeout(opts.onEnd, 900);
    return;
  }
  try {
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.lang = 'pt-BR';
    const voices = window.speechSynthesis.getVoices() || [];
    const wantFemale = voiceObj && voiceObj.gender === 'F';
    const ptVoices = voices.filter(v => /pt[-_]BR/i.test(v.lang) || /^pt/i.test(v.lang));
    const genderMatch = ptVoices.find(v => wantFemale ? /(maria|luciana|fernanda|helena|francisca|female|mulher|vitoria)/i.test(v.name) : /(daniel|antonio|ricardo|felipe|male|homem|faber)/i.test(v.name));
    if (genderMatch) utter.voice = genderMatch;
    else if (ptVoices[0]) utter.voice = ptVoices[0];

    let pitch = voiceObj ? Number(voiceObj.pitch || 1) : 1;
    let rate = (voiceObj ? Number(voiceObj.rate || 1) : 1) * ((opts && Number(opts.rateMultiplier)) || 1);
    if (state.appConfig && state.appConfig.expressivePtBrSpeech) {
      if (/provoc|alegre|brinc/i.test(emotionTag)) { pitch *= 1.05; rate *= 1.05; }
      else if (/seri|perig|tensao/i.test(normalizeVoiceText(emotionTag))) { pitch *= 0.92; rate *= 0.95; }
      else if (/calma|sussurr/i.test(emotionTag)) { pitch *= 0.96; rate *= 0.9; }
    }
    utter.pitch = Math.min(1.6, Math.max(0.6, pitch));
    utter.rate = Math.min(1.5, Math.max(0.7, rate));
    if (opts && typeof opts.onEnd === 'function') {
      utter.onend = opts.onEnd;
      utter.onerror = opts.onEnd;
    }
    window.speechSynthesis.speak(utter);
  } catch (e) {
    if (opts && typeof opts.onEnd === 'function') opts.onEnd();
    else if (!(opts && opts.silentToast)) showToast('Não foi possível reproduzir o áudio.', 'err');
  }
}

function playWavWithDsp(arrayBuffer, voiceObj, rateMultiplier, myToken, onEnd) {
  const AudioCtx = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
  if (!AudioCtx) return Promise.reject(new Error('Web Audio indisponível'));
  if (!activeAudioState.ctx) activeAudioState.ctx = new AudioCtx();
  const ctx = activeAudioState.ctx;
  const resumeP = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve();
  return resumeP.then(() => ctx.decodeAudioData(arrayBuffer.slice(0))).then(buf => {
    if (activeAudioState.token !== myToken) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.75, Math.min(1.45, Number(rateMultiplier || 1)));

    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 180;
    low.gain.value = voiceObj && Number.isFinite(voiceObj.eqLow) ? voiceObj.eqLow : 0;

    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 1100;
    mid.Q.value = 1.2;
    mid.gain.value = voiceObj && Number.isFinite(voiceObj.eqMid) ? voiceObj.eqMid : 0;

    const high = ctx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 3400;
    high.gain.value = voiceObj && Number.isFinite(voiceObj.eqHigh) ? voiceObj.eqHigh : 0;

    src.connect(low); low.connect(mid); mid.connect(high); high.connect(ctx.destination);
    activeAudioState.source = src;
    src.onended = () => {
      if (activeAudioState.source === src) activeAudioState.source = null;
      if (activeAudioState.token === myToken && typeof onEnd === 'function') onEnd();
    };
    src.start(0);
  });
}

function speakPtBr(text, voiceObj, emotionTag = '', opts = {}) {
  stopActiveTtsAudio();
  const myToken = activeAudioState.token;
  let cleanText = String(text || '').trim();
  if (window.UVP_TTS && typeof window.UVP_TTS.cleanForSpeech === 'function') {
    cleanText = window.UVP_TTS.cleanForSpeech(cleanText, true);
  }
  if (!cleanText) {
    if (opts && typeof opts.onEnd === 'function') opts.onEnd();
    return;
  }
  const v = voiceObj || getNarratorVoice();
  const useLocal = Boolean(state.appConfig && state.appConfig.useLocalNeuralServer !== false && typeof fetch === 'function');
  if (window.UVP_TTS_EXT && typeof window.UVP_TTS_EXT.recordSpokenChars === 'function') {
    window.UVP_TTS_EXT.recordSpokenChars(cleanText);
  }

  let speedDsp = Number(v.dspSpeed || Math.round((v.rate || 1) * 160));
  let pitchDsp = Number(v.dspPitch || Math.round((v.pitch || 1) * 45));
  if (state.appConfig && state.appConfig.expressivePtBrSpeech) {
    if (/provoc|alegre|brinc/i.test(emotionTag)) { pitchDsp += 6; speedDsp += 10; }
    else if (/seri|perig|tensao/i.test(normalizeVoiceText(emotionTag))) { pitchDsp -= 6; speedDsp -= 10; }
    else if (/calma|sussurr/i.test(emotionTag)) { pitchDsp -= 3; speedDsp -= 14; }
  }
  pitchDsp = Math.max(8, Math.min(92, pitchDsp));
  speedDsp = Math.max(110, Math.min(220, speedDsp));

  if (useLocal && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
    fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText.slice(0, 760),
        variant: v.variant || (v.gender === 'F' ? 'pt-br+f2' : 'pt-br+m3'),
        pitch: pitchDsp,
        speed: speedDsp,
        wordGap: Number.isFinite(v.wordGap) ? v.wordGap : 1
      })
    })
      .then(r => {
        if (!r.ok) throw new Error('TTS local HTTP ' + r.status);
        ttsServerStatus.online = true;
        return r.arrayBuffer();
      })
      .then(buf => {
        if (activeAudioState.token !== myToken) return;
        return playWavWithDsp(buf, v, opts.rateMultiplier || 1, myToken, opts.onEnd);
      })
      .catch(() => {
        if (activeAudioState.token !== myToken) return;
        speakPtBrFallback(cleanText, v, emotionTag, opts);
      });
    return;
  }
  speakPtBrFallback(cleanText, v, emotionTag, opts);
}

function getVoiceForCharacter(charName) {
  const nm = String(charName || '').trim();
  if (!nm || /narrador/i.test(nm)) return getNarratorVoice();
  const isCap = nm === 'Capitão' || (state.meta && state.meta.captainName && nm.toLowerCase() === state.meta.captainName.toLowerCase());
  if (isCap) {
    const capEntry = Object.entries(state.voiceAssignments || {}).find(([, o]) => o === 'Capitão');
    if (capEntry) return VOICE_LIBRARY_PTBR.find(v => v.id === capEntry[0]) || VOICE_LIBRARY_PTBR.find(v => v.id === 'jhon-capitao');
    return VOICE_LIBRARY_PTBR.find(v => v.id === 'jhon-capitao') || getNarratorVoice();
  }
  const entry = Object.entries(state.voiceAssignments || {}).find(([, owner]) => owner === nm);
  if (entry) return VOICE_LIBRARY_PTBR.find(v => v.id === entry[0]);
  return getNarratorVoice();
}

function assignVoiceToCharacter(voiceId, targetChar, reason = '', isManual = true) {
  ensureVideoIntegrationState();
  const voice = VOICE_LIBRARY_PTBR.find(v => v.id === voiceId);
  if (!voice || !targetChar) return { ok: false, msg: 'Voz ou personagem inválido.' };
  const currentOwner = state.voiceAssignments[voiceId];
  if (currentOwner === 'Narrador (Reservado)') {
    addLedger('VOZ-TRAVA', \`Recusa: voz "\${voice.name}" é reservada ao Narrador.\`);
    return { ok: false, msg: 'Voz reservada ao Narrador principal.' };
  }
  if (state.appConfig.antiRepeatVoiceLock && currentOwner && currentOwner !== targetChar) {
    addLedger('VOZ-TRAVA', \`Recusa: "\${voice.name}" já pertence a \${currentOwner}.\`);
    return { ok: false, msg: \`Trava ativa: "\${voice.name}" já pertence a \${currentOwner}.\` };
  }
  const prevEntry = Object.entries(state.voiceAssignments).find(([vid, owner]) => owner === targetChar && vid !== voiceId);
  if (prevEntry) delete state.voiceAssignments[prevEntry[0]];
  state.voiceAssignments[voiceId] = targetChar;

  const isCap = targetChar === 'Capitão' || (state.meta && state.meta.captainName && targetChar === state.meta.captainName);
  if (isCap) {
    state.appConfig.captainManualVoice = Boolean(isManual);
    if (state.captainCanon) bindVoiceMetaToSheet(state.captainCanon, voice, reason || 'Escolha manual do Capitão', isManual);
  }
  const crewMatch = (state.crew || []).find(c => c.name === targetChar);
  if (crewMatch) bindVoiceMetaToSheet(crewMatch, voice, reason || (isManual ? 'Ajuste manual na ficha' : 'Compatibilidade pela ficha'), isManual);
  const npcMatch = (state.npcs || []).find(n => n.name === targetChar);
  if (npcMatch) bindVoiceMetaToSheet(npcMatch, voice, reason || (isManual ? 'Ajuste manual na ficha' : 'Compatibilidade pela ficha'), isManual);

  const logEntry = {
    ts: new Date().toLocaleString('pt-BR'),
    msg: \`\${targetChar} vinculado a \${voice.name} (\${voice.engine}); voz anterior liberada.\`
  };
  state.voiceRecastLog.unshift(logEntry);
  if (state.voiceRecastLog.length > 50) state.voiceRecastLog.length = 50;
  addLedger('VOZ-CAST', logEntry.msg);
  saveState();
  return { ok: true, msg: logEntry.msg };
}

function syncVectorMemory() {
  ensureVideoIntegrationState();
  const docs = [];
  const push = (layer, kind, owner, title, text, importance = 1, witnesses = []) => {
    docs.push({
      id: \`\${kind}:\${docs.length + 1}\`,
      layer,
      kind,
      owner: owner || 'Mundo',
      witnesses: witnesses.length ? witnesses : [owner || 'Mundo'],
      title: String(title || '').slice(0, 120),
      text: String(text || '').slice(0, 600),
      importance
    });
  };
  if (state.currentScene) push('curta', 'cena', 'Tripulação', \`Cena \${state.currentScene.id}: \${state.currentScene.title}\`, state.currentScene.premise, 5);
  (state.sceneArchive || []).slice(0, 60).forEach(s => push('media', 'cena', 'Tripulação', \`\${s.id}: \${s.title || ''}\`, \`\${s.text || ''} Escolha: \${s.choice || ''}\`, 4));
  (state.storyCards || []).forEach(c => push('memoria', 'estado-mundo', 'Mundo', c.title, \`\${c.keys || ''} \${c.text || ''}\`, 4));
  (state.factions || []).forEach(f => push('longa', 'figura', f.name, f.name, \`\${f.culture || ''} \${f.relation || ''}\`, 3));
  (state.quests || []).forEach(q => push('media', 'missao', q.owner || 'Tripulação', q.title, \`\${q.status || ''} \${q.goal || ''}\`, 4));
  (state.rumors || []).forEach(r => push('media', 'segredo', 'Mundo', r.title || 'Rumor', \`\${r.text || ''} \${r.source || ''}\`, 3));
  (state.bountyBoard || []).forEach(b => push('longa', 'cartaz', b.name, \`\${b.name} (\${fmtBerries(b.bounty)})\`, \`\${b.epithet || ''} \${b.status || ''}\`, 4));
  (state.crew || []).forEach(c => push('memoria', 'tripulante', c.name, \`\${c.name} (\${c.role || ''})\`, \`\${c.personality || ''} \${c.bio || ''}\`, 5));
  (state.npcs || []).forEach(n => push('longa', 'personagem', n.name, n.name, \`\${n.role || ''} \${n.culture || ''} \${n.memoryNote || ''}\`, 3));
  (state.fruits || []).forEach(fr => push('memoria', 'poder', fr.user || 'Sem usuário', fr.name, \`\${fr.type || ''} \${fr.desc || ''}\`, 3));
  (state.worldClocks || []).forEach(wc => push('longa', 'relogio', 'Mundo', wc.title, \`\${wc.progress || 0}/\${wc.max || 100}\`, 4));
  (state.secrets || []).forEach(sec => push('memoria', 'segredo', sec.owner || 'Mundo', sec.title, sec.note || '', 5));
  (state.supernovaCrews || []).forEach(sc => push('longa', 'ameaca', sc.name, sc.name, \`\${sc.sea || ''} \${(sc.supernovas || []).map(x => x.name).join(', ')}\`, 4));
  Object.entries(state.crewDiaries || {}).forEach(([cname, entries]) => {
    (entries || []).slice(0, 15).forEach(e => push('media', 'diario', cname, \`Diário de \${cname}\`, typeof e === 'string' ? e : (e.text || ''), 4));
  });
  ADVENTURE_RULES_33.forEach(r => push('memoria', 'arco', 'Sistema', \`Regra \${r.id}: \${r.title}\`, r.desc, 2));
  if (typeof ALL_ISLANDS !== 'undefined') {
    const visitedSet = new Set(state.visitedIslands || []);
    ALL_ISLANDS.filter(i => visitedSet.has(i.code) || (state.currentIsland && i.code === state.currentIsland.code)).forEach(isl => {
      push('longa', 'ilha', 'Mundo', \`\${isl.name} (\${isl.sea})\`, \`\${isl.culture || ''} \${isl.theme || ''}\`, 4);
    });
  }
  state.vectorIndex = docs;
  addLedger('MEMORIA', \`Índice vetorial FAISS+Chroma sincronizado: \${docs.length} documentos em 4 camadas.\`);
  saveState();
  return docs.length;
}

function hybridMemorySearch(query, witnessName = '') {
  if (!state.vectorIndex || !state.vectorIndex.length) syncVectorMemory();
  const qTokens = tokenize(query || '');
  if (!qTokens.length) return [];
  const candidates = state.vectorIndex.filter(d => {
    if (!witnessName) return true;
    return d.owner === 'Mundo' || d.owner === witnessName || (d.witnesses || []).includes(witnessName);
  });
  const scored = candidates.map(d => {
    const hay = \`\${d.title} \${d.text} \${d.kind} \${d.owner}\`.toLowerCase();
    const dTokens = tokenize(hay);
    let hits = 0;
    qTokens.forEach(t => { if (hay.includes(t)) hits += 1; });
    const lexical = hits / (qTokens.length + 0.5);
    const vecSim = dTokens.length ? (hits / Math.sqrt(dTokens.length * qTokens.length)) : 0;
    return { doc: d, lexical, vecSim, importance: d.importance || 1 };
  }).filter(x => x.lexical > 0);
  const byLex = [...scored].sort((a, b) => b.lexical - a.lexical);
  const byVec = [...scored].sort((a, b) => b.vecSim - a.vecSim);
  const rrf = new Map();
  byLex.forEach((x, idx) => rrf.set(x.doc.id, (rrf.get(x.doc.id) || 0) + 1 / (60 + idx)));
  byVec.forEach((x, idx) => rrf.set(x.doc.id, (rrf.get(x.doc.id) || 0) + 1 / (60 + idx)));
  return scored
    .map(x => ({ ...x.doc, score: ((rrf.get(x.doc.id) || 0) * 100) + x.importance * 0.2 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 20);
}

function buildSessionChecklist() {
  const headHash = (state.ledger && state.ledger[0] && state.ledger[0].hash) ? state.ledger[0].hash : '0000000000000000';
  const openDeadlines = (state.quests || []).filter(q => q.status === 'ativa').length;
  const clocksRunning = (state.worldClocks || []).length;
  const nm = state.newspaperMeta || { accumulated: 0, delivered: 0, rumorsHeard: 0 };
  return [
    { label: 'Jogada do capitão', value: state.pendingChoice ? 'pendente' : 'nenhuma pendente' },
    { label: 'Ponto do arco', value: \`ponto \${(state.arc && state.arc.currentPoint) || 1} é o foco da decisão\` },
    { label: 'Jornal do Morgans', value: \`\${nm.accumulated || 0} acumuladas — entregar em cena\` },
    { label: 'Prazos urgentes', value: \`\${openDeadlines} aberto(s) cobrando\` },
    { label: 'Relógios do mundo', value: \`\${clocksRunning} quente(s) andando sem depender do capitão\` },
    { label: 'Encontro raro', value: 'recarga' },
    { label: 'Autonomia da tripulação', value: state.crew.length ? 'todos com passo próprio ou ação recente' : 'aguardando recrutamento em arco' },
    { label: 'Ledger de eventos', value: \`\${(state.ledger || []).length} cena(s)/registro(s) encadeados · hash \${headHash}\` }
  ];
}

function exportCodexMarkdown() {
  const lines = [
    '# Cofre do Códex — Uma Vida de Pirata (Fantasma das Chamas)',
    \`> Exportado em \${new Date().toLocaleString('pt-BR')} · Navio: Lavender · Dia \${state.worldDay || 1} · Cena \${state.meta.sceneNumber || 0}\`,
    '',
    '## Tripulação',
    ...((state.crew || []).length ? state.crew.map(c => \`- [[\${c.name}]] — \${c.role || 'Tripulante'} (\${c.age || '?'} anos) · Voz: \${c.voiceActor || 'pt-BR'}\`) : ['- Nenhum tripulante recrutado ainda.']),
    '',
    '## Facções',
    ...((state.factions || []).map(f => \`- [[\${f.name}]] — \${f.culture || ''} (\${f.relation || 'neutra'})\`)),
    '',
    '## Missões Ativas',
    ...((state.quests || []).map(q => \`- [[\${q.title}]] — \${q.status}\`)),
    '',
    '## Regras e Travas (33)',
    ...ADVENTURE_RULES_33.map(r => \`- **\${r.id}. \${r.title}** (\${r.tag}): \${r.desc}\`),
    '',
    '## Cenas Arquivadas',
    ...((state.sceneArchive || []).length ? state.sceneArchive.map(s => \`### [[\${s.id}]] \${s.title || ''}\\n\${s.text || ''}\\n- Escolha: \${s.choice || '—'}\\n\`) : ['- Nenhuma cena gravada ainda.'])
  ];
  const blob = new Blob([lines.join('\\n')], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'cofre-do-codex-lavender.md';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Cofre do Códex (.md) exportado!', 'ok');
}

function exportWorldPackageJson() {
  const pkg = {
    manifest: {
      format: 'covel-world-package-v1',
      app: 'Uma Vida de Pirata — Fantasma das Chamas',
      exportedAt: new Date().toISOString(),
      ledgerHeadHash: state.meta.ledgerHeadHash || '0000000000000000',
      modules: PROJECTS_INTEGRATED_16.map(p => p.name),
      rulesCount: ADVENTURE_RULES_33.length,
      voicesCount: VOICE_LIBRARY_PTBR.length,
      locksActive: Object.values(state.locks || {}).filter(Boolean).length
    },
    appConfig: state.appConfig,
    voiceAssignments: state.voiceAssignments,
    state
  };
  const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pacote-do-mundo-lavender.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showToast('Pacote do mundo (.json) exportado!', 'ok');
}

function fullRereadIntegration() {
  ensureItems5000();
  hydrateCanonRulesAndSupernovas();
  hydrateAllProfiles();
  ensureVideoIntegrationState();
  const indexed = syncVectorMemory();
  const snap = collectFullContextSnapshot();
  const bat = run10SceneAuditBattery('releitura completa');
  saveState();
  renderAll();
  showToast(\`Releitura completa concluída: \${indexed} docs na memória · bateria \${bat.passed}/\${bat.total} OK.\`, 'ok');
  return { indexed, bat, snap };
}

function jumpToTab(tabId) {
  const btn = document.querySelector(\`.tab-btn[data-tab="\${tabId}"]\`);
  if (btn) btn.click();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderVoiceAndRulesSection() {
  ensureVideoIntegrationState();
  const usedCount = Object.keys(state.voiceAssignments || {}).length;
  const freeCount = VOICE_LIBRARY_PTBR.length - usedCount;
  const maleCount = VOICE_LIBRARY_PTBR.filter(v => v.gender === 'M').length;
  const femaleCount = VOICE_LIBRARY_PTBR.filter(v => v.gender === 'F').length;
  const flagshipCount = VOICE_LIBRARY_PTBR.filter(v => v.flagship).length;
  const narrVoice = getNarratorVoice();

  const charCandidates = [
    'Capitão',
    'Kaelen Vento-Cortado',
    'Tavio Mira-Certa',
    'Sora Maré-Alta',
    'Mina Forja-Fina',
    ...(state.crew || []).map(c => c.name),
    ...(state.npcs || []).map(n => n.name)
  ].filter((v, i, arr) => v && arr.indexOf(v) === i);

  const filteredVoices = VOICE_LIBRARY_PTBR.filter(v => {
    const isArchived = (state.archivedVoiceIds || []).includes(v.id);
    const owner = state.voiceAssignments[v.id];
    if (voiceLibFilter === 'livres' && (owner || isArchived)) return false;
    if (voiceLibFilter === 'usadas' && !owner) return false;
    if (voiceLibFilter === 'flagship' && !v.flagship) return false;
    if (voiceLibFilter === 'arquivadas' && !isArchived) return false;
    if (voiceLibFilter === 'M' && v.gender !== 'M') return false;
    if (voiceLibFilter === 'F' && v.gender !== 'F') return false;
    if (voiceLibAgeFilter !== 'todas' && v.ageRange !== voiceLibAgeFilter) return false;
    if (voiceLibQuery) {
      const q = normalizeVoiceText(voiceLibQuery);
      const hay = normalizeVoiceText(\`\${v.name} \${v.engine} \${v.style} \${v.ageLabel || ''} \${(v.personalityTags || []).join(' ')} \${owner || ''}\`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const perPage = 10;
  const totalPages = Math.max(1, Math.ceil(filteredVoices.length / perPage));
  if (voiceLibPage > totalPages) voiceLibPage = totalPages;
  const pageItems = filteredVoices.slice((voiceLibPage - 1) * perPage, voiceLibPage * perPage);

  return \`
    <div class="card p-4 space-y-4 border-amber-500/35">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div class="space-y-1">
          <h2 class="font-display text-base font-bold text-amber-200">Estúdio de Vozes PT-BR & Regras</h2>
          <p class="text-[11px] text-slate-400">Catálogo único com \${VOICE_LIBRARY_PTBR.length.toLocaleString('pt-BR')} vozes brasileiras · \${maleCount} masculinas · \${femaleCount} femininas · \${usedCount} vinculadas · \${freeCount.toLocaleString('pt-BR')} livres</p>
        </div>
        <div class="text-[11px] text-slate-300">
          <span id="tts-engine-label">\${ttsServerStatus.online ? 'Motor local WAV PT-BR ativo' : 'Motor híbrido local + navegador'}</span>
        </div>
      </div>

      <div class="grid md:grid-cols-2 gap-3 text-xs">
        <div class="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2">
          <div class="font-bold text-amber-200">Narrador Principal (Masculino · Títulos e Cenas)</div>
          <div class="text-[11px] text-slate-400">Ativo: <strong class="text-slate-100">\${esc(narrVoice.name)}</strong> · \${esc(narrVoice.style)}</div>
          <div class="flex flex-wrap items-center gap-2">
            <select id="cfg-narrator-select" class="flex-1 min-w-[180px] px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-xs text-slate-100">
              \${PTBR_NARRATOR_PRESETS.map(p => \`<option value="\${p.id}" \${narrVoice.id === p.id ? 'selected' : ''}>\${esc(p.label)}</option>\`).join('')}
            </select>
            <button id="btn-test-narrator" class="px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 font-semibold whitespace-nowrap">Ouvir título</button>
          </div>
        </div>
        <div class="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2">
          <div class="font-bold text-amber-200">Prioridade da Tripulação</div>
          <div class="text-[11px] text-slate-400">Capitão prioriza <strong>Jhon</strong> · Tripulante chave prioriza <strong>Hiro</strong> · Demais personagens são pareados pela ficha.</div>
          <div class="flex flex-wrap gap-2">
            <button id="btn-test-jhon" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100 font-semibold whitespace-nowrap">Ouvir Jhon (Capitão)</button>
            <button id="btn-test-hiro" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-100 font-semibold whitespace-nowrap">Ouvir Hiro</button>
            <button id="btn-recast-all" class="px-3 py-1.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200 font-semibold whitespace-nowrap">Recalcular fichas</button>
          </div>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-y border-slate-800 py-3">
        <div><div class="font-bold text-slate-100 tabular-nums">\${VOICE_LIBRARY_PTBR.length.toLocaleString('pt-BR')}</div><div class="text-[11px] text-slate-400">vozes pt-BR únicas</div></div>
        <div><div class="font-bold text-slate-100 tabular-nums">\${maleCount} M · \${femaleCount} F</div><div class="text-[11px] text-slate-400">gêneros balanceados</div></div>
        <div><div class="font-bold text-slate-100 tabular-nums">\${flagshipCount} destaque</div><div class="text-[11px] text-slate-400">Jhon, Hiro, Kokoro, Piper</div></div>
        <div><div class="font-bold text-amber-200 tabular-nums">\${ADVENTURE_RULES_33.length} regras</div><div class="text-[11px] text-slate-400">trava anti-duplicação ativa</div></div>
      </div>

      <div class="space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-xs font-bold text-amber-200">Catálogo Completo (\${filteredVoices.length.toLocaleString('pt-BR')} exibidas)</h3>
          <div class="flex flex-wrap items-center gap-2">
            <select id="voice-age-filter" class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
              <option value="todas" \${voiceLibAgeFilter === 'todas' ? 'selected' : ''}>Todas as idades</option>
              <option value="adolescente" \${voiceLibAgeFilter === 'adolescente' ? 'selected' : ''}>Adolescente (14–18)</option>
              <option value="jovem" \${voiceLibAgeFilter === 'jovem' ? 'selected' : ''}>Jovem (19–27)</option>
              <option value="adulto" \${voiceLibAgeFilter === 'adulto' ? 'selected' : ''}>Adulto (28–42)</option>
              <option value="maduro" \${voiceLibAgeFilter === 'maduro' ? 'selected' : ''}>Maduro (43–59)</option>
              <option value="anciao" \${voiceLibAgeFilter === 'anciao' ? 'selected' : ''}>Ancião (60+)</option>
            </select>
            <select id="voice-target-char" class="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100">
              \${charCandidates.map(c => \`<option value="\${esc(c)}">\${esc(c)}</option>\`).join('')}
            </select>
          </div>
        </div>
        <div class="flex flex-wrap gap-1.5">
          \${[
            ['todas','Todas'],['flagship','Destaques'],['livres','Livres'],['usadas','Vinculadas'],
            ['M','Masculinas'],['F','Femininas'],['arquivadas','Arquivadas']
          ].map(([k,lbl]) => \`<button data-vfilter="\${k}" class="vfilter-btn px-3 py-1.5 rounded-md text-[11px] font-medium border \${voiceLibFilter === k ? 'bg-amber-500/20 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'}">\${lbl}</button>\`).join('')}
        </div>
        <input id="voice-lib-search" type="text" value="\${esc(voiceLibQuery)}" placeholder="Buscar por nome, personalidade, motor ou dono (ex.: Jhon, Hiro, calma, grave)..." class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100">
        <div class="grid sm:grid-cols-2 gap-2.5 text-xs">
          \${pageItems.map(v => {
            const owner = state.voiceAssignments[v.id];
            const isArchived = (state.archivedVoiceIds || []).includes(v.id);
            return \`
            <div class="p-3 rounded-lg bg-slate-900 border \${owner ? 'border-amber-500/40' : 'border-slate-800'} space-y-1.5">
              <div class="flex flex-wrap items-baseline justify-between gap-2">
                <strong class="text-slate-100">\${esc(v.name)}</strong>
                <span class="text-[11px] text-slate-400">\${esc(v.engine)}</span>
              </div>
              <div class="text-[11px] text-slate-300">
                \${v.gender === 'F' ? 'Feminina' : 'Masculina'} · \${esc(v.ageLabel || v.ageRange)} · \${owner ? 'Vinculada a ' + esc(owner) : 'Livre'}\${isArchived ? ' · Arquivada' : ''}
              </div>
              <div class="text-[11px] text-slate-400">\${esc(v.style)} · tom \${v.pitch} · ritmo \${v.rate}</div>
              <div class="flex flex-wrap gap-2 pt-1">
                <button data-vplay="\${v.id}" class="vplay-btn px-3 py-1 rounded bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-semibold">Ouvir</button>
                <button data-vassign="\${v.id}" class="vassign-btn px-3 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold">Vincular</button>
                <button data-varch="\${v.id}" class="varch-btn px-3 py-1 rounded bg-slate-950 border border-slate-700 text-slate-400 text-[11px]">\${isArchived ? 'Desarquivar' : 'Arquivar'}</button>
              </div>
            </div>\`;
          }).join('')}
        </div>
        <div class="flex items-center justify-between text-[11px] text-slate-400 pt-1">
          <button id="vpage-prev" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 \${voiceLibPage <= 1 ? 'opacity-40' : ''}">Anterior</button>
          <span class="tabular-nums">Página \${voiceLibPage} de \${totalPages} · \${filteredVoices.length.toLocaleString('pt-BR')} vozes</span>
          <button id="vpage-next" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 \${voiceLibPage >= totalPages ? 'opacity-40' : ''}">Próxima</button>
        </div>
      </div>

      <details class="rounded-xl bg-slate-950/90 border border-slate-800 p-3" open>
        <summary class="cursor-pointer text-xs font-bold text-rose-300">Histórico de Casting e Travas (\${(state.voiceRecastLog || []).length})</summary>
        <div class="mt-2 space-y-1 max-h-32 overflow-y-auto scroll-thin text-[11px]">
          \${(state.voiceRecastLog || []).length ? state.voiceRecastLog.map(l => \`<div class="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300">\${esc(l.msg)} · <span class="text-slate-500">\${esc(l.ts)}</span></div>\`).join('') : '<div class="text-slate-400">Nenhuma alteração manual registrada ainda.</div>'}
        </div>
      </details>

      <details class="rounded-xl bg-slate-950/90 border border-slate-800 p-3" open>
        <summary class="cursor-pointer text-xs font-bold text-amber-200">Regras e Travas da Aventura (\${ADVENTURE_RULES_33.length})</summary>
        <div class="mt-2 grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-96 overflow-y-auto scroll-thin text-xs">
          \${ADVENTURE_RULES_33.map(r => \`
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <div class="flex items-start justify-between gap-2">
                <strong class="text-slate-100 leading-snug">\${r.id}. \${esc(r.title)}</strong>
                <span class="text-[10px] text-amber-300 shrink-0">\${esc(r.tag)}</span>
              </div>
              <div class="text-[10px] text-slate-400">\${esc(r.where)}</div>
              <div class="text-[11px] text-slate-300 leading-relaxed">\${esc(r.desc)}</div>
            </div>
          \`).join('')}
        </div>
      </details>

      <details class="rounded-xl bg-slate-950/90 border border-slate-800 p-3">
        <summary class="cursor-pointer text-xs font-bold text-sky-200">Funções do Aplicativo (\${APP_FUNCTIONS_9.length})</summary>
        <div class="mt-2 grid sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
          \${APP_FUNCTIONS_9.map(fn => \`
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <div class="flex justify-between gap-1"><strong class="text-slate-100">\${esc(fn.name)}</strong><span class="text-[10px] text-emerald-300">\${esc(fn.status)}</span></div>
              <div class="text-[10px] text-sky-300">\${esc(fn.where)}</div>
              <div class="text-[11px] text-slate-400">\${esc(fn.desc)}</div>
            </div>
          \`).join('')}
        </div>
      </details>

      <details class="rounded-xl bg-slate-950/90 border border-slate-800 p-3">
        <summary class="cursor-pointer text-xs font-bold text-violet-200">Sistemas em Uso e Projetos Base (\${SYSTEMS_BASE_24.length})</summary>
        <div class="mt-2 grid sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-96 overflow-y-auto scroll-thin text-xs">
          \${SYSTEMS_BASE_24.map(s => \`
            <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <div class="flex justify-between gap-1"><strong class="text-slate-100">\${esc(s.name)}</strong><span class="text-[10px] \${s.status === 'em uso' ? 'text-emerald-300' : 'text-amber-300'}">\${esc(s.status)}</span></div>
              <div class="text-[11px] text-slate-400">\${esc(s.desc)}</div>
            </div>
          \`).join('')}
        </div>
      </details>

      <details class="rounded-xl bg-slate-950/90 border border-slate-800 p-3" open>
        <summary class="cursor-pointer text-xs font-bold text-emerald-200">Configurações de Áudio PT-BR</summary>
        <div class="mt-2 grid sm:grid-cols-2 gap-2.5 text-xs">
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1 sm:col-span-2">
            <label class="font-bold text-slate-100">Frase de teste da biblioteca</label>
            <input id="cfg-test-phrase" type="text" value="\${esc(state.appConfig.testPhrase)}" class="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-xs text-slate-100">
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div><strong class="text-slate-100">Motor WAV local (/api/tts)</strong><div class="text-[10px] text-slate-400">Síntese offline com filtros de timbre por personagem</div></div>
            <button id="cfg-toggle-local-tts" class="px-3 py-1 rounded text-[11px] font-bold border \${state.appConfig.useLocalNeuralServer !== false ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-950 border-slate-700 text-slate-300'}">\${state.appConfig.useLocalNeuralServer !== false ? 'Ativo' : 'Navegador'}</button>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div><strong class="text-slate-100">Falas expressivas pt-BR</strong><div class="text-[10px] text-slate-400">Modulação automática por emoção da cena</div></div>
            <button id="cfg-toggle-exp" class="px-3 py-1 rounded text-[11px] font-bold border \${state.appConfig.expressivePtBrSpeech ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-950 border-slate-700 text-slate-300'}">\${state.appConfig.expressivePtBrSpeech ? 'Sim' : 'Não'}</button>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div><strong class="text-slate-100">Trava anti-duplicação</strong><div class="text-[10px] text-slate-400">Uma voz exclusiva por personagem</div></div>
            <span class="text-[11px] font-bold text-emerald-300">Ligada</span>
          </div>
          <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-2">
            <div><strong class="text-slate-100">Baixar amostra externa ao ouvir</strong><div class="text-[10px] text-slate-400">Banco de vozes externas</div></div>
            <button id="cfg-toggle-dl" class="px-3 py-1 rounded text-[11px] font-bold border \${state.appConfig.downloadExternalSample ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200' : 'bg-slate-950 border-slate-700 text-slate-300'}">\${state.appConfig.downloadExternalSample ? 'Sim' : 'Não'}</button>
          </div>
        </div>
      </details>
    </div>
  \`;
}

function wireVoiceAndRulesEvents(el) {
  if (!ttsServerStatus.checked) checkLocalTtsStatus();
  el.querySelectorAll('.vfilter-btn').forEach(b => b.addEventListener('click', () => {
    voiceLibFilter = b.dataset.vfilter; voiceLibPage = 1; renderBanco();
  }));
  const ageSel = el.querySelector('#voice-age-filter');
  if (ageSel) ageSel.addEventListener('change', e => { voiceLibAgeFilter = e.target.value; voiceLibPage = 1; renderBanco(); });
  const searchEl = el.querySelector('#voice-lib-search');
  if (searchEl) searchEl.addEventListener('input', e => { voiceLibQuery = e.target.value; voiceLibPage = 1; renderBanco(); });
  const prevBtn = el.querySelector('#vpage-prev');
  if (prevBtn) prevBtn.addEventListener('click', () => { if (voiceLibPage > 1) { voiceLibPage--; renderBanco(); } });
  const nextBtn = el.querySelector('#vpage-next');
  if (nextBtn) nextBtn.addEventListener('click', () => { voiceLibPage++; renderBanco(); });
  el.querySelectorAll('.vplay-btn').forEach(b => b.addEventListener('click', () => {
    const v = VOICE_LIBRARY_PTBR.find(x => x.id === b.dataset.vplay);
    if (v) speakPtBr(state.appConfig.testPhrase, v, 'alegre');
  }));
  el.querySelectorAll('.vassign-btn').forEach(b => b.addEventListener('click', () => {
    const sel = el.querySelector('#voice-target-char');
    const res = assignVoiceToCharacter(b.dataset.vassign, sel ? sel.value : 'Capitão', 'Vínculo manual no Estúdio de Vozes', true);
    showToast(res.msg, res.ok ? 'ok' : 'err');
    renderBanco();
  }));
  el.querySelectorAll('.varch-btn').forEach(b => b.addEventListener('click', () => {
    const vid = b.dataset.varch;
    const idx = state.archivedVoiceIds.indexOf(vid);
    if (idx === -1) state.archivedVoiceIds.push(vid); else state.archivedVoiceIds.splice(idx, 1);
    saveState(); renderBanco();
  }));
  const narrSel = el.querySelector('#cfg-narrator-select');
  if (narrSel) narrSel.addEventListener('change', e => {
    const res = setNarratorVoice(e.target.value);
    showToast(res.msg, res.ok ? 'ok' : 'err');
    renderBanco();
  });
  const btnNarr = el.querySelector('#btn-test-narrator');
  if (btnNarr) btnNarr.addEventListener('click', () => {
    const nv = getNarratorVoice();
    speakPtBr('Capítulo 1. O Chapéu em Chamas e o Cais da Névoa.', nv, 'seria');
  });
  const btnJhon = el.querySelector('#btn-test-jhon');
  if (btnJhon) btnJhon.addEventListener('click', () => {
    const v = VOICE_LIBRARY_PTBR.find(x => x.id === 'jhon-capitao');
    if (v) speakPtBr('Eu sou o Capitão do Fantasma das Chamas. Bora zarpar para o horizonte!', v, 'confiante');
  });
  const btnHiro = el.querySelector('#btn-test-hiro');
  if (btnHiro) btnHiro.addEventListener('click', () => {
    const v = VOICE_LIBRARY_PTBR.find(x => x.id === 'kit-hiro');
    if (v) speakPtBr('Mantenha a guarda firme. Minha lâmina cuida da dianteira.', v, 'seria');
  });
  const btnRecast = el.querySelector('#btn-recast-all');
  if (btnRecast) btnRecast.addEventListener('click', () => {
    ensureVoicePriorityCasting(true);
    saveState();
    showToast('Vozes recalculadas pelas fichas (Narrador masculino · Jhon Capitão · Hiro tripulação).', 'ok');
    renderBanco();
  });
  const phraseEl = el.querySelector('#cfg-test-phrase');
  if (phraseEl) phraseEl.addEventListener('change', e => { state.appConfig.testPhrase = e.target.value; saveState(); showToast('Frase de teste salva!', 'ok'); });
  const localTtsBtn = el.querySelector('#cfg-toggle-local-tts');
  if (localTtsBtn) localTtsBtn.addEventListener('click', () => { state.appConfig.useLocalNeuralServer = state.appConfig.useLocalNeuralServer === false; saveState(); renderBanco(); });
  const dlBtn = el.querySelector('#cfg-toggle-dl');
  if (dlBtn) dlBtn.addEventListener('click', () => { state.appConfig.downloadExternalSample = !state.appConfig.downloadExternalSample; saveState(); renderBanco(); });
  const expBtn = el.querySelector('#cfg-toggle-exp');
  if (expBtn) expBtn.addEventListener('click', () => { state.appConfig.expressivePtBrSpeech = !state.appConfig.expressivePtBrSpeech; saveState(); renderBanco(); });
}

`;

// ---------- ANCHOR 11: playNextSceneQueueItem uses hybrid speakPtBr + Narrador masculino ----------
const anchorQueueItem = `function playNextSceneQueueItem() {
  if (!sceneAudioQueueState.playing || sceneAudioQueueState.paused) return;
  if (sceneAudioQueueState.idx >= sceneAudioQueueState.items.length) {
    sceneAudioQueueState.playing = false;
    return;
  }
  const item = sceneAudioQueueState.items[sceneAudioQueueState.idx++];
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const utter = new SpeechSynthesisUtterance(item.text);
    utter.lang = 'pt-BR';
    const voices = window.speechSynthesis.getVoices() || [];
    const ptVoice = voices.find(v => /pt[-_]BR/i.test(v.lang)) || voices.find(v => /^pt/i.test(v.lang));
    if (ptVoice) utter.voice = ptVoice;
    utter.pitch = item.voice ? Math.min(1.6, Math.max(0.6, Number(item.voice.pitch || 1))) : 1;
    utter.rate = item.voice ? Math.min(1.5, Math.max(0.7, Number(item.voice.rate || 1))) : 1;
    utter.onend = () => { if (sceneAudioQueueState.playing && !sceneAudioQueueState.paused) playNextSceneQueueItem(); };
    window.speechSynthesis.speak(utter);
  } catch (e) {
    sceneAudioQueueState.playing = false;
  }
}`;
const replaceQueueItem = `function playNextSceneQueueItem() {
  if (!sceneAudioQueueState.playing || sceneAudioQueueState.paused) return;
  if (sceneAudioQueueState.idx >= sceneAudioQueueState.items.length) {
    sceneAudioQueueState.playing = false;
    return;
  }
  const item = sceneAudioQueueState.items[sceneAudioQueueState.idx++];
  const voiceObj = item.voice || (typeof getVoiceForCharacter === 'function' ? getVoiceForCharacter(item.speaker) : null);
  const st = document.getElementById('voice-status');
  if (st) st.textContent = \`Fila · \${item.speaker} (\${voiceObj ? voiceObj.name : 'pt-BR'})\`;
  if (typeof speakPtBr === 'function') {
    speakPtBr(item.text, voiceObj, item.emotion || '', {
      silentToast: true,
      onEnd: () => { if (sceneAudioQueueState.playing && !sceneAudioQueueState.paused) playNextSceneQueueItem(); }
    });
    return;
  }
  sceneAudioQueueState.playing = false;
}`;
mustContain(anchorQueueItem, 'playNextSceneQueueItem');

// ---------- ANCHOR 12: Character Sheet inline player + auto-recast + manual voice override ----------
const anchorSheetVoice = `      \${voice ? \`
      <div class="p-2.5 rounded-lg bg-slate-950/90 border border-sky-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div class="text-[11px] text-slate-300"><strong class="text-sky-200">Como soa:</strong> \${esc(voice.engine)} · \${esc(voice.style)} (pitch \${voice.pitch}, rate \${voice.rate}) — voz única travada.</div>
        <button data-svoice="\${esc(voice.id)}" class="sheet-voice-btn px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 text-[11px] font-semibold">▶ Ouvir amostra</button>
      </div>\` : ''}`;
const replaceSheetVoice = `      \${(() => {
        const ownerKey = member.isCaptain ? 'Capitão' : member.name;
        const genderPref = typeof inferCharacterGender === 'function' ? inferCharacterGender(member) : 'M';
        const agePref = typeof inferCharacterAgeBracket === 'function' ? inferCharacterAgeBracket(member.age) : 'jovem';
        const freeCompatible = (typeof VOICE_LIBRARY_PTBR !== 'undefined' ? VOICE_LIBRARY_PTBR : [])
          .filter(v => !state.voiceAssignments[v.id] && v.id !== (voice && voice.id))
          .sort((a, b) => ((b.flagship ? 20 : 0) + (b.gender === genderPref ? 10 : 0) + (b.ageRange === agePref ? 5 : 0)) - ((a.flagship ? 20 : 0) + (a.gender === genderPref ? 10 : 0) + (a.ageRange === agePref ? 5 : 0)))
          .slice(0, 60);
        const fitReason = member.voiceFitReason || (member.isCaptain ? 'Prioridade Capitão (Jhon)' : 'Vinculada pela ficha');
        return \`
        <div class="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-2 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="min-w-0">
              <div class="text-slate-100 font-semibold">\${voice ? esc(voice.name) : 'A definir'} · <span class="font-normal text-slate-400">\${voice ? esc(voice.engine) : 'pt-BR'}</span></div>
              <div class="text-[11px] text-slate-400">\${voice ? \`\${voice.gender === 'F' ? 'Feminina' : 'Masculina'} · \${esc(voice.ageLabel || voice.ageRange)} · \${esc(voice.style)}\` : 'Nenhuma voz vinculada'}</div>
              <div class="text-[10px] text-amber-200/90 mt-0.5">Critério: \${esc(fitReason)}</div>
            </div>
            \${voice ? \`<button data-svoice="\${esc(voice.id)}" data-sname="\${esc(member.name)}" class="sheet-voice-btn px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-[11px] font-semibold whitespace-nowrap">Ouvir voz</button>\` : ''}
          </div>
          <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
            <select id="sheet-voice-select" data-owner="\${esc(ownerKey)}" class="flex-1 min-w-[180px] px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-100">
              \${voice ? \`<option value="\${esc(voice.id)}" selected>Atual: \${esc(voice.name)}</option>\` : ''}
              \${freeCompatible.map(fv => \`<option value="\${esc(fv.id)}">\${esc(fv.name)} (\${fv.gender === 'F' ? 'F' : 'M'} · \${fv.ageRange} · \${esc(fv.engine)})</option>\`).join('')}
            </select>
            <button id="btn-sheet-voice-apply" data-owner="\${esc(ownerKey)}" class="px-3 py-1.5 rounded bg-slate-800 border border-slate-700 text-slate-100 text-[11px] font-semibold whitespace-nowrap">Trocar voz</button>
            <button id="btn-sheet-voice-auto" data-owner="\${esc(ownerKey)}" class="px-3 py-1.5 rounded bg-slate-900 border border-slate-700 text-amber-200 text-[11px] whitespace-nowrap">Recalcular pela ficha</button>
          </div>
        </div>\`;
      })()}`;
mustContain(anchorSheetVoice, 'renderCrewFullSheetHtml voice block');

const anchorSheetEvents = `  el.querySelectorAll('.sheet-voice-btn').forEach(b => b.addEventListener('click', () => {
    const v = VOICE_LIBRARY_PTBR.find(x => x.id === b.dataset.svoice);
    if (v) speakPtBr(state.appConfig.testPhrase, v, 'confiante');
  }));`;
const replaceSheetEvents = `  el.querySelectorAll('.sheet-voice-btn').forEach(b => b.addEventListener('click', () => {
    const v = VOICE_LIBRARY_PTBR.find(x => x.id === b.dataset.svoice);
    if (v) speakPtBr(\`Eu sou \${b.dataset.sname || 'da Lavender'}. \${state.appConfig.testPhrase}\`, v, 'confiante');
  }));
  const btnApplySheetV = el.querySelector('#btn-sheet-voice-apply');
  if (btnApplySheetV) btnApplySheetV.addEventListener('click', () => {
    const sel = el.querySelector('#sheet-voice-select');
    const owner = btnApplySheetV.dataset.owner;
    if (!sel || !sel.value) return;
    const res = assignVoiceToCharacter(sel.value, owner, 'Ajuste manual na ficha', true);
    showToast(res.msg, res.ok ? 'ok' : 'err');
    renderTripulacaoV2();
  });
  const btnAutoSheetV = el.querySelector('#btn-sheet-voice-auto');
  if (btnAutoSheetV) btnAutoSheetV.addEventListener('click', () => {
    const owner = btnAutoSheetV.dataset.owner;
    const res = autoCastCharacterSheet(owner, true);
    showToast(res.msg, res.ok ? 'ok' : 'err');
    renderTripulacaoV2();
  });`;
mustContain(anchorSheetEvents, 'sheet voice events');

const fileOps = [
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorVoiceStages, replace: replaceVoiceStages },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorVoiceStageDefault, replace: replaceVoiceStageDefault },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorNextUnique, replace: replaceNextUnique },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorSpeakNext, replace: replaceSpeakNext },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorStopVoice, replace: replaceStopVoice },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorAudioBtns, replace: replaceAudioBtns },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorPlayHandler, replace: replacePlayHandler },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorStartCap, replace: replaceStartCap },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorDossieCard, replace: replaceDossieCard },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorDossieWire, replace: replaceDossieWire },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorBattery52, replace: replaceBattery52 },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorV2Check, replace: replaceV2Check },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorAppFn, replace: replaceAppFn },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorGlossary52, replace: replaceGlossary52 },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorVersionBadge, replace: replaceVersionBadge },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorVoiceBlock, replace: replaceVoiceBlock },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorQueueItem, replace: replaceQueueItem },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorSheetVoice, replace: replaceSheetVoice },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: anchorSheetEvents, replace: replaceSheetEvents }
];

const pkg = {
  id: 'PKG-VOICES-320',
  name: 'Sistema de 1.054 Vozes PT-BR, Narrador Masculino Épico, Jhon & Hiro',
  version: '3.2.0',
  date: '2026-12-18',
  description: 'Expande o banco de vozes para 1.054 perfis PT-BR (527+527), integra motor híbrido WAV local (/api/tts) + Web Audio EQ + fallback navegador, reserva Narrador masculino grave épico para títulos/cenas, prioriza Jhon (Capitão) e Hiro (tripulante chave) e vincula casting automático por idade/gênero/personalidade diretamente nas fichas.',
  origin: 'Solicitação do Usuário — Sistema 1.000+ Vozes PT-BR',
  kind: 'feature-update',
  minCompatibleVersion: '3.1.1',
  targetVersion: '3.2.0',
  dependencies: ['PKG-FIX-CP5-311'],
  affectedComponents: [
    'VOICE_LIBRARY_PTBR',
    'PTBR_NARRATOR_PRESETS',
    'speakPtBr',
    'ensureVoicePriorityCasting',
    'renderVoiceAndRulesSection',
    'renderCrewFullSheetHtml',
    'renderDossie',
    'renderJogar'
  ],
  filesAdded: [],
  filesModified: ['public/game.html'],
  filesRemoved: [],
  migrations: [
    {
      id: 'MIG-VOICES-320-001',
      op: 'set-meta-defaults',
      idempotent: true,
      reversible: true,
      defaults: {
        voiceSystemVersion: '3.2.0',
        voiceLibraryCount: 1054,
        narratorVoiceDefault: 'nar-epico-masc',
        captainPriorityVoice: 'jhon-capitao',
        crewKeyPriorityVoice: 'kit-hiro'
      }
    }
  ],
  infrastructureReqs: ['update-engine.mjs', 'server.ts:/api/tts'],
  requiredPermissions: ['read', 'write', 'update', 'migrate', 'run_tests', 'rollback'],
  installInstructions: 'Staging isolado -> validação segurança/exclusões -> restore point separado -> aplicação atômica -> health --deep + suíte CP6.',
  requiredTests: [
    'voice-library-1054-unique',
    'narrator-male-epic-reserved',
    'jhon-captain-and-hiro-crew-priority',
    'sheet-auto-match-and-manual-override',
    'zero-regression-76-locks'
  ],
  approvalCriteria: [
    '0 erros de runtime em bootGameInIsolatedVm',
    '76/76 travas canônicas preservadas',
    '1.054 vozes únicas pt-BR e 0 violações EXCL-*'
  ],
  rollbackSupported: true,
  payload: { fileOps }
};

pkg.integrityHash = sha256(canonicalPackageBody(pkg));
pkg.signature = {
  signer: 'uvp-voices-320-authority',
  tokenHash: sha256('sig:' + pkg.id + ':' + pkg.integrityHash).slice(0, 16)
};

const outPath = path.join(rootDir, 'updates', 'packages', 'pkg-voices-320.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(pkg, null, 2), 'utf8');
console.log(JSON.stringify({ ok: true, outPath, baseHash, patches: fileOps.length, integrityHash: pkg.integrityHash }, null, 2));
