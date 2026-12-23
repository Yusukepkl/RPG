import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildAcervoIndex } from './acervoIndex';

function publicDir(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uvp-acervo-'));
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), body);
  }
  return dir;
}

test('sem acervo a lista é vazia', () => {
  assert.deepEqual(buildAcervoIndex(publicDir({})), []);
});

test('junta as fichas, liga a imagem que existe e avisa do resto', () => {
  const warnings: string[] = [];
  const dir = publicDir({
    'segredo.png': 'x',
    'assets/img/pessoas/ana.webp': 'x',
    'assets/img/fichas/pessoa-a.json': JSON.stringify([
      { id: 'ana', nome: 'Ana', tipo: 'pessoa', aparencia: 'Casaco azul.', arquivo: 'assets/img/pessoas/ana.webp' },
      { id: 'bia', nome: 'Bia', tipo: 'personagem', aparencia: 'Chapéu.', arquivo: null },
      { id: 'cid', nome: 'Cid', tipo: 'pessoa', aparencia: '', arquivo: 'assets/img/pessoas/cid.webp' },
      { id: 'fuga', nome: 'Fuga', tipo: 'item', aparencia: '', arquivo: 'assets/img/../../segredo.png' },
      { id: 'x', nome: 'Barco', tipo: 'navio' },
    ]),
    'assets/img/fichas/quebrada.json': '[{',
  });
  assert.deepEqual(buildAcervoIndex(dir, (m) => warnings.push(m)), [
    { kind: 'pessoa', name: 'Ana', appearance: 'Casaco azul.', src: '/assets/img/pessoas/ana.webp' },
    { kind: 'pessoa', name: 'Bia', appearance: 'Chapéu.', src: null },
    { kind: 'pessoa', name: 'Cid', appearance: '', src: null },
    { kind: 'item', name: 'Fuga', appearance: '', src: null },
  ]);
  assert.equal(warnings.length, 4);
});
