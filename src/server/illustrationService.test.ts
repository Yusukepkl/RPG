import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  ILLUSTRATION_STYLE, buildIllustrationPrompt, dailyLimitOf, generateIllustration, getIllustrationStatus, validateIllustrationRequest,
} from './illustrationService';

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).toString('base64');
const ficha = (key = 'pessoa:marta') => ({ kind: 'pessoa', key, appearance: 'Mulher adulta de ombros largos, casaco de lona e olhar atento.' });
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'uvp-ilu-'));
const env = (limit?: string) => ({ GEMINI_API_KEY: 'chave-de-teste-123', IMAGE_DAILY_LIMIT: limit }) as NodeJS.ProcessEnv;

function fakeModel(data: string | null = JPEG) {
  const calls: Record<string, unknown>[] = [];
  return { calls, createInteraction: async (p: Record<string, unknown>) => { calls.push(p); return { output_image: data ? { data } : null }; } };
}

test('ficha sem tipo, identidade ou aparência é recusada antes de gastar', async () => {
  const m = fakeModel();
  for (const body of [null, [], { ...ficha(), kind: 'foguete' }, { ...ficha(), key: '' }, { ...ficha(), appearance: 'oi' }]) {
    const r = await generateIllustration(body, { env: env(), dir: tmp(), ...m });
    assert.equal(!r.ok && r.status, 400);
  }
  assert.equal(m.calls.length, 0);
});

test('o pedido leva traço, enquadramento e limites, e nunca a identidade', () => {
  const v = validateIllustrationRequest({ ...ficha('pessoa:nome-secreto'), minor: true });
  assert.ok(v.ok);
  const p = buildIllustrationPrompt(v.data);
  assert.ok(p.startsWith(ILLUSTRATION_STYLE));
  assert.match(p, /Meio-corpo/);
  assert.match(p, /criança ou adolescente/);
  assert.doesNotMatch(p, /nome-secreto/);
});

test('o traço é o do guia de ilustrações', () => {
  const guide = path.resolve('design/art/guia-ilustracoes.md');
  const quoted = fs.readFileSync(guide, 'utf8').split('\n').filter((l) => l.startsWith('> ')).map((l) => l.slice(2)).join(' ');
  assert.equal(quoted.replace(/\s+/g, ' ').trim(), ILLUSTRATION_STYLE);
});

test('a mesma ficha sai do disco e não gasta de novo; "de novo" gasta', async () => {
  const m = fakeModel();
  const o = { env: env(), dir: tmp(), ...m };
  const a = await generateIllustration(ficha(), o);
  const b = await generateIllustration(ficha(), o);
  assert.ok(a.ok && !a.cached && b.ok && b.cached);
  assert.equal(b.mime, 'image/jpeg');
  assert.equal(m.calls.length, 1);
  await generateIllustration({ ...ficha(), variant: 1 }, o);
  assert.equal(m.calls.length, 2);
  assert.equal(getIllustrationStatus(o).remaining, 18);
});

test('dois pedidos iguais ao mesmo tempo viram um só', async () => {
  const m = fakeModel();
  const o = { env: env(), dir: tmp(), ...m };
  const rs = await Promise.all([generateIllustration(ficha(), o), generateIllustration(ficha(), o)]);
  assert.ok(rs.every((r) => r.ok));
  assert.equal(m.calls.length, 1);
});

test('o limite do dia vale depois de reiniciar e volta no dia seguinte, pela hora de São Paulo', async () => {
  const m = fakeModel();
  const dir = tmp();
  const at = (iso: string) => ({ env: env('1'), dir, ...m, now: () => new Date(iso) });
  assert.ok((await generateIllustration(ficha('a:1'), at('2026-12-23T12:00:00Z'))).ok);
  const blocked = await generateIllustration(ficha('a:2'), at('2026-12-24T02:59:00Z'));
  assert.equal(!blocked.ok && blocked.code, 'DAILY_LIMIT');
  assert.ok((await generateIllustration(ficha('a:2'), at('2026-12-24T03:01:00Z'))).ok);
});

test('dois pedidos juntos não passam do limite', async () => {
  const m = fakeModel();
  const o = { env: env('1'), dir: tmp(), ...m };
  const rs = await Promise.all([generateIllustration(ficha('b:1'), o), generateIllustration(ficha('b:2'), o)]);
  assert.deepEqual(rs.map((r) => r.ok), [true, false]);
});

test('recusa e falha devolvem a cota; tempo esgotado não', async () => {
  const dir = tmp();
  const refused = await generateIllustration(ficha('c:1'), { env: env(), dir, ...fakeModel(null) });
  assert.equal(!refused.ok && refused.code, 'NO_IMAGE');
  const failed = await generateIllustration(ficha('c:2'), { env: env(), dir, createInteraction: async () => { throw new Error('rede'); } });
  assert.equal(!failed.ok && failed.code, 'AI_ERROR');
  assert.equal(getIllustrationStatus({ env: env(), dir }).remaining, 20);
  const slow = await generateIllustration(ficha('c:3'), { env: env(), dir, timeoutMs: 5, createInteraction: () => new Promise(() => {}) });
  assert.equal(!slow.ok && slow.code, 'AI_TIMEOUT');
  assert.equal(getIllustrationStatus({ env: env(), dir }).remaining, 19);
});

test('recusa que chega depois da meia-noite não mexe na conta do dia novo', async () => {
  const dir = tmp();
  let clock = new Date('2026-12-24T02:59:00Z');
  const o = { env: env(), dir, now: () => clock };
  await generateIllustration(ficha('d:1'), {
    ...o,
    createInteraction: async () => {
      clock = new Date('2026-12-24T03:01:00Z');
      await generateIllustration(ficha('d:2'), { ...o, ...fakeModel() });
      return { output_image: null };
    },
  });
  assert.equal(getIllustrationStatus(o).remaining, 19);
});

test('sem chave não há imagem, e o limite aceita número, zero e sem-limite', async () => {
  const o = { env: {} as NodeJS.ProcessEnv, dir: tmp() };
  const r = await generateIllustration(ficha(), o);
  assert.equal(!r.ok && r.code, 'AI_NOT_CONFIGURED');
  assert.equal(getIllustrationStatus(o).available, false);
  assert.deepEqual(['', '5', '0', 'sem-limite', 'abc', '-3'].map((v) => dailyLimitOf({ IMAGE_DAILY_LIMIT: v } as NodeJS.ProcessEnv)), [20, 5, 0, null, 20, 20]);
});
