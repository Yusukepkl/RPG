import assert from 'node:assert/strict';
import test from 'node:test';
import { handleIllustration, type EdgeDeps } from './illustrationEdge';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40, 7)]);
const FICHA = { kind: 'pessoa', key: 'pessoa:ana', appearance: 'Mulher de 30 anos com avental de cozinha', minor: false, variant: 0 };
const CODE = 'mar-aberto-77';

function world(patch: Partial<EdgeDeps> = {}) {
  const files = new Map<string, Uint8Array>();
  const counts = new Map<string, number>();
  const asked: Record<string, unknown>[] = [];
  const deps: EdgeDeps = {
    accessCode: CODE, hasKey: true, monthlyLimit: 2, now: () => new Date('2027-01-01T02:00:00Z'),
    used: async m => counts.get(m) || 0,
    take: async (m, max) => { const n = counts.get(m) || 0; if (n >= max) return null; counts.set(m, n + 1); return n + 1; },
    giveBack: async m => { counts.set(m, (counts.get(m) || 0) - 1); },
    load: async id => files.get(id) || null,
    save: async (id, image) => { files.set(id, image); },
    create: async p => { asked.push(p); return { output_image: { data: JPEG.toString('base64') } }; },
    ...patch,
  };
  const call = (method: string, path: string, body?: unknown, code: string | null = CODE) => handleIllustration(
    new Request('https://x.test/functions/v1/ilustracao' + path, { method, headers: code ? { 'x-codigo': code } : {}, body: body === undefined ? undefined : JSON.stringify(body) }), deps);
  return { files, counts, asked, call };
}

test('sem o código certo não mostra a conta nem gasta', async () => {
  const w = world();
  for (const code of [null, 'errado-errado']) {
    assert.deepEqual(await (await w.call('GET', '/status', undefined, code)).json(), { ok: true, available: false, reason: 'sem-codigo', period: 'mes', remaining: 0 });
    assert.equal((await w.call('POST', '', FICHA, code)).status, 401);
  }
  assert.equal(w.asked.length, 0);
});

test('sem chave, ou com código curto demais, o servidor fica desligado', async () => {
  for (const patch of [{ hasKey: false }, { accessCode: '' }, { accessCode: 'curto' }]) {
    const w = world(patch);
    assert.equal((await (await w.call('GET', '/status', undefined, patch.accessCode ?? CODE)).json()).reason, 'sem-gerador');
    assert.equal((await w.call('POST', '', FICHA, patch.accessCode || null)).status, 501);
    assert.equal(w.asked.length, 0);
  }
});

test('gera, guarda e devolve a mesma imagem sem gastar outra; o mês é o de São Paulo', async () => {
  const w = world();
  const first = await w.call('POST', '', FICHA);
  assert.deepEqual([first.status, first.headers.get('content-type'), first.headers.get('x-ilustracao-guardada')], [200, 'image/jpeg', 'nao']);
  assert.deepEqual(Buffer.from(await first.arrayBuffer()), JPEG);
  const again = await w.call('POST', '', FICHA);
  assert.equal(again.headers.get('x-ilustracao-guardada'), 'sim');
  assert.equal(w.asked.length, 1);
  assert.equal(w.asked[0].model, 'gemini-nano-banana-3');
  assert.deepEqual([...w.counts], [['2026-12', 1]]);
  assert.equal((await (await w.call('GET', '/status')).json()).remaining, 1);
});

test('o limite do mês barra a imagem nova, mas a guardada continua saindo', async () => {
  const w = world({ monthlyLimit: 1 });
  await w.call('POST', '', FICHA);
  assert.equal((await w.call('POST', '', { ...FICHA, variant: 1 })).status, 429);
  assert.equal((await w.call('POST', '', FICHA)).status, 200);
});

test('falha do gerador devolve a cota e diz o motivo; tempo esgotado não devolve', async () => {
  const cases: [Partial<EdgeDeps>, number, string, number][] = [
    [{ create: async () => { throw Object.assign(new Error('x'), { status: 402 }); } }, 502, 'AI_CREDIT', 0],
    [{ create: async () => { throw Object.assign(new Error('x'), { status: 403 }); } }, 502, 'AI_KEY', 0],
    [{ create: async () => { throw new Error('x'); } }, 502, 'AI_ERROR', 0],
    [{ create: async () => ({ output_image: null }) }, 422, 'NO_IMAGE', 0],
    [{ create: () => new Promise(() => {}), timeoutMs: 20 }, 504, 'AI_TIMEOUT', 1],
  ];
  for (const [patch, status, code, used] of cases) {
    const w = world(patch);
    const resp = await w.call('POST', '', FICHA);
    assert.deepEqual([resp.status, (await resp.json()).code, w.counts.get('2026-12')], [status, code, used]);
  }
});

test('se guardar falhar, a imagem paga chega mesmo assim', async () => {
  const w = world({ save: async () => { throw new Error('disco'); } });
  assert.equal((await w.call('POST', '', FICHA)).status, 200);
});

test('ficha ruim é recusada antes de gastar; o navegador do jogo pode chamar de outro endereço', async () => {
  const w = world();
  assert.equal((await w.call('POST', '', { kind: 'foguete' })).status, 400);
  assert.equal((await w.call('POST', '', { ...FICHA, appearance: 'a'.repeat(9000) })).status, 413);
  assert.equal(w.counts.size, 0);
  const pre = await w.call('OPTIONS', '');
  assert.equal(pre.status, 204);
  assert.match(String(pre.headers.get('access-control-allow-headers')), /x-codigo/);
});
