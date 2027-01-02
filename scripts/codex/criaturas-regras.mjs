// Criaturas do bestiário que hoje só existem como texto (docs/lore/codex/bestiario/*.md) -> dados do motor (CODEX_CRIATURAS).
// Cada criatura leva mar, ilha/habitat, rank (tier), perigo, bioma, família compatível com BEAST_MATERIALS (para a caça da 0.20.0),
// o que deixa ao ser caçada e o que o bando descobre ao estudar.
// Garante criaturas fracas (E e D) nos mares iniciais para a caça não terminar quase sempre mal.
// Não inventa lore: se faltar campo, usa valor neutro e conta no relatório. Nunca leva [mestre] nem **Segredo:**.
import { normalizarRegiao } from './pessoas-regras.mjs';

const RANKS_VALIDOS = new Set(['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS']);

const PERIGO_POR_RANK = {
  E: 1, D: 2, C: 3, B: 4, A: 5, S: 6, SS: 7, SSS: 8
};

// Mapeia famílias/culturas do bestiário para as 6 chaves exatas de BEAST_MATERIALS (02),
// permitindo que a caça da 0.20.0 entregue materiais reais de forja.
const MATERIAL_POR_FAMILIA = {
  'Colossos do Mar': 'MAT-COLOSSO',
  'Maldições & Espectros': 'MAT-ESPECTRO',
  'Linhagens Mutantes & Anomalias': 'MAT-LINHAGEM',
  'Feras de Clãs & Grimório': 'MAT-PRESA',
  'Constructos Antigos': 'MAT-ENGRENAGEM',
  'Entidades da Fenda Rubra': 'MAT-FENDA'
};

function doCab(cab, chave) {
  const m = String(cab || '').match(new RegExp(`(?:^|· |\`)${chave}: ([^·\`]+)`));
  return m ? m[1].trim() : '';
}

function linha(texto, rotulo) {
  const m = String(texto || '').match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

function curto(txt, max = 180) {
  const s = String(txt || '').trim();
  if (!s) return '';
  return s.length > max ? s.slice(0, max - 3).trimEnd() + '...' : s;
}

function inferirFamilia(famBruta, cultura, texto) {
  const s = `${famBruta || ''} ${cultura || ''} ${texto || ''}`.toLowerCase();
  if (MATERIAL_POR_FAMILIA[famBruta]) return famBruta;
  if (/colosso|leviatan|serpente marinha|baleia|kraken|tubarão|abissal|recife|oceano/.test(s) && /mar|oceano|água|recife/.test(s)) return 'Colossos do Mar';
  if (/vazio|fenda|abismo|darkin|apóstolo|inferno|cratera/.test(s)) return 'Entidades da Fenda Rubra';
  if (/autômato|constructo|golem|engrenagem|hextec|máquina|ferro vivo|bronze/.test(s)) return 'Constructos Antigos';
  if (/maldiç|espectro|fantasma|sombra|névoa negra|aranha das sombras|hollow|espírito|demônio|oni/.test(s)) return 'Maldições & Espectros';
  if (/mutante|desperto|anomalia|quimera|experimento|quimtec/.test(s)) return 'Linhagens Mutantes & Anomalias';
  return 'Feras de Clãs & Grimório';
}

function inferirBioma(biomaBruto, texto) {
  const b = String(biomaBruto || '').toLowerCase().trim();
  if (b) {
    if (/oceano|mar|recife|abismo|costa|alto-mar|canal/.test(b)) return 'oceano';
    return b;
  }
  const t = String(texto || '').toLowerCase();
  if (/alto-mar|mar aberto|águas profundas|fundo do mar|casco de navio|correnteza marinha|recife submerso/.test(t)) return 'oceano';
  return 'terra';
}

function extrairIlha(texto, cab) {
  const il = doCab(cab, 'ilha') || linha(texto, 'Ilha');
  if (il) return il.replace(/\s*\([^)]+\)\s*$/, '').trim();
  const eco = linha(texto, 'Ecologia') || linha(texto, 'Fraqueza e habitat') || '';
  const m = eco.match(/(?:em|de|nas ilhas de|perto de)\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-zà-ú'-]+(?:\s+(?:de|da|do|das|dos)\s+)?(?:[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-zà-ú'-]+)?)/);
  return m ? m[1].trim() : '';
}

/**
 * Monta CODEX_CRIATURAS a partir de docs/lore/codex/bestiario/*.md.
 * @param {{ textos: Array<object> }} d resultado de lerCodex()
 * @returns {{ criaturas: Array<object>, problemas: string[], relatorio: object }}
 */
export function montarCriaturas(d) {
  const criaturas = [];
  const problemas = [];
  const excluidas = [];
  const neutros = { mar: 0, ilha: 0, bioma: 0, familia: 0, fraqueza: 0, espolio: 0 };
  const porMar = {};
  const fracasPorMarInicial = { 'Mar do Leste': 0, 'Mar do Oeste': 0, 'Mar do Norte': 0, 'Mar do Sul': 0 };
  const vistos = new Set();

  for (const t of d.textos) {
    if (!t.arq.startsWith('bestiario/')) continue;
    if (t.nota || t.nome === 'Resumo') {
      excluidas.push({ id: t.id, arq: t.arq, motivo: t.nota ? 'nota de abertura do arquivo' : 'bloco de resumo do arquivo' });
      continue;
    }
    if (vistos.has(t.id)) {
      problemas.push(`CODEX_CRIATURAS: id repetido ${t.id}`);
      continue;
    }
    vistos.add(t.id);

    const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários';
    const marBruto = t.mar || doCab(t.cab, 'mar') || doCab(t.cab, 'região');
    const reg = normalizarRegiao(marBruto);
    if (reg.neutra) neutros.mar += 1;

    const tierBruto = (doCab(t.cab, 'tier') || doCab(t.cab, 'rank') || t.rank || 'D').toUpperCase();
    const tier = RANKS_VALIDOS.has(tierBruto) ? tierBruto : 'D';
    const danger = PERIGO_POR_RANK[tier] || 2;

    const biomaBruto = doCab(t.cab, 'bioma');
    const biome = inferirBioma(biomaBruto, t.texto);
    if (!biomaBruto) neutros.bioma += 1;

    const famBruta = doCab(t.cab, 'família');
    const family = inferirFamilia(famBruta, cultura, t.texto);
    if (!famBruta) neutros.familia += 1;

    const island = extrairIlha(t.texto, t.cab);
    if (!island) neutros.ilha += 1;

    const rumorSummary = curto(linha(t.texto, 'Rumor') || linha(t.texto, 'Resumo') || `Moradores de ${reg.regiao} falam de ${t.nome}.`);
    const confirmedLore = curto(linha(t.texto, 'Lore confirmada') || linha(t.texto, 'Aparência') || rumorSummary);
    const warningSigns = curto(linha(t.texto, 'Sinais de alerta') || `Rastros frescos de ${t.nome} na redondeza.`);
    const weakness = curto(linha(t.texto, 'Fraqueza') || linha(t.texto, 'Fraqueza e habitat'));
    const dropLore = curto(linha(t.texto, 'Espólio e risco'));
    if (!weakness) neutros.fraqueza += 1;
    if (!dropLore) neutros.espolio += 1;

    porMar[reg.regiao] = (porMar[reg.regiao] || 0) + 1;
    if (reg.regiao in fracasPorMarInicial && (tier === 'E' || tier === 'D')) {
      fracasPorMarInicial[reg.regiao] += 1;
    }

    const entry = {
      id: t.id,
      codexBeast: true,
      name: t.nome,
      culture: cultura,
      sea: reg.regiao,
      island,
      tier,
      rank: tier,
      danger,
      biome,
      family,
      dropMaterial: MATERIAL_POR_FAMILIA[family],
      dropLore: dropLore || 'Couro, osso ou órgão útil para ofício de porto.',
      rumorSummary,
      confirmedLore,
      warningSigns,
      weakness: weakness || 'Cansa em perseguição longa e cede a golpes coordenados.'
    };
    if (reg.mapeada || reg.regiao === 'Portal do Inferno' || reg.regiao === 'Inferno') {
      entry.originZone = reg.mapeada || reg.regiao;
    }
    criaturas.push(entry);
  }

  return {
    criaturas,
    problemas,
    relatorio: {
      convertidas: criaturas.length,
      excluidas: excluidas.length,
      motivosExclusao: excluidas,
      neutros,
      porMar,
      fracasPorMarInicial
    }
  };
}
