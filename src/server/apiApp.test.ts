import assert from 'node:assert/strict';
import type { Express } from 'express';
import { createServer } from 'node:http';
import test from 'node:test';
import { createApiApp, makeDailyTaker } from './apiApp.js';

async function withApiApp(run: (baseUrl: string, app: Express) => Promise<void>): Promise<void> {
  const app = createApiApp();
  const server = createServer(app);
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Servidor de teste não abriu uma porta TCP.');
  }

  try {
    await run(`http://127.0.0.1:${address.port}`, app);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}

test('registra o fallback local do limite diário sem expor a chave Supabase', async () => {
  const warnings: string[] = [];
  const originalWarn = console.warn;
  console.warn = (...args: unknown[]) => warnings.push(args.join(' '));
  try {
    const allowed = await makeDailyTaker({
      SUPABASE_SERVICE_ROLE_KEY: 'segredo-de-teste-nao-logar',
      NARRATE_DAILY_LIMIT: '3',
    })();
    assert.equal(allowed, true);
  } finally {
    console.warn = originalWarn;
  }

  assert.match(warnings.join('\n'), /SUPABASE_URL/);
  assert.match(warnings.join('\n'), /takeDailyLocal/);
  assert.equal(warnings.join('\n').includes('segredo-de-teste-nao-logar'), false);
});

test('limita GET e POST de TTS por IP encaminhado, com resposta 429 e Retry-After', async () => {
  await withApiApp(async (baseUrl, app) => {
    assert.equal(app.get('trust proxy'), 1);

    for (let i = 0; i < 20; i += 1) {
      const response = i % 2 === 0
        ? await fetch(`${baseUrl}/api/tts`, { headers: { 'X-Forwarded-For': '198.51.100.7' } })
        : await fetch(`${baseUrl}/api/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.7' },
          body: '{}',
        });
      assert.equal(response.status, 400);
    }

    const limited = await fetch(`${baseUrl}/api/tts`, { headers: { 'X-Forwarded-For': '198.51.100.7' } });
    assert.equal(limited.status, 429);
    assert.match(limited.headers.get('Retry-After') || '', /^\d+$/);
    assert.deepEqual(await limited.json(), { ok: false, error: 'Limite de síntese de voz excedido.' });

    const anotherClient = await fetch(`${baseUrl}/api/tts`, { headers: { 'X-Forwarded-For': '198.51.100.8' } });
    assert.equal(anotherClient.status, 400, 'outro IP encaminhado recebe o erro de validação, não 429');
  });
});
