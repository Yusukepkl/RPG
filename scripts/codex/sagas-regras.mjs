// Moldes de saga (docs/lore/codex/sagas/*.md) -> CODEX_MOLDES_SAGA, no pacote 'mundo'.
// O diretor da campanha sem fim (0.22.0) lê os moldes depois do arco 5. O texto é do mestre: conta o que pode
// acontecer antes de acontecer, então fica fora da leitura do jogador (SO_MESTRE em gerar-codex-json.mjs).
// Regras do molde: gatilho que vem do mundo, 3 a 5 etapas que mudam o mundo, custo de ganhar e de perder,
// e o que fica depois. Nenhum molde faz do capitão escolhido, herdeiro ou centro do mundo.
import { MARES } from './comum.mjs';

export const MARES_DE_SAGA = [...MARES, 'Ilha dos Homens-Peixe', 'Ilhas do Céu', 'Portal do Inferno', 'Inferno'];
export const GATILHOS_DE_SAGA = ['fama', 'dívida', 'rival', 'facção', 'mistério', 'ferida', 'mar'];

function doCab(cab, chave) {
  const m = String(cab || '').match(new RegExp(`(?:^|· |\`)${chave}: ([^·\`]+)`));
  return m ? m[1].trim() : '';
}

function linha(texto, rotulo) {
  const m = String(texto || '').match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

/**
 * Monta CODEX_MOLDES_SAGA a partir de sagas/*.md.
 * @param {{ textos: Array<object>, entradas: Array<Array>, colecoes: object }} d resultado de lerCodex()
 */
export function montarMoldesDeSaga(d) {
  const moldes = [];
  const problemas = [];
  const conhecidos = new Set();
  d.textos.forEach(t => conhecidos.add(t.id));
  d.entradas.forEach(e => conhecidos.add(e[0]));
  ['ALL_ISLANDS', 'ATLAS_NOVAS'].forEach(col => (d.colecoes[col] || []).forEach(i => { if (i && i.code) conhecidos.add(i.code); }));

  for (const t of d.textos) {
    if (!t.arq.startsWith('sagas/') || t.nota) continue;
    const corpo = [t.mestre || '', t.texto || ''].join('\n');
    const etapas = [];
    for (let n = 1; n <= 9; n++) { const e = linha(corpo, `Etapa ${n}`); if (e) etapas.push(e); }
    const molde = {
      id: t.id,
      name: t.nome,
      culture: t.cultura || 'geral',
      kind: t.cultura ? 'cultura' : 'geral',
      sea: doCab(t.cab, 'mar'),
      trigger: doCab(t.cab, 'gatilho'),
      triggerText: linha(corpo, 'Gatilho'),
      stages: etapas,
      winCost: linha(corpo, 'Custo de ganhar'),
      loseCost: linha(corpo, 'Custo de perder'),
      aftermath: linha(corpo, 'O que fica'),
      links: linha(corpo, 'Ligações').split(',').map(s => s.trim()).filter(Boolean)
    };
    const onde = `CODEX_MOLDES_SAGA ${t.id}`;
    if (!MARES_DE_SAGA.includes(molde.sea)) problemas.push(`${onde}: mar desconhecido "${molde.sea}"`);
    if (!GATILHOS_DE_SAGA.includes(molde.trigger)) problemas.push(`${onde}: gatilho desconhecido "${molde.trigger}"`);
    if (!molde.triggerText) problemas.push(`${onde}: falta **Gatilho:**`);
    if (etapas.length < 3 || etapas.length > 5) problemas.push(`${onde}: ${etapas.length} etapas (o molde pede de 3 a 5)`);
    if (!molde.winCost || !molde.loseCost) problemas.push(`${onde}: falta custo de ganhar ou de perder`);
    if (!molde.aftermath) problemas.push(`${onde}: falta **O que fica:**`);
    molde.links.filter(id => !conhecidos.has(id)).forEach(id => problemas.push(`${onde}: ligação a um id que não existe no códex: ${id}`));
    moldes.push(molde);
  }
  return { moldes, problemas };
}
