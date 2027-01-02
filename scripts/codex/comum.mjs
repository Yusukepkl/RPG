// Funções comuns do códex único (docs/lore/codex).
export const CULTURAS = [
  ['corsarios', /cors[aá]rio|one piece/i, 'Corsários'],
  ['clas-de-selos', /cl[ãa]s de selos|naruto/i, 'Clãs de Selos'],
  ['conventos-de-barreiras', /conventos|jujutsu/i, 'Conventos de Barreiras'],
  ['reinos-de-grimorios', /grim[óo]rio|black clover/i, 'Reinos de Grimórios'],
  ['dojos-lamina-espiritual', /doj[ôo]s|bleach/i, 'Dojôs da Lâmina Espiritual'],
  ['guildas-de-cacadores', /guildas|hunter/i, 'Guildas de Caçadores'],
  ['serras-da-respiracao', /serras|demon slayer/i, 'Serras da Respiração'],
  ['ilhas-templo-ki', /templo|dragon ball/i, 'Ilhas-Templo de Ki'],
  ['fortalezas-ferro-negro', /fortalezas|ferro negro|berserk/i, 'Fortalezas do Ferro Negro'],
  ['oficinas-da-troca', /oficinas|fullmetal|alquimia/i, 'Oficinas da Troca'],
  ['atois-dos-despertos', /at[óo]is|x-men|marvel/i, 'Atóis dos Despertos'],
  ['portos-de-detetives', /portos de detetives|dc \/|vertigo/i, 'Portos de Detetives'],
  ['runeterra', /runeterra|terras do portal|league of legends/i, 'Runeterra']
];
/** O códex escreve a cultura com a obra que a inspirou ("Clãs de Selos (Naruto)"); no jogo ela aparece só com o nome. */
const CULTURA_COM_OBRA = new RegExp(`(${CULTURAS.map(c => c[2]).join('|')}) \\((?:One Piece|Naruto|Jujutsu|Black Clover|Bleach|Hunter x Hunter|Demon Slayer|Dragon Ball|Berserk|Fullmetal Alchemist|X-Men / Marvel|DC / Vertigo)\\)`, 'g');
/** Copia um valor do códex (texto, lista ou ficha) trocando a cultura com obra pelo nome que o jogo usa. */
export function semObraNaCultura(v) {
  if (typeof v === 'string') return v.replace(CULTURA_COM_OBRA, '$1');
  if (Array.isArray(v)) return v.map(semObraNaCultura);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [semObraNaCultura(k), semObraNaCultura(x)]));
  return v;
}
export function culturaSlug(txt) {
  if (!txt) return '';
  for (const [slug, re] of CULTURAS) if (re.test(String(txt))) return slug;
  return '';
}
export function slug(txt) {
  return String(txt || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'sem-nome';
}
export const MARES = ['Mar do Leste', 'Mar do Oeste', 'Mar do Norte', 'Mar do Sul', 'Grande Linha', 'Novo Mundo'];
export function marSlug(mar) {
  const m = MARES.find(x => String(mar || '').toLowerCase().startsWith(x.toLowerCase()));
  return m ? slug(m) : 'outros-mares';
}
