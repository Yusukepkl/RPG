// Sonhos, passados e falas por classe do bando (docs/lore/codex/bando) -> CODEX_BANDO, no pacote 'mundo'.
// O motor do bando (módulo 11, "Vida a bordo") ainda usa as poucas frases neutras dele; esta coleção é a versão
// do códex, que ele passa a ler depois. Texto de mestre (SO_MESTRE): o passado de cada um só sai aos poucos, pelo
// motor, conforme a confiança; a enciclopédia não conta. {n} é o nome de quem fala.
// Formas:
// - sonho:   { kind: 'sonho', id, dream, of: 'capitao'|'tripulante', label, fire[6], help[4], end: { cumprido, desistido, perdido } }
// - passado: { kind: 'passado', id, culture, label, parts: [cedo, a quem fica, a ninguém], cost }
// - classe:  { kind: 'classe', id, classId, label, lines: { chegada, antesLuta, depoisLuta, ferido, avariado, fome, festa, despedida, ordemArriscada, confiancaBaixa } }

export const SONHOS_DO_CAPITAO = ['livre', 'trono', 'justica', 'lar', 'fortuna'];
export const SONHOS_DA_TRIPULACAO = ['mapa', 'casa', 'oficio', 'acerto', 'mesa', 'mares', 'terra'];
export const MOMENTOS = [
  ['chegada', 'Chegada ao porto'], ['antesLuta', 'Antes da luta'], ['depoisLuta', 'Depois da luta'], ['ferido', 'Ferido'],
  ['avariado', 'Navio avariado'], ['fome', 'Fome'], ['festa', 'Festa'], ['despedida', 'Despedida'],
  ['ordemArriscada', 'Ordem arriscada'], ['confiancaBaixa', 'Confiança baixa']
];

function doCab(cab, chave) {
  const m = String(cab || '').match(new RegExp(`(?:^|· |\`)${chave}: ([^·\`]+)`));
  return m ? m[1].trim() : '';
}

function linha(texto, rotulo) {
  const m = String(texto || '').match(new RegExp(`^\\*\\*${rotulo}:\\*\\* (.+)$`, 'm'));
  return m ? m[1].trim() : '';
}

/** Os itens "- ..." logo abaixo de "**Rótulo:**", até o próximo rótulo. */
function lista(texto, rotulo) {
  const linhas = String(texto || '').split('\n');
  const i = linhas.findIndex(l => l.trim() === `**${rotulo}:**`);
  if (i < 0) return [];
  const out = [];
  for (let j = i + 1; j < linhas.length && !/^\*\*.+:\*\*/.test(linhas[j].trim()); j++) {
    const m = linhas[j].match(/^\s*-\s+(.+)$/);
    if (m) out.push(m[1].trim());
  }
  return out;
}

/**
 * @param {{ textos: Array<object> }} d resultado de lerCodex()
 */
export function montarBando(d) {
  const bando = [];
  const problemas = [];
  const faltou = (id, o) => problemas.push(`CODEX_BANDO ${id}: ${o}`);
  for (const t of d.textos) {
    if (!t.arq.startsWith('bando/') || t.nota) continue;
    const corpo = [t.mestre || '', t.texto || ''].join('\n');
    if (t.arq.startsWith('bando/sonhos')) {
      const dream = doCab(t.cab, 'sonho');
      const of = doCab(t.cab, 'de') === 'capitão' ? 'capitao' : 'tripulante';
      const conhecidos = of === 'capitao' ? SONHOS_DO_CAPITAO : SONHOS_DA_TRIPULACAO;
      if (!conhecidos.includes(dream)) faltou(t.id, `sonho "${dream}" que o motor não conhece`);
      const item = {
        kind: 'sonho', id: t.id, dream, of, label: t.nome,
        fire: lista(corpo, 'Fogueira'), help: lista(corpo, 'Ajuda'),
        end: { cumprido: linha(corpo, 'Fim cumprido'), desistido: linha(corpo, 'Fim desistido'), perdido: linha(corpo, 'Fim perdido') }
      };
      if (item.fire.length !== 6) faltou(t.id, `${item.fire.length} falas de fogueira (pede 6)`);
      if (item.help.length !== 4) faltou(t.id, `${item.help.length} falas de ajuda (pede 4)`);
      if (!item.end.cumprido || !item.end.desistido || !item.end.perdido) faltou(t.id, 'falta um dos três fins');
      bando.push(item);
    } else if (t.arq.startsWith('bando/passados/')) {
      const item = {
        kind: 'passado', id: t.id, culture: t.cultura, label: t.nome,
        parts: [linha(corpo, 'Cedo'), linha(corpo, 'A quem fica'), linha(corpo, 'A ninguém')],
        cost: linha(corpo, 'Custo')
      };
      if (!item.culture) faltou(t.id, 'passado sem cultura (o arquivo precisa ter o nome da cultura)');
      if (item.parts.some(p => !p)) faltou(t.id, 'falta uma das três partes');
      if (!item.cost) faltou(t.id, 'falta **Custo:**');
      bando.push(item);
    } else if (t.arq === 'bando/falas-por-classe.md') {
      const lines = {};
      MOMENTOS.forEach(([k, rotulo]) => { lines[k] = linha(corpo, rotulo); if (!lines[k]) faltou(t.id, `falta **${rotulo}:**`); });
      bando.push({ kind: 'classe', id: t.id, classId: doCab(t.cab, 'classe'), label: t.nome, lines });
    }
  }
  return { bando, problemas };
}
