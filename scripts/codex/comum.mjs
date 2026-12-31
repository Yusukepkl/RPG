// Funções comuns do códex único (docs/lore/codex).
export const CULTURAS = [
  ['corsarios', /cors[aá]rio|one piece/i, 'Corsários (One Piece)'],
  ['clas-de-selos', /cl[ãa]s de selos|naruto/i, 'Clãs de Selos (Naruto)'],
  ['conventos-de-barreiras', /conventos|jujutsu/i, 'Conventos de Barreiras (Jujutsu)'],
  ['reinos-de-grimorios', /grim[óo]rio|black clover/i, 'Reinos de Grimórios (Black Clover)'],
  ['dojos-lamina-espiritual', /doj[ôo]s|bleach/i, 'Dojôs da Lâmina Espiritual (Bleach)'],
  ['guildas-de-cacadores', /guildas|hunter/i, 'Guildas de Caçadores (Hunter x Hunter)'],
  ['serras-da-respiracao', /serras|demon slayer/i, 'Serras da Respiração (Demon Slayer)'],
  ['ilhas-templo-ki', /templo|dragon ball/i, 'Ilhas-Templo de Ki (Dragon Ball)'],
  ['fortalezas-ferro-negro', /fortalezas|ferro negro|berserk/i, 'Fortalezas do Ferro Negro (Berserk)'],
  ['oficinas-da-troca', /oficinas|fullmetal|alquimia/i, 'Oficinas da Troca (Fullmetal Alchemist)'],
  ['atois-dos-despertos', /at[óo]is|x-men|marvel/i, 'Atóis dos Despertos (X-Men / Marvel)'],
  ['portos-de-detetives', /portos de detetives|dc \/|vertigo/i, 'Portos de Detetives (DC / Vertigo)']
];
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
