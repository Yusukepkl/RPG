import crypto from 'crypto';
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

/**
 * Põe em cada /js/, /css/ e no Lucide da página publicada um ?v= tirado do conteúdo do arquivo.
 * Sem isso o Safari do iPhone pode juntar um módulo novo com outro antigo guardado no aparelho,
 * e um nome global de um módulo some para o outro (ex.: "Can't find variable: DEAL_RULES").
 */
/** Marca da publicação: commit e hora (Brasília) do build. Aparece no fim do menu do jogo. */
export function buildStamp(now = new Date()): string {
  const sha = String(process.env.VERCEL_GIT_COMMIT_SHA || '').slice(0, 7) || 'local';
  const when = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(now);
  return `${sha} · ${when}`;
}

export function versionGameAssets(distDir: string, pages = ['game.html']): number {
  let count = 0;
  for (const page of pages) {
    const file = path.join(distDir, page);
    if (!fs.existsSync(file)) continue;
    const html = fs.readFileSync(file, 'utf8').replace(/(<script[^>]*\ssrc|<link[^>]*\shref)="(\/(?:js|css)\/[^"?#]+|\/vendor\/lucide\.min\.js)"/g, (all, head, url) => {
      const asset = path.join(distDir, url);
      if (!fs.existsSync(asset)) return all;
      count++;
      const v = crypto.createHash('sha256').update(fs.readFileSync(asset)).digest('hex').slice(0, 10);
      return `${head}="${url}?v=${v}"`;
    });
    fs.writeFileSync(file, html.replace('__UVP_BUILD__', buildStamp()));
  }
  return count;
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
      console.log(`versão nos arquivos da página: ${versionGameAssets(distDir)}`);
    },
  };
}
