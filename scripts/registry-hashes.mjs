// Atualiza sha256 e tamanho de cada arquivo listado em updates/registry.json (installedComponents).
// Use depois de mexer em public/js (regra 7 do CLAUDE.md). Uso: node scripts/registry-hashes.mjs
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const regPath = path.join(ROOT, 'updates', 'registry.json');
const reg = JSON.parse(fs.readFileSync(regPath, 'utf8'));
let changed = 0;
for (const [rel, entry] of Object.entries(reg.installedComponents || {})) {
  const abs = path.join(ROOT, rel);
  if (!entry || typeof entry !== 'object' || !fs.existsSync(abs)) continue;
  const buf = fs.readFileSync(abs);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  if (sha256 !== entry.sha256 || buf.length !== entry.size) {
    entry.sha256 = sha256;
    entry.size = buf.length;
    changed++;
    console.log('atualizado', rel);
  }
}
fs.writeFileSync(regPath, JSON.stringify(reg, null, 2) + '\n');
console.log(changed + ' hash(es) atualizado(s).');
