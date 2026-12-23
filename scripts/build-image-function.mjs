// Junta o servidor de imagens do Supabase num arquivo só: node scripts/build-image-function.mjs
import fs from 'node:fs';
import { build } from 'esbuild';

const outfile = 'dist-functions/ilustracao.js';
const { version } = JSON.parse(fs.readFileSync('node_modules/@google/genai/package.json', 'utf8'));
/** Lá o pacote do Gemini vem pelo endereço npm:, na mesma versão usada aqui. */
const fromNpm = {
  name: 'npm',
  setup: b => b.onResolve({ filter: /^@google\/genai$/ }, () => ({ path: 'npm:@google/genai@' + version, external: true })),
};
await build({ entryPoints: ['supabase/functions/ilustracao/index.ts'], bundle: true, format: 'esm', platform: 'neutral', target: 'es2022', charset: 'utf8', plugins: [fromNpm], outfile });
console.log('OK: ' + outfile);
