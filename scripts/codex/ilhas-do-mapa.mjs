// Ilhas do códex que entram no mapa além das 2.213 do atlas de base (ALL_ISLANDS):
// as do Atlas (atlas-*) e as das culturas e de Runeterra (XXX-ILH-*).
// O códex é lido pelo ID e nunca editado aqui. O que o mapa precisa e o texto não diz (código da ilha e
// posição no mar) mora em ilhas-do-mapa.json, uma linha por ID. Linha que entrou não muda: o código vai
// no save de quem já passou pela ilha. "npm run codex" acrescenta a linha das ilhas novas.
import fs from 'node:fs';
import path from 'node:path';
import { culturaSlug, CULTURAS } from './comum.mjs';

export const TABELA = path.join('scripts', 'codex', 'ilhas-do-mapa.json');
const RANKS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
const PERIGO = { E: 1, D: 3, C: 5, B: 6, A: 7, S: 8, SS: 9, SSS: 10 };
/** Faixa de rank de cada região: a mesma de REGION_DIFFICULTY (01); test-map-regions.mjs confere as duas. */
export const FAIXAS = {
  'Mar do Leste': ['E', 'C'], 'Mar do Oeste': ['E', 'B'], 'Mar do Norte': ['D', 'B'], 'Mar do Sul': ['D', 'B'],
  'Grande Linha': ['B', 'S'], 'Ilha dos Homens-Peixe': ['B', 'A'], 'Ilhas do Céu': ['B', 'SS'], 'Novo Mundo': ['A', 'SSS'],
  'Portal do Inferno': ['S', 'SS'], Inferno: ['SS', 'SSS']
};
const PREFIXO = { 'Mar do Leste': 'EB', 'Mar do Oeste': 'WB', 'Mar do Norte': 'NB', 'Mar do Sul': 'SB', 'Grande Linha': 'GL', 'Novo Mundo': 'NM', 'Ilha dos Homens-Peixe': 'HP', Inferno: 'IF' };
const ZONA = { 'Ilhas do Céu': 'Ilha do Céu', 'Ilha dos Homens-Peixe': 'Submarina', 'Portal do Inferno': 'Portal do Inferno', Inferno: 'Inferno' };
const TERRAS_DO_PORTAL = 'Terras do Portal';
const RUNETERRA_LEGACY = 'Runeterra (League of Legends)';
/** As Terras do Portal não são uma das 12 culturas do motor: cada região usa as regras da cultura mais parecida. */
const PARENTE = {
  Ionia: 'ilhas-templo-ki', 'Monte Targon': 'ilhas-templo-ki', Demacia: 'reinos-de-grimorios', Ixtal: 'reinos-de-grimorios', Shurima: 'reinos-de-grimorios',
  Freljord: 'fortalezas-ferro-negro', Noxus: 'fortalezas-ferro-negro', Piltover: 'oficinas-da-troca', Zaun: 'oficinas-da-troca',
  'Ilhas das Sombras': 'dojos-lamina-espiritual', 'O Vazio': 'conventos-de-barreiras', 'Bandópolis': 'atois-dos-despertos',
  'Errantes e Reinos Antigos': 'guildas-de-cacadores', 'Águas de Sentina': 'corsarios'
};
const nomeDaCultura = (s) => (CULTURAS.find(c => c[0] === s) || CULTURAS[0])[2];

/** Número estável de um texto (FNV-1a). */
function semente(txt) {
  let h = 2166136261;
  for (const c of String(txt)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const frases = (txt) => String(txt || '').trim().match(/[^.!?]+[.!?]+["”»]?|[^.!?]+$/g)?.map(s => s.trim()) || [];

// Lugares que também são parada no mar: monumentos e o cerco do Vazio de Runeterra, e as zonas perigosas das culturas.
export function ehIlhaDoMapa(id) { return /^atlas-/.test(id) || /^[A-Z]+-(ILH|ZNP)-/.test(id) || /^RUN-(MON|VZ)-/.test(id); }
/** Lugar cujo "mar" no códex é o nome de uma região por dentro de um mar: vai para o mar onde a lore o põe. */
const MAR_DO_LUGAR = { 'Cratera da Areia Roxa': 'Grande Linha', 'O Vazio': 'Grande Linha' };

/** Lê "**Rótulo:** texto" (culturas) ou "**Rótulo.** texto" (Atlas). */
function linha(texto, rotulo) {
  const m = texto.match(new RegExp('^\\*\\*' + rotulo + '[.:]\\*\\* (.+)$', 'm'));
  return m ? m[1].trim() : '';
}

function regiaoDe(mar) {
  if (/^Portal do Inferno/.test(mar)) return 'Portal do Inferno';
  return Object.keys(FAIXAS).find(r => String(mar).startsWith(r)) || null;
}

function rankDe(faixa, regiao, id, semClampe) {
  const [min, max] = semClampe ? [0, RANKS.length - 1] : FAIXAS[regiao].map(r => RANKS.indexOf(r));
  const partes = String(faixa || '').split(/\s*[–-]\s*/).map(r => RANKS.indexOf(r.trim().toUpperCase())).filter(i => i >= 0);
  const presa = (i) => Math.min(max, Math.max(min, i));
  const lo = presa(partes.length ? Math.min(...partes) : min);
  const hi = presa(partes.length ? Math.max(...partes) : max);
  const picked = RANKS[lo + semente('rank|' + id) % (hi - lo + 1)];
  return { tier: picked, minRank: RANKS[lo], maxRank: RANKS[hi] };
}

function contencaoBaseDe(autoridade, maxRank, ehPortalVazio, id) {
  const semGuarda = /nenhuma autoridade|nenhuma coroa|guarda nenhuma|nenhuma lei/i.test(String(autoridade || ''));
  let base = ehPortalVazio ? (semGuarda ? 22 : 54) : (semGuarda ? 28 : 58);
  if (maxRank === 'SSS') base -= 12;
  else if (maxRank === 'SS') base -= 6;
  const variacao = (semente('contencao|' + id) % 13) - 6;
  return Math.max(10, Math.min(85, base + variacao));
}

function tipoDe(autoridade, regiao, id) {
  if (regiao === 'Inferno' || regiao === 'Portal do Inferno') return ['hostil', 'hostil'];
  if (/Marinha|Armada|Governo Mundial/i.test(autoridade)) return ['marinha', 'vigilante'];
  if (/contraband|pirata|gangue|m[áa]fia|ningu[ée]m|sem lei|cartel/i.test(autoridade)) return ['sem_lei', 'desconfiada'];
  return ['neutra', ['neutra', 'desconfiada', 'neutra'][semente('trato|' + id) % 3]];
}

/** Tira de um texto do códex os campos que uma ilha do mapa precisa. */
function lerIlha(t, tradicoes) {
  const doAtlas = /^atlas-/.test(t.id);
  let mar; let faixa; let culturaTxt; let sub = linha(t.texto, 'Subcultura');
  if (doAtlas) {
    const m = t.texto.match(/^\*\*(.+?)\*\* · faixa (\S+) · tradição: (.+?)\s*$/m);
    if (!m) return { erro: 'falta a linha "**Mar** · faixa X–Y · tradição: ..."' };
    [, mar, faixa, culturaTxt] = m;
  } else {
    const campo = (k) => ((t.cab || '').match(new RegExp(k + ': ([^·`]+)')) || [])[1]?.trim() || '';
    mar = campo('mar'); faixa = campo('tier'); culturaTxt = campo('cultura'); sub = sub || campo('subcultura');
  }
  const regiao = regiaoDe(MAR_DO_LUGAR[mar] || mar);
  if (!regiao) return { erro: 'mar desconhecido: ' + mar };
  const zona = /-ZNP-/.test(t.id);
  const portalVazio = /^RUN-VZ-/.test(t.id);
  const altoRisco = zona || portalVazio;
  const deRuneterra = culturaTxt === TERRAS_DO_PORTAL || culturaTxt === RUNETERRA_LEGACY;
  const cult = deRuneterra ? PARENTE[sub] || PARENTE[(t.cab.match(/subcultura: ([^·`]+)/) || [])[1]?.trim()] : culturaSlug(culturaTxt) || (/converg/i.test(culturaTxt) ? 'conventos-de-barreiras' : '');
  if (!cult) return { erro: 'cultura desconhecida: ' + culturaTxt + ' / ' + sub };
  const culture = nomeDaCultura(cult);
  const rk = rankDe(faixa, regiao, t.id, altoRisco);
  const tier = rk.tier;
  let sea = regiao;
  if (regiao === 'Ilhas do Céu') sea = RANKS.indexOf(tier) >= RANKS.indexOf('S') ? 'Novo Mundo' : 'Grande Linha';
  if (regiao === 'Portal do Inferno') sea = 'Grande Linha';
  const conflito = linha(t.texto, 'Conflito atual') || frases(linha(t.texto, 'Conflito'))[0] || (zona ? frases(linha(t.texto, 'Perigo ambiental'))[0] || '' : '');
  const autoridade = linha(t.texto, 'Autoridade') || frases(linha(t.texto, 'Quem manda'))[0] || '';
  const historia = frases(linha(t.texto, 'História'));
  const aparencia = linha(t.texto, 'Aparência');
  const trad = tradicoes.find(x => x.culture === culture || culturaSlug(x.culture) === cult) || {};
  const fundo = doAtlas ? aparencia : deRuneterra ? [aparencia, historia.slice(0, -1).join(' ')].filter(Boolean).join(' ') : historia.join(' ');
  const boato = doAtlas ? linha(t.texto, 'Boato no porto') : deRuneterra ? historia[historia.length - 1] : zona ? frases(linha(t.texto, 'Criaturas e eventos')).slice(-1)[0] : linha(t.texto, 'Rivalidades');
  const [islandType, stance] = altoRisco ? ['hostil', 'hostil'] : tipoDe(autoridade, regiao, t.id);
  const specialZone = portalVazio ? 'Portal do Vazio' : (ZONA[regiao] || (zona ? 'Zona Perigosa' : 'Superfície'));
  const out = {
    ref: t.id, name: zona && /\(([^)]+)\)\s*$/.test(t.nome) ? t.nome.match(/\(([^)]+)\)\s*$/)[1] : t.nome, sea, culture, danger: PERIGO[tier], tier, region: regiao, specialZone, rumorOnly: false,
    islandType, stance, authority: autoridade, economy: linha(t.texto, 'Economia') || trad.economy || '', currentConflict: conflito, background: fundo, rumorHook: boato || ''
  };
  if (altoRisco) {
    out.zoneKind = portalVazio ? 'portal_vazio' : 'zona_perigosa';
    out.minRank = rk.minRank;
    out.maxRank = rk.maxRank;
    out.originZone = portalVazio ? (mar || 'Cratera da Areia Roxa') : regiao;
    out.containmentBase = contencaoBaseDe(autoridade, rk.maxRank, portalVazio, t.id);
  }
  if (sub && !doAtlas) out.sub = sub;
  if (deRuneterra) out.people = TERRAS_DO_PORTAL;
  const vazio = ['authority', 'economy', 'currentConflict', 'background', 'rumorHook'].find(k => !out[k]);
  return vazio ? { erro: 'sem texto para ' + vazio } : { ilha: out };
}

/**
 * Monta a coleção ATLAS_NOVAS.
 * @param {{textos: object[], colecoes: object}} codex saída de lerCodex()
 * @param {{ilhas: Object<string, {code: string, pos: number}>}} tabela códigos já dados
 * @returns {{ilhas: object[], tabela: object, novas: string[], problemas: string[]}}
 */
export function montarIlhasDoMapa(codex, tabela) {
  const base = codex.colecoes.ALL_ISLANDS || [];
  const linhas = Object.assign({}, (tabela && tabela.ilhas) || {});
  const problemas = []; const novas = []; const ilhas = [];
  const prox = {}; const cota = {};
  base.forEach(i => { const p = i.code.slice(0, 2); prox[p] = Math.max(prox[p] || 0, Number(i.code.slice(3))); cota[p] = prox[p]; });
  Object.values(linhas).forEach(l => { const p = l.code.slice(0, 2); prox[p] = Math.max(prox[p] || 0, Number(l.code.slice(3))); });
  const poder = new Map(base.map(i => [i.culture, i.tradition]));
  const nomes = new Set(base.map(i => i.name.toLowerCase()));
  const fontes = codex.textos.filter(t => ehIlhaDoMapa(t.id));
  const vistos = new Set();
  for (const t of fontes) {
    vistos.add(t.id);
    const r = lerIlha(t, codex.colecoes.ISLAND_TRADITIONS || []);
    if (r.erro) { problemas.push(`${t.id}: ${r.erro}`); continue; }
    const i = r.ilha;
    const p = PREFIXO[i.sea];
    if (!linhas[t.id]) {
      prox[p] = (prox[p] || 0) + 1;
      const h = semente('pos|' + t.id);
      // O arquipélago do portal cerca a GL-013; as outras ilhas se espalham pelo mar inteiro.
      const pos = i.region === 'Portal do Inferno' ? 5 + h % 17 : cota[p] > 1 ? 1 + h % cota[p] : prox[p];
      linhas[t.id] = { code: `${p}-${String(prox[p]).padStart(3, '0')}`, pos };
      novas.push(t.id);
    }
    if (linhas[t.id].code.slice(0, 2) !== p) { problemas.push(`${t.id}: mudou de mar no códex, mas o código ${linhas[t.id].code} já está em saves`); continue; }
    // "Porto Tal (Bairro Tal)": no mapa e na prosa fica só o nome da ilha.
    const curto = i.name.replace(/\s*\([^)]*\)\s*$/, '');
    if (!nomes.has(curto.toLowerCase())) i.name = curto;
    if (nomes.has(i.name.toLowerCase())) problemas.push(`${t.id}: já existe uma ilha chamada ${i.name}`);
    nomes.add(i.name.toLowerCase());
    ilhas.push(Object.assign({ code: linhas[t.id].code, pos: linhas[t.id].pos }, i, { tradition: poder.get(i.culture) || 'haki' }));
  }
  Object.keys(linhas).filter(id => !vistos.has(id)).forEach(id => problemas.push(`${id} (${linhas[id].code}) sumiu do códex, e o código já está em saves: devolva o ID`));
  ilhas.sort((a, b) => a.code.localeCompare(b.code));
  return { ilhas, tabela: { ilhas: linhas }, novas, problemas };
}

export function lerTabela(root) {
  const f = path.join(root, TABELA);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { ilhas: {} };
}
export function gravarTabela(root, tabela) {
  const linhas = Object.entries(tabela.ilhas).sort((a, b) => a[1].code.localeCompare(b[1].code)).map(([id, l]) => `    ${JSON.stringify(id)}: ${JSON.stringify(l)}`);
  fs.writeFileSync(path.join(root, TABELA), `{\n  "ilhas": {\n${linhas.join(',\n')}\n  }\n}\n`);
}
