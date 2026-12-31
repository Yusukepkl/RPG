import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NARRATIVE_MODEL,
  buildNarrationPrompt,
  generateAiNarration,
  isGeminiConfigured,
  resetNarrateRateLimits,
  sanitizeAiNarration,
  sanitizeNarrativeText,
  validateNarrateRequest,
} from './narrativeService';

test('sanitizeNarrativeText removes HTML, spoilers, and EXCL-001..005 tokens', () => {
  const dirty = '<script>alert(1)</script> Em 1522 CM após timeskip no multiverso, authorTruth trueVersion EXCL-001 apareceu.';
  const clean = sanitizeNarrativeText(dirty);
  assert.equal(clean.includes('<script>'), false);
  assert.equal(/\b1522\b/.test(clean), false);
  assert.equal(/\bCM\b/.test(clean), false);
  assert.equal(/timeskip/i.test(clean), false);
  assert.equal(/authorTruth/i.test(clean), false);
  assert.equal(/trueVersion/i.test(clean), false);
  assert.equal(/EXCL-001/i.test(clean), false);
  assert.equal(clean.includes('único oceano'), true);
});

test('validateNarrateRequest rejects invalid payloads and GM secret fields', () => {
  assert.equal(validateNarrateRequest(null).ok, false);
  assert.equal(validateNarrateRequest({ captainName: 'Kairo' }).ok, false);
  const gmAttempt = validateNarrateRequest({
    captainName: 'Kairo',
    location: 'Enseada da Bruma Serena',
    authorTruth: 'Segredo proibido',
  });
  assert.equal(gmAttempt.ok, false);

  const valid = validateNarrateRequest({
    captainName: 'Kairo',
    location: 'Enseada da Bruma Serena',
    worldDay: 4,
    sceneNumber: 2,
    liveNpcNames: ['Bram', 'Kora'],
    hull: 150,
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.hull, 100);
    assert.deepEqual(valid.data.liveNpcNames, ['Bram', 'Kora']);
  }
});

test('validateNarrateRequest keeps the captain power summary as short prose only', () => {
  const longLine = 'Energia Vital (Dragon Ball, estágio Treinado) '.repeat(10);
  const res = validateNarrateRequest({
    captainName: 'Kairo',
    location: 'Enseada da Bruma Serena',
    powers: ['Energia Vital (Dragon Ball, estágio Treinado)', '<b>Haki</b>', longLine, 'quarto', 42],
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.ok(res.data.powers.length <= 3);
    assert.equal(res.data.powers[0], 'Energia Vital (Dragon Ball, estágio Treinado)');
    assert.ok(res.data.powers.every((p) => p.length <= 80 && !p.includes('<')));
  }
  const empty = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada' });
  assert.ok(empty.ok && Array.isArray(empty.data.powers) && empty.data.powers.length === 0);
});

test('validateNarrateRequest keeps the captain look (race) as short prose only', () => {
  const res = validateNarrateRequest({ captainName: 'Nara', location: 'Enseada', captainLook: '<b>Coralino</b>: ' + 'guelras '.repeat(80) });
  assert.ok(res.ok && res.data.captainLook.startsWith('Coralino: guelras') && res.data.captainLook.length <= 240);
  const human = validateNarrateRequest({ captainName: 'Nara', location: 'Enseada' });
  assert.ok(human.ok && human.data.captainLook === '');
});

test('validateNarrateRequest keeps the crew list as short prose (max 11 members)', () => {
  const crew = Array.from({ length: 14 }, (_, i) => 'Tripulante ' + i + ' (Navegador/Meteorologista)');
  crew[1] = '<i>Mina</i> (Inventor/Alquimista)';
  const res = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada', crew });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.crew.length, 11);
    assert.equal(res.data.crew[0], 'Tripulante 0 (Navegador/Meteorologista)');
    assert.ok(res.data.crew.every((c) => c.length <= 80 && !c.includes('<')));
    const prompt = buildNarrationPrompt(res.data);
    assert.ok(prompt.userPrompt.includes('"tripulacao"'));
  }
  const empty = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada' });
  assert.ok(empty.ok && Array.isArray(empty.data.crew) && empty.data.crew.length === 0);
});

test('validateNarrateRequest keeps the captain gear as short prose (max 3 pieces)', () => {
  const gear = ['Lâmina espiritual sem nome (feitura de mestre) (gasto)', '<b>Colete</b> tático de clã (em bom estado)', 'Bandana com placa de clã (em bom estado)', 'Peça extra'];
  const res = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada', gear });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.gear.length, 3);
    assert.ok(res.data.gear.every((g) => g.length <= 80 && !g.includes('<')));
    assert.ok(buildNarrationPrompt(res.data).userPrompt.includes('"equipamentoDoCapitao"'));
  }
  const empty = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada' });
  assert.ok(empty.ok && Array.isArray(empty.data.gear) && empty.data.gear.length === 0);
});

test('validateNarrateRequest keeps people in the scene as short prose (max 4, no markup)', () => {
  const npcProfiles = ['Ana Rocha (pescadora)', '<i>Kaori</i> Takeda (selador de Clãs de Selos (Naruto))', 'Bento Dias (estivador)', 'Lia Maia (ferreira)', 'Extra (aprendiz)'];
  const res = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada', npcProfiles });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.npcProfiles.length, 4);
    assert.ok(res.data.npcProfiles.every((p) => p.length <= 120 && !p.includes('<')));
    assert.ok(buildNarrationPrompt(res.data).userPrompt.includes('"pessoasNaCena"'));
  }
  const empty = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada' });
  assert.ok(empty.ok && Array.isArray(empty.data.npcProfiles) && empty.data.npcProfiles.length === 0);
});

test('isGeminiConfigured treats empty and placeholder keys as unconfigured', () => {
  assert.equal(isGeminiConfigured({}), false);
  assert.equal(isGeminiConfigured({ GEMINI_API_KEY: 'MY_GEMINI_API_KEY' }), false);
  assert.equal(isGeminiConfigured({ GEMINI_API_KEY: 'short' }), false);
  assert.equal(isGeminiConfigured({ GEMINI_API_KEY: 'real-server-key-value-12345' }), true);
});

test('generateAiNarration returns honest 503 when GEMINI_API_KEY is absent', async () => {
  resetNarrateRateLimits();
  const res = await generateAiNarration(
    { captainName: 'Kairo', location: 'Enseada da Bruma Serena' },
    { env: {}, clientKey: 'test-unconfigured' }
  );
  assert.equal(res.ok, false);
  assert.equal(res.status, 503);
  assert.equal(res.code, 'AI_NOT_CONFIGURED');
});

test('generateAiNarration calls Interactions API contract with gemini-helium + store:false and sanitizes output', async () => {
  resetNarrateRateLimits();
  const capturedCalls: Record<string, unknown>[] = [];
  const res = await generateAiNarration(
    {
      captainName: 'Kairo',
      location: 'Enseada da Bruma Serena',
      sea: 'Mar do Leste',
      worldDay: 3,
      sceneNumber: 2,
      liveNpcNames: ['Mestre Daro'],
    },
    {
      clientKey: 'test-valid',
      createInteraction: async (params) => {
        capturedCalls.push(params);
        return {
          output_text: JSON.stringify({
            atmosphericParagraph: '<b>Bruma</b> cobre o cais em 1522 CM enquanto Mestre Daro observa a maré.',
            captainLine: 'Ninguém recua diante da ressaca!',
            worldHook: 'Rumores falam de navios sem bandeira sem authorTruth.',
          }),
        };
      },
    }
  );
  assert.equal(res.ok, true);
  assert.equal(res.status, 200);
  assert.equal(res.model, NARRATIVE_MODEL);
  assert.equal(capturedCalls.length, 1);
  assert.equal(capturedCalls[0].model, 'gemini-helium');
  assert.equal(capturedCalls[0].store, false);
  assert.ok(res.narration);
  assert.equal(res.narration!.atmosphericParagraph.includes('<b>'), false);
  assert.equal(/\b1522\b/.test(res.narration!.atmosphericParagraph), false);
  assert.equal(/authorTruth/i.test(res.narration!.worldHook), false);
});

test('generateAiNarration handles malformed JSON and rate limiting cleanly', async () => {
  resetNarrateRateLimits();
  const badJson = await generateAiNarration(
    { captainName: 'Kairo', location: 'Enseada da Bruma Serena' },
    {
      clientKey: 'test-bad-json',
      createInteraction: async () => ({ output_text: 'not-valid-json' }),
    }
  );
  assert.equal(badJson.ok, false);
  assert.equal(badJson.status, 502);
  assert.equal(badJson.code, 'MALFORMED_AI_JSON');

  // Verify sanitizeAiNarration rejects incomplete payload
  assert.equal(sanitizeAiNarration({ atmosphericParagraph: 'only one field' }), null);

  // Verify rate limit triggers after 20 requests in window
  resetNarrateRateLimits();
  let lastStatus = 200;
  for (let i = 0; i < 21; i += 1) {
    const r = await generateAiNarration(
      { captainName: 'Kairo', location: 'Enseada da Bruma Serena' },
      { env: {}, clientKey: 'burst-client' }
    );
    lastStatus = r.status;
  }
  assert.equal(lastStatus, 429);
});

test('validateNarrateRequest keeps the living world summary as short prose (max 6 lines of 160)', () => {
  const lines = Array.from({ length: 9 }, (_, i) => `Linha ${i} do mundo vivo: ` + 'mar '.repeat(60));
  const res = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada', livingWorld: lines.concat(['<b>Boatos no cais</b>']) });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.livingWorld.length, 6);
    assert.ok(res.data.livingWorld.every((l) => l.length <= 160 && !l.includes('<')));
    assert.ok(buildNarrationPrompt(res.data).userPrompt.includes('"mundoVivo"'));
  }
  const empty = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada' });
  assert.equal(empty.ok, true);
  if (empty.ok) assert.deepEqual(empty.data.livingWorld, []);
});

test('validateNarrateRequest keeps up to 4 codexLore excerpts of 600 chars, without HTML', () => {
  const long = 'Ilha de Sal-Frio: falésias brancas de sal. '.repeat(30);
  const res = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada', codexLore: [long, '<b>Gael Resende</b>: cozinheiro', 'a', 'b', 'c', 'd'] });
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.data.codexLore.length, 4);
    assert.ok(res.data.codexLore.every((l) => l.length <= 600 && !l.includes('<')));
  }
});

test('buildNarrationPrompt passes codexLore as loreDoCodex with the no-codes rule', () => {
  const res = validateNarrateRequest({ captainName: 'Kairo', location: 'Enseada', codexLore: ['Gael Resende: cozinheiro do restaurante flutuante.'] });
  assert.equal(res.ok, true);
  if (res.ok) {
    const { systemInstruction, userPrompt } = buildNarrationPrompt(res.data);
    assert.match(systemInstruction, /loreDoCodex/);
    assert.match(userPrompt, /restaurante flutuante/);
  }
});
