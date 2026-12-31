import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNarrationPrompt, validateNarrateRequest } from './narrativeService';
import {
  BEAT_TONES,
  FORBIDDEN_PROSE_TERMS,
  NARRATOR_VOICE_RULES,
  beatToneLine,
  buildNarratorVoiceBlock,
} from './narratorVoice';

const BEATS_FROM_DIRECTOR = ['exploracao', 'politica', 'respiro', 'combate'];

test('BEAT_TONES covers every beat the director sends', () => {
  assert.deepEqual(Object.keys(BEAT_TONES).sort(), [...BEATS_FROM_DIRECTOR].sort());
});

test('beatToneLine falls back to exploracao for unknown or inherited keys', () => {
  assert.ok(beatToneLine('combate').startsWith('combate:'));
  assert.ok(beatToneLine('desconhecido').startsWith('exploracao:'));
  assert.ok(beatToneLine('toString').startsWith('exploracao:'));
});

test('voice block carries every rule, beat and region line', () => {
  const block = buildNarratorVoiceBlock();
  for (const rule of NARRATOR_VOICE_RULES) assert.ok(block.includes(rule));
  for (const beat of BEATS_FROM_DIRECTOR) assert.ok(block.includes(`- ${beat}:`));
  assert.ok(block.includes('Mar do Leste'));
  assert.ok(block.includes('Novo Mundo'));
});

test('voice rules never let the narrator steer the player', () => {
  assert.ok(NARRATOR_VOICE_RULES.some(rule => rule.startsWith('O RUMO É DO JOGADOR')));
});

test('voice rules keep the world-rule words that the sanitizer strips', () => {
  // As regras de voz não podem pedir nada que sanitizeNarrativeText apaga ou troca.
  const block = buildNarratorVoiceBlock();
  assert.equal(/multiverso/i.test(block), false);
  assert.equal(/timeskip/i.test(block), false);
  assert.equal(/\b1522\b/.test(block), false);
});

test('forbidden prose terms include the system words seen in play', () => {
  for (const term of ['arco', 'objetivo', 'progresso', 'regressão', 'rank', 'HP']) {
    assert.ok(FORBIDDEN_PROSE_TERMS.includes(term), term);
  }
});

test('buildNarrationPrompt keeps the four inviolable rules and adds the voice block after them', () => {
  const v = validateNarrateRequest({ captainName: 'Jhon', location: 'Santa Irene', directorBeat: 'politica' });
  assert.equal(v.ok, true);
  if (!v.ok) return;
  const { systemInstruction } = buildNarrationPrompt(v.data);
  const rule4 = systemInstruction.indexOf('4. Responda apenas em JSON');
  const voice = systemInstruction.indexOf('TOM E VOZ');
  assert.ok(systemInstruction.includes('1. Único oceano'));
  assert.ok(systemInstruction.includes('3. NUNCA invente ou ressuscite NPCs'));
  assert.ok(rule4 > 0);
  assert.ok(voice > rule4);
  assert.ok(systemInstruction.includes('O CAPITÃO É DO JOGADOR'));
});
