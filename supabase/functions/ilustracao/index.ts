// Servidor de imagens do jogo no Supabase. A lógica está em src/server/illustrationEdge.ts.
// Publicar: node scripts/build-image-function.mjs e enviar o arquivo que ele grava em dist-functions/.
import { GoogleGenAI } from '@google/genai';
import { DEFAULT_MONTHLY_LIMIT, handleIllustration, type EdgeDeps } from '../../../src/server/illustrationEdge';

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Promise<Response>): void };

const env = (name: string) => (Deno.env.get(name) || '').trim();
const base = env('SUPABASE_URL');
const service = env('SUPABASE_SERVICE_ROLE_KEY');
const auth = { apikey: service, Authorization: `Bearer ${service}` };

async function rpc(name: string, args: Record<string, unknown>): Promise<unknown> {
  const resp = await fetch(`${base}/rest/v1/rpc/${name}`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
  if (!resp.ok) throw new Error(`${name}: ${resp.status}`);
  const text = await resp.text();
  return text ? JSON.parse(text) : null;
}

const fileUrl = (id: string) => `${base}/storage/v1/object/ilustracoes/${id}`;
const limit = env('IMAGE_MONTHLY_LIMIT');
const key = env('GEMINI_API_KEY');

const deps: EdgeDeps = {
  accessCode: env('CODIGO_DO_JOGO'),
  hasKey: Boolean(key),
  monthlyLimit: /^\d+$/.test(limit) ? Number(limit) : DEFAULT_MONTHLY_LIMIT,
  now: () => new Date(),
  used: async month => Number(await rpc('imagens_usadas', { p_mes: month })),
  take: async (month, max) => (await rpc('imagem_tirar', { p_mes: month, p_limite: max })) as number | null,
  giveBack: async month => { await rpc('imagem_devolver', { p_mes: month }); },
  load: async id => {
    const resp = await fetch(fileUrl(id), { headers: auth });
    return resp.ok ? new Uint8Array(await resp.arrayBuffer()) : null;
  },
  save: async (id, image, mime) => {
    const resp = await fetch(fileUrl(id), { method: 'POST', headers: { ...auth, 'Content-Type': mime, 'x-upsert': 'true' }, body: new Uint8Array(image) });
    if (!resp.ok) throw new Error(String(resp.status));
  },
  create: params => new GoogleGenAI({ apiKey: key }).interactions.create(params as never) as Promise<{ output_image?: { data?: string } | null }>,
};

Deno.serve(req => handleIllustration(req, deps).catch((err: unknown) => {
  // Banco fora do ar: sem conferir o gasto, não desenha.
  console.error('[ilustracao]', err);
  return Response.json({ ok: false, code: 'STORAGE_ERROR', error: 'O servidor de imagens está fora do ar.' }, { status: 500, headers: { 'Access-Control-Allow-Origin': '*' } });
}));
