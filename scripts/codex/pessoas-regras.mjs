// Pessoas do códex que hoje só existem como texto (docs/lore/codex/personagens/*.md) -> dados do motor (CODEX_NPCS).
// Cada ficha vira um NPC colocável em cena pelo UVP_NPC_ENGINE (mar, ilha, cultura, rank, raça, facção e força).
// Não inventa lore: se faltar campo, usa valor neutro e conta no relatório. Nunca leva [mestre] nem **Segredo:**.
import { FAIXAS } from './ilhas-do-mapa.mjs';
import { RACA_PADRAO } from './racas-regras.mjs';

const RANKS_VALIDOS = new Set(['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS']);
const REGIOES = Object.keys(FAIXAS);

function doCab(cab, chave) {
  const m = String(cab || '').match(new RegExp(`(?:^|· |\`)${chave}: ([^·\`]+)`));
  return m ? m[1].trim() : '';
}

function linha(texto, rotulo) {
  const m = String(texto || '').match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

export function normalizarRegiao(bruto) {
  const s = String(bruto || '').trim();
  if (!s) return { regiao: 'Mar do Leste', neutra: true, original: '' };
  if (/^Portal do Inferno/i.test(s)) return { regiao: 'Portal do Inferno', neutra: false, original: s };
  if (/^Cratera da Areia Roxa$/i.test(s) || /^O Vazio$/i.test(s)) return { regiao: 'Novo Mundo', neutra: false, original: s, mapeada: s };
  const direta = REGIOES.find(r => s.startsWith(r));
  if (direta) return { regiao: direta, neutra: false, original: s };
  return { regiao: 'Mar do Leste', neutra: true, original: s };
}

function limparIlha(bruto) {
  const s = String(bruto || '').trim();
  if (!s) return '';
  return s.replace(/\s*\([^)]+\)\s*$/, '').trim();
}

function limparVoz(bruto) {
  const s = String(bruto || '').trim();
  if (!s) return '';
  return s.length > 140 ? s.slice(0, 137).trimEnd() + '...' : s;
}

/**
 * Monta CODEX_NPCS a partir das entradas de texto em personagens/*.md (exceto falas-de-npcs.md e notas).
 * @param {{ textos: Array<object> }} d resultado de lerCodex()
 * @returns {{ pessoas: Array<object>, problemas: string[], relatorio: object }}
 */
export function montarPessoas(d) {
  const pessoas = [];
  const problemas = [];
  const excluidas = [];
  const neutros = { mar: 0, ilha: 0, raca: 0, faccao: 0, papel: 0, sistema: 0, marMapeado: 0 };
  const porCultura = {};
  const vistos = new Set();

  for (const t of d.textos) {
    if (!t.arq.startsWith('personagens/')) continue;
    if (t.nota) { excluidas.push({ id: t.id, arq: t.arq, motivo: 'nota de abertura do arquivo' }); continue; }
    if (t.arq === 'personagens/falas-de-npcs.md') { excluidas.push({ id: t.id, arq: t.arq, motivo: 'guia de falas de NPCs (não é ficha de personagem)' }); continue; }
    if (vistos.has(t.id)) { problemas.push(`CODEX_NPCS: id repetido ${t.id}`); continue; }
    vistos.add(t.id);

    const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários (One Piece)';
    const marBruto = t.mar || doCab(t.cab, 'mar') || doCab(t.cab, 'região');
    const reg = normalizarRegiao(marBruto);
    if (reg.neutra) neutros.mar += 1;
    if (reg.mapeada) neutros.marMapeado += 1;

    const rankBruto = (t.rank || doCab(t.cab, 'rank') || 'civil').trim();
    const ehCivil = /^civil$/i.test(rankBruto) || !RANKS_VALIDOS.has(rankBruto.toUpperCase());
    const rank = ehCivil ? null : rankBruto.toUpperCase();
    const kind = ehCivil ? 'civil' : 'combatente';

    const profIlha = linha(t.texto, 'Profissão e ilha');
    let ilha = linha(t.texto, 'Ilha') || doCab(t.cab, 'ilha');
    let papel = linha(t.texto, 'Papel') || doCab(t.cab, 'papel') || doCab(t.cab, 'profissão');
    if (profIlha) {
      const partes = profIlha.split('·').map(x => x.trim());
      if (!papel && partes[0]) papel = partes[0];
      if (!ilha && partes[1]) ilha = partes[1];
    }
    ilha = limparIlha(ilha);
    if (!ilha) neutros.ilha += 1;
    if (!papel) { papel = ehCivil ? 'Morador' : 'Combatente'; neutros.papel += 1; }

    const racaBruta = doCab(t.cab, 'raça');
    const race = racaBruta || RACA_PADRAO;
    if (!racaBruta) neutros.raca += 1;

    const facBruta = linha(t.texto, 'Facção');
    const faction = facBruta || 'Independente';
    if (!facBruta) neutros.faccao += 1;

    const sysBruto = doCab(t.cab, 'sistema') || linha(t.texto, 'Via e sistema') || linha(t.texto, 'Escola e sistema') || linha(t.texto, 'Classe e poder');
    const system = sysBruto || '';
    if (!system) neutros.sistema += 1;

    const voz = limparVoz(linha(t.texto, 'Voz'));
    const original = Boolean(doCab(t.cab, 'original')) || /-ORG-|-ORI-/.test(t.id);

    porCultura[cultura] = (porCultura[cultura] || 0) + 1;
    pessoas.push({
      id: t.id,
      name: t.nome,
      culture: cultura,
      sea: reg.regiao,
      island: ilha,
      rank,
      kind,
      race,
      faction,
      role: papel,
      system,
      voice: voz,
      original
    });
  }

  return {
    pessoas,
    problemas,
    relatorio: {
      convertidas: pessoas.length,
      excluidas: excluidas.length,
      motivosExclusao: excluidas,
      neutros,
      porCultura
    }
  };
}
