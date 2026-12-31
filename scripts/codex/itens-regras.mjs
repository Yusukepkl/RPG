// Itens do códex que hoje só existem como texto (docs/lore/codex/itens/culturas/*.md e itens/runeterra-catalogo.md)
// -> dados do motor (CODEX_ITENS).
// Cada item ganha cultura, mar, raridade, tipo, slot, sistema, preço dentro da faixa do rank e tags de regras especiais,
// para entrar em lojas, saques e recompensas no ritmo lento, sem nenhum item feito sob medida para o capitão.
// Não inventa lore: se faltar campo, usa valor neutro e conta no relatório. Nunca leva [mestre] nem **Segredo:**.
import { normalizarRegiao } from './pessoas-regras.mjs';

const RANKS_VALIDOS = new Set(['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS']);

const PRICE_BAND = {
  E: [2e3, 8e3], D: [8e3, 25e3], C: [25e3, 60e3], B: [60e3, 150e3],
  A: [150e3, 500e3], S: [500e3, 2e6], SS: [2e6, 10e6], SSS: [10e6, 50e6]
};
const RARITY_BY_RANK = {
  E: 'comum', D: 'comum', C: 'incomum', B: 'incomum', A: 'raro', S: 'muito_raro', SS: 'lendario', SSS: 'lendario'
};
const POWER_BY_RANK = { E: 2, D: 3, C: 5, B: 7, A: 10, S: 14, SS: 19, SSS: 25 };
const ARMOR_BY_RANK = { E: 6, D: 12, C: 20, B: 30, A: 42, S: 58, SS: 78, SSS: 100 };
const STEPS_BY_RANK = { E: 1, D: 1, C: 2, B: 2, A: 3, S: 3, SS: 4, SSS: 5 };
const DUR_BY_RANK = { E: 40, D: 50, C: 60, B: 70, A: 80, S: 90, SS: 100, SSS: 120 };
const STAGE_BY_RANK = { E: 1, D: 1, C: 2, B: 3, A: 3, S: 4, SS: 5, SSS: 5 };
const HP_BY_RANK = { E: 15, D: 25, C: 35, B: 50, A: 70, S: 90, SS: 120, SSS: 160 };
const ENERGY_BY_RANK = { E: 10, D: 15, C: 22, B: 30, A: 40, S: 50, SS: 65, SSS: 80 };

const SISTEMAS_VALIDOS = new Set([
  'haki', 'chakra', 'energia_amaldicoada', 'mana', 'reiatsu', 'nen',
  'respiracao', 'ki', 'ferro_negro', 'alquimia', 'fator_mutante', 'arsenal_vigilante'
]);

const MAR_POR_CULTURA = {
  'Corsários (One Piece)': 'Mar do Leste',
  'Clãs de Selos (Naruto)': 'Mar do Norte',
  'Conventos de Barreiras (Jujutsu)': 'Mar do Oeste',
  'Reinos de Grimórios (Black Clover)': 'Mar do Sul',
  'Dojôs da Lâmina Espiritual (Bleach)': 'Grande Linha',
  'Guildas de Caçadores (Hunter x Hunter)': 'Mar do Oeste',
  'Serras da Respiração (Demon Slayer)': 'Mar do Sul',
  'Ilhas-Templo de Ki (Dragon Ball)': 'Mar do Leste',
  'Fortalezas do Ferro Negro (Berserk)': 'Mar do Norte',
  'Oficinas da Troca (Fullmetal Alchemist)': 'Mar do Sul',
  'Atóis dos Despertos (X-Men / Marvel)': 'Mar do Norte',
  'Portos de Detetives (DC / Vertigo)': 'Mar do Oeste',
  'Runeterra (League of Legends)': 'Mar do Oeste'
};

function hash32(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function doCab(cab, chave) {
  const m = String(cab || '').match(new RegExp(`(?:^|· |\`)${chave}: ([^·\`]+)`));
  return m ? m[1].trim() : '';
}

function linha(texto, rotulo) {
  const m = String(texto || '').match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

function curto(txt, max = 160) {
  const s = String(txt || '').trim();
  if (!s) return '';
  return s.length > max ? s.slice(0, max - 3).trimEnd() + '...' : s;
}

function inferirMarDeOrigem(origem, texto) {
  const s = `${origem || ''} ${texto || ''}`;
  const mParen = s.match(/\((Mar do Leste|Mar do Oeste|Mar do Norte|Mar do Sul|Grande Linha|Novo Mundo|Ilhas do Céu|Ilha dos Homens-Peixe|Portal do Inferno|Inferno)\)/i);
  if (mParen) return normalizarRegiao(mParen[1]);
  const mDireto = s.match(/\b(Mar do Leste|Mar do Oeste|Mar do Norte|Mar do Sul|Grande Linha|Novo Mundo|Ilhas do Céu|Ilha dos Homens-Peixe|Portal do Inferno)\b/i);
  if (mDireto) return normalizarRegiao(mDireto[1]);
  if (/Freljord/i.test(s)) return { regiao: 'Mar do Norte', neutra: false, original: 'Freljord' };
  if (/Demacia|Piltover|Zaun/i.test(s)) return { regiao: 'Mar do Oeste', neutra: false, original: 'Runeterra Oeste' };
  if (/Águas de Sentina|Sentina/i.test(s)) return { regiao: 'Mar do Leste', neutra: false, original: 'Sentina' };
  if (/Ixtal/i.test(s)) return { regiao: 'Mar do Sul', neutra: false, original: 'Ixtal' };
  if (/Ionia|Noxus|Shurima|Bandópolis|Ilhas das Sombras|Helia/i.test(s)) return { regiao: 'Grande Linha', neutra: false, original: 'Runeterra Grande Linha' };
  if (/Targon/i.test(s)) return { regiao: 'Ilhas do Céu', neutra: false, original: 'Targon' };
  if (/Vazio|Cratera da Areia Roxa|Icathia/i.test(s)) return { regiao: 'Novo Mundo', neutra: false, original: 'Vazio' };
  return null;
}

function normalizarSlot(tipoBruto, texto) {
  const s = `${tipoBruto || ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/consumivel|remedio|frasco|pilula|pocao|unguento|elixir|racao/.test(s)) return 'consumivel';
  if (/peca_navio|peca de navio|navio|casco|vela|leme/.test(s)) return 'peca_navio';
  if (/defesa|armadura|escudo|vestimenta|couraca|capa|manto|elmo|bota|caneleira|armadura/.test(s)) return 'defesa';
  if (/arma|ataque|espada|lamina|machado|lanca|arco|rifle|pistola|garrucha|adaga|sabre|darkin|porrete|kunai/.test(s)) return 'arma';
  if (/ferramenta|instrumento|oficio|equipamento|reliquia|artefato|acessorio|amuleto|anel|talism|comum/.test(s)) return 'acessorio';
  const t = String(texto || '').toLowerCase();
  if (/beber|engolir|aplicar na ferida|dose/.test(t)) return 'consumivel';
  if (/corte|golpe|lâmina|disparo|projétil/.test(t)) return 'arma';
  if (/protege|aparar|couraça|escudo|defesa/.test(t)) return 'defesa';
  return 'acessorio';
}

function eixoPorSlot(slot, tipoBruto, system) {
  if (slot === 'arma') return system === 'arsenal_vigilante' || system === 'chakra' ? 'HT' : 'PD';
  if (slot === 'defesa') return 'RV';
  if (slot === 'peca_navio') return 'IP';
  const s = String(tipoBruto || '').toLowerCase();
  if (/precis|foco|leitura|lente|bússola|mapa/.test(s)) return 'HT';
  if (/mana|arcano|espírito|aura|ki|chakra/.test(s)) return 'EI';
  if (/fama|símbolo|insígnia|relíquia/.test(s)) return 'IP';
  return 'HT';
}

function detectarRegrasEspeciais(id, nome, cab, texto) {
  const full = `${id} ${nome} ${cab} ${texto}`.toLowerCase();
  const out = [];
  if (/petricit|pedra branca/.test(full)) out.push('petricita');
  if (/gelo[- ]verdadeiro|gelo_verdadeiro|miolo de geada dura/.test(full)) out.push('gelo_verdadeiro');
  if (/darkin/.test(full)) out.push('darkin');
  if (/\bvazio\b|-vazio\b|cajado-do-vazio|fenda roxa|icathia/.test(full) && !/estômago vazio|bolso vazio|casco vazio|cabo.*vazio/.test(full)) out.push('vazio');
  if (/n[ée]voa negra|ilhas das sombras/.test(full)) out.push('nevoa_negra');
  if (/hextec|brackern/.test(full)) out.push('hextec');
  if (/quimtec/.test(full)) out.push('quimtec');
  if (/kairouseki|pedra do mar/.test(full)) out.push('kairouseki');
  if (/forja solar|nichirin|aço solar/.test(full)) out.push('forja_solar');
  return [...new Set(out)];
}

function calcularPreco(id, rank) {
  const band = PRICE_BAND[rank] || PRICE_BAND.E;
  const span = band[1] - band[0];
  const frac = (hash32('codex-item-price|' + id) % 1000) / 1000;
  return Math.round((band[0] + span * (0.15 + frac * 0.7)) / 10) * 10;
}

function metodoObtencao(rank, slot, tipoBruto, specialRules) {
  const isRelic = /reliquia|relíquia|darkin/i.test(String(tipoBruto || '')) || specialRules.includes('darkin');
  if (rank === 'SS' || rank === 'SSS' || isRelic) return 'Relíquia de expedição';
  if (rank === 'A' || rank === 'S') return 'Saque ou leilão';
  return 'À venda por mercador';
}

/**
 * Monta CODEX_ITENS a partir de docs/lore/codex/itens/culturas/*.md e itens/runeterra-catalogo.md.
 * @param {{ textos: Array<object> }} d resultado de lerCodex()
 * @returns {{ itens: Array<object>, problemas: string[], relatorio: object }}
 */
export function montarItens(d) {
  const itens = [];
  const problemas = [];
  const excluidas = [];
  const neutros = { mar: 0, ilha: 0, sistema: 0, tipo: 0, rank: 0 };
  const porCultura = {};
  const porRaridade = {};
  const vistos = new Set();

  for (const t of d.textos) {
    if (!t.arq.startsWith('itens/')) continue;
    if (t.nota || t.nome === 'Resumo') {
      excluidas.push({ id: t.id, arq: t.arq, motivo: t.nota ? 'nota de abertura do arquivo' : 'bloco de resumo do arquivo' });
      continue;
    }
    if (vistos.has(t.id)) {
      problemas.push(`CODEX_ITENS: id repetido ${t.id}`);
      continue;
    }
    vistos.add(t.id);

    const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários (One Piece)';
    const ficha = linha(t.texto, 'Ficha');
    let tipoBruto = doCab(t.cab, 'tipo') || linha(t.texto, 'Tipo');
    let rankBruto = doCab(t.cab, 'rank') || t.rank || '';
    let ilha = linha(t.texto, 'Origem') || doCab(t.cab, 'ilha');
    let marBruto = t.mar || doCab(t.cab, 'mar') || doCab(t.cab, 'região');

    if (ficha) {
      const partes = ficha.split('·').map(x => x.trim());
      if (!tipoBruto && partes[0]) tipoBruto = partes[0];
      if (!rankBruto) {
        const rm = ficha.match(/\bRank\s+(SSS|SS|[EDCBA]|S)\b/i);
        if (rm) rankBruto = rm[1].toUpperCase();
      }
      if (!ilha && partes[2]) ilha = partes[2].replace(/\s*\([^)]+\)\s*$/, '').trim();
      if (!marBruto && partes[2]) {
        const mm = partes[2].match(/\(([^)]+)\)/);
        if (mm) marBruto = mm[1].trim();
      }
    }

    const tier = RANKS_VALIDOS.has(String(rankBruto).toUpperCase()) ? String(rankBruto).toUpperCase() : 'D';
    if (!RANKS_VALIDOS.has(String(rankBruto).toUpperCase())) neutros.rank += 1;

    if (!tipoBruto) { tipoBruto = 'equipamento'; neutros.tipo += 1; }

    let reg = marBruto ? normalizarRegiao(marBruto) : null;
    if (!reg || reg.neutra) {
      const inf = inferirMarDeOrigem(ilha, t.texto);
      if (inf && !inf.neutra) reg = inf;
    }
    if (!reg || reg.neutra) {
      reg = { regiao: MAR_POR_CULTURA[cultura] || 'Mar do Leste', neutra: true };
      neutros.mar += 1;
    }

    ilha = String(ilha || '').replace(/\s*\([^)]+\)\s*$/, '').trim();
    if (!ilha) neutros.ilha += 1;

    const sysBruto = (doCab(t.cab, 'sistema') || linha(t.texto, 'Sistema') || '').toLowerCase();
    const system = SISTEMAS_VALIDOS.has(sysBruto) ? sysBruto : null;
    if (!system) neutros.sistema += 1;

    const slot = normalizarSlot(tipoBruto, t.texto);
    const axis = eixoPorSlot(slot, tipoBruto, system);
    const rarity = RARITY_BY_RANK[tier] || 'comum';
    const price = calcularPreco(t.id, tier);
    const specialRules = detectarRegrasEspeciais(t.id, t.nome, t.cab, t.texto);
    const method = metodoObtencao(tier, slot, tipoBruto, specialRules);

    const eff = curto(linha(t.texto, 'Efeito') || linha(t.texto, 'Uso') || linha(t.texto, 'Uso/Custo/Limite/Contra') || linha(t.texto, 'História'));
    const lim = curto(linha(t.texto, 'Custo e limite'));
    const ctr = curto(linha(t.texto, 'Contramedida'));

    const isEnergy = slot === 'consumivel' && /energia|mana|chakra|aura|ki|fôlego|reserva/i.test(eff + ' ' + t.nome);
    const entry = {
      id: t.id,
      codexItem: true,
      name: t.nome,
      culture: cultura,
      sea: reg.regiao,
      island: ilha,
      tier,
      rarity,
      type: tipoBruto,
      kind: tipoBruto,
      slot: slot === 'peca_navio' ? 'acessorio' : slot,
      shipPart: slot === 'peca_navio',
      system,
      axis,
      price,
      method,
      curated: tier === 'SS' || tier === 'SSS' || specialRules.includes('darkin'),
      power: slot === 'arma' ? POWER_BY_RANK[tier] : 0,
      armor: slot === 'defesa' ? ARMOR_BY_RANK[tier] : 0,
      steps: (slot === 'acessorio' || slot === 'peca_navio') ? STEPS_BY_RANK[tier] : 0,
      maxDurability: slot === 'consumivel' ? 1 : DUR_BY_RANK[tier],
      minStage: STAGE_BY_RANK[tier],
      ...(slot === 'consumivel' ? { restores: isEnergy ? 'energy' : 'hp', amount: isEnergy ? ENERGY_BY_RANK[tier] : HP_BY_RANK[tier] } : {}),
      ...(specialRules.length ? { specialRules } : {}),
      effect: eff,
      limit: lim,
      counter: ctr
    };

    porCultura[cultura] = (porCultura[cultura] || 0) + 1;
    porRaridade[rarity] = (porRaridade[rarity] || 0) + 1;
    itens.push(entry);
  }

  return {
    itens,
    problemas,
    relatorio: {
      convertidas: itens.length,
      excluidas: excluidas.length,
      motivosExclusao: excluidas,
      neutros,
      porCultura,
      porRaridade
    }
  };
}
