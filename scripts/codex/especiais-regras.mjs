// Regras especiais do códex (Petricita, Gelo Verdadeiro, Vazio, Armas Darkin, Névoa Negra, Hextec/Quimtec,
// Kairouseki, Forja Solar e as regras próprias de cada uma das 12 culturas) -> CODEX_REGRAS_ESPECIAIS.
// Os textos vêm diretamente de docs/lore/codex/culturas/*/codex.md e poder-em-cena.md; aqui ficam a leitura
// estruturada e os parâmetros mecânicos que UVP_POWER_ENGINE e UVP_EQUIPMENT_ENGINE consultam.
// Não inventa lore: lê os trechos reais do códex e registra qualquer ausência no relatório.
import { CULTURAS } from './comum.mjs';

const SISTEMA_POR_CULTURA = {
  corsarios: 'haki',
  'clas-de-selos': 'chakra',
  'conventos-de-barreiras': 'energia_amaldicoada',
  'reinos-de-grimorios': 'mana',
  'dojos-lamina-espiritual': 'reiatsu',
  'guildas-de-cacadores': 'nen',
  'serras-da-respiracao': 'respiracao',
  'ilhas-templo-ki': 'ki',
  'fortalezas-ferro-negro': 'ferro_negro',
  'oficinas-da-troca': 'alquimia',
  'atois-dos-despertos': 'fator_mutante',
  'portos-de-detetives': 'arsenal_vigilante'
};

// Definição estruturada das regras especiais nomeadas no códex (Runeterra + Corsários + Serras).
// O texto descritivo (summary/failureText) é extraído diretamente do códex durante montarRegrasEspeciais().
const ESPECIAIS_BASE = [
  {
    id: 'petricita',
    name: 'Petricita',
    culture: 'Runeterra (League of Legends)',
    sea: 'Mar do Oeste',
    kind: 'material',
    sourceArq: 'culturas/runeterra/codex.md',
    pattern: /\*\*Petricita[^*]*\*\*([^\n]+)/i,
    failurePattern: /\*\*Petricita saturada:\*\*([^\n]+)/i,
    suppressesBearerSystems: ['akuma_no_mi', 'mana'],
    dampensTargetSystems: ['mana', 'akuma_no_mi'],
    dampenMult: 0.45,
    blocksPhysical: false,
    saturationLimit: 4,
    saturationBacklash: 10,
    combatHook: 'UVP_POWER_ENGINE.evaluateSpecialRules / UVP_EQUIPMENT_ENGINE.bearerSpecialEffects'
  },
  {
    id: 'gelo_verdadeiro',
    name: 'Gelo Verdadeiro',
    culture: 'Runeterra (League of Legends)',
    sea: 'Mar do Norte',
    kind: 'material',
    sourceArq: 'culturas/runeterra/codex.md',
    pattern: /\*\*Gelo Verdadeiro[^*]*\*\*([^\n]+)/i,
    failurePattern: null,
    minStageToWield: 3,
    minRankToWield: 'B',
    fireResistMult: 0.5,
    frostbiteFatiguePerTurn: 6,
    frostbiteSelfDamage: 5,
    combatHook: 'UVP_EQUIPMENT_ENGINE.bearerSpecialEffects / UVP_POWER_ENGINE.evaluateSpecialRules'
  },
  {
    id: 'vazio',
    name: 'Corrupção do Vazio',
    culture: 'Runeterra (League of Legends)',
    sea: 'Novo Mundo',
    kind: 'fenomeno',
    sourceArq: 'culturas/runeterra/codex.md',
    pattern: /\*\*Corrupção do Vazio[^*]*\*\*([^\n]+)/i,
    failurePattern: /\*\*Exposição ao Vazio:\*\*([^\n]+)/i,
    drainsEnergySystems: ['mana', 'reiatsu', 'chakra', 'energia_amaldicoada', 'nen', 'ki', 'akuma_no_mi'],
    energyDrainPerTurn: 6,
    hullWearPerExposure: 5,
    bearerFatiguePerTurn: 4,
    combatHook: 'UVP_POWER_ENGINE.evaluateSpecialRules'
  },
  {
    id: 'darkin',
    name: 'Armas Darkin',
    culture: 'Runeterra (League of Legends)',
    sea: 'Grande Linha',
    kind: 'arma_maldita',
    sourceArq: 'culturas/runeterra/codex.md',
    pattern: /\*\*Névoa Negra e Armas Darkin[^*]*\*\*([^\n]+)/i,
    failurePattern: /\*\*Lâmina Darkin ou Névoa Negra:\*\*([^\n]+)/i,
    minStageToWield: 3,
    minRankToWield: 'B',
    weaponPowerMult: 1.25,
    corruptionFatiguePerTurn: 5,
    corruptionSelfDamage: 8,
    counteredByNatures: ['VITAL', 'ESPIRITO'],
    combatHook: 'UVP_EQUIPMENT_ENGINE.bearerSpecialEffects / UVP_POWER_ENGINE.evaluateSpecialRules'
  },
  {
    id: 'nevoa_negra',
    name: 'Névoa Negra',
    culture: 'Runeterra (League of Legends)',
    sea: 'Grande Linha',
    kind: 'fenomeno',
    sourceArq: 'culturas/runeterra/codex.md',
    pattern: /\*\*Névoa Negra e Armas Darkin[^*]*\*\*([^\n]+)/i,
    failurePattern: /\*\*Lâmina Darkin ou Névoa Negra:\*\*([^\n]+)/i,
    hullWearPerExposure: 4,
    moralePenalty: 2,
    counteredByNatures: ['VITAL', 'ESPIRITO'],
    combatHook: 'UVP_POWER_ENGINE.evaluateSpecialRules'
  },
  {
    id: 'hextec',
    name: 'Engenharia Hextec',
    culture: 'Runeterra (League of Legends)',
    sea: 'Mar do Oeste',
    kind: 'oficio',
    sourceArq: 'culturas/runeterra/poder-em-cena.md',
    pattern: /\*\*Sobrecarga Hextec \/ Quimtec:\*\*([^\n]+)/i,
    failurePattern: /\*\*Sobrecarga Hextec \/ Quimtec:\*\*([^\n]+)/i,
    weaponPowerMult: 1.15,
    overloadWearExtra: 2,
    overloadFatigue: 4,
    combatHook: 'UVP_EQUIPMENT_ENGINE.bearerSpecialEffects'
  },
  {
    id: 'quimtec',
    name: 'Alquimia Quimtec',
    culture: 'Runeterra (League of Legends)',
    sea: 'Mar do Oeste',
    kind: 'oficio',
    sourceArq: 'culturas/runeterra/poder-em-cena.md',
    pattern: /\*\*Sobrecarga Hextec \/ Quimtec:\*\*([^\n]+)/i,
    failurePattern: /\*\*Sobrecarga Hextec \/ Quimtec:\*\*([^\n]+)/i,
    weaponPowerMult: 1.15,
    overloadWearExtra: 2,
    overloadFatigue: 5,
    combatHook: 'UVP_EQUIPMENT_ENGINE.bearerSpecialEffects'
  },
  {
    id: 'kairouseki',
    name: 'Kairouseki (Pedra do Mar)',
    culture: 'Corsários (One Piece)',
    sea: 'Mar do Leste',
    kind: 'material',
    sourceArq: 'culturas/corsarios/poder-em-cena.md',
    pattern: /\*\*Contato com água do mar ou Kairouseki:\*\*([^\n]+)/i,
    failurePattern: /\*\*Contato com água do mar ou Kairouseki:\*\*([^\n]+)/i,
    suppressesBearerSystems: ['akuma_no_mi'],
    dampensTargetSystems: ['akuma_no_mi'],
    dampenMult: 0,
    bearerFatiguePerTurn: 6,
    combatHook: 'UVP_POWER_ENGINE.evaluateSpecialRules / UVP_EQUIPMENT_ENGINE.bearerSpecialEffects'
  },
  {
    id: 'forja_solar',
    name: 'Forja Solar (Aço Nichirin)',
    culture: 'Serras da Respiração (Demon Slayer)',
    sea: 'Mar do Sul',
    kind: 'material',
    sourceArq: 'culturas/serras-da-respiracao/codex.md',
    pattern: /forja solar([^\n.]+)/i,
    failurePattern: null,
    solarForge: true,
    bonusAgainstBodies: ['maldito'],
    bonusMult: 1.35,
    combatHook: 'UVP_POWER_ENGINE.evaluateSpecialRules'
  }
];

// Parâmetros mecânicos das regras próprias de cada uma das 12 culturas (extraídos de poder-em-cena.md -> Quando falha).
const MECANICA_CULTURA = {
  corsarios: { overexertFatigue: 6, suppressesInSeaWater: true, energyZeroPenalty: 'desmaio_haki' },
  'clas-de-selos': { overexertFatigue: 8, energyZeroPenalty: 'colapso_chakra', sealNullifies: true },
  'conventos-de-barreiras': { overexertFatigue: 6, brokenVowLockDays: 7, cursedBacklash: true },
  'reinos-de-grimorios': { overexertFatigue: 6, energyZeroPenalty: 'grimorio_fechado', antiMagicNullifies: ['mana'] },
  'dojos-lamina-espiritual': { overexertFatigue: 5, pressureLeakMoralePenalty: 2, spiritPressure: true },
  'guildas-de-cacadores': { overexertFatigue: 7, vowPowerMult: 1.2, vowBreakPenalty: 'perda_nen' },
  'serras-da-respiracao': { overexertFatigue: 8, brokenBreathCooldown: 1, solarForgeBonus: true },
  'ilhas-templo-ki': { overexertFatigue: 9, multiplySelfDamage: 8, highOutputDrain: true },
  'fortalezas-ferro-negro': { overexertFatigue: 5, gearFailureWearExtra: 3, armorFurySelfDamage: 6 },
  'oficinas-da-troca': { overexertFatigue: 5, requiresCircleOrCatalyst: true, brokenCircleSelfDamage: 4 },
  'atois-dos-despertos': { overexertFatigue: 6, overloadWearExtra: 2, mutationStrain: true },
  'portos-de-detetives': { overexertFatigue: 3, prepBonusMult: 1.15, toolJamWearExtra: 2 }
};

function curto(txt, max = 200) {
  const s = String(txt || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  return s.length > max ? s.slice(0, max - 3).trimEnd() + '...' : s;
}

/**
 * Monta CODEX_REGRAS_ESPECIAIS a partir dos textos de culturas/<slug>/codex.md e poder-em-cena.md.
 * @param {{ textos: Array<object> }} d resultado de lerCodex()
 * @returns {{ regras: Array<object>, problemas: string[], relatorio: object }}
 */
export function montarRegrasEspeciais(d) {
  const regras = [];
  const problemas = [];
  const neutros = { resumoEspecial: 0, falhaCultura: 0, quemAfetaQuem: 0 };

  // Indexa blocos de texto por arquivo para consulta rápida.
  const porArq = new Map();
  for (const t of d.textos) {
    const cur = porArq.get(t.arq) || [];
    cur.push(t);
    porArq.set(t.arq, cur);
  }
  const textoDe = (arq) => (porArq.get(arq) || []).map(x => `## ${x.nome}\n${x.texto}`).join('\n\n');

  // 1. Regras especiais nomeadas (Petricita, Gelo Verdadeiro, Vazio, Darkin, Névoa Negra, Hextec, Quimtec, Kairouseki, Forja Solar).
  const runeterraCena = textoDe('culturas/runeterra/poder-em-cena.md');
  for (const base of ESPECIAIS_BASE) {
    const srcText = textoDe(base.sourceArq);
    const m = base.pattern ? srcText.match(base.pattern) : null;
    const fm = base.failurePattern ? (srcText.match(base.failurePattern) || runeterraCena.match(base.failurePattern)) : null;
    const summary = m ? curto(m[1].replace(/^[:\s-]+/, '')) : '';
    const failureText = fm ? curto(fm[1].replace(/^[:\s-]+/, '')) : '';
    if (!summary) neutros.resumoEspecial += 1;
    const { pattern: _p, failurePattern: _fp, ...dados } = base;
    regras.push({
      ...dados,
      summary: summary || `${base.name}: regra especial registrada no códex.`,
      failureText: failureText || summary || ''
    });
  }

  // 2. Regras próprias de cada uma das 12 culturas (Quando falha + Quem afeta quem).
  for (const [slug, , nomeCultura] of CULTURAS) {
    const arqCodex = `culturas/${slug}/codex.md`;
    const arqCena = `culturas/${slug}/poder-em-cena.md`;
    const blocosCodex = porArq.get(arqCodex) || [];
    const blocosCena = porArq.get(arqCena) || [];
    const blocoFalha = blocosCena.find(b => /quando falha/i.test(b.nome));
    const blocoQuem = blocosCodex.find(b => /quem afeta quem/i.test(b.nome));

    const falhas = [];
    if (blocoFalha) {
      for (const m of blocoFalha.texto.matchAll(/^- \*\*(.+?):\*\* (.+)$/gm)) {
        falhas.push({ trigger: m[1].trim(), consequence: curto(m[2], 160) });
      }
    }
    if (!falhas.length) neutros.falhaCultura += 1;
    if (!blocoQuem) neutros.quemAfetaQuem += 1;

    regras.push({
      id: `cultura_${slug}`,
      name: `Regras de ${nomeCultura}`,
      culture: nomeCultura,
      cultureSlug: slug,
      system: SISTEMA_POR_CULTURA[slug] || null,
      kind: 'regra_cultura',
      sourceArq: arqCena,
      summary: blocoQuem ? curto(blocoQuem.texto.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'), 220) : `Regras próprias de ${nomeCultura}.`,
      failures: falhas,
      mechanics: MECANICA_CULTURA[slug] || {},
      combatHook: 'UVP_POWER_ENGINE.cultureRuleFor / UVP_POWER_ENGINE.evaluateSpecialRules'
    });
  }

  return {
    regras,
    problemas,
    relatorio: {
      convertidas: regras.length,
      materiaisEFenomenos: ESPECIAIS_BASE.length,
      regrasDeCultura: CULTURAS.length,
      excluidas: 0,
      neutros
    }
  };
}
