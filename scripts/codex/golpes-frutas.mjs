// Golpes de cada fruta (árvore de talentos, parte 3; pedido do Jhon de 01/01: golpes que façam sentido com a fruta, sem nomes estranhos).
// A fruta mora no códex; aqui fica, por código, o que cada uma faz na luta. Três jeitos de montar:
// - fera (Zoan): pelo bicho do nome ("Cão, Modelo Fenrir"), com o elemento do modelo quando ele tem;
// - elemento (Logia e Paramecia de coisa que é elemento): pelo elemento, com o nome da própria fruta;
// O elemento do golpe é o da fruta no códex (FRUITS_CATALOG.element, com elementos-regras.mjs): a tabela de fraquezas
// vale igual para a fruta e para o golpe. Quando o códex não dá elemento, o nome da fruta só escolhe o jeito dos golpes
// (Fumaça tem Véu de Fumaça, que cega), e o golpe fica sem elemento.
// - efeito (o resto): a lista de cada fruta, escrita uma a uma.
// Cada estágio de domínio da fruta abre um golpe (ESTAGIOS, na ordem da lista): progressão lenta, como o resto do jogo.
// Formato de um golpe igual aos BASE_MOVES (02): power, cost, acc, element, status, stat {who, id, step}, line.

export const ESTAGIOS = [1, 2, 3, 4, 5];

/** Jeitos de golpe (também os golpes de raça, racas-regras.mjs). A = ataque; AD = de longe; A+ = forte; S:x = só status; A:x = ataque com status; B:x = reforço; D:x = baixa no alvo; Ad:x = ataque que baixa; X = o maior. */
export function preset(code) {
  const [k, arg] = code.split(':');
  const P = {
    A: { kind: 'ataque', power: 1, cost: 4, acc: 90 },
    AD: { kind: 'ataque', power: 0.9, cost: 6, acc: 95 },
    'A+': { kind: 'ataque', power: 1.25, cost: 10, acc: 75 },
    S: { kind: 'status', power: 0, cost: 6, acc: 75, status: arg },
    'A!': { kind: 'ataque', power: 0.8, cost: 8, acc: 80, status: arg },
    B: { kind: 'reforco', power: 0, cost: 6, acc: 100, stat: { who: 'eu', id: arg, step: 1 } },
    D: { kind: 'status', power: 0, cost: 5, acc: 85, stat: { who: 'alvo', id: arg, step: -1 } },
    Ad: { kind: 'ataque', power: 0.8, cost: 6, acc: 85, stat: { who: 'alvo', id: arg, step: -1 } },
    X: { kind: 'ataque', power: 1.8, cost: 20, acc: 85, stat: { who: 'alvo', id: 'defesa', step: -1 } }
  };
  // "A:queimado" é ataque com status; "A" sozinho é ataque comum.
  const key = k === 'A' && arg ? 'A!' : k;
  if (!P[key]) throw new Error('jeito de golpe desconhecido: ' + code);
  return Object.assign({}, P[key]);
}

/** Elemento pelo nome da fruta. A ordem importa: o primeiro que casa vale. */
export const ELEMENTOS = [
  ['sombra', /ectoplasma|sombra|escurid|breu|eclipse|abismo|noturn|fantasma|\balma\b|nosferatu|vampiro|anúbis|camazotz|tinta|névoa tóxica|cobalto|fumaça|gás sombrio|névoa de/i],
  ['fogo', /chama|fogo|brasa|magma|cinza|carv[aã]o|fulig|calor|plasma|forja|escória|fogueira|ardente|fênix|suzaku|kitsune|ifrit|vulc/i],
  ['gelo', /gelo|geada|neve|nevasca|glacial|ártic|granizo|frio|hraesvelgr|wendigo/i],
  ['raio', /trov|raio|relâmp|fa[ií]sca|centelha|choque|i[oô]nic|raiju|kirin|thunderbird/i],
  ['agua', /água|maré|chuva|seiryu|leviat|naga|kelpie|bolha|vapor|névoa fervente|pântano|aspidochelone/i],
  ['vento', /vento|brisa|vendaval|ciclone|tempestade|garuda|hélice|sopro|esfera de ar|nuvem|bruma/i],
  ['luz', /\bluz\b|solar|aurora|lunar|estelar|celeste|dourad|yatagarasu|qilin|pérola|éter|miragem/i],
  ['terra', /areia|pedra|rocha|basalto|tremor|sísm|\bpó\b|poeira|quartzo|obsidiana|fóssil|calcário|esporos|behemoth|golem|gigante|ferro|ferrug|\bouro\b|mercúrio|bronze|silício|âmbar|vidro|pólvora|óleo|meteoro/i]
];

/** Por elemento: [golpe de perto, de longe, controle (com o status dele), reforço, forte]. {N} = o nome da fruta. */
const POR_ELEMENTO = {
  fogo: { control: ['Muralha de {N}', 'queimado'], strong: 'Erupção de {N}' },
  gelo: { control: ['Prisão de {N}', 'congelado'], strong: 'Avalanche de {N}' },
  raio: { control: ['Descarga de {N}', 'atordoado'], strong: 'Tempestade de {N}' },
  agua: { control: ['Onda de {N}', 'encharcado'], strong: 'Maremoto de {N}' },
  vento: { control: ['Rajada de {N}', null], strong: 'Furacão de {N}' },
  terra: { control: ['Avalanche de {N}', 'atordoado'], strong: 'Terremoto de {N}' },
  luz: { control: ['Clarão de {N}', 'cego'], strong: 'Feixe de {N}' },
  sombra: { control: ['Véu de {N}', 'cego'], strong: 'Abismo de {N}' }
};

/** O nome curto da fruta: "Fruta da Chama Carmesim" vira "Chama Carmesim"; "Semente do Pó Branco", "Pó Branco". */
export function nomeCurto(nome) {
  return String(nome).replace(/^(Fruta|Semente) d[oa]s? /, '').trim();
}

/** Status do golpe de controle quando a fruta pede outro (gás e névoa envenenam). */
const CONTROLE_ESPECIAL = { 'Névoa Tóxica': 'envenenado', 'Gás Sombrio': 'envenenado' };

function porElemento(nome, tema, el) {
  const N = nomeCurto(nome);
  const E = POR_ELEMENTO[tema];
  const st = CONTROLE_ESPECIAL[N] || E.control[1];
  const f = (s) => s.split('{N}').join(N);
  return [
    Object.assign(preset('A'), { name: f('Punho de {N}'), element: el }),
    Object.assign(preset('AD'), { name: f('Disparo de {N}'), element: el }),
    Object.assign(st ? preset('A:' + st) : preset('Ad:velocidade'), { name: f(E.control[0]), element: el }),
    Object.assign(preset('B:defesa'), { name: f('Corpo de {N}') }),
    Object.assign(preset('X'), { name: f(E.strong), element: el })
  ];
}

/** Por bicho: [golpe 1, golpe 2, golpe 3]. O reforço (Forma Híbrida) e o maior (Fúria) entram em volta. */
const POR_BICHO = {
  'Cão': [['Mordida de Caça', 'A'], ['Rasgar com as Presas', 'A:sangrando'], ['Uivo', 'D:forca']],
  'Gato': [['Garra Rápida', 'AD'], ['Bote do Felino', 'A+'], ['Passo Silencioso', 'B:velocidade']],
  'Pássaro': [['Rasante', 'A'], ['Garras do Céu', 'A:sangrando'], ['Poeira das Asas', 'D:foco']],
  'Peixe': [['Nadadeira Cortante', 'A'], ['Jato de Água', 'A:encharcado'], ['Escamas', 'B:defesa']],
  'Cobra': [['Bote Venenoso', 'A:envenenado'], ['Abraço Constritor', 'Ad:velocidade'], ['Olhar de Serpente', 'S:atordoado']],
  'Cavalo': [['Coice', 'A+'], ['Galope', 'B:velocidade'], ['Pisotear', 'Ad:defesa']],
  'Boi': [['Chifrada', 'A'], ['Investida do Touro', 'A+'], ['Casco Pesado', 'A:atordoado']],
  'Macaco': [['Soco de Primata', 'A'], ['Salto no Galho', 'B:velocidade'], ['Arremesso', 'Ad:foco']],
  'Urso': [['Patada', 'A+'], ['Abraço de Urso', 'Ad:velocidade'], ['Rugido', 'D:forca']],
  'Tartaruga': [['Investida de Casco', 'A'], ['Casco Fechado', 'B:defesa'], ['Mordida Lenta', 'A+']],
  'Aranha': [['Fio de Seda', 'AD'], ['Picada', 'A:envenenado'], ['Teia', 'D:velocidade']],
  'Inseto': [['Investida do Besouro', 'A+'], ['Ferrão', 'A:envenenado'], ['Carapaça', 'B:defesa']],
  'Humano': [['Punhos do Colosso', 'A+'], ['Postura Sagrada', 'B:defesa'], ['Grito Antigo', 'B:forca']],
  'Elefante': [['Tromba', 'A'], ['Pisada', 'A:atordoado'], ['Barrido', 'D:forca']],
  'Crocodilo': [['Mordida da Morte', 'A:sangrando'], ['Rolar na Água', 'A'], ['Couro Grosso', 'B:defesa']],
  'Morcego': [['Mordida Noturna', 'A:sangrando'], ['Voo Cego', 'B:velocidade'], ['Grito Agudo', 'D:foco']],
  'Tubarão': [['Mordida de Tubarão', 'A:sangrando'], ['Nado de Ataque', 'A'], ['Faro de Sangue', 'B:foco']],
  'Dragão': [['Garras de Dragão', 'A'], ['Cauda Pesada', 'A:atordoado'], ['Rugido de Dragão', 'D:forca']],
  'Salamandra': [['Mordida Úmida', 'A'], ['Língua Grudenta', 'Ad:velocidade'], ['Pele que Se Refaz', 'B:defesa']],
  'Toupeira': [['Garra Escavadeira', 'A'], ['Cavar e Surgir', 'A+'], ['Nuvem de Terra', 'S:cego']],
  'Ovo': [['Rolar', 'A'], ['Casca Dura', 'B:defesa'], ['Estourar', 'A+']]
};

/** O golpe de elemento que o modelo da fera ganha no estágio 3. */
const SOPRO = { fogo: 'Sopro de Fogo', gelo: 'Sopro Gelado', raio: 'Descarga', agua: 'Jato do Fundo', vento: 'Vendaval', terra: 'Tremor', luz: 'Clarão', sombra: 'Sombra Viva' };

function porBicho(nome, tema, el) {
  const N = nomeCurto(nome);
  const bicho = N.split(',')[0].trim();
  const modelo = (N.split('Modelo')[1] || '').trim();
  const lista = POR_BICHO[bicho];
  if (!lista) return null;
  const golpes = [
    Object.assign(preset(lista[0][1]), { name: lista[0][0] }),
    Object.assign(preset('B:forca'), { name: 'Forma Híbrida' }),
    Object.assign(preset(lista[1][1]), { name: lista[1][0] }),
    tema ? Object.assign(preset(tema === 'vento' ? 'Ad:velocidade' : 'A:' + (POR_ELEMENTO[tema].control[1] || 'atordoado')), { name: SOPRO[tema], element: el }) : Object.assign(preset(lista[2][1]), { name: lista[2][0] }),
    Object.assign(preset('X'), { name: modelo ? 'Fúria de ' + modelo : 'Forma Completa', element: el })
  ];
  return golpes;
}

/**
 * Frutas de efeito: a lista de cada uma, pelo nome curto. Cinco golpes, na ordem em que abrem (ESTAGIOS). Elemento quando o golpe é
 * daquele elemento: "A:queimado@fogo".
 */
const POR_EFEITO = {
  'Humano, Modelo Nika': [['Soco Esticado', 'A'], ['Riso que Liberta', 'B:forca'], ['Corpo de Borracha', 'B:defesa'], ['Punho de Nuvem', 'A+'], ['Gigante Sorridente', 'X']],
  'Chama': [['Punho de Fogo', 'A@fogo'], ['Lança de Chamas', 'AD@fogo'], ['Muralha de Fogo', 'A:queimado@fogo'], ['Corpo de Chamas', 'B:defesa'], ['Erupção de Fogo', 'X@fogo']],
  'Gás': [['Nuvem de Gás', 'S:envenenado'], ['Gás Venenoso', 'A:envenenado'], ['Explosão de Gás', 'A+@fogo'], ['Corpo de Gás', 'B:defesa'], ['Planeta de Gás', 'X']],
  'Operação': [['Corte Cirúrgico', 'A'], ['Sala de Operação', 'B:foco'], ['Troca de Lugar', 'Ad:defesa'], ['Bisturi de Choque', 'A:atordoado@raio'], ['Operação Completa', 'X']],
  'Mochi': [['Punho de Mochi', 'A'], ['Mochi Grudento', 'Ad:velocidade'], ['Corpo de Mochi', 'B:defesa'], ['Chuva de Mochi', 'AD'], ['Mochi Gigante', 'X']],
  'Linha': [['Fio Cortante', 'A:sangrando'], ['Marionete', 'S:atordoado'], ['Teia de Linhas', 'Ad:velocidade'], ['Costura de Aço', 'B:defesa'], ['Gaiola de Linhas', 'X']],
  'Pata': [['Empurrão de Pata', 'A'], ['Pata de Ar', 'AD'], ['Pata que Tira a Dor', 'B:defesa'], ['Pata de Choque', 'A+'], ['Bomba de Pata', 'X']],
  'Gravidade': [['Puxão Gravitacional', 'A'], ['Esfera de Gravidade', 'AD'], ['Chão Pesado', 'S:atordoado'], ['Peso Esmagador', 'Ad:velocidade'], ['Meteoro Puxado', 'X@terra']],
  'Flor': [['Braços em Flor', 'A'], ['Pétalas Cortantes', 'AD'], ['Prisão de Braços', 'S:atordoado'], ['Florescer', 'B:defesa'], ['Jardim de Mãos', 'X']],
  'Separação': [['Corte que Separa', 'A'], ['Mãos Voadoras', 'AD'], ['Peças Soltas', 'B:defesa'], ['Desmontar', 'Ad:defesa'], ['Tempestade de Pedaços', 'X']],
  'Barreira': [['Empurrão de Barreira', 'A'], ['Parede', 'B:defesa'], ['Barreira Cortante', 'A:sangrando'], ['Prisão de Barreira', 'S:atordoado'], ['Muralha Total', 'X']],
  'Ressurreição': [['Osso Cortante', 'A'], ['Corpo Sem Peso', 'B:velocidade'], ['Alma Fria', 'A:congelado@gelo'], ['Canção dos Mortos', 'S:atordoado'], ['Volta do Além', 'X']],
  'Transparência': [['Mão Fantasma', 'AD'], ['Sumir no Ar', 'B:velocidade'], ['Susto', 'D:forca'], ['Golpe Sem Rosto', 'A+'], ['Ataque do Nada', 'X']],
  'Eco': [['Eco Cortante', 'A'], ['Grito que Volta', 'AD'], ['Eco Surdo', 'S:atordoado'], ['Passo Duplo', 'B:velocidade'], ['Avalanche de Ecos', 'X']],
  'Oxidação': [['Toque de Ferrugem', 'Ad:defesa'], ['Corroer', 'A:sangrando'], ['Ar Ácido', 'S:cego'], ['Casca de Óxido', 'B:defesa'], ['Ruína Total', 'X']],
  'Pó Branco': [['Lâmina de Pó', 'A'], ['Nuvem Branca', 'S:cego'], ['Pó nos Pulmões', 'A:envenenado'], ['Muralha de Pó', 'B:defesa'], ['Tempestade Branca', 'X']],
  'Escama Magnética': [['Escamas Voadoras', 'AD'], ['Puxar o Ferro', 'Ad:defesa'], ['Couraça de Escamas', 'B:defesa'], ['Corte de Escama', 'A:sangrando'], ['Chuva de Escamas', 'X']],
  'Pulso Sonoro': [['Estalo', 'AD'], ['Onda que Atordoa', 'S:atordoado'], ['Batida Grave', 'A+'], ['Ritmo de Guerra', 'B:forca'], ['Explosão Sonora', 'X']],
  'Vácuo Curto': [['Corte de Vácuo', 'A'], ['Sucção', 'Ad:velocidade'], ['Bolsão Sem Ar', 'S:atordoado'], ['Passo no Vácuo', 'B:velocidade'], ['Colapso do Vácuo', 'X']],
  'Pulso Magnético': [['Choque Magnético', 'A:atordoado@raio'], ['Puxão de Metal', 'Ad:defesa'], ['Repelir', 'AD'], ['Campo de Força', 'B:defesa'], ['Tempestade Magnética', 'X@raio']],
  'Instante': [['Golpe Instantâneo', 'AD'], ['Passo Adiantado', 'B:velocidade'], ['Congelar o Momento', 'S:atordoado'], ['Sequência Relâmpago', 'A+'], ['Instante Eterno', 'X']],
  'Atração': [['Laço Invisível', 'A'], ['Puxão', 'Ad:velocidade'], ['Ímã de Golpes', 'B:defesa'], ['Colisão', 'A+'], ['Atração Total', 'X']],
  'Repulsão': [['Empurrão Forte', 'A'], ['Onda Repulsora', 'AD'], ['Escudo Repulsor', 'B:defesa'], ['Arremesso', 'A:atordoado'], ['Repulsão Total', 'X']],
  'Pulso Cardíaco': [['Golpe no Ritmo', 'A'], ['Batida do Coração', 'B:forca'], ['Pulso no Peito', 'A:atordoado'], ['Sangue Quente', 'B:velocidade'], ['Coração Acelerado', 'X']],
  'Ressonância': [['Vibração', 'A'], ['Sintonia', 'B:foco'], ['Som que Quebra', 'Ad:defesa'], ['Tremor no Osso', 'S:atordoado'], ['Ressonância Total', 'X']],
  'Núcleo Pesado': [['Punho de Chumbo', 'A+'], ['Corpo Pesado', 'B:defesa'], ['Queda de Peso', 'A:atordoado'], ['Chão que Afunda', 'D:velocidade'], ['Núcleo Colapsado', 'X']],
  'Reação': [['Contragolpe', 'A'], ['Reflexo', 'B:velocidade'], ['Reação em Cadeia', 'AD'], ['Resposta em Dobro', 'A+'], ['Explosão de Reação', 'X']],
  'Mola Primordial': [['Soco de Mola', 'A'], ['Salto de Mola', 'B:velocidade'], ['Rebote', 'AD'], ['Mola Comprimida', 'A+'], ['Impulso Primordial', 'X']],
  'Inércia': [['Corpo em Movimento', 'A'], ['Parar o Golpe', 'B:defesa'], ['Freio', 'D:velocidade'], ['Embalo', 'A+'], ['Inércia Total', 'X']],
  'Peso Absoluto': [['Mão de Tonelada', 'A+'], ['Corpo Imóvel', 'B:defesa'], ['Pisar Forte', 'A:atordoado'], ['Afundar', 'D:velocidade'], ['Peso do Mundo', 'X']],
  'Eco de Passo': [['Chute que Ecoa', 'A'], ['Passo Duplo', 'B:velocidade'], ['Passos Falsos', 'D:foco'], ['Corrida de Ecos', 'AD'], ['Dança dos Ecos', 'X']],
  'Determinação': [['Golpe Decidido', 'A'], ['Não Cair', 'B:defesa'], ['Olhar Firme', 'D:forca'], ['Vontade de Ferro', 'B:forca'], ['Última Vontade', 'X']],
  'Eixo': [['Giro', 'A'], ['Pião', 'AD'], ['Eixo Firme', 'B:defesa'], ['Virar o Chão', 'S:atordoado'], ['Rodopio Total', 'X']],
  'Ruptura': [['Quebra-Guarda', 'A'], ['Rachar', 'Ad:defesa'], ['Fenda no Chão', 'S:atordoado'], ['Golpe que Parte', 'A+'], ['Ruptura Total', 'X']],
  'Aceleração': [['Golpe Veloz', 'A'], ['Arrancada', 'B:velocidade'], ['Rajada de Golpes', 'AD'], ['Velocidade Máxima', 'A+'], ['Além do Limite', 'X']],
  'Couraça Viva': [['Ombrada', 'A'], ['Couraça', 'B:defesa'], ['Espinhos da Couraça', 'A:sangrando'], ['Couraça Total', 'B:forca'], ['Fortaleza Viva', 'X']],
  'Espelho de Força': [['Devolver o Golpe', 'A'], ['Espelhar', 'B:defesa'], ['Confundir', 'D:foco'], ['Golpe Refletido', 'A+'], ['Espelho Total', 'X']],
  'Densidade': [['Punho Denso', 'A+'], ['Corpo Denso', 'B:defesa'], ['Peso Leve', 'B:velocidade'], ['Queda Densa', 'A:atordoado'], ['Massa Total', 'X']],
  'Impacto Direto': [['Soco Seco', 'A'], ['Onda de Impacto', 'AD'], ['Golpe Atordoante', 'A:atordoado'], ['Impacto', 'A+'], ['Impacto Máximo', 'X']],
  'Vórtice': [['Sugar', 'A'], ['Redemoinho', 'Ad:velocidade'], ['Vórtice Cortante', 'A:sangrando'], ['Olho do Vórtice', 'B:defesa'], ['Grande Vórtice', 'X@vento']],
  'Selo de Dor': [['Marca de Dor', 'A:sangrando'], ['Selar a Dor', 'B:defesa'], ['Dor Presa', 'S:atordoado'], ['Devolver a Dor', 'A+'], ['Selo Final', 'X']],
  'Divisão': [['Corte em Dois', 'A'], ['Duplo', 'AD'], ['Dividir o Golpe', 'B:defesa'], ['Separar Forças', 'D:forca'], ['Divisão Total', 'X']],
  'Foco Total': [['Golpe no Ponto', 'A'], ['Olhar Fechado', 'B:foco'], ['Desvio Fino', 'B:velocidade'], ['Contra-ataque Limpo', 'A+'], ['Foco Absoluto', 'X']],
  'Salto Gravitacional': [['Queda do Céu', 'A'], ['Salto Alto', 'B:velocidade'], ['Pisão', 'A:atordoado'], ['Corpo Leve', 'B:defesa'], ['Salto Final', 'X']],
  'Correnteza': [['Arrastar', 'A@agua'], ['Onda Corrente', 'AD@agua'], ['Puxada da Corrente', 'Ad:velocidade@agua'], ['Fluir', 'B:velocidade'], ['Grande Correnteza', 'X@agua']],
  'Corte de Pressão': [['Sopro Cortante', 'A'], ['Corte de Ar', 'AD'], ['Pressão Cortante', 'A:sangrando'], ['Lâmina Comprimida', 'A+'], ['Pressão Máxima', 'X']],
  'Ancoragem': [['Corrente de Âncora', 'Ad:velocidade'], ['Âncora', 'B:defesa'], ['Fincar o Pé', 'B:forca'], ['Golpe de Âncora', 'A+'], ['Âncora do Fundo', 'X']],
  'Alvo Fechado': [['Tiro Certo', 'AD'], ['Mira', 'B:foco'], ['Ponto Fraco', 'Ad:defesa'], ['Marca no Alvo', 'D:velocidade'], ['Alvo Final', 'X']],
  'Vigor': [['Golpe Vigoroso', 'A'], ['Força Crescente', 'B:forca'], ['Fôlego Novo', 'B:defesa'], ['Investida', 'A+'], ['Vigor Total', 'X']],
  'Gradiente': [['Rampa', 'A'], ['Passo Inclinado', 'B:velocidade'], ['Desequilibrar', 'S:atordoado'], ['Ladeira Abaixo', 'A+'], ['Gradiente Total', 'X']],
  'Ângulo Reto': [['Corte Reto', 'A'], ['Esquina', 'B:velocidade'], ['Golpe em Ângulo', 'Ad:defesa'], ['Cerca Reta', 'B:defesa'], ['Ângulo Perfeito', 'X']],
  'Distorção': [['Golpe Distorcido', 'A'], ['Visão Torta', 'S:cego'], ['Espaço Torto', 'B:velocidade'], ['Dobrar o Ar', 'AD'], ['Distorção Total', 'X']],
  'Escavação': [['Garra de Cavar', 'A'], ['Túnel', 'B:velocidade'], ['Chão que Cede', 'S:atordoado'], ['Emboscada de Baixo', 'A+'], ['Desabamento', 'X@terra']],
  'Empuxo': [['Empurrão de Baixo', 'A'], ['Flutuar', 'B:velocidade'], ['Jato', 'AD'], ['Subida Forte', 'A+'], ['Empuxo Total', 'X']],
  'Trava Física': [['Chave de Braço', 'A'], ['Trava', 'S:atordoado'], ['Braço Preso', 'Ad:forca'], ['Corpo Travado', 'B:defesa'], ['Trava Total', 'X']],
  'Alcance': [['Braço Longo', 'AD'], ['Golpe de Longe', 'A'], ['Pegar de Longe', 'Ad:velocidade'], ['Distância Segura', 'B:defesa'], ['Alcance Total', 'X']],
  'Eco Sonoro': [['Estouro Sonoro', 'AD'], ['Sonar', 'B:foco'], ['Grito', 'D:forca'], ['Eco que Atordoa', 'S:atordoado'], ['Tempestade de Som', 'X']],
  'Simetria': [['Golpe Simétrico', 'A'], ['Espelhar Passo', 'B:velocidade'], ['Dupla Face', 'B:defesa'], ['Quebrar a Simetria', 'Ad:defesa'], ['Simetria Perfeita', 'X']],
  'Distância': [['Afastar', 'AD'], ['Encurtar', 'A'], ['Distância Segura', 'B:defesa'], ['Aproximar de Repente', 'A+'], ['Distância Zero', 'X']],
  'Degrau Aéreo': [['Chute do Alto', 'A'], ['Pisar no Ar', 'B:velocidade'], ['Corrida no Céu', 'AD'], ['Queda em Degraus', 'A+'], ['Escada ao Céu', 'X']],
  'Imobilidade': [['Golpe Parado', 'A'], ['Corpo de Pedra', 'B:defesa'], ['Parar', 'S:atordoado'], ['Prender no Lugar', 'D:velocidade'], ['Silêncio Total', 'X']],
  'Presença': [['Golpe Imponente', 'A'], ['Passo à Frente', 'B:forca'], ['Olhar Pesado', 'D:forca'], ['Intimidar', 'S:atordoado'], ['Presença Total', 'X']],
  'Marcação': [['Marca Dupla', 'A'], ['Marcar', 'D:defesa'], ['Rastro', 'B:foco'], ['Golpe na Marca', 'A+'], ['Marca Final', 'X']],
  'Manopla Natural': [['Punho Duro', 'A'], ['Manopla', 'B:defesa'], ['Soco no Chão', 'A:atordoado'], ['Soco Quebra-Osso', 'A+'], ['Punho Final', 'X']],
  'Sumô': [['Empurrão de Sumô', 'A'], ['Postura de Lutador', 'B:defesa'], ['Pisada Sagrada', 'A:atordoado'], ['Agarrar e Jogar', 'A+'], ['Grande Empurrão', 'X']],
  'Ricochete': [['Golpe que Volta', 'AD'], ['Rebater', 'B:defesa'], ['Ricochete Duplo', 'A'], ['Tabela', 'A+'], ['Ricochete Sem Fim', 'X']],
  'Pêndulo': [['Balanço', 'A'], ['Ritmo do Pêndulo', 'B:velocidade'], ['Hipnose', 'S:atordoado'], ['Pêndulo Pesado', 'A+'], ['Grande Pêndulo', 'X']],
  'Pressão Marinha': [['Esmagar', 'A@agua'], ['Jato de Pressão', 'AD@agua'], ['Pressão do Fundo', 'Ad:velocidade@agua'], ['Corpo do Fundo', 'B:defesa'], ['Fossa Abissal', 'X@agua']],
  'Fio de Tensão': [['Fio Esticado', 'A:sangrando'], ['Corda Bamba', 'B:velocidade'], ['Laçar', 'Ad:velocidade'], ['Tensão Máxima', 'A+'], ['Teia de Tensão', 'X']],
  'Detonação Seca': [['Estalo Seco', 'A'], ['Mina', 'AD'], ['Fumaça de Pólvora', 'S:cego'], ['Explosão Curta', 'A+@fogo'], ['Grande Detonação', 'X@fogo']],
  'Cavidade': [['Golpe Oco', 'A'], ['Buraco no Chão', 'S:atordoado'], ['Vazio no Peito', 'Ad:forca'], ['Esconder-se', 'B:defesa'], ['Grande Cavidade', 'X']],
  'Triunfo': [['Golpe do Campeão', 'A'], ['Grito de Vitória', 'B:forca'], ['Orgulho', 'B:defesa'], ['Humilhar', 'D:forca'], ['Triunfo Final', 'X']],
  'Alívio': [['Golpe Leve', 'A'], ['Alívio', 'B:defesa'], ['Respirar Fundo', 'B:forca'], ['Soltar a Tensão', 'B:velocidade'], ['Alívio Total', 'X']],
  'Cortina': [['Golpe Atrás da Cortina', 'A'], ['Cortina de Pano', 'S:cego'], ['Esconder', 'B:defesa'], ['Puxar a Cortina', 'Ad:velocidade'], ['Fim do Ato', 'X']],
  'Palma-Lâmina': [['Corte Aberto', 'A'], ['Palma Cortante', 'A:sangrando'], ['Palma Dupla', 'AD'], ['Guarda de Lâmina', 'B:defesa'], ['Mil Palmas', 'X']],
  'Equilíbrio': [['Golpe Equilibrado', 'A'], ['Pés Firmes', 'B:defesa'], ['Desequilibrar', 'S:atordoado'], ['Centro', 'B:foco'], ['Equilíbrio Total', 'X']],
  'Fenda': [['Corte na Fenda', 'A'], ['Passo pela Fenda', 'B:velocidade'], ['Abrir Fenda', 'S:atordoado'], ['Cair na Fenda', 'Ad:velocidade'], ['Grande Fenda', 'X']],
  'Borracha': [['Soco Esticado', 'A'], ['Chicote de Borracha', 'AD'], ['Corpo de Balão', 'B:defesa'], ['Rajada de Socos', 'A+'], ['Punho Gigante', 'X']],
  'Pera de Corte em Vão': [['Corte no Vazio', 'A'], ['Guarda de Vento', 'B:defesa'], ['Fio no Ar', 'A:sangrando'], ['Corte Atrasado', 'A+'], ['Corte em Cadeia', 'X']],
  'Liso': [['Deslize', 'A'], ['Escorregar', 'B:velocidade'], ['Rasteira Lisa', 'Ad:velocidade'], ['Corpo Liso', 'B:defesa'], ['Pista Lisa', 'X']],
  'Bomba': [['Soco Bomba', 'A'], ['Bomba de Dedo', 'AD'], ['Fumaça da Bomba', 'S:cego'], ['Corpo Explosivo', 'A+@fogo'], ['Grande Explosão', 'X@fogo']],
  'Quilo': [['Queda de Dez Toneladas', 'A+'], ['Corpo Leve', 'B:velocidade'], ['Corpo de Chumbo', 'B:defesa'], ['Pisão Pesado', 'A:atordoado'], ['Mil Quilos', 'X']],
  'Mangaba de Palma Brotada': [['Palma Brotada', 'A'], ['Broto que Prende', 'Ad:velocidade'], ['Casca de Broto', 'B:defesa'], ['Espinho Brotado', 'A:sangrando'], ['Floresta de Palmas', 'X']],
  'Cera': [['Lança de Cera', 'A'], ['Armadura de Cera', 'B:defesa'], ['Cera que Prende', 'Ad:velocidade'], ['Cera Quente', 'A:queimado@fogo'], ['Cera Endurecida', 'X']],
  'Mastigação': [['Mordida', 'A'], ['Engolir', 'B:forca'], ['Mastigar o Aço', 'Ad:defesa'], ['Dentes de Ferro', 'A+'], ['Grande Mordida', 'X']],
  'Imitação': [['Copiar o Golpe', 'A'], ['Disfarce', 'B:defesa'], ['Copiar o Rosto', 'D:foco'], ['Golpe Emprestado', 'A+'], ['Cópia Perfeita', 'X']],
  'Lâmina': [['Braço Lâmina', 'A:sangrando'], ['Chuva de Lâminas', 'AD'], ['Guarda de Aço', 'B:defesa'], ['Corte Profundo', 'A+'], ['Mil Lâminas', 'X']],
  'Espinho': [['Espinho', 'A:sangrando'], ['Chuva de Espinhos', 'AD'], ['Corpo de Espinhos', 'B:defesa'], ['Espinho Longo', 'A+'], ['Floresta de Espinhos', 'X']],
  'Jaula': [['Barras que Esmagam', 'A'], ['Grade', 'B:defesa'], ['Jaula', 'S:atordoado'], ['Jaula Pequena', 'Ad:velocidade'], ['Prisão Sem Porta', 'X']],
  'Mola': [['Soco Mola', 'A'], ['Perna de Mola', 'B:velocidade'], ['Salto Mola', 'AD'], ['Mola Torcida', 'A+'], ['Mola Total', 'X']],
  'Lentidão': [['Golpe Lento', 'A'], ['Raio Lento', 'D:velocidade'], ['Tempo Arrastado', 'S:atordoado'], ['Passo Arrastado', 'Ad:velocidade'], ['Lentidão Total', 'X']],
  'Porta': [['Porta na Cara', 'A'], ['Porta no Ar', 'B:velocidade'], ['Passagem', 'AD'], ['Porta Trancada', 'B:defesa'], ['Porta para Lugar Nenhum', 'X']],
  'Baga': [['Baga Pesada', 'A'], ['Corpo em Bagas', 'B:defesa'], ['Chuva de Bagas', 'AD'], ['Bagas Grudadas', 'Ad:velocidade'], ['Cacho Gigante', 'X']],
  'Roda': [['Roda Girante', 'A'], ['Rolar', 'B:velocidade'], ['Roda Dupla', 'AD'], ['Atropelar', 'A+'], ['Roda Gigante', 'X']],
  'Cacau do Rastro Roubado': [['Golpe pelas Costas', 'A'], ['Pegada Falsa', 'B:velocidade'], ['Roubar o Rastro', 'D:velocidade'], ['Rastro Amargo', 'A:envenenado'], ['Sumiço', 'X']],
  'Invisibilidade': [['Mão Sem Dono', 'A'], ['Sumir', 'B:velocidade'], ['Susto', 'D:forca'], ['Golpe Invisível', 'A+'], ['Ataque Invisível', 'X']],
  'Pomo do Coice Manso': [['Coice', 'A'], ['Pé Firme', 'B:defesa'], ['Coice Manso', 'Ad:forca'], ['Patada Forte', 'A+'], ['Coice do Cavalo Bravo', 'X']],
  'Figo do Bisturi de Ar': [['Corte Fino', 'A'], ['Mão Leve', 'B:foco'], ['Bisturi de Ar', 'A:sangrando'], ['Incisão', 'Ad:defesa'], ['Cirurgia no Ar', 'X']],
  'Magnetismo': [['Chuva de Ferro', 'AD'], ['Escudo de Ferro', 'B:defesa'], ['Puxar o Aço', 'Ad:defesa'], ['Repelir Metal', 'A+'], ['Tempestade Magnética', 'X']],
  'Veneno': [['Mão Venenosa', 'A:envenenado'], ['Névoa Venenosa', 'S:envenenado'], ['Corpo Tóxico', 'B:defesa'], ['Dragão de Veneno', 'A+'], ['Inferno Venenoso', 'X']],
  'Hormônio': [['Golpe Inchado', 'A'], ['Dose de Força', 'B:forca'], ['Dose de Pressa', 'B:velocidade'], ['Dose Errada', 'S:atordoado'], ['Transformação', 'X']],
  'Tesoura': [['Corte de Tesoura', 'A'], ['Tesoura Dupla', 'AD'], ['Recorte', 'A:sangrando'], ['Cortar a Guarda', 'Ad:defesa'], ['Grande Tesourada', 'X']],
  'Coco do Chão Aberto': [['Coco Duro', 'A'], ['Casca de Coco', 'B:defesa'], ['Abrir o Chão', 'S:atordoado'], ['Chão que Engole', 'Ad:velocidade'], ['Chão Aberto', 'X@terra']],
  'Flutuação': [['Pedras no Ar', 'AD'], ['Flutuar', 'B:velocidade'], ['Levantar o Inimigo', 'S:atordoado'], ['Queda Solta', 'A+'], ['Ilha Flutuante', 'X']],
  'Lavagem': [['Torcer', 'A'], ['Jato de Água', 'AD@agua'], ['Espuma', 'S:cego'], ['Lavar a Vontade', 'D:forca'], ['Lavagem Total', 'X@agua']],
  'Alvo': [['Tiro no Alvo', 'AD'], ['Alvo Certo', 'B:foco'], ['Marcar o Alvo', 'D:defesa'], ['Acerto Fatal', 'A+'], ['Centro do Alvo', 'X']],
  'Roupa': [['Chicote de Pano', 'A'], ['Capa Dura', 'B:defesa'], ['Roupa que Prende', 'Ad:velocidade'], ['Roupa Pesada', 'D:velocidade'], ['Costura Viva', 'X']],
  'Brinquedo': [['Martelo de Brinquedo', 'A'], ['Soldado de Brinquedo', 'AD'], ['Corda de Pular', 'Ad:velocidade'], ['Virar Brinquedo', 'S:atordoado'], ['Exército de Brinquedos', 'X']],
  'Tangerina do Muro Claro': [['Empurrão de Muro', 'A'], ['Muro Claro', 'B:defesa'], ['Cerca', 'Ad:velocidade'], ['Muro que Cai', 'A+'], ['Fortaleza Clara', 'X']],
  'Costura': [['Agulha', 'A:sangrando'], ['Remendo', 'B:defesa'], ['Linha que Puxa', 'Ad:velocidade'], ['Costurar a Boca', 'S:atordoado'], ['Costura Total', 'X']],
  'Visão': [['Golpe Previsto', 'A'], ['Ver Antes', 'B:foco'], ['Olho no Golpe', 'B:velocidade'], ['Ponto Cego', 'Ad:defesa'], ['Visão Total', 'X']],
  'Arte': [['Pincelada', 'A'], ['Pintura Viva', 'AD'], ['Moldura', 'B:defesa'], ['Quadro que Prende', 'S:atordoado'], ['Obra-Prima', 'X']],
  'Jaqueta': [['Manga Longa', 'A'], ['Vestir a Jaqueta', 'B:defesa'], ['Abraço da Jaqueta', 'Ad:velocidade'], ['Jaqueta de Ferro', 'B:forca'], ['Armadura Viva', 'X']],
  'Maracujá de Estouro Fundo': [['Estouro', 'A'], ['Fruta que Estoura', 'AD'], ['Sementes Voadoras', 'S:cego'], ['Estouro Fundo', 'A+'], ['Grande Estouro', 'X']],
  'Nado': [['Emboscada no Chão', 'A'], ['Nadar no Chão', 'B:velocidade'], ['Puxar para o Fundo', 'Ad:velocidade'], ['Mergulho', 'A+'], ['Maré de Terra', 'X@terra']],
  'Bandeira': [['Golpe de Mastro', 'A'], ['Hastear Bandeira', 'B:forca'], ['Bandeira ao Vento', 'AD'], ['Mastro Fincado', 'B:defesa'], ['Bandeira de Guerra', 'X']],
  'Muco': [['Bola de Muco', 'A'], ['Muco Grudento', 'Ad:velocidade'], ['Corpo Viscoso', 'B:defesa'], ['Cuspe Pegajoso', 'S:cego'], ['Muco Total', 'X']],
  'Tonelada': [['Empurrão de Peso', 'A'], ['Corpo de Tonelada', 'B:defesa'], ['Queda de Tonelada', 'A:atordoado'], ['Soco de Tonelada', 'A+'], ['Mil Toneladas', 'X']],
  'Cura': [['Golpe Leve', 'A'], ['Fechar Feridas', 'B:defesa'], ['Tirar a Dor', 'B:forca'], ['Acalmar', 'D:forca'], ['Golpe Vital', 'X']],
  'Fio': [['Fio que Puxa', 'A'], ['Casulo de Fios', 'B:defesa'], ['Fio de Aço', 'A:sangrando'], ['Teia de Fios', 'Ad:velocidade'], ['Rede de Mil Fios', 'X']],
  'Jamelão de Chumbo Alto': [['Bala de Chumbo', 'AD'], ['Corpo de Chumbo', 'B:defesa'], ['Peso no Pé', 'D:velocidade'], ['Chumbo', 'A+'], ['Chuva de Chumbo', 'X']],
  'Biribá de Massa Elástica': [['Massa Esticada', 'A'], ['Corpo Elástico', 'B:defesa'], ['Massa que Prende', 'Ad:velocidade'], ['Bola de Massa', 'AD'], ['Massa Gigante', 'X']],
  'Doce': [['Bala Dura', 'AD'], ['Casca de Açúcar', 'B:defesa'], ['Doce Grudento', 'Ad:velocidade'], ['Calda Quente', 'A:queimado@fogo'], ['Tempestade de Doce', 'X']],
  'Biscoito': [['Biscoito Duro', 'A'], ['Soldado de Biscoito', 'AD'], ['Muralha de Biscoito', 'B:defesa'], ['Farelo nos Olhos', 'S:cego'], ['Exército de Biscoito', 'X']],
  'Livro': [['Livro Pesado', 'A'], ['Capítulo', 'B:foco'], ['Página Cortante', 'A:sangrando'], ['Fechar o Livro', 'S:atordoado'], ['Última Página', 'X']],
  'Creme': [['Bola de Creme', 'AD'], ['Corpo de Creme', 'B:defesa'], ['Creme Grudento', 'Ad:velocidade'], ['Creme Quente', 'A:queimado@fogo'], ['Onda de Creme', 'X']],
  'Espelho': [['Golpe do Espelho', 'A'], ['Reflexo', 'B:defesa'], ['Brilho no Olho', 'S:cego'], ['Espelho Cortante', 'A:sangrando'], ['Casa de Espelhos', 'X']],
  'Espremer': [['Espremer', 'A'], ['Sumo', 'B:forca'], ['Torcer o Braço', 'Ad:forca'], ['Aperto', 'S:atordoado'], ['Espremer Tudo', 'X']],
  'Memória': [['Golpe Lembrado', 'A'], ['Lembrar o Golpe', 'B:foco'], ['Esquecer', 'S:atordoado'], ['Memória de Dor', 'A+'], ['Memória Total', 'X']],
  'Mistura': [['Mão Misturada', 'A'], ['Corpo Misturado', 'B:defesa'], ['Misturar', 'Ad:defesa'], ['Mistura Venenosa', 'A:envenenado'], ['Grande Mistura', 'X']],
  'Empurrão': [['Empurrão', 'A'], ['Pé no Chão', 'B:defesa'], ['Empurrar para Longe', 'AD'], ['Empurrão Forte', 'A+'], ['Empurrão Total', 'X']],
  'Incentivo': [['Golpe Animado', 'A'], ['Incentivar', 'B:forca'], ['Grito de Ânimo', 'B:velocidade'], ['Desanimar', 'D:forca'], ['Incentivo Total', 'X']],
  'Maturação': [['Fruto Caído', 'A'], ['Amadurecer', 'B:forca'], ['Envelhecer o Golpe', 'D:velocidade'], ['Golpe Maduro', 'A+'], ['Maturação Total', 'X']],
  'Bolinho': [['Bolinho Duro', 'A'], ['Bolinho Voador', 'AD'], ['Comer um Bolinho', 'B:defesa'], ['Bolinho Quente', 'A:queimado@fogo'], ['Chuva de Bolinhos', 'X']],
  'Tempo': [['Golpe Adiantado', 'A'], ['Acelerar', 'B:velocidade'], ['Atrasar', 'D:velocidade'], ['Parar o Tempo', 'S:atordoado'], ['Fim do Tempo', 'X']],
  'Pincel': [['Traço', 'A'], ['Pintar Parede', 'B:defesa'], ['Tinta nos Olhos', 'S:cego'], ['Desenho Vivo', 'AD'], ['Obra Final', 'X']],
  'Cambuci de Risco Parado': [['Golpe Parado', 'A'], ['Parar o Risco', 'B:defesa'], ['Fio Parado', 'Ad:velocidade'], ['Risco no Chão', 'S:atordoado'], ['Risco Total', 'X']],
  'Cozinha': [['Cutelo', 'A:sangrando'], ['Banquete', 'B:forca'], ['Tempero nos Olhos', 'S:cego'], ['Panela Quente', 'A:queimado@fogo'], ['Grande Cozinha', 'X']],
  'Castelo': [['Torre', 'AD'], ['Muralha', 'B:defesa'], ['Portão Fechado', 'S:atordoado'], ['Ponte Levadiça', 'A+'], ['Castelo Inteiro', 'X']],
  'Força': [['Arremessar', 'A'], ['Braço Forte', 'B:forca'], ['Agarrar', 'Ad:velocidade'], ['Soco de Força', 'A+'], ['Força Total', 'X']],
  'Teleporte': [['Passo Curto', 'A'], ['Sumir e Aparecer', 'B:velocidade'], ['Troca de Lugar', 'Ad:foco'], ['Golpe de Surpresa', 'A+'], ['Teleporte Total', 'X']],
  'Doença': [['Toque Doente', 'A'], ['Febre', 'A:envenenado'], ['Tosse', 'D:forca'], ['Contágio', 'S:envenenado'], ['Peste', 'X']],
  'Cérebro': [['Golpe Calculado', 'A'], ['Pensar Rápido', 'B:foco'], ['Plano', 'B:velocidade'], ['Confundir', 'S:atordoado'], ['Mente Total', 'X']],
  'Idade': [['Golpe Velho', 'A'], ['Rejuvenescer', 'B:velocidade'], ['Envelhecer', 'D:velocidade'], ['Peso dos Anos', 'D:forca'], ['Cem Anos', 'X']],
  'Soro': [['Agulha de Soro', 'AD'], ['Soro de Força', 'B:forca'], ['Soro Calmante', 'B:defesa'], ['Soro Venenoso', 'A:envenenado'], ['Dose Total', 'X']],
  'Pergaminho': [['Pergaminho Cortante', 'A:sangrando'], ['Escudo de Papel', 'B:defesa'], ['Enrolar', 'Ad:velocidade'], ['Selo de Papel', 'S:atordoado'], ['Pergaminho Final', 'X']],
  'Corrente': [['Chicote de Corrente', 'A'], ['Corrente de Guarda', 'B:defesa'], ['Prender com Corrente', 'Ad:velocidade'], ['Corrente Pesada', 'A+'], ['Mil Correntes', 'X']],
  'Sono': [['Golpe Sonâmbulo', 'A'], ['Sono Leve', 'B:defesa'], ['Bocejo', 'D:velocidade'], ['Canção de Ninar', 'S:atordoado'], ['Sono Profundo', 'X']],
  'Som': [['Batida', 'A'], ['Onda Sonora', 'AD'], ['Grito', 'D:forca'], ['Som que Atordoa', 'S:atordoado'], ['Sinfonia', 'X']],
  'Arma': [['Braço Canhão', 'AD'], ['Corpo Blindado', 'B:defesa'], ['Braço Espada', 'A:sangrando'], ['Rajada de Balas', 'A+'], ['Arsenal', 'X']],
  'Silêncio': [['Golpe Mudo', 'A'], ['Passo Calado', 'B:velocidade'], ['Calar o Inimigo', 'D:forca'], ['Silenciar', 'S:atordoado'], ['Silêncio Total', 'X']],
  'Flecha': [['Flecha', 'AD'], ['Chuva de Flechas', 'A'], ['Flecha na Perna', 'Ad:velocidade'], ['Flecha Certeira', 'A+'], ['Mil Flechas', 'X']],
  'Ilha': [['Pedra da Ilha', 'AD@terra'], ['Chão da Ilha', 'B:defesa'], ['Maré da Ilha', 'Ad:velocidade@agua'], ['Terremoto da Ilha', 'A:atordoado@terra'], ['Ilha Inteira', 'X@terra']],
  'Chicote': [['Chicotada', 'A'], ['Laçar', 'Ad:velocidade'], ['Estalo do Chicote', 'D:forca'], ['Chicote Cortante', 'A:sangrando'], ['Tempestade de Chicote', 'X']],
  'Veículo': [['Carga', 'A'], ['Corpo de Máquina', 'B:defesa'], ['Acelerar', 'B:velocidade'], ['Atropelar', 'A+'], ['Carga Total', 'X']],
  'Licor': [['Garrafa', 'A'], ['Licor Forte', 'B:forca'], ['Bafo de Licor', 'S:cego'], ['Fogo de Licor', 'A:queimado@fogo'], ['Porre Total', 'X']],
  'Pressão': [['Empurrão de Ar', 'AD'], ['Aperto', 'Ad:defesa'], ['Pressão no Peito', 'S:atordoado'], ['Golpe de Pressão', 'A+'], ['Pressão Total', 'X']],
  'Noz de Grão Seco': [['Noz Dura', 'A'], ['Casca de Noz', 'B:defesa'], ['Grãos', 'AD'], ['Grão nos Olhos', 'S:cego'], ['Chuva de Grãos', 'X']],
  'Caju do Feixe Reto': [['Feixe', 'AD@luz'], ['Espelho de Luz', 'B:defesa'], ['Clarão', 'S:cego'], ['Feixe Reto', 'A+@luz'], ['Feixe Total', 'X@luz']],
  'Nêspera de Bafo Vivo': [['Sopro Forte', 'AD@vento'], ['Fôlego Cheio', 'B:defesa'], ['Bafo', 'S:cego'], ['Bafo Quente', 'A:queimado@fogo'], ['Bafo Vivo', 'X']],
  'Floresta': [['Galho', 'A'], ['Casca de Árvore', 'B:defesa'], ['Raízes', 'Ad:velocidade@terra'], ['Espinhos da Mata', 'A:sangrando'], ['Floresta Inteira', 'X@terra']]
};

/** Lista escrita à mão. Golpe de ataque sem elemento escrito leva o da fruta (Cortina é sombra, e o golpe dela também). */
function porEfeito(nome, elFruta) {
  const lista = POR_EFEITO[nomeCurto(nome)];
  if (!lista) return null;
  return lista.map(([name, code]) => {
    const [c, el] = code.split('@');
    const g = Object.assign(preset(c), { name });
    const e = el || (g.kind === 'ataque' ? elFruta : null);
    if (e) g.element = e;
    return g;
  });
}

/** O elemento que o nome da fruta sugere (null = nenhum). Só escolhe o jeito dos golpes; o elemento de verdade é o do códex. */
export function elementoDaFruta(nome) {
  return (ELEMENTOS.find(([, re]) => re.test(nomeCurto(nome))) || [null])[0];
}

/** É fera (Zoan)? Pelo "Modelo" no nome, ou pelo bicho sozinho. */
function ehFera(nome) {
  const N = nomeCurto(nome);
  return /,\s*Modelo/.test(N) || Boolean(POR_BICHO[N]);
}

/**
 * Os golpes de uma fruta, prontos para o jogo: id, nome, estágio em que abre e a frase da cena.
 * @param {string} nome nome da fruta no códex
 * @param {number} indice posição no FRUITS_CATALOG (vira o id: FRT-0238-1)
 * @param {string|null} [el] elemento da fruta no códex
 */
export function golpesDaFruta(nome, indice, el = null) {
  const tema = el || elementoDaFruta(nome);
  const golpes = porEfeito(nome, el) || (ehFera(nome) ? porBicho(nome, tema, el) : null) || (tema ? porElemento(nome, tema, el) : null);
  if (!golpes) return null;
  return golpes.map((g, i) => {
    const out = Object.assign({ id: 'FRT-' + String(indice).padStart(4, '0') + '-' + (i + 1), stage: ESTAGIOS[i] }, g);
    if (!out.element) delete out.element;
    return out;
  });
}

/**
 * A coleção GOLPES_FRUTAS do códex: um registro por fruta, na ordem do FRUITS_CATALOG. Toda fruta precisa ter golpes,
 * e toda lista escrita em POR_EFEITO precisa ter fruta: nome errado vira problema do códex, não golpe perdido.
 * @param {{name: string, element?: string|null}[]} frutas
 * @returns {{golpes: object[], problemas: string[]}}
 */
export function montarGolpesFrutas(frutas) {
  const onde = 'scripts/codex/golpes-frutas.mjs';
  const problemas = [];
  const golpes = frutas.map((f, i) => {
    const lista = golpesDaFruta(f.name, i, f.element || null);
    if (!lista) problemas.push(`${f.name}: fruta sem golpes; escreva a lista dela em POR_EFEITO (${onde})`);
    return { fruta: f.name, golpes: lista || [] };
  });
  const curtos = new Set(frutas.map(f => nomeCurto(f.name)));
  for (const k of Object.keys(POR_EFEITO)) if (!curtos.has(k)) problemas.push(`POR_EFEITO "${k}": não existe fruta com esse nome no códex (${onde})`);
  return { golpes, problemas };
}
