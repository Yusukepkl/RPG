// Marcos e eventos das culturas (docs/lore/codex/culturas/*/marcos-no-jogo.md e eventos-no-jogo.md,
// incluindo Runeterra) -> dados do motor (CODEX_MARCOS e CODEX_EVENTOS).
// Cada entrada ganha condição de disparo (mar, ilha opcional, rank mínimo, fama mínima) e consequências reais.
// Não inventa lore e não inclui rascunhos de prosa (marcos.md, eventos.md, festas.md), que ficam no relatório.
import { normalizarRegiao } from './pessoas-regras.mjs';

const COND_POR_REGIAO = {
  'Mar do Leste': { minRank: 'E', minFame: 0 },
  'Mar do Oeste': { minRank: 'E', minFame: 0 },
  'Mar do Norte': { minRank: 'D', minFame: 5 },
  'Mar do Sul': { minRank: 'D', minFame: 5 },
  'Grande Linha': { minRank: 'C', minFame: 15 },
  'Ilha dos Homens-Peixe': { minRank: 'C', minFame: 20 },
  'Ilhas do Céu': { minRank: 'C', minFame: 20 },
  'Novo Mundo': { minRank: 'A', minFame: 40 },
  'Portal do Inferno': { minRank: 'S', minFame: 60 },
  Inferno: { minRank: 'SS', minFame: 75 }
};

function doCab(cab, chave) {
  const m = String(cab || '').match(new RegExp(`(?:^|· |\`)${chave}: ([^·\`]+)`));
  return m ? m[1].trim() : '';
}

function linha(texto, rotulo) {
  const m = String(texto || '').match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

function figurasDe(cab) {
  const bruto = doCab(cab, 'figuras');
  if (!bruto) return [];
  return bruto.split(',').map(s => s.trim()).filter(Boolean);
}

function custoEventoPorTipo(tipo, escolha) {
  if (escolha === 'c') return '';
  if (tipo === 'zona_perigosa' || tipo === 'invasao-vazio') return escolha === 'a' ? 'ferida' : 'casco';
  if (tipo === 'crise') return escolha === 'a' ? 'comida' : 'dia';
  if (tipo === 'comercio') return escolha === 'a' ? 'moedas' : 'dia';
  if (tipo === 'festa') return escolha === 'a' ? 'moedas' : '';
  return escolha === 'a' ? 'dia' : 'nome';
}

function efeitosEventoPorTipo(tipo, escolha) {
  if (escolha === 'a') {
    if (tipo === 'festa') return ['alegria'];
    if (tipo === 'crise' || tipo === 'zona_perigosa' || tipo === 'invasao-vazio') return ['paz'];
    return [];
  }
  if (escolha === 'b') return tipo === 'festa' ? ['alegria'] : [];
  return ['paga'];
}

/**
 * Monta CODEX_MARCOS e CODEX_EVENTOS a partir das entradas sem <!-- dados --> em culturas/.
 * @param {{ textos: Array<object> }} d resultado de lerCodex()
 */
export function montarEventosEMarcos(d) {
  const marcos = [];
  const eventos = [];
  const problemas = [];
  const excluidosMarcos = [];
  const excluidosEventos = [];
  const neutrosMarcos = { marMapeado: 0, semFiguras: 0 };
  const neutrosEventos = { marMapeado: 0, semFiguras: 0, tipoNeutro: 0 };

  const vistosM = new Set();
  const vistosE = new Set();

  for (const t of d.textos) {
    if (!t.arq.startsWith('culturas/')) continue;

    if (/^culturas\/[^/]+\/marcos\.md$/.test(t.arq)) {
      excluidosMarcos.push({ id: t.id, arq: t.arq, motivo: 'texto de partida/rascunho de marcos (substituído por marcos-no-jogo.md)' });
      continue;
    }
    if (/^culturas\/[^/]+\/eventos\.md$/.test(t.arq)) {
      excluidosEventos.push({ id: t.id, arq: t.arq, motivo: 'rascunho narrativo de eventos (substituído por eventos-no-jogo.md)' });
      continue;
    }
    if (/^culturas\/[^/]+\/festas\.md$/.test(t.arq)) {
      excluidosEventos.push({ id: t.id, arq: t.arq, motivo: 'prosa de festas e costumes para narrador/enciclopédia' });
      continue;
    }

    if (/^culturas\/[^/]+\/marcos-no-jogo\.md$/.test(t.arq)) {
      if (t.nota) { excluidosMarcos.push({ id: t.id, arq: t.arq, motivo: 'nota de abertura do arquivo' }); continue; }
      if (vistosM.has(t.id)) { problemas.push(`CODEX_MARCOS: id repetido ${t.id}`); continue; }
      vistosM.add(t.id);

      // marcos-no-jogo.md está em SO_MESTRE, então as linhas ficam em t.mestre.
      const corpo = t.mestre || t.texto || '';
      const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários (One Piece)';
      const reg = normalizarRegiao(t.mar || doCab(t.cab, 'região') || doCab(t.cab, 'mar'));
      if (reg.mapeada) neutrosMarcos.marMapeado += 1;
      const figs = figurasDe(t.cab);
      if (!figs.length) neutrosMarcos.semFiguras += 1;
      const baseCond = COND_POR_REGIAO[reg.regiao] || COND_POR_REGIAO['Mar do Leste'];

      marcos.push({
        id: t.id,
        title: t.nome,
        culture: cultura,
        sea: reg.regiao,
        figures: figs,
        cond: { sea: reg.regiao, island: null, minRank: baseCond.minRank, minFame: baseCond.minFame },
        boato: linha(corpo, 'Boato'),
        sinal: linha(corpo, 'Sinal'),
        outcomes: {
          padrao: [linha(corpo, 'Fim padrão 1'), ['shock:faccao:3']],
          melhor: [linha(corpo, 'Fim melhor 1'), ['paz']],
          pior: [linha(corpo, 'Fim pior 1'), ['shock:ataque:5', 'heat:fac-mar:1']]
        },
        choices: {
          ajudar: [linha(corpo, 'Ajudar 1'), 'dia', linha(corpo, 'Ajudar 4'), []],
          atrapalhar: [linha(corpo, 'Atrapalhar 1'), 'nome', linha(corpo, 'Atrapalhar 4'), ['heat:fac-mar:1']],
          lucrar: [linha(corpo, 'Lucrar 1'), '', linha(corpo, 'Lucrar 3'), ['paga']],
          assistir: [linha(corpo, 'Assistir 1'), '', linha(corpo, 'Assistir 2'), []]
        }
      });
      continue;
    }

    if (/^culturas\/[^/]+\/eventos-no-jogo\.md$/.test(t.arq)) {
      if (t.nota) { excluidosEventos.push({ id: t.id, arq: t.arq, motivo: 'nota de abertura do arquivo' }); continue; }
      if (vistosE.has(t.id)) { problemas.push(`CODEX_EVENTOS: id repetido ${t.id}`); continue; }
      vistosE.add(t.id);

      const corpo = t.mestre || t.texto || '';
      const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários (One Piece)';
      const reg = normalizarRegiao(t.mar || doCab(t.cab, 'região') || doCab(t.cab, 'mar'));
      if (reg.mapeada) neutrosEventos.marMapeado += 1;
      const tipo = doCab(t.cab, 'tipo') || 'encontro';
      if (!doCab(t.cab, 'tipo')) neutrosEventos.tipoNeutro += 1;
      const figs = figurasDe(t.cab);
      if (!figs.length) neutrosEventos.semFiguras += 1;

      const baseCond = COND_POR_REGIAO[reg.regiao] || COND_POR_REGIAO['Mar do Leste'];
      const extraFame = (tipo === 'zona_perigosa' || tipo === 'invasao-vazio') ? 10 : 0;

      eventos.push({
        id: t.id,
        title: t.nome,
        culture: cultura,
        sea: reg.regiao,
        tipo,
        figures: figs,
        cond: { sea: reg.regiao, island: null, minRank: baseCond.minRank, minFame: baseCond.minFame + extraFame },
        sinal: linha(corpo, 'Sinal'),
        choices: {
          a: [linha(corpo, 'Escolha A 1'), custoEventoPorTipo(tipo, 'a'), linha(corpo, 'Escolha A 4'), 1, efeitosEventoPorTipo(tipo, 'a')],
          b: [linha(corpo, 'Escolha B 1'), custoEventoPorTipo(tipo, 'b'), linha(corpo, 'Escolha B 4'), 0, efeitosEventoPorTipo(tipo, 'b')],
          c: [linha(corpo, 'Escolha C 1'), custoEventoPorTipo(tipo, 'c'), linha(corpo, 'Escolha C 4'), -1, efeitosEventoPorTipo(tipo, 'c')]
        }
      });
    }
  }

  return {
    marcos,
    eventos,
    problemas,
    relatorio: {
      marcos: { convertidas: marcos.length, excluidas: excluidosMarcos.length, motivosExclusao: excluidosMarcos, neutros: neutrosMarcos },
      eventos: { convertidas: eventos.length, excluidas: excluidosEventos.length, motivosExclusao: excluidosEventos, neutros: neutrosEventos }
    }
  };
}
