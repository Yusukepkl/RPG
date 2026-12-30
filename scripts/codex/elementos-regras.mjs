// O elemento que o códex conta em prosa, para as técnicas dos caminhos e para as Frutas do Diabo.
// As técnicas com `element` escrito na ficha ficam como estão; as das 12 culturas têm o elemento em tecnicas-regras.mjs.
// Entra aqui o que o nome ou a descrição do códex diz. As 10 técnicas e 10 frutas que ainda ficavam sem elemento foram definidas em 30/12
// (pedido do Jhon: "define no codex"), pelo que o texto de cada uma descreve.
// Elementos: ELEMENTOS, abaixo. A tabela de quem vence quem mora no jogo (ELEMENT_TABLE, em 02).

export const ELEMENTOS = ['fogo', 'agua', 'gelo', 'raio', 'vento', 'terra', 'luz', 'sombra'];

/** Técnicas dos caminhos (POWER_PATHS), por código. */
const TECNICAS = {
  luz: ['REI-30', 'REI-31', 'REI-32', 'REI-33', 'REI-50', 'REI-51', 'KIX-21', 'KIX-51', 'MUT-31', 'MUT-33'],
  sombra: ['JJK-50', 'JJK-51', 'JJK-53', 'CHK-74', 'REI-61'],
  raio: ['JJK-52', 'NEN-30', 'NEN-32', 'MUT-30'],
  fogo: ['CHK-83']
};

/** Escritas como água quando o jogo ainda não tinha gelo; o texto delas fala de geada, inverno e cais congelado. */
const AGUA_QUE_E_GELO = ['CHK-90', 'CHK-92', 'REI-40', 'REI-42'];

/** Frutas pelo nome no catálogo (FRUITS_CATALOG), sem o "Fruta" da frente. */
const FRUTAS = {
  fogo: [
    'da Chama', 'do Magma', 'da Chama Carmesim', 'do Fogo Azul Fantasma', 'da Chama Branca', 'da Escória de Magma', 'da Nuvem de Brasas', 'do Carvão Vivo', 'do Sopro de Brasa',
    'da Forja Estelar', 'do Fogo-Fátuo', 'da Onda de Calor', 'do Plasma Solar', 'da Fuligem Ardente', 'do Calor', 'da Chama Interior', 'Pinhão de Escória Rubra',
    'do Cão, Modelo Kitsune de Nove Chamas', 'do Pássaro, Modelo Vermilion Suzaku', 'do Boi, Modelo Minotauro de Magma', 'do Humano, Modelo Ifrit de Carvão', 'do Dragão, Modelo Dragão das Cinzas',
    'da Miragem Térmica', 'do Vapor Carmesim', 'do Pássaro, Modelo Fênix de Brasas Verdes'
  ],
  gelo: [
    'do Gelo', 'da Geada Fina', 'da Geada Eterna', 'do Orvalho Ártico', 'do Granizo Negro', 'da Nevasca Negra', 'do Gelo Abissal', 'da Neve', 'Sorva de Banco Frio',
    'do Cão, Modelo Fenrir do Abismo', 'do Cão, Modelo Okuchi no Makami', 'do Pássaro, Modelo Hraesvelgr Ártico', 'do Macaco, Modelo Wendigo Glacial', 'da Neve Ardente'
  ],
  raio: [
    'do Trovão', 'do Raio Negro', 'do Trovão Seco', 'da Faísca Iônica', 'da Tempestade Seca', 'do Relâmpago', 'do Cão, Modelo Raiju Relâmpago', 'do Pássaro, Modelo Thunderbird Azul',
    'do Cavalo, Modelo Kirin de Trovão', 'do Humano, Modelo Shura do Trovão', 'do Humano, Modelo Valkíria da Tempestade'
  ],
  vento: [
    'do Vendaval Primordial', 'do Ciclone Cortante', 'do Gás de Choque', 'do Vórtice', 'da Esfera de Ar', 'do Pássaro, Modelo Garuda Tempestade', 'do Gato, Modelo Byakko do Oeste',
    'do Macaco, Modelo Hanuman do Vento', 'do Humano, Modelo Tengu de Ferro'
  ],
  terra: [
    'da Areia', 'da Areia Dourada', 'da Areia Férrica', 'do Pó Fóssil', 'do Calcário Fluido', 'da Tempestade de Quartzo', 'do Silício Vivo', 'da Pedra', 'da Rocha Dura', 'Noz de Grão Seco',
    'da Tartaruga, Modelo Tartaruga de Basalto', 'do Humano, Modelo Gigante de Basalto', 'do Humano, Modelo Djinn da Areia Quente', 'do Cão, Modelo Anúbis Sombrio',
    'da Cinza Vulcânica', 'da Fumaça de Basalto', 'da Poeira de Obsidiana', 'do Pântano'
  ],
  agua: ['da Água Mineralizada', 'da Névoa de Cobalto', 'da Névoa Fervente'],
  luz: ['da Luz', 'da Luz Refratada', 'da Luz Lunar', 'da Centelha Nova', 'da Aurora Boreal', 'Caju do Feixe Reto', 'do Pássaro, Modelo Yatagarasu Solar', 'do Gato, Modelo Pantera Astral'],
  sombra: [
    'da Escuridão', 'da Sombra Primordial', 'do Eclipse', 'da Sombra', 'do Peso de Sombra', 'da Sombra Sólida', 'da Cortina', 'Cacau do Rastro Roubado', 'Ginja do Breu Faminto', 'do Urso, Modelo Urso do Eclipse'
  ]
};

/**
 * Põe o elemento nas fichas que ele encontra, sem tirar o que o códex já escreveu.
 * @param {Object<string, object[]>} colecoes coleções do códex, mudadas no lugar
 * @returns {string[]} o que não bate com o códex
 */
export function porElementos(colecoes) {
  const problemas = [];
  const onde = 'scripts/codex/elementos-regras.mjs';
  const tecnicas = new Map(colecoes.POWER_PATHS.flatMap(p => p.techniques).map(t => [t.id, t]));
  for (const [element, ids] of Object.entries(TECNICAS)) {
    for (const id of ids) {
      const t = tecnicas.get(id);
      if (!t) problemas.push(`${id}: tem elemento em ${onde}, mas não existe no códex`);
      else if (t.element) problemas.push(`${id}: o códex já diz o elemento; tire a linha de ${onde}`);
      else t.element = element;
    }
  }
  for (const id of AGUA_QUE_E_GELO) {
    const t = tecnicas.get(id);
    if (!t || t.element !== 'agua') problemas.push(`${id}: não é mais água no códex; tire de AGUA_QUE_E_GELO em ${onde}`);
    else t.element = 'gelo';
  }
  const visto = new Set();
  for (const [element, nomes] of Object.entries(FRUTAS)) {
    for (const nome of nomes) {
      const f = colecoes.FRUITS_CATALOG.find(x => x.name === nome || x.name === 'Fruta ' + nome);
      if (!f) { problemas.push(`Fruta "${nome}": tem elemento em ${onde}, mas não existe no códex`); continue; }
      if (visto.has(f.name)) problemas.push(`${f.name}: dois elementos em ${onde}`);
      visto.add(f.name);
      f.element = element;
    }
  }
  return problemas;
}
