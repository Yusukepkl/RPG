// Marcos e eventos das culturas (docs/lore/codex/culturas/*/marcos-no-jogo.md, eventos-no-jogo.md
// e costumes/festas jogáveis de festas.md, incluindo Runeterra) -> dados do motor (CODEX_MARCOS e CODEX_EVENTOS).
// Cada entrada ganha condição de disparo (mar, ilha opcional, rank mínimo, fama mínima) e consequências reais.
// Notas editoriais (Resumo, notas de abertura) e prosa de referência já convertida em CULTURE_MILESTONES/CULTURE_EVENTS
// são separadas explicitamente no relatório (sem falsos negativos).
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

const RE_MAR_NO_TEXTO = /(Mar do Leste|Mar do Oeste|Mar do Norte|Mar do Sul|Grande Linha|Ilha dos Homens-Peixe|Ilhas do Céu|Novo Mundo|Portal do Inferno|Inferno)/i;

function detectarRegiaoDeFesta(titulo, corpo) {
  const txt = `${titulo}\n${corpo}`;
  const m = txt.match(RE_MAR_NO_TEXTO);
  if (m) return normalizarRegiao(m[1]);
  if (/Piltover|Zaun|Demacia|Ponte dos Arcos/i.test(txt)) return normalizarRegiao('Mar do Oeste');
  if (/Freljord|terras do norte/i.test(txt)) return normalizarRegiao('Mar do Norte');
  if (/Ixtal|oásis do sul/i.test(txt)) return normalizarRegiao('Mar do Sul');
  if (/Ionia|Noxus|Shurima|Bandópolis|Ilhas das Sombras|Barcas Pintadas/i.test(txt)) return normalizarRegiao('Grande Linha');
  if (/Targon/i.test(txt)) return normalizarRegiao('Ilhas do Céu');
  if (/Águas de Sentina|Docas da Graxa Negra/i.test(txt)) return normalizarRegiao('Mar do Leste');
  return normalizarRegiao('Mar do Leste');
}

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
  if (tipo === 'costume') return escolha === 'a' ? 'dia' : '';
  return escolha === 'a' ? 'dia' : 'nome';
}

function efeitosEventoPorTipo(tipo, escolha) {
  if (escolha === 'a') {
    if (tipo === 'festa' || tipo === 'costume') return ['alegria'];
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
  const editoriaisMarcos = [];
  const editoriaisEventos = [];
  const referenciaMarcos = [];
  const referenciaEventos = [];
  let resgatadasFestasCostumes = 0;
  const neutrosMarcos = { marMapeado: 0, semFiguras: 0 };
  const neutrosEventos = { marMapeado: 0, semFiguras: 0, tipoNeutro: 0 };

  const vistosM = new Set();
  const vistosE = new Set();

  for (const t of d.textos) {
    if (!t.arq.startsWith('culturas/')) continue;

    if (/^culturas\/[^/]+\/marcos\.md$/.test(t.arq)) {
      if (t.nota || /^resumo$/i.test(t.nome)) {
        editoriaisMarcos.push({ id: t.id, arq: t.arq, motivo: 'nota editorial / resumo de marcos' });
      } else {
        referenciaMarcos.push({ id: t.id, arq: t.arq, motivo: 'prosa de referência já convertida em CULTURE_MILESTONES (marcos-no-jogo.md)' });
      }
      continue;
    }
    if (/^culturas\/[^/]+\/eventos\.md$/.test(t.arq)) {
      if (t.nota || /^resumo$/i.test(t.nome)) {
        editoriaisEventos.push({ id: t.id, arq: t.arq, motivo: 'nota editorial / resumo de eventos' });
      } else {
        referenciaEventos.push({ id: t.id, arq: t.arq, motivo: 'prosa de referência já convertida em CULTURE_EVENTS (eventos-no-jogo.md)' });
      }
      continue;
    }
    if (/^culturas\/[^/]+\/festas\.md$/.test(t.arq)) {
      if (t.nota || /^resumo$/i.test(t.nome)) {
        editoriaisEventos.push({ id: t.id, arq: t.arq, motivo: 'nota editorial / resumo de festas e costumes' });
        continue;
      }
      const ehRuneterra = t.arq === 'culturas/runeterra/festas.md';
      const ehFesta = /^Festa \d+/i.test(t.nome);
      if (!ehRuneterra && ehFesta) {
        referenciaEventos.push({ id: t.id, arq: t.arq, motivo: 'festa já convertida em CULTURE_EVENTS (eventos-no-jogo.md)' });
        continue;
      }
      if (vistosE.has(t.id)) { problemas.push(`CODEX_EVENTOS: id repetido ${t.id}`); continue; }
      vistosE.add(t.id);

      const corpo = t.texto || t.mestre || '';
      const cultura = t.cultura || doCab(t.cab, 'cultura') || (ehRuneterra ? 'Runeterra' : 'Corsários');
      const titulo = t.nome.replace(/^(?:Festa \d+|Despedida|Luto|Comida|Superstição(?: de mar)?)\s*[:—-]\s*/i, '').trim() || t.nome;
      const reg = detectarRegiaoDeFesta(t.nome, corpo);
      if (reg.mapeada) neutrosEventos.marMapeado += 1;
      const tipo = ehFesta ? 'festa' : 'costume';
      const baseCond = COND_POR_REGIAO[reg.regiao] || COND_POR_REGIAO['Mar do Leste'];
      const cena = linha(corpo, 'Cena');
      const porto = linha(corpo, 'Porto nesses dias');
      const gancho = linha(corpo, 'Gancho opcional');
      const erro = linha(corpo, 'Erro de forasteiro');
      const onde = linha(corpo, 'Onde/Quando/Organização') || linha(corpo, 'Onde e quando');

      eventos.push({
        id: t.id,
        title: titulo,
        culture: cultura,
        sea: reg.regiao,
        tipo,
        figures: [],
        cond: { sea: reg.regiao, island: null, minRank: baseCond.minRank, minFame: baseCond.minFame },
        sinal: cena || onde || porto,
        choices: {
          a: [gancho || `Participar de ${titulo} respeitando o costume local.`, custoEventoPorTipo(tipo, 'a'), porto || cena || 'O porto acolhe o gesto e as portas abrem mais fáceis.', 1, efeitosEventoPorTipo(tipo, 'a')],
          b: ['Observar de longe sem atrapalhar o costume do cais.', custoEventoPorTipo(tipo, 'b'), cena || porto || 'A rotina do porto segue seu curso normal.', 0, efeitosEventoPorTipo(tipo, 'b')],
          c: [erro || 'Ignorar o costume local e tocar o negócio na marra.', custoEventoPorTipo(tipo, 'c'), 'Os moradores fecham a cara e a conta aparece no cais.', -1, efeitosEventoPorTipo(tipo, 'c')]
        }
      });
      resgatadasFestasCostumes += 1;
      continue;
    }

    if (/^culturas\/[^/]+\/marcos-no-jogo\.md$/.test(t.arq)) {
      if (t.nota) { editoriaisMarcos.push({ id: t.id, arq: t.arq, motivo: 'nota de abertura do arquivo' }); continue; }
      if (vistosM.has(t.id)) { problemas.push(`CODEX_MARCOS: id repetido ${t.id}`); continue; }
      vistosM.add(t.id);

      // marcos-no-jogo.md está em SO_MESTRE, então as linhas ficam em t.mestre.
      const corpo = t.mestre || t.texto || '';
      const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários';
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
      if (t.nota) { editoriaisEventos.push({ id: t.id, arq: t.arq, motivo: 'nota de abertura do arquivo' }); continue; }
      if (vistosE.has(t.id)) { problemas.push(`CODEX_EVENTOS: id repetido ${t.id}`); continue; }
      vistosE.add(t.id);

      const corpo = t.mestre || t.texto || '';
      const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários';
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
      marcos: {
        convertidas: marcos.length,
        excluidas: excluidosMarcos.length,
        editoriais: editoriaisMarcos.length,
        referenciaJaNoMotor: referenciaMarcos.length,
        motivosExclusao: excluidosMarcos,
        motivosEditoriais: editoriaisMarcos,
        neutros: neutrosMarcos
      },
      eventos: {
        convertidas: eventos.length,
        resgatadasFestasCostumes,
        excluidas: excluidosEventos.length,
        editoriais: editoriaisEventos.length,
        referenciaJaNoMotor: referenciaEventos.length,
        motivosExclusao: excluidosEventos,
        motivosEditoriais: editoriaisEventos,
        neutros: neutrosEventos
      }
    }
  };
}
