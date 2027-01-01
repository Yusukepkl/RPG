// Cartas do narrador (0.23.0): até 220 letras sobre cada ilha, facção, cultura, mar e pessoa de rank C ou acima.
// O narrador por IA leva até 8 no pedido (UVP_LORE_MOTOR.narratorCardsFor). Só texto público: segredo do mestre,
// verdade do autor e marcos futuros ficam de fora. As cartas de ilha, facção e pessoa saem dos campos públicos
// que o códex já tem; as de cultura e de mar estão escritas em docs/lore/codex/narrador. Vão no pacote 'lore'.
import { CULTURAS, culturaSlug } from './comum.mjs';

export const LIMITE_CARTA = 220;
const RANKS_COM_CARTA = ['C', 'B', 'A', 'S', 'SS', 'SSS'];
const OBRAS = /\b(One Piece|Dragon Ball|Naruto|Bleach|Jujutsu|Hunter x Hunter|Demon Slayer|Kimetsu|Fullmetal|X-Men|Marvel|Black Clover|Berserk|Vertigo|League of Legends)\b/i;

const limpo = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const frase = (s) => { const t = limpo(s); if (!t) return ''; const m = t.match(/^.+?[.!?](?=\s|$)/); return m ? m[0] : t.replace(/[,;:]?$/, '.'); };

/** Junta as partes na ordem, enquanto couberem. Parte longa demais é cortada na última vírgula que cabe, ou fica de fora. */
export function montarCarta(partes, limite = LIMITE_CARTA) {
  let out = '';
  for (const bruta of partes) {
    const p = limpo(bruta);
    if (!p) continue;
    const sep = out ? ' ' : '';
    const sobra = limite - out.length - sep.length;
    if (p.length <= sobra) { out += sep + p; continue; }
    if (sobra < 40) break;
    const corte = p.slice(0, sobra - 1);
    const i = Math.max(corte.lastIndexOf(', '), corte.lastIndexOf('; '));
    if (i >= 25) out += sep + corte.slice(0, i) + '.';
    break;
  }
  return out;
}

const minuscula = (s) => { const t = limpo(s); return t ? t[0].toLowerCase() + t.slice(1) : ''; };

function cartaIlha(i) {
  return montarCarta([
    `${i.name}, ${i.sea}.`,
    frase(i.authority),
    frase(i.currentConflict),
    i.economy ? `Vive de ${minuscula(i.economy).replace(/\.$/, '')}.` : '',
    frase(i.background)
  ]);
}

function cartaFaccao(f) {
  return montarCarta([
    `${f.name}, ${f.sea}.`,
    f.leader ? `Quem manda: ${limpo(f.leader).replace(/\.$/, '')}.` : '',
    frase(f.agenda),
    f.territories ? `Onde pisa: ${minuscula(f.territories).replace(/\.$/, '')}.` : ''
  ]);
}

function cartaPessoa(n, faccoes) {
  const fac = faccoes.get(n.faction) || n.faction || '';
  return montarCarta([
    `${n.name}, rank ${n.rank}${fac ? `, serve a ${fac}` : ''}.`,
    frase(n.voice)
  ]);
}

/**
 * @param {{ textos: Array<object>, colecoes: object }} d resultado de lerCodex(), com as coleções já montadas
 */
export function montarCartasDoNarrador(d) {
  const cartas = [];
  const problemas = [];
  const vistos = new Set();
  const por = (kind, ref, text, extra = {}) => {
    const id = `CARTA-${kind}-${ref}`;
    if (vistos.has(id)) return;
    vistos.add(id);
    if (!text) { problemas.push(`CODEX_CARTAS_NARRADOR ${id}: carta vazia`); return; }
    if (text.length > LIMITE_CARTA) problemas.push(`CODEX_CARTAS_NARRADOR ${id}: ${text.length} letras (limite ${LIMITE_CARTA})`);
    if (OBRAS.test(text)) problemas.push(`CODEX_CARTAS_NARRADOR ${id}: nome de obra no texto`);
    cartas.push(Object.assign({ id, kind, ref, text }, extra));
  };
  for (const col of ['ALL_ISLANDS', 'ATLAS_NOVAS']) {
    for (const i of d.colecoes[col] || []) if (i && i.code) por('ilha', i.code, cartaIlha(i), { sea: i.sea || '' });
  }
  const faccoes = new Map();
  for (const f of d.colecoes.CODEX_FACCOES || []) { faccoes.set(f.id, f.name); faccoes.set(f.name, f.name); por('faccao', f.id, cartaFaccao(f), { sea: f.sea || '' }); }
  for (const n of d.colecoes.CODEX_NPCS || []) {
    if (!RANKS_COM_CARTA.includes(String(n.rank || '').toUpperCase())) continue;
    por('pessoa', n.id, cartaPessoa(n, faccoes), { sea: n.sea || '' });
  }
  for (const t of d.textos) {
    if (!t.arq.startsWith('narrador/') || t.nota) continue;
    const kind = ((String(t.cab).match(/carta: (\w+)/) || [])[1]) || '';
    const ref = ((String(t.cab).match(/ref: ([^·`]+)/) || [])[1] || '').trim();
    const text = limpo((String(t.texto).match(/^\*\*Carta:\*\* (.+)$/m) || [])[1]);
    if (kind !== 'cultura' && kind !== 'mar') { problemas.push(`CODEX_CARTAS_NARRADOR ${t.id}: tipo de carta "${kind}"`); continue; }
    if (kind === 'cultura' && ref !== 'runeterra' && !CULTURAS.some(c => c[0] === ref)) problemas.push(`CODEX_CARTAS_NARRADOR ${t.id}: cultura "${ref}" desconhecida`);
    por(kind, ref, text, kind === 'cultura' ? { name: t.nome } : {});
  }
  return { cartas, problemas };
}

export { culturaSlug };
