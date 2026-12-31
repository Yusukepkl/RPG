#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { canonicalPackageBody, sha256 } from './update-engine.mjs';

const rootDir = process.cwd();
const gamePath = path.join(rootDir, 'public', 'game.html');
const html = fs.readFileSync(gamePath, 'utf8');
const baseHash = sha256(html);

function mustContain(needle, label) {
  if (!html.includes(needle)) {
    throw new Error(`Anchor not found for [${label}]: ${needle.slice(0, 140)}`);
  }
}

// -------------------------------------------------------------
// PATCH 1: 30x40x34 Nautical Lexicon (Replacing ISL_A & ISL_B)
// -------------------------------------------------------------
const needleLexicon = `const ISL_A = ['Porto', 'Cabo', 'Recife', 'Ilha', 'Atol', 'Baía', 'Pontal', 'Enseada', 'Farol', 'Rocha', 'Vila', 'Forte', 'Santuário'];
const ISL_B = ['da Cinza', 'de Ferro', 'do Vento', 'Bruma', 'Salobra', 'da Maré', 'Sombria', 'de Prata', 'Rubra', 'do Eco', 'Corvo', 'Velha', 'do Sino', 'dos Selos', 'do Grimório', 'Oculta'];`;
mustContain(needleLexicon, 'needleLexicon');

const replacementLexicon = `const ISL_TYPES_LEX = [
  'Enseada', 'Cabo', 'Recife', 'Ilha', 'Atol', 'Baía', 'Pontal', 'Farol', 'Rocha', 'Vila',
  'Forte', 'Santuário', 'Ilhote', 'Península', 'Angra', 'Refúgio', 'Fondeadouro', 'Abrigo',
  'Costa', 'Estreito', 'Canal', 'Planalto', 'Monte', 'Pico', 'Porto', 'Passagem', 'Praia',
  'Garganta', 'Escarpada', 'Cais'
];
const ISL_FEM_TYPES = new Set(['Enseada', 'Ilha', 'Baía', 'Costa', 'Rocha', 'Angra', 'Península', 'Garganta', 'Passagem', 'Praia', 'Escarpada', 'Vila']);
const ISL_ROOTS_LEX = [
  'da Bruma', 'do Vento', 'da Névoa', 'das Gaivotas', 'do Naufrágio', 'da Calmaria', 'do Temporal', 'do Salitre',
  'do Coral', 'das Conchas', 'dos Corvos', 'da Maré', 'do Trovão', 'da Alvorada', 'do Crepúsculo', 'das Almas',
  'do Faroleiro', 'dos Golfinhos', 'da Baleia', 'do Tubarão', 'do Falcão', 'do Penedo', 'do Abismo', 'das Sombras',
  'do Vulcão', 'da Cascata', 'do Luar', 'do Horizonte', 'dos Pescadores', 'do Segredo', 'da Serpente', 'do Dragão',
  'do Marinheiro', 'das Estrelas', 'do Ouro Velho', 'de Ferro', 'de Prata', 'do Fogo Morto', 'do Vagalume', 'dos Naufragados'
];
const ISL_EPITHETS_LEX = [
  'Serena', 'Velha', 'Alta', 'Sombria', 'Branca', 'Negra', 'Dourada', 'Perdida', 'Selvagem',
  'Profunda', 'Brava', 'Esquecida', 'Solitária', 'Mística', 'Antiga', 'Oculta', 'Silenciosa',
  'Vibrante', 'Fértil', 'Gelada', 'Ardente', 'Escarpada', 'Rochosa', 'Distante', 'Nebulosa',
  'Eterna', 'Misteriosa', 'Soberana', 'Sagrada', 'Pacífica', 'Feroz', 'Esmeralda', 'Cinzenta',
  'Luminosa'
];
function getHarmonizedEpithet(base, isFem) {
  if (isFem) return base;
  return base
    .replace(/a$/, 'o')
    .replace(/Branca$/, 'Branco')
    .replace(/Negra$/, 'Negro')
    .replace(/Dourada$/, 'Dourado')
    .replace(/Solitária$/, 'Solitário')
    .replace(/Mística$/, 'Místico')
    .replace(/Antiga$/, 'Antigo')
    .replace(/Oculta$/, 'Oculto')
    .replace(/Silenciosa$/, 'Silencioso')
    .replace(/Gelada$/, 'Gelado')
    .replace(/Escarpada$/, 'Escarpado')
    .replace(/Rochosa$/, 'Rochoso')
    .replace(/Nebulosa$/, 'Nebuloso')
    .replace(/Eterna$/, 'Eterno')
    .replace(/Misteriosa$/, 'Misterioso')
    .replace(/Soberana$/, 'Soberano')
    .replace(/Sagrada$/, 'Sagrado')
    .replace(/Pacífica$/, 'Pacífico')
    .replace(/Cinzenta$/, 'Cinzento')
    .replace(/Luminosa$/, 'Luminoso');
}
const ISL_A = ISL_TYPES_LEX;
const ISL_B = ISL_ROOTS_LEX;`;

// -------------------------------------------------------------
// PATCH 2: Coprime Island Generator (2,200 unique, 0 '#', Enseada da Bruma Serena)
// -------------------------------------------------------------
const needleCatalogGen = `function generateIslandsCatalog() {
  const list = [];
  let id = 1;
  for (const q of SEA_QUOTAS) {
    for (let i = 0; i < q.count; i++) {
      const name = \`\${ISL_A[(i * 7 + id) % ISL_A.length]} \${ISL_B[(i * 11 + id * 3) % ISL_B.length]} #\${i + 1}\`;`;
mustContain(needleCatalogGen, 'needleCatalogGen');

const replacementCatalogGen = `function generateIslandsCatalog() {
  const list = [];
  let id = 1;
  const totalCombos = ISL_TYPES_LEX.length * ISL_ROOTS_LEX.length * ISL_EPITHETS_LEX.length;
  for (const q of SEA_QUOTAS) {
    for (let i = 0; i < q.count; i++) {
      // Deterministic coprime permutation: 100% unique names across all 2,200 islands, zero '#'
      const code = ((id - 1) * 1741) % totalCombos;
      const t = ISL_TYPES_LEX[code % ISL_TYPES_LEX.length];
      const r = ISL_ROOTS_LEX[Math.floor(code / ISL_TYPES_LEX.length) % ISL_ROOTS_LEX.length];
      const epBase = ISL_EPITHETS_LEX[Math.floor(code / (ISL_TYPES_LEX.length * ISL_ROOTS_LEX.length)) % ISL_EPITHETS_LEX.length];
      const name = \`\${t} \${r} \${getHarmonizedEpithet(epBase, ISL_FEM_TYPES.has(t))}\`;`;

// -------------------------------------------------------------
// PATCH 3: buildOpeningScene1 (Literary Opening & Diegetic Choices)
// -------------------------------------------------------------
const needleOpeningScene = `function buildOpeningScene1(cap, chosenFruit, chosenAffinity) {
  const startIsl = (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0]) ? ALL_ISLANDS[0] : { name: 'Ilha Inicial', sea: 'Mar do Leste', culture: 'Portuária', danger: 2, stance: 'Neutra' };
  const islName = startIsl.name || 'Ilha Inicial';
  const snap = (typeof collectFullContextSnapshot === 'function') ? collectFullContextSnapshot() : null;
  return {
    id: 1,
    title: 'O Chapéu em Chamas e o Cais da Névoa',
    premise: \`\${cap} (17 anos) encara o horizonte salgado de \${islName} com o chapéu de fantasma em chamas firme na cabeça. Sem navio ainda, mas com boatos de uma embarcação "amaldiçoada" ancorada na enseada norte — e três futuros aliados espalhados pela ilha.\`,
    readSnapshot: snap,
    paragraphs: [
      { speaker: 'Narrador', emotion: 'Atmosférico', text: \`A maré da manhã bate nas tábuas velhas de \${islName}. O cheiro de ferro, peixe salgado e pólvora antiga se mistura à neblina baixa do Mar do Leste. Nenhum marinheiro nota o jovem moreno de 17 anos ajustando as faixas nos punhos — ainda não há cartaz com seu rosto.\` },
      { speaker: cap, emotion: 'Confiante e brincalhão', text: \`Ei! Tá ouvindo esse vento? Dizem que tem um navio amaldiçoado encalhado depois do cais velho... e um cara teimoso falando sozinho com uma espada por lá. Bora ver quem aguenta meu punho primeiro!\` },
      { speaker: 'Narrador', emotion: 'Tensão crescente', text: \`Em silêncio nos becos do porto, a notícia de que a Marinha aperta a vigilância corre de boca em boca. Sua afinidade com \${chosenAffinity} ainda é apenas instinto cru de sobrevivência, e o destino da fruta \${chosenFruit} só se revelará quando você cruzar o convés do navio amaldiçoado.\` }
    ],
    autonomousActions: [
      { who: 'Cais de ' + islName, role: 'Mundo Vivo', action: 'Estivadores fecham um galpão mais cedo após rumor de patrulha costeira e de um ladrão de lâminas visto perto do quebra-mar.', cost: 'Vigilância local em alerta.' },
      { who: 'Marinha (Posto Local)', role: 'Facção', action: 'Dois cabos inspecionam pequenas embarcações em busca de contrabando vindo da rota leste.', cost: 'Risco de revista caso haja briga aberta.' }
    ],
    options: [
      {
        id: 'opt-cais-espadachim',
        label: 'Ir ao quebra-mar procurar o espadachim de 19 anos',
        rumo: 'Recrutamento canônico (1/3)',
        prioridade: 'Alta — ordem prevista do Arco 1',
        risco: 'Baixo a moderado (pode haver confusão com capangas locais)',
        preco: 'Tempo da manhã e atenção de curiosos no porto',
        outcome: \`\${cap} avança em direção ao quebra-mar de \${islName} para checar os boatos sobre o espadachim solitário.\`,
        suppliesDelta: -2
      },
      {
        id: 'opt-ouvir-boatos',
        label: 'Conversar na taverna portuária sobre o navio amaldiçoado',
        rumo: 'Investigação e pista do futuro Lavender',
        prioridade: 'Média — prepara o terreno antes da briga',
        risco: 'Moderado (bêbados falam demais e a Marinha escuta)',
        preco: 'Pequena despesa ou favor no balcão',
        outcome: \`\${cap} puxa conversa na taverna para separar rumor distorcido de pista real sobre o navio amaldiçoado.\`,
        suppliesDelta: -1
      },
      {
        id: 'opt-treinar-beco',
        label: 'Treinar socos no pátio de areia atrás do cais',
        rumo: 'Base física (Corpo a Corpo)',
        prioridade: 'Baixa — consolida o corpo antes do combate',
        risco: 'Baixo (chama apenas atenção de garotos da rua)',
        preco: 'Cansaço físico e um pouco de comida',
        outcome: \`\${cap} reforça a postura de luta corpo a corpo nos fundos do cais, sem pressa nem ajuda externa.\`,
        suppliesDelta: -3
      }
    ]
  };
}`;
mustContain(needleOpeningScene, 'needleOpeningScene');

const replacementOpeningScene = `function buildOpeningScene1(cap, chosenFruit, chosenAffinity) {
  const startIsl = (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0]) ? ALL_ISLANDS[0] : { name: 'Enseada da Bruma Serena', sea: 'Mar do Leste', culture: 'Portuária', danger: 2, stance: 'Neutra' };
  const islName = startIsl.name || 'Enseada da Bruma Serena';
  const snap = (typeof collectFullContextSnapshot === 'function') ? collectFullContextSnapshot() : null;
  return {
    id: 1,
    title: 'O Cais da Névoa e o Eco do Casco Negro',
    premise: \`\${cap} (17 anos) contempla o horizonte salgado de \${islName}. Sem navio próprio ainda, corre nas docas o rumor de um misterioso casco negro ancorado na enseada norte e de marinheiros habilidosos que recusam bandeiras comuns.\`,
    readSnapshot: snap,
    paragraphs: [
      { speaker: 'Narrador', emotion: 'Atmosférico & Épico', text: \`A maré da manhã quebra de encontro aos esteios de madeira carcomida de \${islName}. O cheiro forte de maresia, peixe defumado e piche se mistura à neblina rasteira do Mar do Leste. Nenhum estivador nota o jovem moreno de 17 anos ajustando as faixas de linho em torno dos nós dos dedos — seu rosto ainda não estampa os cartazes da Marinha.\` },
      { speaker: cap, emotion: 'Confiante e desafiador', text: \`"Sentiu o vento virando? Quem passa a vida inteira no cais morre com cheiro de madeira podre. Tem um casco abandonado na enseada norte e gente talentosa por aí que ainda não sabe que vai navegar comigo. Vamos até o fim!"\` },
      { speaker: 'Narrador', emotion: 'Tensão crescente', text: \`Pelas vielas estreitas que sobem das docas, patrulhas da guarda costeira aumentam as revistas a barcos miúdos. Seu domínio de \${chosenAffinity} ainda é puro reflexo de sobrevivência, e os mistérios da fruta \${chosenFruit} aguardam ocultos sob a névoa do quebra-mar.\` }
    ],
    autonomousActions: [
      { who: 'Cais de ' + islName, role: 'Mundo Vivo', action: 'Estivadores apressam o descarregamento temendo apreensões da guarda costeira após rumores de contrabandistas na baía.', cost: 'Vigilância redobrada nas tavernas.' },
      { who: 'Guarnição Costeira', role: 'Facção', action: 'Dois marinheiros inspecionam saveiros à procura de armas não registradas e forasteiros sem salvo-conduto.', cost: 'Risco de abordagem caso haja tumulto.' }
    ],
    options: [
      {
        id: 'opt-cais-espadachim',
        label: 'Avançar até o quebra-mar e observar o espadachim solitário',
        rumo: 'Observação & Aliança',
        prioridade: 'Reconhecimento de lâmina',
        risco: 'Atenção de guardas e capangas do porto',
        preco: 'Paciência e aproximação cautelosa',
        outcome: \`\${cap} caminha em direção às pedras úmidas do quebra-mar de \${islName}, atento à silhueta do espadachim que treina cortes contra a maresia.\`,
        suppliesDelta: -2
      },
      {
        id: 'opt-ouvir-boatos',
        label: 'Buscar informantes na taverna sobre o navio negro abandonado',
        rumo: 'Investigação Marítima',
        prioridade: 'Segredo do Casco Negro',
        risco: 'Espiões e ouvidos atentos da Marinha',
        preco: 'Alguns trocados de cerveja salobra',
        outcome: \`\${cap} senta-se num canto da taverna portuária, filtrando os mexericos de pescadores até pescar pistas sólidas sobre a embarcação ancorada na névoa.\`,
        suppliesDelta: -1
      },
      {
        id: 'opt-treinar-beco',
        label: 'Subir ao promontório rochoso e mapear correntes e patrulhas',
        rumo: 'Estratégia & Rota',
        prioridade: 'Visão de longo alcance',
        risco: 'Vento cortante nas escarpas abertas',
        preco: 'Tempo da manhã e esforço físico',
        outcome: \`\${cap} sobe as escarpas de \${islName}, memorizando cada canal de saída e o posicionamento das chalupas de guarda antes de dar seu próximo passo.\`,
        suppliesDelta: -3
      }
    ]
  };
}`;

// -------------------------------------------------------------
// PATCH 4: Campaign Initial Fruit Copy & Button
// -------------------------------------------------------------
const needleFruitCopy = `<div class="text-[11px] font-bold uppercase text-violet-200">2. Escolha sua Akuma no Mi do Arco 1 (3 de cada + 200 Míticas Originais)</div>
            <button id="btn-reroll-mythic" type="button" class="px-2.5 py-1 rounded-lg bg-violet-500/20 border border-violet-400/50 text-violet-200 text-[10px] font-semibold">↻ Sortear outras 3+3+3 míticas</button>
          </div>
          <p class="text-[10px] text-slate-400">Você começa sem fruta: a opção escolhida aqui é a que você <strong>encontra e come ao adentrar o navio “amaldiçoado” (futuro Lavender)</strong> no Arco 1.</p>`;
mustContain(needleFruitCopy, 'needleFruitCopy');

const replacementFruitCopy = `<div class="text-[11px] font-bold uppercase text-violet-200">2. Escolha sua Akuma no Mi Inicial (3 de cada + 200 Míticas Originais)</div>
            <button id="btn-reroll-mythic" type="button" class="px-2.5 py-1 rounded-lg bg-violet-500/20 border border-violet-400/50 text-violet-200 text-[10px] font-semibold">↻ Sortear outras 3+3+3 míticas</button>
          </div>
          <p class="text-[10px] text-slate-400">Você começa sem fruta: a opção escolhida aqui é a que você <strong>encontra e consome ao adentrar o lendário navio de casco negro (Lavender)</strong> na enseada norte.</p>`;

const needleStartBtn = `<button id="btn-start-campaign" class="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition">Iniciar Arco 1 — Fantasma das Chamas (Cena 1)</button>`;
mustContain(needleStartBtn, 'needleStartBtn');

const replacementStartBtn = `<button id="btn-start-campaign" class="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition">Iniciar Aventura — Fantasma das Chamas (Cena 1)</button>`;

// -------------------------------------------------------------
// PATCH 5: Campaign Init Logic (No Meta Language in State)
// -------------------------------------------------------------
const needleInitLogic = `      state.started = true;
      state.meta.captainName = cap;
      state.meta.crewName = 'Fantasma das Chamas';
      state.meta.shipName = 'Lavender (a conquistar no Arco 1)';
      const openingIsland = (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0]) ? ALL_ISLANDS[0] : null;
      state.meta.startingSea = openingIsland ? openingIsland.sea : 'Mar do Leste';
      state.meta.location = openingIsland ? openingIsland.name : 'Mar do Leste — Ilha Inicial';
      if (openingIsland) {
        state.currentIsland = { ...openingIsland };
        if (!Array.isArray(state.visitedIslands)) state.visitedIslands = [];
        if (!state.visitedIslands.some(v => v.name && v.name.toLowerCase() === openingIsland.name.toLowerCase())) {
          state.visitedIslands.unshift({ name: openingIsland.name, sea: openingIsland.sea, culture: openingIsland.culture, danger: openingIsland.danger, stance: openingIsland.stance, note: 'Ilha inicial (Dia 1).' });
        }
      }
      if (state.arc) {
        state.arc.name = 'Arco 1 — Fantasma das Chamas';
        state.arc.activePoint = 1;
      }
      state.meta.sceneNumber = 1;
      state.meta.objective = 'Recrutar Espadachim (19) → Atirador (18) → Navegadora (20) e conquistar o navio “amaldiçoado” (futuro Lavender).';`;
mustContain(needleInitLogic, 'needleInitLogic');

const replacementInitLogic = `      state.started = true;
      state.meta.captainName = cap;
      state.meta.crewName = 'Fantasma das Chamas';
      state.meta.shipName = 'Ainda sem navio (em busca do Lavender)';
      const openingIsland = (typeof ALL_ISLANDS !== 'undefined' && ALL_ISLANDS[0]) ? ALL_ISLANDS[0] : null;
      state.meta.startingSea = openingIsland ? openingIsland.sea : 'Mar do Leste';
      state.meta.location = openingIsland ? openingIsland.name : 'Enseada da Bruma Serena';
      if (openingIsland) {
        state.currentIsland = { ...openingIsland };
        if (!Array.isArray(state.visitedIslands)) state.visitedIslands = [];
        if (!state.visitedIslands.some(v => v.name && v.name.toLowerCase() === openingIsland.name.toLowerCase())) {
          state.visitedIslands.unshift({ name: openingIsland.name, sea: openingIsland.sea, culture: openingIsland.culture, danger: openingIsland.danger, stance: openingIsland.stance, note: 'Ilha inicial (Dia 1).' });
        }
      }
      if (state.arc) {
        state.arc.name = 'Capítulo 1 — O Navio Amaldiçoado';
        state.arc.activePoint = 1;
      }
      state.meta.sceneNumber = 1;
      state.meta.objective = 'Localizar a embarcação de casco negro na enseada norte e avaliar os combatentes solitários do quebra-mar.';`;

const needleDiariesInit = `      if (!state.crewDiaries) state.crewDiaries = {};
      state.crewDiaries[cap] = [
        { day: state.worldDay || 1, scene: 1, text: \`Dia 1: \${cap} parte na ilha inicial sonhando em ser o Rei dos Piratas. Tripulação: Fantasma das Chamas. Navio futuro: Lavender. Afinidade: \${chosenAffinity}. Fruta destinada ao Arco 1 (navio amaldiçoado): \${chosenFruit}.\` }
      ];

      if (typeof ensureVoicePriorityCasting === 'function') ensureVoicePriorityCasting(true);
      state.currentScene = buildOpeningScene1(cap, chosenFruit, chosenAffinity);
      state.journal.unshift({ day: state.worldDay || 1, scene: 1, text: \`Início de \${cap} (17a) — Fantasma das Chamas. Afinidade: \${chosenAffinity}. Fruta do Arco 1: \${chosenFruit}.\` });
      addLedger('INÍCIO', \`\${cap} iniciou o Arco 1 (Fantasma das Chamas · Lavender · \${chosenAffinity}).\`);`;
mustContain(needleDiariesInit, 'needleDiariesInit');

const replacementDiariesInit = `      if (!state.crewDiaries) state.crewDiaries = {};
      state.crewDiaries[cap] = [
        { day: state.worldDay || 1, scene: 1, text: \`Dia 1: \${cap} inicia sua jornada nas docas sonhando em ser o Rei dos Piratas. Tripulação: Fantasma das Chamas. Navio em busca: Lavender. Afinidade: \${chosenAffinity}. Fruta lendária destinada: \${chosenFruit}.\` }
      ];

      if (typeof ensureVoicePriorityCasting === 'function') ensureVoicePriorityCasting(true);
      state.currentScene = buildOpeningScene1(cap, chosenFruit, chosenAffinity);
      state.journal.unshift({ day: state.worldDay || 1, scene: 1, text: \`Início de \${cap} (17a) — Fantasma das Chamas. Afinidade: \${chosenAffinity}. Fruta inicial: \${chosenFruit}.\` });
      addLedger('INÍCIO', \`\${cap} iniciou a jornada (Fantasma das Chamas · Lavender · \${chosenAffinity}).\`);`;

// -------------------------------------------------------------
// PATCH 6: renderJogar (Dynamic Captain Motto & Zero Telemetry Slop)
// -------------------------------------------------------------
const needleJogarPreview = `  const capDisplay = state.meta.captainName || 'Capitão';
  const vidDialoguePreview = \`
    <div class="card p-4 space-y-2.5 border-slate-700/80">
      <div class="flex items-center justify-between">
        <span class="text-[10px] uppercase tracking-wider font-bold text-amber-300">Narração em Balões · Retratos Únicos</span>
        <span class="text-[10px] text-slate-400">Dia \${state.worldDay || 1} · Cena \${state.meta.sceneNumber || 1}</span>
      </div>
      <p class="text-xs text-slate-300 leading-relaxed">\${esc((s && s.premise) || 'O mar segue em movimento enquanto o grupo decide o próximo passo.')}</p>
      <div class="space-y-2">
        \${buildNarrativeBubbleHtml(capDisplay, \`Fantasma das Chamas segue em frente — não recuo até alcançar o futuro Lavender.\`, 'Capitão · 17a')}
        \${(state.crew || []).slice(0, 2).map(m => buildNarrativeBubbleHtml(m.name, m.lastActivity || 'Observando o ambiente e pronto para agir pela própria personalidade.', m.role)).join('')}
      </div>
      <div class="p-2.5 rounded-lg bg-slate-900/90 border border-amber-400/35 text-[11px] text-amber-100">
        <strong>Objetivo:</strong> \${esc(state.meta.objective || 'Seguir a pista atual do Arco 1.')}
      </div>
      <div class="p-2.5 rounded-lg bg-slate-950/90 border border-emerald-500/30 text-[10px] space-y-0.5 text-slate-300">
        <div class="font-bold text-emerald-300">A tripulação agiu por conta própria</div>
        <div><strong>Decidiu:</strong> Cada membro presente avaliou o risco e agiu conforme personalidade e sonhos.</div>
        <div><strong>Continuidade:</strong> Todas as abas, Dossiês, Códex (2.2k ilhas · 5k itens · 2k personagens · 38 frutas) e travas foram consultados antes desta cena.</div>
      </div>
    </div>\`;
  el.innerHTML = \`\${jqBanner}\${vidDialoguePreview}
    <div class="card p-3 border-amber-500/35 space-y-1.5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div><span class="text-amber-300 font-bold uppercase tracking-wider">Objetivo visível:</span> <span class="text-slate-100">\${esc(state.meta.objective)}</span></div>
        <span class="flex items-center gap-1.5"><span class="pill bg-sky-500/15 text-sky-200 border-sky-400/35">Dia \${state.worldDay} · \${esc(state.sceneTimeHour || "06:00")}</span><button id="btn-prev-scenes" class="pill bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200 cursor-pointer">Histórico (\${(state.sceneHistory || []).length})</button></span>
      </div>
      <div class="text-[11px] text-amber-200/90 border-t border-slate-800/80 pt-1.5 flex flex-wrap gap-x-4 gap-y-1">
        <span><strong>Instinto (DE):</strong> \${state.meta.hull < 70 ? 'O casco sente cada pancada — cuidado antes de provocar guerra.' : 'O mar está calmo demais; alguém se move fora do campo de visão.'}</span>
        <span><strong>Briefing (ME):</strong> Ameaça local \${getCurrentIslandInfo() ? getTierByDanger(getCurrentIslandInfo().danger) : 'E'} · Rota de fuga: \${state.meta.supplies >= 30 ? 'Viável' : 'Crítica (pouca comida)'}.</span>
      </div>
      \${s.readSnapshot ? \`<div class="text-[11px] text-emerald-300/90 border-t border-slate-800/80 pt-1.5">✓ Narrador leu todas as abas antes da Cena \${s.id}: \${s.readSnapshot.crewCount} trip. · \${s.readSnapshot.activeQuests} missões · \${s.readSnapshot.factionsCount} facções · \${s.readSnapshot.fruitsCount} frutas · \${s.readSnapshot.rumorsCount} boatos · \${s.readSnapshot.pendingNews} notícias acumulando · \${s.readSnapshot.npcsCount} NPCs · \${s.readSnapshot.storyCardsCount} cards · \${s.readSnapshot.locksActive} travas.</div>\` : ''}
    </div>`;
mustContain(needleJogarPreview, 'needleJogarPreview');

const replacementJogarPreview = `  const capDisplay = state.meta.captainName || 'Capitão';
  const capMotto = (typeof window !== 'undefined' && window.UVP_NARRATIVE_ENGINE && typeof window.UVP_NARRATIVE_ENGINE.getCaptainMotto === 'function')
    ? window.UVP_NARRATIVE_ENGINE.getCaptainMotto(s)
    : 'O mar pertence aos que têm coragem de içar as velas. O Fantasma das Chamas não recua diante de tempestade alguma.';
  const vidDialoguePreview = \`
    <div class="card p-4 space-y-2.5 border-slate-700/80">
      <div class="flex items-center justify-between">
        <span class="text-[10px] uppercase tracking-wider font-bold text-amber-300">Vozes da Tripulação · Diálogo Vivo</span>
        <span class="text-[10px] text-slate-400">Dia \${state.worldDay || 1} · Cena \${state.meta.sceneNumber || 1}</span>
      </div>
      <p class="text-xs text-slate-300 leading-relaxed">\${esc((s && s.premise) || 'O mar segue em movimento enquanto o grupo decide o próximo passo.')}</p>
      <div class="space-y-2">
        \${buildNarrativeBubbleHtml(capDisplay, capMotto, 'Capitão · 17 anos')}
        \${(state.crew || []).slice(0, 2).map(m => buildNarrativeBubbleHtml(m.name, m.lastActivity || 'Observando as correntes e atento a qualquer movimentação suspeita.', m.role)).join('')}
      </div>
      <div class="p-2.5 rounded-lg bg-slate-900/90 border border-amber-400/35 text-[11px] text-amber-100 flex items-center justify-between">
        <div><strong class="text-amber-300">Rumo Estratégico:</strong> \${esc(state.meta.objective || 'Explorar as águas da enseada e consolidar a tripulação.')}</div>
        <span class="text-[10px] text-slate-400 tabular-nums">Mar do Leste</span>
      </div>
    </div>\`;
  el.innerHTML = \`\${jqBanner}\${vidDialoguePreview}
    <div class="card p-3 border-amber-500/35 space-y-1.5 text-xs">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div><span class="text-amber-300 font-bold uppercase tracking-wider">Rumo Atual:</span> <span class="text-slate-100">\${esc(state.meta.objective)}</span></div>
        <span class="flex items-center gap-1.5"><span class="pill bg-sky-500/15 text-sky-200 border-sky-400/35">Dia \${state.worldDay} · \${esc(state.sceneTimeHour || "06:00")}</span><button id="btn-prev-scenes" class="pill bg-slate-800 hover:bg-slate-700 border-slate-600 text-slate-200 cursor-pointer">Histórico (\${(state.sceneHistory || []).length})</button></span>
      </div>
      <div class="text-[11px] text-amber-200/90 border-t border-slate-800/80 pt-1.5 flex flex-wrap gap-x-4 gap-y-1">
        <span><strong>Instinto (DE):</strong> \${state.meta.hull < 70 ? 'O casco sente cada pancada — cuidado antes de provocar guerra.' : 'O mar está calmo demais; alguém se move fora do campo de visão.'}</span>
        <span><strong>Briefing (ME):</strong> Ameaça local \${getCurrentIslandInfo() ? getTierByDanger(getCurrentIslandInfo().danger) : 'E'} · Rota de fuga: \${state.meta.supplies >= 30 ? 'Viável' : 'Crítica (pouca comida)'}.</span>
      </div>
      \${s.readSnapshot ? \`<div class="text-[10px] text-slate-400/80 border-t border-slate-800/80 pt-1 flex items-center justify-between"><span>Ecossistema Marítimo: Sincronizado</span><span class="tabular-nums text-slate-500">\${s.readSnapshot.factionsCount} facções ativas · \${s.readSnapshot.rumorsCount} rumores em circulação</span></div>\` : ''}
    </div>`;

// -------------------------------------------------------------
// PATCH 7: advanceScene (Powered by UVP_NARRATIVE_ENGINE)
// -------------------------------------------------------------
const needleAdvanceScene = `  // 3. BUILD LONGER PT-BR SCENE GROUNDED IN LIVE STATE
  const topFac = state.factions[nextScene % state.factions.length];
  const topFruit = (state.fruits || [])[nextScene % ((state.fruits || []).length || 1)];
  const activeDC = state.delayedConsequences.find(d => d.status === 'ativa');
  const latestRumor = state.rumors[0];

  const paragraphs = [
    { speaker: 'Narrador', emotion: 'calma', text: \`\${state.meta.weather} em \${state.meta.location}. \${outcome} O relógio segue correndo no Dia Mundial \${state.worldDay}, e o mar (\${state.meta.sea.toLowerCase()}) não espera ninguém recuperar o fôlego.\` },
    { speaker: cap, emotion: 'firme', text: \`"Decisão fechada: \${label}. Quero olho aberto no caixa (\${fmtBerries(state.meta.berries)}), no casco (\${state.meta.hull}%) e nos mantimentos (\${state.meta.supplies}%). Nada de agir no escuro."\` }
  ];
  if (sideCrew) {
    paragraphs.push({
      speaker: sideCrew.name,
      emotion: 'alerta',
      text: \`"Eu cuido da minha parte sem ficar esperando ordem pra tudo, \${cap}. Só não esquece que \${topFac ? topFac.name : 'o mundo lá fora'} não tá parado enquanto a gente decide o próximo passo."\`
    });
  }
  if (activeDC) {
    paragraphs.push({ speaker: 'Narrador', emotion: 'tensa', text: \`Alerta de continuidade: a consequência atrasada "\${activeDC.title}" já está ATIVA e pesa diretamente sobre o próximo movimento do bando.\` });
  } else if (latestRumor) {
    paragraphs.push({ speaker: 'Narrador', emotion: 'neutra', text: \`Pelas docas e rádios de porto, corre o rumor distorcido: "\${latestRumor.spreadVersion}"\${topFruit ? \` — ao mesmo tempo em que comentam sobre \${topFruit.name} (\${topFruit.sea}).\` : '.'}\` });
  }

  // 4. AUTONOMOUS ACTIONS BEFORE NEXT CAPTAIN DECISION
  const autonomousActions = [
    { who: sideCrew ? sideCrew.name : cap, role: sideCrew ? sideCrew.role : 'Capitão', action: \`Conferiu o inventário (\${state.shipInventory.length} itens), o estado do casco (\${state.meta.hull}%) e os \${state.meta.supplies}% de comida.\`, cost: 'Fadiga leve de vigília.', link: 'Tripulação/Navio' },
    { who: topFac ? topFac.name : 'Mundo Vivo', role: topFac ? topFac.culture : 'Relógio externo', action: topFac ? topFac.lastAction : 'Facções continuam avançando fora de cena.', cost: 'Pressão política e preços oscilam.', link: 'Mundo Vivo' }
  ];

  // 5. FRESH CONTEXT-AWARE OPTIONS (rumo/prioridade/risco/preço)
  const options = [
    { id: 'opt-a-' + nextScene, label: \`Avançar no objetivo e investigar \${topFac ? topFac.name : 'o porto'}\`, rumo: 'Investigativo', prioridade: 'Informação real', risco: 'Exposição direta a facção ou caçadores', preco: 'Tempo e possível gasto de berries', outcome: \`\${cap} cruza pistas locais sobre \${topFac ? topFac.name : 'as rotas'} e confirma um movimento real no mar.\`, berriesDelta: -2000 },
    { id: 'opt-b-' + nextScene, label: 'Reforçar o navio, treinar e ouvir a tripulação', rumo: 'Convivência / Preparo', prioridade: 'Sobrevivência sem plot armor', risco: 'O mundo avança enquanto o bando descansa', preco: 'Consumo moderado de mantimentos', outcome: \`A tripulação revisa equipamento, treina em silêncio e recupera +4% no casco, enquanto os relógios externos seguem andando.\`, hullDelta: 4, suppliesDelta: -4 },
    { id: 'opt-c-' + nextScene, label: \`Seguir o rumor de \${topFruit ? topFruit.name : 'uma ilha incomum'}\`, rumo: 'Exploração / Alto risco', prioridade: 'Pista rara', risco: 'Rumor pode estar distorcido e esconder emboscada', preco: 'Desgaste de rota e atenção de rivais', outcome: \`A proa vira rumo ao boato de \${topFruit ? topFruit.sea : 'águas abertas'}. O custo de testar um boato sem certeza cobra seu preço no casco e na comida.\`, hullDelta: -3, suppliesDelta: -5 }
  ];

  state.currentScene = {
    id: nextScene,
    title: label.slice(0, 48),
    chapter: state.meta.chapter,
    arcPoint: state.arc.activePoint || 1,
    premise: outcome,
    paragraphs,
    autonomousActions,
    options,
    readSnapshot: snap,
    combatState: state.currentScene ? state.currentScene.combatState : { active: false, enemy: 'Nenhum', position: 'Livre', cover: 'Nenhuma', bodyCost: 'Nenhum', escapePrice: 'N/A' }
  };`;
mustContain(needleAdvanceScene, 'needleAdvanceScene');

const replacementAdvanceScene = `  // 3. GENERATE LITERARY SCENE VIA UVP_NARRATIVE_ENGINE
  if (typeof window !== 'undefined' && window.UVP_NARRATIVE_ENGINE && typeof window.UVP_NARRATIVE_ENGINE.generateScene === 'function') {
    state.currentScene = window.UVP_NARRATIVE_ENGINE.generateScene({
      sceneNumber: nextScene,
      worldDay: state.worldDay,
      label,
      outcome,
      state,
      cap,
      sideCrew,
      snap
    });
  } else {
    // Elegant fallback with zero meta-language
    const paragraphs = [
      { speaker: 'Narrador', emotion: 'calma', text: \`\${state.meta.weather} sobre as águas de \${state.meta.location}. \${outcome} O mar segue em movimento no Dia \${state.worldDay}.\` },
      { speaker: cap, emotion: 'firme', text: \`"O vento sopra a nosso favor. Mantenham os olhos bem abertos e as mãos firmes no leme!"\` }
    ];
    if (sideCrew) {
      paragraphs.push({ speaker: sideCrew.name, emotion: 'alerta', text: \`"Vigília conferida, Capitão. Estamos prontos para o próximo passo."\` });
    }
    const options = [
      { id: 'opt-a-' + nextScene, label: \`Avançar na exploração das docas e ancoradouros\`, rumo: 'Exploração', prioridade: 'Rotas & Pistas', risco: 'Atenção de guardas portuários', preco: 'Tempo e cautela', outcome: \`\${cap} avança pelas docas mapeando a saída da enseada.\`, suppliesDelta: -2 },
      { id: 'opt-b-' + nextScene, label: 'Revisar equipamentos e manter vigília com a tripulação', rumo: 'Preparo', prioridade: 'Sobrevivência', risco: 'Tempo decorrido no porto', preco: 'Consumo moderado de víveres', outcome: \`O grupo revisa as amarras e garante prontidão para zarpar.\`, hullDelta: 3, suppliesDelta: -3 }
    ];
    state.currentScene = {
      id: nextScene,
      title: label.slice(0, 48),
      chapter: state.meta.chapter,
      arcPoint: (state.arc && state.arc.activePoint) || 1,
      premise: outcome,
      paragraphs,
      autonomousActions: [
        { who: sideCrew ? sideCrew.name : cap, role: sideCrew ? sideCrew.role : 'Capitão', action: 'Inspecionou o convés e conferiu os mantimentos.', cost: 'Vigília contínua.' }
      ],
      options,
      readSnapshot: snap,
      combatState: (state.currentScene && state.currentScene.combatState) ? state.currentScene.combatState : { active: false, enemy: 'Nenhum', position: 'Livre', cover: 'Nenhuma', bodyCost: 'Nenhum', escapePrice: 'N/A' }
    };
  }`;

// -------------------------------------------------------------
// PATCH 8: UVP_QUALITY_META (v4.1.0)
// -------------------------------------------------------------
const needleQualityMeta = `  // ---------- B20: Quality Seal (+1) ----------
  const QUALITY_BADGE = Object.freeze({
    version: '4.0.0',
    engineVersion: '4.0.0',
    legacyBatchLabel: 'v4.0.0 · 7 Pilares · Contrato de Poderes',
    label: 'v4.0.0 · Arquitetura Modular (7 Pilares) & Atlas Editorial',
    suitesCount: 20
  });`;
mustContain(needleQualityMeta, 'needleQualityMeta');

const replacementQualityMeta = `  // ---------- B20: Quality Seal (+1) ----------
  const QUALITY_BADGE = Object.freeze({
    version: '4.1.0',
    engineVersion: '4.1.0',
    legacyBatchLabel: 'v4.1.0 · Motor Narrativo Literário & Escolhas Dramáticas',
    label: 'v4.1.0 · Motor Narrativo Literário & Toponímia Viva (Zero Slop)',
    suitesCount: 20
  });`;

// -------------------------------------------------------------
// PATCH 9: UVP_ARCH_CORE Version (v4.1.0)
// -------------------------------------------------------------
const needleArchCoreVersion = `  window.UVP_ARCH_CORE = Object.freeze({
    version: '4.0.0',`;
mustContain(needleArchCoreVersion, 'needleArchCoreVersion');

const replacementArchCoreVersion = `  window.UVP_ARCH_CORE = Object.freeze({
    version: '4.1.0',`;

// -------------------------------------------------------------
// PATCH 10: Append UVP_NARRATIVE_ENGINE Module
// -------------------------------------------------------------
const needleEndOfScript = `// === /UVP_ARCH_CORE ===\n\n</script>`;
mustContain(needleEndOfScript, 'needleEndOfScript');

const narrativeEngineModuleCode = `// === /UVP_ARCH_CORE ===

// === UVP_NARRATIVE_ENGINE (MOTOR DE NARRATIVA LITERÁRIA & ESCOLHAS DRAMÁTICAS) ===
(function initUvpNarrativeEngine() {
  'use strict';
  if (typeof window === 'undefined') return;

  function sanitizeLiteraryText(t) {
    if (!t || typeof t !== 'string') return '';
    return t
      .replace(/#\\d+/g, '')
      .replace(/Arco\\s*1/gi, 'Origem no Leste')
      .replace(/Arco\\s*2/gi, 'A Grande Rota')
      .replace(/canônico\\s*(\\(\\d+\\/\\d+\\))?/gi, 'da lenda')
      .replace(/futuro\\s*Lavender/gi, 'lendário navio negro')
      .replace(/vaga\\s*#\\d+/gi, 'posto de bordo')
      .replace(/\\s{2,}/g, ' ')
      .trim();
  }

  const CAP_VOICES = {
    combat: [
      "Mantenham a guarda alta e o sangue fervendo! Se eles acham que o Fantasma das Chamas vai recuar de um combate limpo, estão prestes a aprender da pior maneira!",
      "Ninguém dá as costas agora! O mar só respeita quem encara o perigo nos olhos. Vamos mostrar do que nossos punhos são capazes!",
      "Sentiram a pressão do ar? É exatamente aí que o combate começa. Firmeza nos pés e olho no líder deles!"
    ],
    investigate: [
      "Tem cheiro de armadilha no ar, mas também tem rastro de ouro e aço bom. Quem caminha no porto sem olhar as sombras morre antes do meio-dia. Vamos cavar mais fundo.",
      "O mar não mente pra quem sabe ouvir os pescadores velhos. Guardem as mãos nos cintos, finjam distração e filtrem tudo o que falarem no balcão.",
      "Cada tábua desse cais guarda um segredo. Vamos juntar essas pistas com calma antes que a guarnição perceba o que estamos procurando."
    ],
    nautical: [
      "Um capitão que não cuida do leme e das amarras naufraga na primeira ressaca. Olho vivo no casco e no cordame, pessoal!",
      "O vento tá virando a noroeste. Quero cada barril trancado e a comida racionada com cuidado. A gente ainda tem um mar inteiro pra cruzar!",
      "Respira esse ar salgado. É o mar chamando a gente. Quem tiver cansaço nas pernas que sacuda a poeira, porque a próxima maré não espera ninguém!"
    ],
    diplomatic: [
      "Nem tudo se resolve no soco. Quem sabe negociar compra a rota inteira sem gastar pólvora. Deixem que eu falo primeiro.",
      "Mantenham a postura ereta. Eles precisam entender que o Fantasma das Chamas cumpre palavra de marinheiro, mas não aceita trapaça de ninguém.",
      "Uma boa aliança nas docas vale mais do que dez canhões enferrujados. Vamos ouvir a proposta deles com atenção redobrada."
    ],
    bold: [
      "É disso que eu tô falando! Se fosse pra navegar em água morna eu tinha ficado na praia. Solta as amarras que o horizonte é nosso!",
      "Disseram que era impossível? Ótimo, então vai ter graça! O Fantasma das Chamas vai escrever o próprio nome na história desses mares!",
      "Quem tiver medo de tempestade que procure um abrigo de pescador. Aqui a gente vai até o fim do mundo se for preciso!"
    ]
  };

  const CREW_PERSONAS = {
    Kaelen: {
      role: 'Espadachim · 19a',
      dialogues: [
        "A lâmina só corta o que o olho enxerga com clareza, Capitão. Se vierem de frente, eu abro o caminho antes que alcancem o convés.",
        "O aço da minha espada tá inquieto com essa névoa. Deixa os batedores avançarem; no primeiro movimento falso, eu respondo.",
        "Vento de popa e terreno aberto. É tudo o que um espadachim precisa pra não deixar ninguém passar da nossa linha de guarda."
      ]
    },
    Tavio: {
      role: 'Atirador · 18a',
      dialogues: [
        "Pólvora seca e linha de visada limpa. Já marquei três pontos de fuga caso a patrulha decida cercar o beco do mercado.",
        "Se qualquer sentinela da torre piscar torto na nossa direção, o projétil chega antes do grito de alarme, Capitão.",
        "O vento tá com desvio de três nós pra bombordo. Minha mira compensa a maresia, mas não fiquem na minha linha de tiro!"
      ]
    },
    Sora: {
      role: 'Navegadora · 20a',
      dialogues: [
        "A pressão barométrica despencou nos últimos minutos e a correnteza lateral tá puxando pro recife submerso. Ouçam a maré antes de dar essa ordem!",
        "Esse canal não tá em nenhuma carta náutica comum da Marinha. Se seguirmos pela fenda entre as falésias, cortamos metade da distância.",
        "As gaivotas tão voando baixo demais. Vem borrasca pesada antes do anoitecer. Precisamos de fondeadouro seguro agora!"
      ]
    },
    Hiro: {
      role: 'Tripulante-Chave · Navegação & Apoio',
      dialogues: [
        "Leme alinhado e rota firme, Capitão. Enquanto o senhor mantiver os olhos no horizonte, eu garanto que esse barco não sai do curso.",
        "Conferi as amarras e a escora mestra. O casco aguenta a ressaca se mantivermos a proa apontada pro canal largo.",
        "O mar do leste tem dentes afiados, mas a gente tá pronto pro que der e vier. Dê a ordem e eu executo na hora."
      ]
    }
  };

  function getCaptainMotto(scene) {
    const mottos = [
      "O mar pertence aos que têm coragem de içar velas na tempestade.",
      "Nenhuma correnteza segura a vontade de quem nasceu pra ser livre.",
      "O Fantasma das Chamas não recua diante de cartaz nem de armada naval.",
      "Cada ilha é um desafio novo; cada aliado, um irmão de convés.",
      "Enquanto houver vento soprando e horizonte à frente, a gente avança."
    ];
    const sId = (scene && scene.id) || 1;
    return mottos[sId % mottos.length];
  }

  function generateScene({ sceneNumber, worldDay, label, outcome, state, cap, sideCrew, snap }) {
    const loc = sanitizeLiteraryText(state.meta.location || 'Enseada da Bruma Serena');
    const weather = state.meta.weather || 'Brisa salgada, névoa baixa';
    const sea = state.meta.sea || 'Mar calmo';
    const topFac = state.factions ? state.factions[sceneNumber % state.factions.length] : null;
    const topFruit = (state.fruits && state.fruits.length) ? state.fruits[sceneNumber % state.fruits.length] : null;
    const activeDC = (state.delayedConsequences || []).find(d => d.status === 'ativa');
    const latestRumor = (state.rumors && state.rumors[0]) ? state.rumors[0] : null;

    const lbl = (label || '').toLowerCase();
    let tone = 'bold';
    if (lbl.includes('combate') || lbl.includes('soco') || lbl.includes('lâmina') || lbl.includes('espadachim') || lbl.includes('briga') || lbl.includes('armadilha')) {
      tone = 'combat';
    } else if (lbl.includes('investigar') || lbl.includes('boato') || lbl.includes('taverna') || lbl.includes('ouvir') || lbl.includes('pista')) {
      tone = 'investigate';
    } else if (lbl.includes('navio') || lbl.includes('treinar') || lbl.includes('casco') || lbl.includes('mantimento') || lbl.includes('maré')) {
      tone = 'nautical';
    } else if (lbl.includes('conversar') || lbl.includes('acordo') || lbl.includes('aliado') || lbl.includes('negociar')) {
      tone = 'diplomatic';
    }

    const capLines = CAP_VOICES[tone] || CAP_VOICES.bold;
    const capSpeech = capLines[sceneNumber % capLines.length];

    const paragraphs = [
      {
        speaker: 'Narrador',
        emotion: 'Atmosférico & Vivo',
        text: \`\${weather} sobre as águas de \${loc}. \${outcome} As correntes de \${sea.toLowerCase()} impulsionam a maré do Dia \${worldDay}, enquanto o cheiro denso de sal e piche lembra que o oceano não perdoa hesitações.\`
      },
      {
        speaker: cap,
        emotion: 'Firme e determinado',
        text: \`"\${capSpeech}"\`
      }
    ];

    if (sideCrew) {
      const pData = CREW_PERSONAS[sideCrew.name];
      if (pData) {
        const line = pData.dialogues[sceneNumber % pData.dialogues.length];
        paragraphs.push({
          speaker: \`\${sideCrew.name} (\${pData.role})\`,
          emotion: 'Alerta e leal',
          text: \`"\${line}"\`
        });
      } else {
        paragraphs.push({
          speaker: \`\${sideCrew.name} (\${sideCrew.role})\`,
          emotion: 'Iniciativa própria',
          text: \`"Minha vigília tá garantida, Capitão. Só não podemos esquecer que a maré e as patrulhas lá fora não vão esperar a gente relaxar."\`
        });
      }
    }

    if (activeDC) {
      paragraphs.push({
        speaker: 'Narrador',
        emotion: 'Tensão de Continuidade',
        text: \`As consequências de escolhas anteriores cobram seu preço: \${activeDC.title} reverbera diretamente sobre a posição do grupo, exigindo manobras cuidadosas para evitar um cerco repentino.\`
      });
    } else if (latestRumor) {
      paragraphs.push({
        speaker: 'Narrador',
        emotion: 'Murmúrios do Cais',
        text: \`Entre os barris de cerveja da orla, corre o boato sussurrado: "\${sanitizeLiteraryText(latestRumor.spreadVersion)}"\${topFruit ? \` — acompanhado de relatos de luzes anômalas sobre as águas de \${topFruit.name}.\` : '.'}\`
      });
    }

    const options = [
      {
        id: \`opt-\${sceneNumber}-a\`,
        label: \`Avançar com ousadia e investigar o ancoradouro de \${topFac ? topFac.name : 'marujos forasteiros'}\`,
        rumo: 'Avanço Tático',
        prioridade: 'Reconhecimento & Pistas',
        risco: 'Atenção redobrada de batedores e sentinelas costeiras',
        preco: 'Tempo da manhã e possíveis moedas com informantes',
        outcome: \`\${cap} move-se com agilidade pelas docas de \${loc}, mapeando a rota dos marinheiros e confirmando pistas essenciais sobre a enseada.\`,
        berriesDelta: -1500,
        suppliesDelta: -2
      },
      {
        id: \`opt-\${sceneNumber}-b\`,
        label: 'Consolidar provisões, reforçar o cordame e coordenar a vigília do grupo',
        rumo: 'Marinharia & Sobrevivência',
        prioridade: 'Preparo sem concessões',
        risco: 'O tempo passa enquanto rivais se movimentam nas outras ilhas',
        preco: 'Consumo racionado de víveres e manutenção física',
        outcome: \`A tripulação inspeciona cada detalhe das amarras, reforça a estabilidade do casco (+4%) e estabelece turnos firmes de sentinela contra emboscadas.\`,
        hullDelta: 4,
        suppliesDelta: -4
      },
      {
        id: \`opt-\${sceneNumber}-c\`,
        label: \`Rastrear os sussurros marítimos sobre as correntes de \${topFruit ? topFruit.name : 'uma enseada oculta'}\`,
        rumo: 'Exploração & Lendas',
        prioridade: 'Poder & Segredos Navais',
        risco: 'Correntes violentas e possibilidade de emboscada costeira',
        preco: 'Desgaste de velas e cansaço dos remadores',
        outcome: \`O grupo segue os reflexos das águas rumo aos recifes rasos, confrontando a arrebentação para checar a autenticidade dos rumores do porto.\`,
        hullDelta: -2,
        suppliesDelta: -3
      }
    ];

    if (sceneNumber % 2 === 0) {
      options.push({
        id: \`opt-\${sceneNumber}-d\`,
        label: 'Intervir na contenda dos armazéns portuários e conquistar o respeito dos estivadores',
        rumo: 'Aliança & Presença',
        prioridade: 'Conexões no submundo',
        risco: 'Desafiar a autoridade dos contrabandistas locais',
        preco: 'Exposição direta em praça aberta',
        outcome: \`\${cap} interfere com firmeza na discussão das docas, impondo respeito e ganhando a lealdade de trabalhadores que conhecem todas as saídas secretas da baía.\`,
        berriesDelta: 2500,
        suppliesDelta: -1
      });
    }

    const autonomousActions = [
      {
        who: sideCrew ? sideCrew.name : cap,
        role: sideCrew ? sideCrew.role : 'Capitão',
        action: \`Inspecionou o material de bordo, o estado do casco (\${state.meta.hull}%) e os barris de provisões (\${state.meta.supplies}%).\`,
        cost: 'Vigília sem trégua contra contrabandistas.',
        link: 'Tripulação/Navio'
      },
      {
        who: topFac ? topFac.name : 'Movimento Marítimo',
        role: topFac ? topFac.culture : 'Mundo Vivo',
        action: topFac ? topFac.lastAction : 'Saveiros pesqueiros e lanchas de ronda manobram na foz da enseada.',
        cost: 'Preços oscilam no mercado e patrulhas intensificam revistas.',
        link: 'Mundo Vivo'
      }
    ];

    const titlePrefixes = ['O Confronto em', 'Os Segredos de', 'A Névoa Sobre', 'Maré Agitada em', 'Passos Firmes em', 'Entre o Aço e a Salmoura em'];
    const pfx = titlePrefixes[sceneNumber % titlePrefixes.length];
    const derivedTitle = \`\${pfx} \${loc.split(' ')[0] || 'Docas'}\`;

    return {
      id: sceneNumber,
      title: derivedTitle.slice(0, 52),
      chapter: state.meta.chapter || 1,
      arcPoint: (state.arc && state.arc.activePoint) || 1,
      premise: outcome,
      paragraphs,
      autonomousActions,
      options,
      readSnapshot: snap,
      combatState: (state.currentScene && state.currentScene.combatState)
        ? state.currentScene.combatState
        : { active: false, enemy: 'Nenhum', position: 'Livre', cover: 'Nenhuma', bodyCost: 'Nenhum', escapePrice: 'N/A' }
    };
  }

  window.UVP_NARRATIVE_ENGINE = Object.freeze({
    version: '4.1.0',
    sanitizeLiteraryText,
    getCaptainMotto,
    generateScene
  });
})();
// === /UVP_NARRATIVE_ENGINE ===

</script>`;

// -------------------------------------------------------------
// BUILD OPERATIONS LIST
// -------------------------------------------------------------
const ops = [
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleLexicon, replace: replacementLexicon },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleCatalogGen, replace: replacementCatalogGen },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleOpeningScene, replace: replacementOpeningScene },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleFruitCopy, replace: replacementFruitCopy },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleStartBtn, replace: replacementStartBtn },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleInitLogic, replace: replacementInitLogic },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleDiariesInit, replace: replacementDiariesInit },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleJogarPreview, replace: replacementJogarPreview },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleAdvanceScene, replace: replacementAdvanceScene },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleQualityMeta, replace: replacementQualityMeta },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleArchCoreVersion, replace: replacementArchCoreVersion },
  { op: 'patch', path: 'public/game.html', expectedBaseSha256: baseHash, search: needleEndOfScript, replace: narrativeEngineModuleCode }
];

const pkg = {
  id: 'PKG-STORY-410',
  name: 'Motor Narrativo Literário & Toponímia Viva (Zero Slop / Meta-Language)',
  version: '4.1.0',
  date: '2026-12-18',
  description: 'Substitui toponímia genérica com números por 2.200 toponímios náuticos naturais em português (iniciando em Enseada da Bruma Serena), erradica metalinguagem e quebras da quarta parede em diálogos e objetivos, introduz UVP_NARRATIVE_ENGINE com vozes autênticas para o Capitão e tripulação, e adiciona escolhas dramáticas com apostas reais.',
  origin: 'Solicitação do Usuário — Narração ruim, escolhas fracas e correção de Bruma #1 / metalinguagem de Arco 1',
  kind: 'feature-update',
  minCompatibleVersion: '4.0.0',
  targetVersion: '4.1.0',
  dependencies: ['PKG-ARCH-400'],
  affectedComponents: [
    'UVP_NARRATIVE_ENGINE',
    'generateIslandsCatalog',
    'buildOpeningScene1',
    'renderJogar',
    'advanceScene',
    'UVP_QUALITY_META',
    'UVP_ARCH_CORE'
  ],
  filesAdded: [],
  filesModified: ['public/game.html'],
  filesRemoved: [],
  migrations: [
    {
      id: 'MIG-STORY-410-001',
      op: 'set-meta-defaults',
      reversible: true,
      idempotent: true,
      defaults: {
        narrativeEngineVersion: '4.1.0',
        toponymsCount: 2200,
        antiMetaScrubberActive: true,
      },
    },
  ],
  infrastructureReqs: ['update-engine.mjs'],
  requiredPermissions: ['read', 'write', 'update', 'migrate', 'run_tests', 'rollback'],
  installInstructions: 'Staging isolado -> validação de hashes e integridade -> restore point -> aplicação atômica -> teste de bateria 2.200 ilhas únicas e suíte CP6.',
  requiredTests: [
    'islands-toponyms-2200-unique-zero-hash',
    'opening-island-enseada-da-bruma-serena',
    'narrative-engine-zero-meta-language',
    'captain-crew-authentic-voices',
    'zero-regression-76-locks-and-1054-voices'
  ],
  approvalCriteria: [
    '2.200 ilhas únicas sem nenhum caractere #',
    'Primeira ilha: Enseada da Bruma Serena',
    'Zero menções a Arco 1 ou canônico em diálogos ou objetivos',
    '76/76 travas canônicas preservadas'
  ],
  rollbackSupported: true,
  payload: {
    fileOps: ops
  }
};

const bodyStr = canonicalPackageBody(pkg);
const integrityHash = sha256(bodyStr);
const tokenHash = crypto.createHash('sha256').update(`uvp-story-410-authority:${integrityHash}`).digest('hex').slice(0, 16);

const signedPkg = {
  ...pkg,
  integrityHash,
  signature: {
    signer: 'uvp-story-410-authority',
    tokenHash
  }
};

const outDir = path.join(rootDir, 'updates', 'packages');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'pkg-story-410.json');
fs.writeFileSync(outPath, JSON.stringify(signedPkg, null, 2));

console.log(JSON.stringify({
  ok: true,
  outPath,
  baseHash,
  patches: ops.length,
  integrityHash
}, null, 2));
