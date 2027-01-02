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

test('junta só as fichas com imagem e avisa das quebradas', () => {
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
    { kind: 'pessoa', name: 'Ana', src: '/assets/img/pessoas/ana.webp' },
  ]);
  assert.equal(warnings.length, 4);
});

test('criatura, poder e bandeira entram com o código do códex, sem aviso', () => {
  const warnings: string[] = [];
  const dir = publicDir({
    'assets/img/criaturas/enguia.webp': 'x',
    'assets/img/poderes/selo.webp': 'x',
    'assets/img/bandeiras/frota.webp': 'x',
    'assets/img/fichas/kaggle.json': JSON.stringify([
      { id: 'bst-02', nome: 'Enguia', tipo: 'criatura', aparencia: 'Corpo comprido.', arquivo: 'assets/img/criaturas/enguia.webp' },
      { id: 'PACTO-CHK', nome: 'Selo', tipo: 'poder', aparencia: '', arquivo: 'assets/img/poderes/selo.webp' },
      { id: 'TR-001', nome: 'Frota', tipo: 'bandeira', aparencia: '', arquivo: 'assets/img/bandeiras/frota.webp' },
    ]),
  });
  assert.deepEqual(buildAcervoIndex(dir, (m) => warnings.push(m)), [
    { kind: 'criatura', id: 'bst-02', name: 'Enguia', src: '/assets/img/criaturas/enguia.webp' },
    { kind: 'poder', id: 'PACTO-CHK', name: 'Selo', src: '/assets/img/poderes/selo.webp' },
    { kind: 'bandeira', id: 'TR-001', name: 'Frota', src: '/assets/img/bandeiras/frota.webp' },
  ]);
  assert.deepEqual(warnings, []);
});

test('o acervo do repositório não dá aviso, mapeia variantes desambiguadas e não deixa imagem órfã em nenhuma pasta', () => {
  const warnings: string[] = [];
  const list = buildAcervoIndex(path.resolve('public'), (m) => warnings.push(m));
  assert.deepEqual(warnings, []);
  const used = new Set(list.map((e) => e.src));
  for (const folder of ['bandeiras', 'criaturas', 'ilhas', 'itens', 'personagens', 'pessoas', 'poderes']) {
    const files = fs.readdirSync(path.resolve('public/assets/img', folder)).filter((f) => /\.(webp|png|jpe?g)$/i.test(f));
    assert.deepEqual(files.filter((f) => !used.has(`/assets/img/${folder}/${encodeURIComponent(f)}`)), [], `órfãs em ${folder}`);
  }
  const loboBriggs = list.find((e) => e.kind === 'criatura' && e.id === 'OFI-BST-lobo-de-briggs');
  assert.deepEqual(loboBriggs, {
    kind: 'criatura',
    id: 'OFI-BST-lobo-de-briggs',
    name: 'Lobo Branco das Encostas',
    src: '/assets/img/criaturas/lobo-branco-das-encostas-ofi-bst-lobo-de-briggs.webp',
  });
});
