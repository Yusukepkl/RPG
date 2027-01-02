import fs from 'fs';
import path from 'path';
import type { Plugin } from 'vite';

/** Onde o jogo lê a lista de imagens prontas. O arquivo é montado na hora: não existe no repositório. */
export const ACERVO_INDEX_URL = '/assets/img/indice.json';

export interface AcervoEntry {
  kind: 'pessoa' | 'ilha' | 'item' | 'criatura' | 'poder' | 'bandeira';
  /** Código do códex, só em criatura, poder e bandeira: o nome pode mudar nos lotes de texto; o código, não. */
  id?: string;
  name: string;
  /** Endereço da imagem pronta. */
  src: string;
}

const KINDS: Record<string, AcervoEntry['kind']> = {
  personagem: 'pessoa', pessoa: 'pessoa', ilha: 'ilha', item: 'item', criatura: 'criatura', poder: 'poder', bandeira: 'bandeira',
};

/** Tipos que a tela acha pelo código do códex antes de tentar o nome. */
const KINDS_BY_ID: ReadonlySet<AcervoEntry['kind']> = new Set<AcervoEntry['kind']>(['criatura', 'poder', 'bandeira']);

/** Só aceita imagem que está mesmo dentro de public/assets/img. */
function imageUrl(publicDir: string, file: unknown): string | null {
  if (typeof file !== 'string' || !file) return null;
  const root = path.join(publicDir, 'assets', 'img') + path.sep;
  const abs = path.resolve(publicDir, file.replace(/^\/+/, ''));
  if (!abs.startsWith(root) || !/\.(webp|png|jpe?g)$/i.test(abs) || !fs.existsSync(abs)) return null;
  return '/' + path.relative(publicDir, abs).split(path.sep).map(encodeURIComponent).join('/');
}

/**
 * Junta as fichas do acervo (public/assets/img/fichas/*.json) numa lista só, com as que já têm imagem.
 * Ficha com defeito fica de fora e vira aviso: um arquivo ruim não derruba o jogo.
 */
export function buildAcervoIndex(publicDir: string, warn: (msg: string) => void = console.warn): AcervoEntry[] {
  const dir = path.join(publicDir, 'assets', 'img', 'fichas');
  if (!fs.existsSync(dir)) return [];
  const out: AcervoEntry[] = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    let list: unknown;
    try {
      list = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    } catch (err) {
      warn(`[acervo] ${file}: ${err instanceof Error ? err.message : err}`);
      continue;
    }
    if (!Array.isArray(list)) { warn(`[acervo] ${file}: não é uma lista de fichas`); continue; }
    for (const raw of list as Record<string, unknown>[]) {
      const kind = KINDS[String(raw?.tipo)];
      const name = String(raw?.nome ?? '').trim();
      if (!kind || !name) { warn(`[acervo] ${file}: ficha sem nome ou com tipo desconhecido (${raw?.id})`); continue; }
      const src = imageUrl(publicDir, raw.arquivo);
      if (raw.arquivo && !src) warn(`[acervo] ${file}: imagem de "${name}" não encontrada (${raw.arquivo})`);
      if (!src) continue;
      const id = String(raw.id ?? '').trim();
      const keepId = Boolean(id && (KINDS_BY_ID.has(kind) || /^(LOC-\d+|ICONE-)/.test(id)));
      out.push({ kind, ...(keepId ? { id } : {}), name, src });
    }
  }
  return out;
}

export function acervoIndexPlugin(publicDir: string): Plugin {
  const json = () => JSON.stringify(buildAcervoIndex(publicDir));
  return {
    name: 'uvp-acervo-index',
    configureServer(server) {
      server.middlewares.use(ACERVO_INDEX_URL, (_req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(json());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: ACERVO_INDEX_URL.slice(1), source: json() });
    },
  };
}
