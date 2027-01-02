import test from 'node:test';
import assert from 'node:assert/strict';

import { Mulberry32 } from '../prng';
import {
  agreeForm,
  capitalizeSentence,
  contractPrepArticle,
  countSentences,
  countWords,
  ensurePeriod,
  joinListPtBr,
  withPrep,
} from '../grammarPtBr';
import {
  BEAT_MOVEMENT,
  BEAT_PRESSURE,
  POWER_SENSORY_LINES,
  REGION_ATMOSPHERE,
  WORLD_HOOKS,
} from '../lexicon';
import { PROSE_LRU_CAPACITY, ProseEngine } from '../proseEngine';
import { DIRECTOR_BEATS, POWER_SYSTEM_IDS, SEA_REGIONS } from '../types';

const FORBIDDEN_WORDS =
  /\b(épico|epico|lendário|lendario|misterioso|sombrio|imponente|multiverso|universo|hp|xp|missão|missao|rank|nível|nivel|porcentagem|1522)\b/i;

test('grammarPtBr: contrações, concordância, listas e contadores', () => {
  assert.equal(contractPrepArticle('de', 'm', 's'), 'do');
  assert.equal(contractPrepArticle('de', 'f', 'p'), 'das');
  assert.equal(contractPrepArticle('em', 'f', 's'), 'na');
  assert.equal(contractPrepArticle('a', 'f', 's'), 'à');
  assert.equal(contractPrepArticle('por', 'm', 'p'), 'pelos');
  assert.equal(withPrep('em', 'cais', 'm', 's'), 'no cais');
  assert.equal(agreeForm('cansado', 'cansada', 'f'), 'cansada');
  assert.equal(joinListPtBr(['sal', 'corda', 'breu']), 'sal, corda e breu');
  assert.equal(capitalizeSentence('  vento   firme  '), 'Vento firme');
  assert.equal(ensurePeriod('o casco range'), 'O casco range.');
  assert.equal(countWords('O casco range na maré.'), 5);
  assert.equal(countSentences('O casco range. A vela abre!'), 2);
});

test('lexicon: cobre todas as regiões, beats e 12+1 poderes sem palavras proibidas', () => {
  for (const region of SEA_REGIONS) {
    assert.ok(REGION_ATMOSPHERE[region].length >= 6);
    for (const f of REGION_ATMOSPHERE[region]) {
      assert.equal(FORBIDDEN_WORDS.test(f.text), false, `Palavra proibida em ${f.id}: ${f.text}`);
    }
  }
  for (const beat of DIRECTOR_BEATS) {
    assert.ok(BEAT_MOVEMENT[beat].length >= 6);
    assert.ok(BEAT_PRESSURE[beat].length >= 6);
    for (const f of [...BEAT_MOVEMENT[beat], ...BEAT_PRESSURE[beat]]) {
      assert.equal(FORBIDDEN_WORDS.test(f.text), false, `Palavra proibida em ${f.id}: ${f.text}`);
    }
  }
  for (const sys of [...POWER_SYSTEM_IDS, 'akuma_no_mi' as const]) {
    assert.ok(POWER_SENSORY_LINES[sys].length >= 2);
    for (const f of POWER_SENSORY_LINES[sys]) {
      assert.equal(FORBIDDEN_WORDS.test(f.text), false, `Palavra proibida em ${f.id}: ${f.text}`);
    }
  }
  for (const f of WORLD_HOOKS) {
    assert.equal(FORBIDDEN_WORDS.test(f.text), false, `Palavra proibida em ${f.id}: ${f.text}`);
  }
});

test('ProseEngine: 5 camadas, cache LRU de 30 fragmentos serializável e zero repetição consecutiva', () => {
  const rng = new Mulberry32(5050);
  const prose = new ProseEngine();

  let prevParagraph: string | null = null;
  for (let turn = 1; turn <= 200; turn += 1) {
    const beat = DIRECTOR_BEATS[turn % DIRECTOR_BEATS.length]!;
    const region = SEA_REGIONS[turn % SEA_REGIONS.length]!;
    const activePower = POWER_SYSTEM_IDS[turn % POWER_SYSTEM_IDS.length];

    const out = prose.compose(
      {
        turn,
        beat,
        region,
        locationName: 'Porto de Santa Irene',
        activePower,
      },
      rng,
    );

    assert.ok(out.layers.atmosphere.length > 0);
    assert.ok(out.layers.movement.length > 0);
    assert.ok(out.layers.resonance.length > 0);
    assert.ok(out.layers.pressure.length > 0);
    assert.ok(out.layers.worldHook.length > 0);
    assert.ok(out.wordCount <= 70, `Parágrafo passou de 70 palavras: ${out.wordCount}`);
    assert.ok(out.sentenceCount >= 2 && out.sentenceCount <= 4);
    assert.notEqual(out.paragraph, prevParagraph, `Parágrafo repetido no turno ${turn}`);
    assert.equal(FORBIDDEN_WORDS.test(out.paragraph), false);
    assert.ok(prose.lruSize <= PROSE_LRU_CAPACITY);
    prevParagraph = out.paragraph;
  }

  assert.equal(prose.lruSize, PROSE_LRU_CAPACITY);

  // Snapshot roundtrip bit a bit do LRU + PRNG produz exatamente a mesma prosa nos próximos 20 turnos
  const proseSnap = prose.toSnapshot();
  const rngSnap = rng.getState();

  const expectedParagraphs: string[] = [];
  for (let t = 201; t <= 220; t += 1) {
    expectedParagraphs.push(
      prose.compose(
        {
          turn: t,
          beat: DIRECTOR_BEATS[t % DIRECTOR_BEATS.length]!,
          region: 'grand_line',
          locationName: 'Cais do Meio',
          activePower: 'haki',
        },
        rng,
      ).paragraph,
    );
  }

  const restoredProse = ProseEngine.fromSnapshot(proseSnap);
  const restoredRng = Mulberry32.fromState(rngSnap);
  const replayedParagraphs: string[] = [];
  for (let t = 201; t <= 220; t += 1) {
    replayedParagraphs.push(
      restoredProse.compose(
        {
          turn: t,
          beat: DIRECTOR_BEATS[t % DIRECTOR_BEATS.length]!,
          region: 'grand_line',
          locationName: 'Cais do Meio',
          activePower: 'haki',
        },
        restoredRng,
      ).paragraph,
    );
  }

  assert.deepEqual(replayedParagraphs, expectedParagraphs);
});
