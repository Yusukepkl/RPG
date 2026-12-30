// Facções (docs/lore/codex/faccoes/*.md) e tripulações (docs/lore/codex/tripulacoes/*.md) -> dados do motor
// (CODEX_FACCOES e CODEX_TRIPULACOES). O mundo vivo (UVP_LIVING_WORLD) usa esses dados para mover cada grupo
// de forma autônoma, com líder, membros, mar de atuação, relação com a Marinha e rivais.
// Não inventa lore e nunca inclui **Segredos:** nem linhas [mestre].
import { normalizarRegiao } from './pessoas-regras.mjs';

const RANKS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

function doCab(cab, chave) {
  const m = String(cab || '').match(new RegExp(`(?:^|· |\`)${chave}: ([^·\`]+)`));
  return m ? m[1].trim() : '';
}

function linha(texto, rotulo) {
  const m = String(texto || '').match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

function normTxt(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function rankMaior(a, b) {
  const ia = RANKS.indexOf(String(a || '').toUpperCase());
  const ib = RANKS.indexOf(String(b || '').toUpperCase());
  if (ia < 0 && ib < 0) return 'C';
  return RANKS[Math.max(ia, ib)];
}

function relacaoMarinhaFaccao(nome, ideologia, inimigos) {
  const n = normTxt(nome);
  const ini = normTxt(inimigos);
  const ideo = normTxt(ideologia);
  if (/\bmarinha\b/.test(n) || /\bgoverno mundial\b/.test(n)) return 'aliado';
  if (/\bmarinha\b|\bgoverno mundial\b|\bguarda naval\b|\bfarda\b/.test(ini)) return 'rival';
  if (/pirata|corsari|rebeld|revolucion|contraband|submundo|mercado negro/.test(n + ' ' + ideo)) return 'rival';
  if (/ordem|escolta|guarda|tribunal|conselho|patrulha|vigia/.test(n)) return 'tregua';
  return 'neutro';
}

function relacaoMarinhaTripulacao(nome, historia) {
  const txt = normTxt(nome + ' ' + historia);
  if (/patrulha|escolta|guarda|marinha/.test(txt)) return 'tregua';
  if (/mercante|correio|pesca/.test(txt)) return 'neutro';
  return 'rival';
}

function separarInimigos(bruto) {
  return String(bruto || '')
    .replace(/\.$/, '')
    .split(/,|;|\be\b/i)
    .map(s => s.trim())
    .filter(s => s.length >= 3)
    .slice(0, 6);
}

/**
 * Monta CODEX_FACCOES e CODEX_TRIPULACOES a partir do códex.
 * @param {{ textos: Array<object>, colecoes: Record<string, Array<object>> }} d resultado de lerCodex()
 * @param {Array<object>} pessoas saída de montarPessoas()
 */
export function montarFaccoesETripulacoes(d, pessoas = []) {
  const faccoes = [];
  const tripulacoes = [];
  const problemas = [];
  const excluidasFac = [];
  const excluidasTrp = [];
  const neutrosFac = { lider: 0, territorios: 0, inimigos: 0, tier: 0, marMapeado: 0, membrosVazios: 0 };
  const neutrosTrp = { capitao: 0, navio: 0, tier: 0, marMapeado: 0 };

  // Índice rápido de pessoas por facção normalizada e por nome normalizado.
  const pessoasPorFac = new Map();
  const pessoaPorNome = new Map();
  for (const p of pessoas) {
    const fn = normTxt(p.faction);
    if (fn && fn !== 'independente') {
      if (!pessoasPorFac.has(fn)) pessoasPorFac.set(fn, []);
      pessoasPorFac.get(fn).push(p.id);
    }
    pessoaPorNome.set(normTxt(p.name), p.id);
  }

  const vistosFac = new Set();
  for (const t of d.textos) {
    if (!t.arq.startsWith('faccoes/')) continue;
    if (t.nota) { excluidasFac.push({ id: t.id, arq: t.arq, motivo: 'nota de abertura do arquivo' }); continue; }
    if (t.arq === 'faccoes/faccoes-e-bandos.md') { excluidasFac.push({ id: t.id, arq: t.arq, motivo: 'guia de regras de facções e bandos (não é ficha de facção)' }); continue; }
    if (vistosFac.has(t.id)) { problemas.push(`CODEX_FACCOES: id repetido ${t.id}`); continue; }
    vistosFac.add(t.id);

    const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários (One Piece)';
    const reg = normalizarRegiao(t.mar || doCab(t.cab, 'mar') || doCab(t.cab, 'região'));
    if (reg.mapeada) neutrosFac.marMapeado += 1;

    const tierCab = doCab(t.cab, 'tier').toUpperCase();
    const milCab = doCab(t.cab, 'poder militar').toUpperCase();
    const ecoCab = doCab(t.cab, 'poder econômico').toUpperCase();
    const tier = RANKS.includes(tierCab) ? tierCab : rankMaior(milCab, ecoCab);
    const mil = RANKS.includes(milCab) ? milCab : tier;
    const eco = RANKS.includes(ecoCab) ? ecoCab : tier;
    if (!RANKS.includes(tierCab) && !RANKS.includes(milCab) && !RANKS.includes(ecoCab)) neutrosFac.tier += 1;

    const lider = linha(t.texto, 'Líder') || linha(t.texto, 'Liderança') || 'Conselho local';
    if (!linha(t.texto, 'Líder') && !linha(t.texto, 'Liderança')) neutrosFac.lider += 1;

    const territorios = linha(t.texto, 'Territórios') || linha(t.texto, 'Base') || '';
    if (!territorios) neutrosFac.territorios += 1;

    const ideologia = linha(t.texto, 'Ideologia') || linha(t.texto, 'Objetivo') || '';
    const inimigosRaw = linha(t.texto, 'Inimigos');
    const enemies = separarInimigos(inimigosRaw);
    if (!enemies.length) neutrosFac.inimigos += 1;

    const nomeNorm = normTxt(t.nome);
    const membros = (pessoasPorFac.get(nomeNorm) || []).slice(0, 12);
    if (!membros.length) neutrosFac.membrosVazios += 1;

    faccoes.push({
      id: t.id,
      name: t.nome,
      culture: cultura,
      sea: reg.regiao,
      tier,
      mil,
      eco,
      leader: lider,
      members: membros,
      territories: territorios,
      agenda: ideologia.length > 160 ? ideologia.slice(0, 157).trimEnd() + '...' : ideologia,
      marinhaRel: relacaoMarinhaFaccao(t.nome, ideologia, inimigosRaw),
      enemies,
      rivals: []
    });
  }

  // Liga rivais entre facções do códex e FACTION_SHEETS quando o nome aparece nos inimigos.
  const baseSheets = (d.colecoes && d.colecoes.FACTION_SHEETS) || [];
  const indiceNomes = [
    ...baseSheets.map(s => ({ id: s.id, norm: normTxt(s.nome) })),
    ...faccoes.map(f => ({ id: f.id, norm: normTxt(f.name) }))
  ].filter(x => x.norm.length >= 5);

  for (const f of faccoes) {
    const iniNorm = normTxt(f.enemies.join(' '));
    const rivs = new Set();
    if (f.marinhaRel === 'rival' || f.marinhaRel === 'guerra') rivs.add('fac-mar');
    for (const alvo of indiceNomes) {
      if (alvo.id === f.id) continue;
      if (iniNorm.includes(alvo.norm)) rivs.add(alvo.id);
      if (rivs.size >= 5) break;
    }
    f.rivals = [...rivs];
  }

  const vistosTrp = new Set();
  for (const t of d.textos) {
    if (!t.arq.startsWith('tripulacoes/')) continue;
    if (t.nota) { excluidasTrp.push({ id: t.id, arq: t.arq, motivo: 'nota de abertura do arquivo' }); continue; }
    if (vistosTrp.has(t.id)) { problemas.push(`CODEX_TRIPULACOES: id repetido ${t.id}`); continue; }
    vistosTrp.add(t.id);

    const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários (One Piece)';
    const reg = normalizarRegiao(t.mar || doCab(t.cab, 'mar') || doCab(t.cab, 'região'));
    if (reg.mapeada) neutrosTrp.marMapeado += 1;

    const capitao = doCab(t.cab, 'capitão') || 'Capitão desconhecido';
    if (!doCab(t.cab, 'capitão')) neutrosTrp.capitao += 1;
    const navio = doCab(t.cab, 'navio') || linha(t.texto, 'Navio') || 'Embarcação sem nome';
    if (!doCab(t.cab, 'navio') && !linha(t.texto, 'Navio')) neutrosTrp.navio += 1;
    const tierCab = (doCab(t.cab, 'tier') || doCab(t.cab, 'rank')).toUpperCase();
    const tier = RANKS.includes(tierCab) ? tierCab : 'C';
    if (!RANKS.includes(tierCab)) neutrosTrp.tier += 1;

    const tripResumo = linha(t.texto, 'Tripulação') || '';
    const historia = linha(t.texto, 'História') || '';
    const capId = pessoaPorNome.get(normTxt(capitao)) || null;
    const members = capId ? [capId] : [];
    const marinhaRel = relacaoMarinhaTripulacao(t.nome, historia);

    tripulacoes.push({
      id: t.id,
      name: t.nome,
      culture: cultura,
      sea: reg.regiao,
      tier,
      captain: capitao,
      captainId: capId,
      ship: navio,
      members,
      crewSummary: tripResumo.length > 140 ? tripResumo.slice(0, 137).trimEnd() + '...' : tripResumo,
      marinhaRel,
      rivals: marinhaRel === 'rival' ? ['fac-mar'] : []
    });
  }

  return {
    faccoes,
    tripulacoes,
    problemas,
    relatorio: {
      faccoes: { convertidas: faccoes.length, excluidas: excluidasFac.length, motivosExclusao: excluidasFac, neutros: neutrosFac },
      tripulacoes: { convertidas: tripulacoes.length, excluidas: excluidasTrp.length, motivosExclusao: excluidasTrp, neutros: neutrosTrp }
    }
  };
}
