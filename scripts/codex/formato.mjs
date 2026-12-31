// Formato do códex único: quais coleções do jogo vivem no códex, onde fica cada uma e como
// os textos viram linhas "**Rótulo:** texto". Usado pela migração e pelo gerador.
import { culturaSlug, slug, marSlug, CULTURAS } from './comum.mjs';

/** Texto com pelo menos este tamanho vira linha de prosa (editável); o resto fica no bloco de dados. */
export const PROSA_MIN = 40;

export const LABELS = {
  background: 'História', desc: 'Descrição', description: 'Descrição', note: 'Nota', summary: 'Resumo',
  properties: 'Propriedades', authority: 'Autoridade', economy: 'Economia', currentConflict: 'Conflito atual', rumorHook: 'Boato',
  rumorSummary: 'Rumor', confirmedLore: 'Lore confirmada', ecology: 'Ecologia', warningSigns: 'Sinais de alerta', burdenCost: 'Peso',
  cost: 'Custo', limit: 'Limite', weakness: 'Fraqueza', personality: 'Personalidade', ambition: 'Ambição', locationHint: 'Onde está',
  role: 'Papel', bodyNote: 'Corpo', outcome: 'Resultado', publicDoctrine: 'Doutrina pública', hiddenTension: 'Tensão oculta', symbol: 'Símbolo',
  publicSummary: 'Resumo público', effect: 'Efeito', limitation: 'Limitação', evolution: 'Evolução', path: 'Caminho', track: 'Trilha',
  question: 'Pergunta', publicKnowledge: 'O que o público sabe', authorTruth: 'Verdade do autor', links: 'Ligações', causes: 'Causas',
  consequences: 'Consequências', participants: 'Envolvidos', whenWhere: 'Quando e onde', ideology: 'Ideologia', leader: 'Líder',
  territories: 'Territórios', econPower: 'Poder econômico', milPower: 'Poder militar', officialMyth: 'Mito oficial', publicHint: 'Pista pública',
  doctrine: 'Doutrina', conflict: 'Conflito', def: 'Definição', details: 'Detalhe', flow: 'Fluxo', cargo: 'Carga', title: 'Título',
  status: 'Situação', origin: 'Origem', owner: 'Dono', name: 'Nome', label: 'Nome do sistema', techniques: 'Técnica', stages: 'Estágio',
  secretNote: 'Nota secreta', secretHook: 'Gancho secreto', strawHat: 'Chapéu de Palha', tags: 'Marca', item: 'Item', value: 'Valor',
  rarity: 'Raridade', tag: 'Marca', method: 'Obtenção', fullName: 'Nome completo', affiliation: 'Filiação', age: 'Idade',
  gate3: 'Virada do terceiro estágio', gate4: 'Virada do quarto estágio', gate5: 'Virada do quinto estágio', birthSign: 'Sinal do dom',
  offer: 'Oferta', price: 'Preço', sealed: 'Ao selar',
  _v: 'Texto', meta: 'Meta', fields: 'Campo',
  boato: 'Boato', sinal: 'Sinal', antes: 'Se o anterior mudou', padrao: 'Fim padrão', melhor: 'Fim melhor', pior: 'Fim pior',
  ajudar: 'Ajudar', atrapalhar: 'Atrapalhar', lucrar: 'Lucrar', assistir: 'Assistir', a: 'Escolha A', b: 'Escolha B', c: 'Escolha C'
};
export const GM_KEYS = new Set(['authorTruth', 'hiddenTension', 'secretNote', 'secretHook', 'trueVersion', 'secret']);

/** Rótulo de um texto pelo caminho dele dentro do objeto (ex.: ['fields','Clima'] -> "Clima"). */
export function rotuloDoCaminho(caminho) {
  const partes = [];
  for (let i = 0; i < caminho.length; i++) {
    const k = caminho[i];
    if (typeof k === 'number') { partes.push(String(k + 1)); continue; }
    if (k === 'fields' || k === '_v') { if (i === caminho.length - 1) partes.push(LABELS[k]); continue; }
    if (k === 't' && i === 0 && caminho.length > 1) continue; // textos de marcos e eventos das culturas
    if (i > 0 && caminho[i - 1] === 'fields') { partes.push(k); continue; }
    partes.push(LABELS[k] || k);
  }
  return partes.join(' › ').replace(/ › (\d+)/g, ' $1') || 'Texto';
}

const DATA_KEYS = {
  culture: 'cultura', sea: 'mar', tier: 'tier', rank: 'rank', grade: 'grau', baseRank: 'rank', danger: 'perigo', type: 'tipo',
  category: 'categoria', kind: 'tipo', system: 'sistema', universe: 'obra', price: 'preço', bmPrice: 'preço', bounty: 'recompensa',
  power: 'poder', members: 'membros', slot: 'slot', axis: 'eixo', nature: 'natureza', stage: 'estágio', sub: 'ramo', family: 'família',
  biome: 'bioma', region: 'região', regionBase: 'região', crewClass: 'classe', islandType: 'tipo de ilha', stance: 'postura',
  specialZone: 'zona', tradition: 'tradição', captain: 'capitão', eraRef: 'era', originEra: 'era', systemRef: 'sistema', locId: 'local'
};
/** Linha de dados só para leitura (o jogo usa o bloco de dados, não esta linha). */
export function linhaDeDados(obj, col) {
  const out = [];
  for (const [k, v] of Object.entries(obj)) {
    if (!DATA_KEYS[k] || v === null || v === '' || typeof v === 'object') continue;
    if (typeof v === 'string' && v.length >= PROSA_MIN) continue;
    out.push(`${DATA_KEYS[k]}: ${k === 'culture' && typeof v === 'number' ? CULTURAS[v][2] : v}`);
  }
  out.push(`coleção: ${col.nomeColecao}`);
  return out.join(' · ');
}

const culturaArq = (c) => culturaSlug(c) || 'sem-cultura';
const nomeCultura = (s) => (CULTURAS.find(c => c[0] === s) || [s, null, s])[2];
const fixo = (rel, titulo) => ({ arquivo: () => rel, titulo: () => titulo });
const pad = (n, w = 2) => String(n + 1).padStart(w, '0');
const DB = 'UVP_EXPANSAO_COLOSSAL.db';
const LA = 'UVP_LORE_ATLAS';

/**
 * Coleções do jogo guardadas no códex. nomeColecao é o nome que o jogo usa para remontar a lista
 * (window.UVP_CODEX_DADOS.colecoes[nomeColecao]), na mesma ordem.
 */
export const COLECOES = [
  // ilhas
  { nomeColecao: 'ALL_ISLANDS', expr: 'ALL_ISLANDS.filter(i => !i.ref)', arquivo: i => `ilhas/${marSlug(i.sea)}.md`, titulo: i => `Ilhas: ${marSlug(i.sea) === 'outros-mares' ? 'outros mares' : i.sea}`, id: i => i.code || `ilha-${i.id}`, nome: i => i.name },
  { nomeColecao: 'DB.locations', expr: `${DB}.locations`, arquivo: l => `ilhas/${marSlug(l.sea)}.md`, titulo: l => `Ilhas: ${l.sea}`, id: l => l.id, nome: l => l.name },
  { nomeColecao: 'DB.routes', expr: `${DB}.routes`, ...fixo('ilhas/rotas.md', 'Rotas'), id: (r, i) => `ROTA-${pad(i)}`, nome: r => `${r.from} → ${r.to}` },
  // personagens
  { nomeColecao: 'NPC_BANK', expr: 'NPC_BANK.filter(n => !n.common)', arquivo: n => `personagens/${culturaArq(n.culture)}.md`, titulo: n => `Personagens: ${nomeCultura(culturaArq(n.culture))}`, id: n => n.id, nome: n => n.name },
  { nomeColecao: 'WORLD_FOLK', expr: 'NPC_BANK.filter(n => n.common)', arquivo: n => `personagens/${culturaArq(n.culture)}.md`, titulo: n => `Personagens: ${nomeCultura(culturaArq(n.culture))}`, id: n => n.id.toLowerCase(), nome: n => n.name },
  { nomeColecao: 'DB.npcs', expr: `${DB}.npcs`, ...fixo('personagens/base-canonica.md', 'Personagens da base canônica'), id: n => `base-${n.id}`, nome: n => n.name },
  { nomeColecao: 'DB.chars', expr: `${DB}.chars`, ...fixo('personagens/base-canonica.md', 'Personagens da base canônica'), id: n => `base-${n.id}`, nome: n => n.name },
  { nomeColecao: 'DB.antagonists', expr: `${DB}.antagonists`, ...fixo('personagens/antagonistas.md', 'Antagonistas'), id: a => a.id, nome: a => String(a.title).replace(/\s*\(.*$/, '') },
  // itens
  { nomeColecao: 'ITEMS_CATALOG', expr: 'ensureItemsCatalog()', arquivo: it => `itens/catalogo-${slug(it.system || 'geral')}.md`, titulo: it => `Itens: ${it.system || 'geral'}`, id: it => it.id, nome: it => it.name },
  { nomeColecao: 'ITEM_BASES', expr: 'ITEM_BASES', ...fixo('itens/bases.md', 'Itens base de criação'), id: it => it.id, nome: it => it.name },
  { nomeColecao: 'CURATED_ICONIC_ITEMS', expr: 'CURATED_ICONIC_ITEMS', ...fixo('itens/iconicos.md', 'Itens icônicos'), id: (it, i) => `icone-${slug(it.name)}`, nome: it => it.name },
  { nomeColecao: 'DB.items', expr: `${DB}.items`, ...fixo('itens/base-canonica.md', 'Itens da base canônica'), id: it => it.id, nome: it => it.name },
  { nomeColecao: 'RELIC_CHRONICLES_40', expr: `${LA}.relics`, ...fixo('itens/reliquias.md', 'Relíquias'), id: r => r.id, nome: r => r.name },
  { nomeColecao: 'DB.lostTech', expr: `${DB}.lostTech`, ...fixo('itens/reliquias.md', 'Relíquias'), id: (t, i) => `TEC-PERDIDA-${i + 1}`, nome: t => t.name },
  // poderes
  { nomeColecao: 'POWER_SYSTEMS_12', expr: 'POWER_SYSTEMS_12', ...fixo('poderes/sistemas.md', 'Sistemas de poder'), id: s => `SIS-${s.id}`, nome: s => s.label || s.id },
  { nomeColecao: 'DB.powerSystems', expr: `${DB}.powerSystems`, ...fixo('poderes/sistemas.md', 'Sistemas de poder'), id: s => s.id, nome: s => s.name },
  { nomeColecao: 'DB.scalingAxes', expr: `${DB}.scalingAxes`, ...fixo('poderes/sistemas.md', 'Sistemas de poder'), id: (s, i) => `EIXO-${i + 1}`, nome: (s, i) => `Eixo de escala ${i + 1}` },
  { nomeColecao: 'DB.goldenRules', expr: `${DB}.goldenRules`, ...fixo('poderes/sistemas.md', 'Sistemas de poder'), id: (s, i) => `REGRA-OURO-${i + 1}`, nome: (s, i) => `Regra de ouro ${i + 1}` },
  // poder por cultura (ADR 0012): vias, nomes dos estágios e pactos; as regras ficam em public/js/02
  { nomeColecao: 'POWER_PATHS', expr: 'POWER_PATHS', ...fixo('poderes/vias.md', 'Vias de poder por cultura'), id: p => p.id, nome: p => p.name },
  { nomeColecao: 'POWER_STAGE_LORE', expr: 'POWER_STAGE_LORE', ...fixo('poderes/estagios-por-cultura.md', 'Estágios de poder por cultura'), id: l => `ESTAGIOS-${l.id}`, nome: l => `${l.names[0]} a ${l.names[4]}` },
  { nomeColecao: 'POWER_PACTS', expr: 'POWER_PACTS', ...fixo('poderes/pactos.md', 'Pactos de poder (só do mestre)'), id: p => p.id, nome: p => p.name, mestre: true },
  { nomeColecao: 'UNIVERSAL_POWERS_4', expr: 'UNIVERSAL_POWERS_4', ...fixo('poderes/estagios-universais.md', 'Poderes em estágios (Haki e outros)'), id: u => u.id, nome: u => `${u.system}: ${u.sub} — ${u.stage}` },
  { nomeColecao: 'FRUITS_CATALOG', expr: 'FRUITS_CATALOG', arquivo: f => `poderes/frutas-${slug(f.type || 'outras')}.md`, titulo: f => `Akuma no Mi: ${f.type || 'outras'}`, id: f => `fruta-${slug(f.name)}`, nome: f => f.name },
  { nomeColecao: 'JUTSUS_CATALOG_3000', expr: 'JUTSUS_CATALOG_3000', arquivo: j => `poderes/selos-${slug(j.category)}.md`, titulo: j => `Técnicas de selo: ${j.category}`, id: j => j.id, nome: j => j.name },
  { nomeColecao: 'JUJUTSU_CATALOG', expr: 'JUJUTSU_CATALOG', ...fixo('poderes/feiticaria.md', 'Técnicas de feitiçaria (Energia Amaldiçoada)'), id: j => j.id, nome: j => j.name },
  { nomeColecao: 'DB.passives', expr: `${DB}.passives`, ...fixo('poderes/passivas-e-tecnicas.md', 'Passivas, técnicas e trilhas da base'), id: p => p.id, nome: p => p.name },
  { nomeColecao: 'DB.techniques', expr: `${DB}.techniques`, ...fixo('poderes/passivas-e-tecnicas.md', 'Passivas, técnicas e trilhas da base'), id: t => t.id, nome: t => t.name },
  { nomeColecao: 'DB.evolutionTrees', expr: `${DB}.evolutionTrees`, ...fixo('poderes/passivas-e-tecnicas.md', 'Passivas, técnicas e trilhas da base'), id: (t, i) => `TRILHA-${i + 1}`, nome: t => t.track },
  // bestiário, mistérios, facções, tripulações, eventos
  { nomeColecao: 'BESTIARY_CATALOG_60', expr: `${LA}.bestiary`, ...fixo('bestiario/bestiario.md', 'Bestiário e fauna'), id: b => b.id, nome: b => b.name },
  { nomeColecao: 'DB.mysteries', expr: `${DB}.mysteries`, ...fixo('misterios/misterios.md', 'Mistérios'), id: m => m.id, nome: m => m.question },
  { nomeColecao: 'MYSTERIES_SEED_18', expr: `${LA}.mysteriesSeed`, ...fixo('misterios/misterios.md', 'Mistérios'), id: m => m.id, nome: m => m.title, gmExtra: ['confirmedLore'] },
  { nomeColecao: 'DB.propaganda', expr: `${DB}.propaganda`, ...fixo('misterios/misterios.md', 'Mistérios'), id: p => p.id, nome: p => String(p.officialMyth).slice(0, 70) },
  { nomeColecao: 'OATHS_SEED_12', expr: `${LA}.oathsSeed`, ...fixo('misterios/juramentos.md', 'Juramentos'), id: o => o.id, nome: o => o.title, gmExtra: ['confirmedLore'] },
  { nomeColecao: 'SECRETS_SEED_20', expr: `${LA}.secretsSeed`, ...fixo('misterios/segredos.md', 'Segredos (só do mestre)'), id: s => s.id, nome: s => s.title, mestre: true },
  { nomeColecao: 'DB.organizations', expr: `${DB}.organizations`, ...fixo('faccoes/faccoes.md', 'Facções e organizações'), id: o => o.id, nome: o => o.name },
  { nomeColecao: 'FACTION_CHRONICLES', expr: `${LA}.factions`, ...fixo('faccoes/faccoes.md', 'Facções e organizações'), id: f => `faccao-${slug(f._k)}`, nome: f => f._k },
  { nomeColecao: 'LIVING_CREWS_600', expr: 'LIVING_CREWS_600', arquivo: c => `tripulacoes/${marSlug(c.sea)}.md`, titulo: c => `Tripulações vivas: ${c.sea}`, id: c => c.code || c.id, nome: c => c.name },
  { nomeColecao: 'DB.events', expr: `${DB}.events`, ...fixo('eventos/eventos.md', 'Eventos do mundo'), id: e => e.id, nome: e => e.title },
  { nomeColecao: 'DB.causalChains', expr: `${DB}.causalChains`, ...fixo('eventos/eventos.md', 'Eventos do mundo'), id: (c, i) => `CAUSA-${i + 1}`, nome: c => String(c.title).replace(/:$/, '') },
  { nomeColecao: 'DB.dramaArcs', expr: `${DB}.dramaArcs`, ...fixo('eventos/eventos.md', 'Eventos do mundo'), id: (c, i) => `ARCO-DRAMA-${i + 1}`, nome: (c, i) => `Arco dramático ${i + 1}` },
  // as 12 culturas na história: só do mestre, porque contam o fim antes de acontecer
  { nomeColecao: 'CULTURE_MILESTONES', expr: 'CULTURE_MILESTONES', arquivo: m => `culturas/${CULTURAS[m.culture][0]}/marcos-no-jogo.md`, titulo: m => `Marcos no jogo: ${CULTURAS[m.culture][2]}`, id: m => `MARCO-${m.key}`, nome: m => m.title, mestre: true },
  { nomeColecao: 'CULTURE_EVENTS', expr: 'CULTURE_EVENTS', arquivo: e => `culturas/${CULTURAS[e.culture][0]}/eventos-no-jogo.md`, titulo: e => `Eventos e festas no jogo: ${CULTURAS[e.culture][2]}`, id: e => e.id, nome: e => e.title, mestre: true },
  // mundo
  { nomeColecao: 'STRAW_HAT_MILESTONES', expr: 'STRAW_HAT_MILESTONES', ...fixo('mundo/marcos-chapeu-de-palha.md', 'Marcos do bando do Chapéu de Palha'), id: m => `CHAPEU-${String(m.n).padStart(2, '0')}`, nome: m => m.title },
  { nomeColecao: 'LORE_ERAS_7', expr: `${LA}.eras`, ...fixo('mundo/eras.md', 'Eras e memória do oceano'), id: e => e.id, nome: e => e.title },
  { nomeColecao: 'DB.eras', expr: `${DB}.eras`, ...fixo('mundo/eras.md', 'Eras e memória do oceano'), id: e => e.id, nome: e => e.title },
  { nomeColecao: 'LEGENDS_MYTHS_30', expr: `${LA}.legends`, ...fixo('mundo/lendas.md', 'Lendas'), id: l => l.id, nome: l => l.title, gmExtra: ['confirmedLore'] },
  { nomeColecao: 'DB.religions', expr: `${DB}.religions`, ...fixo('mundo/religioes.md', 'Religiões'), id: (r, i) => `REL-${i + 1}`, nome: r => r.name },
  { nomeColecao: 'GLOSSARY_EXT_60', expr: `${LA}.glossaryExt`, ...fixo('mundo/glossario.md', 'Glossário'), id: gl => `gl-${slug(gl.term || gl[0])}`, nome: gl => gl.term || gl[0] },
  { nomeColecao: 'DB.glossary', expr: `${DB}.glossary`, ...fixo('mundo/glossario.md', 'Glossário'), id: gl => `gl-base-${slug(gl.term)}`, nome: gl => gl.term },
  { nomeColecao: 'DB.economyTable', expr: `${DB}.economyTable`, ...fixo('mundo/economia.md', 'Economia de referência'), id: (r, i) => `ECON-${i + 1}`, nome: r => r.item },
  { nomeColecao: 'DB.economyRules', expr: `${DB}.economyRules`, ...fixo('mundo/economia.md', 'Economia de referência'), id: (r, i) => `REGRA-ECON-${i + 1}`, nome: (r, i) => `Regra de economia ${i + 1}` },
  // Coleções que viviam soltas no código (23/12): facções, oceano, tradições, jornal, aparições raras e supernovas
  { nomeColecao: 'FACTION_SHEETS', expr: 'FACTION_SHEETS', ...fixo('faccoes/fichas.md', 'Fichas das facções (metas, presença e segredos)'), id: f => `ficha-${f.id}`, nome: f => f.nome },
  { nomeColecao: 'WORLD_LORE_GENERAL', expr: '[WORLD_LORE_GENERAL]', ...fixo('mundo/oceano.md', 'O oceano: visão geral'), id: () => 'OCEANO', nome: o => o.title },
  { nomeColecao: 'ISLAND_TRADITIONS', expr: 'ISLAND_TRADITIONS', ...fixo('culturas/tradicoes.md', 'Tradições das ilhas por cultura'), id: t => `TRAD-${slug(t.culture)}`, nome: t => t.culture },
  { nomeColecao: 'JOURNAL_MODELS', expr: '[JOURNAL_MODELS]', ...fixo('mundo/jornal-modelos.md', 'Modelos do jornal e dos cartazes'), id: () => 'JORNAL-MODELOS', nome: () => 'Modelos do jornal e dos cartazes' },
  { nomeColecao: 'RARE_APPEARANCE_SCENES', expr: 'RARE_APPEARANCE_SCENES', ...fixo('eventos/aparicoes-raras.md', 'Aparições raras'), id: a => a._k, nome: a => a._v.label || a._k },
  { nomeColecao: 'SUPERNOVA_CREWS_BASE', expr: 'buildSupernovaCrewsBase()', ...fixo('tripulacoes/supernovas.md', 'Supernovas: os 10 bandos jovens do início'), id: c => c.id, nome: c => c.name },
  { nomeColecao: 'SUPERNOVA_CREW_LORE', expr: 'SUPERNOVA_CREW_LORE', ...fixo('tripulacoes/supernovas.md', 'Supernovas: os 10 bandos jovens do início'), id: c => `${c._k}-ficha`, nome: c => `Ficha de lore de ${c._k}` },
  { nomeColecao: 'DB.meta', expr: `[Object.fromEntries(Object.entries(${DB}).filter(([k, v]) => !Array.isArray(v)))]`, ...fixo('mundo/base-canonica.md', 'Base canônica: dados gerais'), id: () => 'BASE-META', nome: () => 'Dados gerais da base canônica' }
];

// --------------------------------------------------------- objeto -> esqueleto + prosa
export function esqueleto(valor, ctx, caminho = []) {
  if (typeof valor === 'string') {
    if (valor.length >= PROSA_MIN && !valor.includes('\n') && valor === valor.trim() && !valor.startsWith('§')) {
      let rotulo = rotuloDoCaminho(caminho);
      let n = 2;
      while (ctx.usados.has(rotulo)) rotulo = `${rotuloDoCaminho(caminho)} (${n++})`;
      ctx.usados.add(rotulo);
      const top = String(caminho[0] ?? '');
      const mestre = ctx.tudoMestre || GM_KEYS.has(top) || (ctx.gmExtra && ctx.gmExtra.has(top)) || caminho.some(k => /segredo|verdade do autor/i.test(String(k)));
      ctx.prosa.push({ rotulo, texto: valor, mestre });
      return '§' + rotulo;
    }
    return valor;
  }
  if (Array.isArray(valor)) return valor.map((v, i) => esqueleto(v, ctx, caminho.concat(i)));
  if (valor && typeof valor === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(valor)) out[k] = esqueleto(v, ctx, caminho.concat(k));
    return out;
  }
  return valor;
}

/** Linhas de uma entrada do códex: título, dados, prosa por rótulo, lore livre e o comentário de dados. */
export function entradaMd(e) {
  const esc = (s) => JSON.stringify(s).replace(/-->/g, '--\\u003e');
  const out = [`## ${e.id} — ${e.nome}`];
  if (e.dados) out.push('`' + e.dados.replace(/`/g, "'") + '`');
  for (const p of e.prosa) out.push(`${p.mestre ? '[mestre] ' : ''}**${p.rotulo}:** ${p.texto}`);
  out.push(...(e.extra || []));
  out.push(`<!-- dados: ${esc(e.esq)} -->`, '');
  return out;
}
