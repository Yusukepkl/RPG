#!/usr/bin/env node
// Migração única para o códex único (docs/lore/codex).
// Lê os catálogos que hoje vivem no código do jogo (public/js) e a lore nova
// de docs/lore/textos, e escreve as entradas mescladas em docs/lore/codex/.
// Uso (na raiz do repositório): node scripts/codex/extrair-do-jogo.mjs
// Não apaga nada: os arquivos de docs/lore que são só movidos ficam a cargo do git mv.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { bootGameInIsolatedVm } from '../update-engine.mjs';
import { culturaSlug, slug, marSlug, CULTURAS } from './comum.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'docs', 'lore', 'codex');
const TEXTOS = path.join(ROOT, 'docs', 'lore', 'textos');

if (fs.existsSync(path.join(OUT, 'ilhas')) && !process.argv.includes('--forcar')) {
  console.error('O códex único já existe em docs/lore/codex. Rodar de novo apaga o que foi escrito lá depois da migração.');
  console.error('Se é isso mesmo, rode com --forcar.');
  process.exit(1);
}

const sb = bootGameInIsolatedVm(fs.readFileSync(path.join(ROOT, 'public', 'game.html'), 'utf8')).sandbox;
const g = (expr) => JSON.parse(vm.runInContext('JSON.stringify(' + expr + ')', sb));

// ---------------------------------------------------------------- render
const DATA_KEYS = {
  culture: 'cultura', sea: 'mar', tier: 'tier', rank: 'rank', grade: 'grau', baseRank: 'rank', danger: 'perigo',
  type: 'tipo', category: 'categoria', kind: 'tipo', system: 'sistema', origin: 'origem', universe: 'obra',
  status: 'situação', rarity: 'raridade', price: 'preço', bmPrice: 'preço', bounty: 'recompensa', power: 'poder',
  members: 'membros', slot: 'slot', axis: 'eixo', nature: 'natureza', stage: 'estágio', sub: 'ramo', family: 'família',
  biome: 'bioma', region: 'região', regionBase: 'região', gender: 'gênero', crewClass: 'classe', profession: 'profissão',
  islandType: 'tipo de ilha', stance: 'postura', specialZone: 'zona', tradition: 'tradição', owner: 'dono', user: 'usuário',
  captain: 'capitão', founded: 'fundação', eraRef: 'era', originEra: 'era', progress: 'progresso', sureHit: 'acerto garantido',
  resource: 'recurso', mainAxis: 'eixo principal', tag: 'marca', age: 'idade', affiliation: 'filiação', span: 'período',
  tone: 'tom', method: 'obtenção', systemRef: 'sistema', locId: 'local', place: 'lugar', classId: 'classe', subclass: 'subclasse',
  akumaType: 'akuma', affinityId: 'afinidade', entity: 'entidade', body: 'corpo', locRef: 'local', clock: 'relógio',
  maxClock: 'relógio máximo', meta: 'meta', label: 'nome do sistema', from: 'de', to: 'para', travelTime: 'tempo',
  difficulty: 'dificuldade', n: 'ordem', order: 'ordem', fullName: 'nome completo', leaked: 'vazado', requiresPermission: 'pede permissão'
};
const LABELS = {
  background: 'História', desc: 'Descrição', description: 'Descrição', descricao: 'Descrição', note: 'Nota', summary: 'Resumo',
  properties: 'Propriedades', authority: 'Autoridade', economy: 'Economia', currentConflict: 'Conflito atual', rumorHook: 'Boato',
  rumorSummary: 'Boato', confirmedLore: 'Lore confirmada', ecology: 'Ecologia', warningSigns: 'Sinais de alerta', burdenCost: 'Custo',
  cost: 'Custo', limit: 'Limite', weakness: 'Fraqueza', personality: 'Personalidade', ambition: 'Ambição', locationHint: 'Onde está',
  role: 'Papel', bodyNote: 'Corpo', outcome: 'Resultado', publicDoctrine: 'Doutrina pública', symbol: 'Símbolo',
  publicSummary: 'Resumo público', effect: 'Efeito', limitation: 'Limitação', evolution: 'Evolução', path: 'Caminho', track: 'Trilha',
  question: 'Pergunta', publicKnowledge: 'O que o público sabe', links: 'Ligações', causes: 'Causas', consequences: 'Consequências',
  participants: 'Envolvidos', whenWhere: 'Quando e onde', ideology: 'Ideologia', leader: 'Líder', territories: 'Territórios',
  econPower: 'Poder econômico', milPower: 'Poder militar', officialMyth: 'Mito oficial', publicHint: 'Pista pública',
  doctrine: 'Doutrina', conflict: 'Conflito', def: 'Definição', details: 'Detalhes', flow: 'Fluxo', cargo: 'Carga',
  tags: 'Marcas', aliases: 'Outros nomes', techniques: 'Técnicas', stages: 'Estágios', item: 'Item', climate: 'Clima',
  population: 'População', risks: 'Riscos', linkedLore: 'Lore ligada', historicalNote: 'Nota histórica'
};
const GM_KEYS = new Set(['authorTruth', 'hiddenTension', 'secretNote', 'secretHook', 'trueVersion', 'secret']);
const SKIP = new Set(['id', 'code', 'name', 'title', 'term', 'fields', 'axes', 'isMeme', 'curated']);

const clean = (v) => String(v).replace(/\s+/g, ' ').trim();
function shortVal(v) { return typeof v === 'number' || (typeof v === 'string' && v.length <= 48 && !/[.;:]\s/.test(v)); }

function render(obj, opts = {}) {
  const data = {};
  const body = [];
  const gm = [];
  const tagsTrue = [];
  const gmKeys = opts.gmKeys || GM_KEYS;
  for (const [k, v] of Object.entries(obj)) {
    if (SKIP.has(k) || v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (typeof v === 'boolean') { if (v) tagsTrue.push(k); continue; }
    if (typeof v === 'number' && v === 0 && !DATA_KEYS[k]) continue;
    const target = gmKeys.has(k) ? gm : body;
    if (DATA_KEYS[k] && shortVal(v) && !gmKeys.has(k)) { data[DATA_KEYS[k]] = clean(v); continue; }
    const label = LABELS[k] || DATA_KEYS[k] || k;
    if (Array.isArray(v)) {
      if (v.every(x => typeof x !== 'object')) { target.push(`**${label}:** ${clean(v.join('; '))}`); continue; }
      target.push(`**${label}:**`);
      for (const x of v) {
        if (!x || typeof x !== 'object') continue;
        const nm = x.name || x.title || x.label || x.id || '';
        const rest = Object.entries(x).filter(([kk, vv]) => !['name', 'title', 'label'].includes(kk) && vv !== null && vv !== '' && typeof vv !== 'object')
          .map(([kk, vv]) => `${LABELS[kk] || DATA_KEYS[kk] || kk}: ${clean(vv)}`).join(' · ');
        target.push(`- ${nm}${rest ? ' — ' + rest : ''}`);
      }
      continue;
    }
    if (typeof v === 'object') {
      target.push(`**${label}:** ${Object.entries(v).map(([kk, vv]) => `${kk}: ${typeof vv === 'object' ? JSON.stringify(vv) : clean(vv)}`).join('; ')}`);
      continue;
    }
    target.push(`**${label}:** ${clean(v)}`);
  }
  if (obj.axes && typeof obj.axes === 'object') data['eixos'] = Object.entries(obj.axes).map(([a, n]) => a + n).join(' ');
  if (obj.fields && typeof obj.fields === 'object') {
    for (const [k, v] of Object.entries(obj.fields)) {
      if (v === null || v === '') continue;
      const secret = /segredo/i.test(k);
      (secret ? gm : body).push(`**${k}:** ${clean(Array.isArray(v) ? v.join('; ') : v)}`);
    }
  }
  if (tagsTrue.length) data['marcas'] = tagsTrue.join(', ');
  return { data, body, gm };
}

// ---------------------------------------------------------------- store
const files = new Map(); // rel path -> { titulo, intro: [], entries: [] }
const ids = new Set();
function file(rel, titulo, intro) {
  if (!files.has(rel)) files.set(rel, { titulo, intro: intro ? [].concat(intro) : [], entries: [] });
  return files.get(rel);
}
function uniqueId(id) {
  let base = String(id).trim().replace(/\s+/g, '-');
  let out = base; let i = 2;
  while (ids.has(out)) out = `${base}-${i++}`;
  ids.add(out);
  return out;
}
function entry(rel, titulo, id, nome, rendered, extraData = {}) {
  const e = { id: uniqueId(id), nome: clean(nome || id), data: { ...rendered.data, ...extraData }, body: rendered.body.slice(), gm: rendered.gm.slice(), extra: [] };
  file(rel, titulo).entries.push(e);
  return e;
}
const norm = (s) => slug(String(s || '').replace(/\(.*?\)/g, ''));

// ---------------------------------------------------------------- docs parse
function parseBlocks(text) {
  const out = [];
  const parts = text.split(/^## /m);
  const head = parts.shift();
  for (const p of parts) {
    const lines = p.split('\n');
    out.push({ heading: lines[0].trim(), lines: lines.slice(1).join('\n').trim().split('\n') });
  }
  return { head, blocks: out };
}
function readText(rel) { const f = path.join(TEXTOS, rel); return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; }
const used = { vozes: 0, vozesSoltas: 0, pessoas: 0, historiaMescladas: 0, historiaNovas: 0, atlasMescladas: 0, atlasNovas: 0 };

// ---------------------------------------------------------------- personagens
const culturaNome = (s) => (CULTURAS.find(c => c[0] === s) || [s, null, s])[2];
const npcs = g('NPC_BANK');
const dbAll = g('UVP_EXPANSAO_COLOSSAL.db');
const dbPeople = new Map([...dbAll.npcs, ...dbAll.chars].map(p => [p.id, p]));
const byName = new Map();
for (const n of npcs) {
  const cs = culturaSlug(n.culture) || 'sem-cultura';
  const rel = `personagens/${cs}.md`;
  const e = entry(rel, `Personagens: ${culturaNome(cs)}`, n.id, n.name, render(n), { fonte: 'jogo' });
  const extra = dbPeople.get(n.id);
  if (extra) { const r = render(extra); e.body.push(...r.body); e.gm.push(...r.gm); dbPeople.delete(n.id); }
  byName.set(norm(n.name), e);
  for (const a of n.aliases || []) byName.set(norm(a), e);
}
for (const p of dbPeople.values()) {
  const e = entry('personagens/sem-cultura.md', 'Personagens: sem cultura definida', p.id, p.name, render(p), { fonte: 'jogo' });
  byName.set(norm(p.name), e);
}
for (const [cs] of CULTURAS) {
  const voz = parseBlocks(readText(`vozes-personagens/${cs}.md`));
  const f = file(`personagens/${cs}.md`, `Personagens: ${culturaNome(cs)}`);
  for (const b of voz.blocks) {
    if (/^resumo/i.test(b.heading)) { f.intro.push('### Resumo das vozes', ...b.lines); continue; }
    if (/^fontes/i.test(b.heading)) { f.intro.push('### Fontes das vozes', ...b.lines); continue; }
    const hit = byName.get(norm(b.heading));
    if (hit) { hit.extra.push('**Voz (lore nova):**', ...b.lines); used.vozes++; }
    else {
      const e = entry(`personagens/${cs}.md`, null, `voz-${slug(b.heading)}`, b.heading, { data: {}, body: [], gm: [] }, { cultura: culturaNome(cs), fonte: 'lore nova (voz)' });
      e.extra.push(...b.lines); used.vozesSoltas++;
    }
  }
  const pes = parseBlocks(readText(`pessoas-culturas/${cs}.md`));
  for (const b of pes.blocks) {
    if (/^resumo/i.test(b.heading)) { f.intro.push('### Resumo das pessoas comuns', ...b.lines); continue; }
    if (/^fontes/i.test(b.heading)) { f.intro.push('### Fontes das pessoas comuns', ...b.lines); continue; }
    const e = entry(`personagens/${cs}.md`, null, `pessoa-${slug(b.heading)}`, b.heading, { data: {}, body: [], gm: [] }, { cultura: culturaNome(cs), fonte: 'lore nova (pessoa comum)' });
    e.extra.push(...b.lines); used.pessoas++;
  }
}
for (const a of dbAll.antagonists || []) {
  entry('personagens/antagonistas.md', 'Antagonistas da base', a.id, String(a.title).replace(/\s*\(.*$/, ''), render(a), { fonte: 'jogo', titulo: a.title.slice(0, 48) });
}

// ---------------------------------------------------------------- ilhas
const islands = g('ALL_ISLANDS.filter(i => !i.ref)'); // as de ATLAS_NOVAS já nascem do códex
const islandByName = new Map();
for (const i of islands) {
  const rel = `ilhas/${marSlug(i.sea)}.md`;
  const e = entry(rel, `Ilhas: ${i.sea && marSlug(i.sea) !== 'outros-mares' ? i.sea : 'outros mares'}`, i.code || `ilha-${i.id}`, i.name, render(i), { fonte: 'jogo' });
  islandByName.set(norm(i.name), e);
}
for (const l of dbAll.locations || []) {
  const hit = islandByName.get(norm(l.name));
  const r = render(l);
  if (hit) { hit.data['local da base'] = l.id; hit.body.push(...r.body); hit.gm.push(...r.gm); }
  else { const e = entry(`ilhas/${marSlug(l.sea)}.md`, null, l.id, l.name, r, { fonte: 'jogo (base)' }); islandByName.set(norm(l.name), e); }
}
dbAll.routes.forEach((r, i) => entry('ilhas/rotas.md', 'Rotas da base', `ROTA-${String(i + 1).padStart(2, '0')}`, `${r.from} → ${r.to}`, render(r), { fonte: 'jogo (base)' }));
// atlas das 100 ilhas
const atlasTxt = fs.readFileSync(path.join(ROOT, 'docs', 'lore', 'atlas-100-ilhas.md'), 'utf8');
{
  const sections = atlasTxt.split(/^## /m);
  const notas = [sections.shift().trim()];
  let mar = '';
  for (const s of sections) {
    const lines = s.split('\n');
    const h = lines[0].trim();
    const m = h.match(/^\d+\.\s*(.+?)(\s*\(|$)/);
    if (!m) { notas.push('## ' + s.trim()); continue; }
    mar = m[1].trim();
    const subs = lines.slice(1).join('\n').split(/^### /m);
    const pre = subs.shift().trim();
    if (pre) notas.push(`## ${h}`, pre);
    for (const sub of subs) {
      const sl = sub.split('\n');
      const nome = sl[0].replace(/^\d+\.\s*/, '').trim();
      const hit = islandByName.get(norm(nome));
      const content = sl.slice(1).join('\n').trim().split('\n');
      if (hit) { hit.extra.push('**Atlas (lore nova):**', ...content); used.atlasMescladas++; }
      else {
        const e = entry(`ilhas/${marSlug(mar)}.md`, null, `atlas-${slug(nome)}`, nome, { data: {}, body: [], gm: [] }, { mar, fonte: 'lore nova (atlas, fora do catálogo do jogo)' });
        e.extra.push('**Atlas (lore nova):**', ...content); islandByName.set(norm(nome), e); used.atlasNovas++;
      }
    }
  }
  file('ilhas/_atlas-notas.md', 'Atlas das 100 ilhas: notas e tabela', notas);
}
for (const fn of fs.existsSync(path.join(TEXTOS, 'historia-ilhas')) ? fs.readdirSync(path.join(TEXTOS, 'historia-ilhas')) : []) {
  const p = parseBlocks(readText('historia-ilhas/' + fn));
  const marTitulo = (p.head.match(/#\s*[^:]+:\s*(.+)/) || [])[1] || fn.replace('.md', '');
  for (const b of p.blocks) {
    if (/^(resumo|fontes)/i.test(b.heading)) { file(`ilhas/${marSlug(marTitulo)}.md`, null).intro.push(`### ${b.heading} da história das ilhas`, ...b.lines); continue; }
    const hit = islandByName.get(norm(b.heading));
    if (hit) { hit.extra.push('**História (lore nova):**', ...b.lines); used.historiaMescladas++; }
    else {
      const e = entry(`ilhas/${marSlug(marTitulo)}.md`, null, `historia-${slug(b.heading)}`, b.heading, { data: {}, body: [], gm: [] }, { mar: marTitulo.trim(), fonte: 'lore nova (história)' });
      e.extra.push(...b.lines); used.historiaNovas++;
    }
  }
}

// ---------------------------------------------------------------- itens
for (const it of g('ITEMS_CATALOG')) entry(`itens/catalogo-${slug(it.system || 'geral')}.md`, `Itens do catálogo: ${it.system || 'geral'}`, it.id, it.name, render(it), { fonte: 'jogo' });
for (const it of g('ITEM_BASES')) entry('itens/bases.md', 'Itens base de criação', it.id, it.name, render(it), { fonte: 'jogo' });
for (const it of dbAll.items) entry('itens/base-canonica.md', 'Itens da base canônica', it.id, it.name, render(it), { fonte: 'jogo (base)' });
const lore = g('({bestiary:UVP_LORE_ATLAS.bestiary,relics:UVP_LORE_ATLAS.relics,legends:UVP_LORE_ATLAS.legends,factions:UVP_LORE_ATLAS.factions,glossaryExt:UVP_LORE_ATLAS.glossaryExt,mysteriesSeed:UVP_LORE_ATLAS.mysteriesSeed,oathsSeed:UVP_LORE_ATLAS.oathsSeed,secretsSeed:UVP_LORE_ATLAS.secretsSeed,eras:UVP_LORE_ATLAS.eras})');
for (const r of lore.relics) entry('itens/reliquias.md', 'Relíquias', r.id, r.name, render(r), { fonte: 'jogo' });
dbAll.lostTech.forEach((t, i) => entry('itens/reliquias.md', null, `TEC-PERDIDA-${i + 1}`, t.name, render(t), { fonte: 'jogo (base)' }));

// ---------------------------------------------------------------- poderes
for (const s of g('POWER_SYSTEMS_12')) entry('poderes/sistemas.md', 'Sistemas de poder', `SIS-${s.id}`, s.label || s.id, render(s), { fonte: 'jogo' });
for (const s of dbAll.powerSystems) entry('poderes/sistemas.md', null, s.id, s.name, render(s), { fonte: 'jogo (base)' });
file('poderes/sistemas.md').intro.push('### Eixos de escala', ...dbAll.scalingAxes.map(x => '- ' + x), '### Regras de ouro', ...dbAll.goldenRules.map(x => '- ' + x));
for (const u of g('UNIVERSAL_POWERS_4')) entry('poderes/estagios-universais.md', 'Poderes em estágios (Haki e outros)', u.id, `${u.system}: ${u.sub} — ${u.stage}`, render(u), { fonte: 'jogo' });
for (const f of g('FRUITS_CATALOG')) entry(`poderes/frutas-${slug(f.type || 'outras')}.md`, `Akuma no Mi: ${f.type || 'outras'}`, `fruta-${slug(f.name)}`, f.name, render(f), { fonte: 'jogo' });
for (const j of g('JUTSUS_CATALOG_3000')) entry(`poderes/jutsus-${slug(j.category)}.md`, `Jutsus: ${j.category}`, j.id, j.name, render(j), { fonte: 'jogo' });
for (const j of g('JUJUTSU_CATALOG')) entry('poderes/feiticaria.md', 'Técnicas de feitiçaria (Energia Amaldiçoada)', j.id, j.name, render(j), { fonte: 'jogo' });
for (const p of dbAll.passives) entry('poderes/passivas-e-tecnicas.md', 'Passivas, técnicas e trilhas da base', p.id, p.name, render(p), { fonte: 'jogo (base)' });
for (const t of dbAll.techniques) entry('poderes/passivas-e-tecnicas.md', null, t.id, t.name, render(t), { fonte: 'jogo (base)' });
dbAll.evolutionTrees.forEach((t, i) => entry('poderes/passivas-e-tecnicas.md', null, `TRILHA-${i + 1}`, t.track, render(t), { fonte: 'jogo (base)' }));

// ---------------------------------------------------------------- bestiário, mistérios, facções, mundo
for (const b of lore.bestiary) entry('bestiario/bestiario.md', 'Bestiário', b.id, b.name, render(b), { fonte: 'jogo' });
const MYS_GM = new Set([...GM_KEYS, 'confirmedLore']);
for (const l of lore.legends) entry('mundo/lendas.md', 'Lendas', l.id, l.title, render(l, { gmKeys: MYS_GM }), { fonte: 'jogo' });
for (const m of dbAll.mysteries) entry('misterios/misterios.md', 'Mistérios', m.id, m.question, render(m), { fonte: 'jogo (base)' });
for (const m of lore.mysteriesSeed) entry('misterios/misterios.md', null, m.id, m.title, render(m, { gmKeys: MYS_GM }), { fonte: 'jogo' });
for (const p of dbAll.propaganda) entry('misterios/misterios.md', null, p.id, p.officialMyth.slice(0, 70), render(p), { fonte: 'jogo (base)' });
for (const o of lore.oathsSeed) entry('misterios/juramentos.md', 'Juramentos', o.id, o.title, render(o, { gmKeys: MYS_GM }), { fonte: 'jogo' });
for (const s of lore.secretsSeed) { const r = render(s); entry('misterios/segredos.md', 'Segredos (só do mestre)', s.id, s.title, { data: r.data, body: [], gm: [...r.body, ...r.gm] }, { fonte: 'jogo', visibilidade: 'mestre' }); }
for (const o of dbAll.organizations) entry('faccoes/faccoes.md', 'Facções e organizações', o.id, o.name, render(o), { fonte: 'jogo (base)' });
for (const f of Object.values(lore.factions)) entry('faccoes/faccoes.md', null, `faccao-${slug(f.name)}`, f.name, render(f), { fonte: 'jogo' });
for (const c of g('LIVING_CREWS_600')) entry(`tripulacoes/${marSlug(c.sea)}.md`, `Tripulações vivas: ${c.sea}`, c.code || c.id, c.name, render(c), { fonte: 'jogo' });
for (const ev of dbAll.events) entry('eventos/eventos.md', 'Eventos do mundo', ev.id, ev.title, render(ev), { fonte: 'jogo (base)' });
for (const m of g('STRAW_HAT_MILESTONES')) entry('mundo/marcos-chapeu-de-palha.md', 'Marcos do bando do Chapéu de Palha', `CHAPEU-${String(m.n).padStart(2, '0')}`, m.title, render(m), { fonte: 'jogo' });
for (const e of lore.eras) entry('mundo/eras.md', 'Eras e memória do oceano', e.id, e.title, render(e), { fonte: 'jogo' });
for (const e of dbAll.eras) entry('mundo/eras.md', null, e.id, e.title, render(e), { fonte: 'jogo (base)' });
dbAll.religions.forEach((r, i) => entry('mundo/religioes.md', 'Religiões', `REL-${i + 1}`, r.name, render(r), { fonte: 'jogo (base)' }));
for (const gl of lore.glossaryExt) entry('mundo/glossario.md', 'Glossário', `gl-${slug(gl.term)}`, gl.term, render(gl), { fonte: 'jogo' });
for (const gl of dbAll.glossary) entry('mundo/glossario.md', null, `gl-${slug(gl.term)}`, gl.term, render(gl), { fonte: 'jogo (base)' });
dbAll.causalChains.forEach((c, i) => entry('mundo/cadeias-causais.md', 'Cadeias causais', `CAUSA-${i + 1}`, c.title.replace(/:$/, ''), render(c), { fonte: 'jogo (base)' }));
file('mundo/economia.md', 'Economia de referência', [
  '### Tabela de preços por mar', ...dbAll.economyTable.map(r => `- ${r.item}: Mar do Leste ${r.eastBlue} · Mar do Oeste ${r.westBlue} · Grande Linha ${r.grandLine} · Novo Mundo ${r.novoMundo}`),
  '### Regras', ...dbAll.economyRules.map(x => '- ' + x)
]);
file('mundo/arcos-dramaticos.md', 'Arcos dramáticos', dbAll.dramaArcs.map(x => '- ' + x));

// ---------------------------------------------------------------- escrita
const fmtData = (d) => Object.entries(d).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => `${k}: ${String(v).replace(/`/g, "'")}`).join(' · ');
let total = 0;
for (const [rel, f] of files) {
  const out = [`# ${f.titulo || rel}`, ''];
  if (f.intro.length) out.push(...f.intro, '');
  for (const e of f.entries) {
    total++;
    out.push(`## ${e.id} — ${e.nome}`);
    const d = fmtData(e.data);
    if (d) out.push('`' + d + '`');
    out.push(...e.body);
    out.push(...e.extra);
    for (const l of e.gm) out.push('[mestre] ' + l);
    out.push('');
  }
  const full = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, out.join('\n').replace(/\n{3,}/g, '\n\n'));
}
console.log(JSON.stringify({ arquivos: files.size, entradas: total, mescla: used }, null, 2));
