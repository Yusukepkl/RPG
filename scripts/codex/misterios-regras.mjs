// Mistérios das culturas e de Runeterra (docs/lore/codex/misterios/*.md) -> dados do motor (CODEX_MISTERIOS).
// O motor de mistérios (UVP_MYSTERY_ENGINE) sorteia e liga cada mistério às ilhas do mar dele.
// Separação estrita: pistas e conhecimento público ficam em publicKnowledge/clues; **Verdade do autor:** fica
// apenas em authorTruth (segredo do mestre, nunca enviado para a tela pública do jogador).
import { normalizarRegiao } from './pessoas-regras.mjs';

function doCab(cab, chave) {
  const m = String(cab || '').match(new RegExp(`(?:^|· |\`)${chave}: ([^·\`]+)`));
  return m ? m[1].trim() : '';
}

function linha(texto, rotulo) {
  const m = String(texto || '').match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

/**
 * Monta 2 pistas públicas a partir apenas do texto público (nunca usa authorTruth).
 */
function montarPistasPublicas(pergunta, publico, mar) {
  const pistas = [];
  const limpo = String(publico || '').trim();
  if (limpo) {
    const partes = limpo.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
    if (partes.length >= 2) {
      pistas.push(partes[0], partes.slice(1).join(' '));
    } else {
      pistas.push(limpo);
      pistas.push(`Relatos no porto de ${mar} repetem a mesma dúvida: ${String(pergunta || '').trim()}`);
    }
  } else {
    pistas.push(`Rumores em ${mar} apontam para: ${String(pergunta || '').trim()}`);
  }
  return pistas;
}

/**
 * Monta CODEX_MISTERIOS a partir de misterios/*.md (os 195 mistérios das 12 culturas + Runeterra).
 * @param {{ textos: Array<object> }} d resultado de lerCodex()
 */
export function montarMisterios(d) {
  const misterios = [];
  const problemas = [];
  const excluidos = [];
  const neutros = { marMapeado: 0, semPublico: 0, semVerdade: 0 };
  const vistos = new Set();

  for (const t of d.textos) {
    if (!t.arq.startsWith('misterios/')) continue;
    if (t.nota) { excluidos.push({ id: t.id, arq: t.arq, motivo: 'nota de abertura do arquivo' }); continue; }
    if (vistos.has(t.id)) { problemas.push(`CODEX_MISTERIOS: id repetido ${t.id}`); continue; }
    vistos.add(t.id);

    const cultura = t.cultura || doCab(t.cab, 'cultura') || 'Corsários (One Piece)';
    const reg = normalizarRegiao(t.mar || doCab(t.cab, 'mar') || doCab(t.cab, 'região'));
    if (reg.mapeada) neutros.marMapeado += 1;

    const question = linha(t.texto, 'Pergunta') || t.nome;
    const publicKnowledge = linha(t.texto, 'O que o público sabe') || '';
    if (!publicKnowledge) neutros.semPublico += 1;

    // A verdade do autor vem sempre de t.mestre ([mestre] **Verdade do autor:**).
    const authorTruth = linha(t.mestre || '', 'Verdade do autor') || '';
    if (!authorTruth) neutros.semVerdade += 1;

    misterios.push({
      id: t.id,
      title: t.nome,
      culture: cultura,
      sea: reg.regiao,
      question,
      publicKnowledge,
      clues: montarPistasPublicas(question, publicKnowledge, reg.regiao),
      authorTruth
    });
  }

  return {
    misterios,
    problemas,
    relatorio: {
      convertidas: misterios.length,
      excluidas: excluidos.length,
      motivosExclusao: excluidos,
      neutros
    }
  };
}
