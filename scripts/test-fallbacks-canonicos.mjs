import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CULTURAS } from './codex/comum.mjs';

const root = process.cwd();
const franchiseNames = /\b(?:One Piece|League of Legends|Demon Slayer|Naruto|Jujutsu(?: Kaisen)?|Black Clover|Bleach|Hunter x Hunter|Dragon Ball|Berserk|Fullmetal Alchemist|X-Men(?:\s*\/\s*Marvel)?|Marvel|DC(?:\s*\/\s*Vertigo)?|Vertigo)\b/i;
const runtimeFiles = fs.readdirSync(path.join(root, 'public/js'))
  .filter(file => /^\d{2}-.+\.js$/.test(file) && file.slice(0, 2) !== '00')
  .map(file => path.join('public/js', file));
const generatorFiles = fs.readdirSync(path.join(root, 'scripts/codex'))
  .filter(file => file.endsWith('.mjs'))
  .map(file => path.join('scripts/codex', file));
const violations = [];

for (const file of [...runtimeFiles, ...generatorFiles]) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  source.split(/\r?\n/).forEach((line, index) => {
    if (/^\s*(?:\/\/|\/\*|\*)/.test(line)) return;
    const displayLabel = line.match(/\blabel\s*:\s*(['"`])([^'"`]*)\1/i);
    const fallbackCulture = /\b(?:culture|cultura|islandCulture)\s*(?::|=)[^;\n]*(?:\|\||\?\?)/i.test(line)
      ? [...line.matchAll(/(?:\|\||\?\?)\s*(['"`])([^'"`]*)\1/g)].map(([, , value]) => value)
      : [];
    const generatedCulture = /\/(?:especiais-regras|12-core-infra-v5)\.(?:mjs|js)$/.test(file)
      ? line.match(/\bculture\s*:\s*(['"`])([^'"`]*)\1/i)
      : null;
    const cultureLiteral = line.match(/\bculture\s*:\s*(['"`])([^'"`]*)\1/i);
    const values = [
      ...(displayLabel ? [displayLabel[2]] : []),
      ...fallbackCulture,
      ...(cultureLiteral ? [cultureLiteral[2]] : []),
      ...(generatedCulture ? [generatedCulture[2]] : [])
    ];
    for (const value of values) {
      if (franchiseNames.test(value)) violations.push(`${file}:${index + 1}: ${value}`);
    }
  });
}

for (const [slug, , label] of CULTURAS) {
  if (franchiseNames.test(label)) violations.push(`scripts/codex/comum.mjs:${slug}: ${label}`);
}

const catalogSource = fs.readFileSync(path.join(root, 'public/js/01-state-and-world-catalogs.js'), 'utf8');
const cultureList = catalogSource.match(/const CULTURES = \[([^\]]*)\]/)?.[1] || '';
for (const match of cultureList.matchAll(/['"`]([^'"`]*)['"`]/g)) {
  const value = match[1];
  if (franchiseNames.test(value)) violations.push(`public/js/01-state-and-world-catalogs.js: CULTURES: ${value}`);
}

const hubsSource = fs.readFileSync(path.join(root, 'public/js/09-hubs-and-architecture.js'), 'utf8');
const unicoCultureList = hubsSource.match(/const UNICO_CULTURAS = \[([^\]]*)\]/)?.[1] || '';
for (const match of unicoCultureList.matchAll(/['"`]([^'"`]*)['"`]/g)) {
  const value = match[1];
  if (franchiseNames.test(value)) violations.push(`public/js/09-hubs-and-architecture.js: UNICO_CULTURAS: ${value}`);
}

assert.deepEqual(violations, [], 'fallbacks e rótulos de exibição devem usar nomes canônicos: ' + violations.join('; '));
console.log(`FALLBACKS CANÔNICOS: ${runtimeFiles.length} módulos de runtime e ${generatorFiles.length} geradores verificados`);
