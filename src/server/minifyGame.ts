import fs from 'fs';
import path from 'path';
import { transform } from 'esbuild';
import type { Plugin } from 'vite';

/** Os dados do códex já saem compactos do gerador. */
const GERADO = /^00-/;

/**
 * Tira comentários e espaços dos módulos do jogo na pasta publicada. O repositório continua com o texto inteiro.
 * Os módulos são scripts soltos que se falam por nomes globais: o esbuild, sem formato definido, não troca esses nomes.
 */
export async function minifyGameModules(jsDir: string): Promise<{ before: number; after: number }> {
  const total = { before: 0, after: 0 };
  for (const file of fs.readdirSync(jsDir).filter((f) => f.endsWith('.js') && !GERADO.test(f))) {
    const full = path.join(jsDir, file);
    const source = fs.readFileSync(full, 'utf8');
    const { code } = await transform(source, { minify: true, charset: 'utf8', target: 'safari15', sourcefile: file });
    fs.writeFileSync(full, code);
    total.before += Buffer.byteLength(source);
    total.after += Buffer.byteLength(code);
  }
  return total;
}

export function minifyGamePlugin(distDir: string): Plugin {
  return {
    name: 'uvp-minify-game',
    apply: 'build',
    async closeBundle(error?: Error) {
      const jsDir = path.join(distDir, 'js');
      if (error || !fs.existsSync(jsDir)) return;
      const { before, after } = await minifyGameModules(jsDir);
      console.log(`módulos do jogo: ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB`);
    },
  };
}
