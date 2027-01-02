/**
 * PowerSynergy — motor de interações de poder, leis do mundo e armas forjadas (E..SSS).
 * Alinhado 100% aos 12 IDs reais de `POWER_SYSTEMS_12`, camada paralela `akuma_no_mi`,
 * `POWER_NATURES`, `POWER_NATURE_MATRIX`, `ELEMENT_TABLE`, `POWER_NULLIFIERS`
 * e `CODEX_REGRAS_ESPECIAIS` (`02-rules-and-power-catalogs.js` + `15-lore-no-motor.js`).
 */

import {
  AKUMA_NO_MI_LAYER_ID,
  RANKS,
  type AkumaNoMiCategory,
  type BodyKind,
  type ElementId,
  type ForgedWeaponProfile,
  type PowerAxis,
  type PowerLayerId,
  type PowerNature,
  type PowerNullifierId,
  type PowerStage,
  type PowerSystemId,
  type Rank,
  type SpecialRuleId,
} from './types';

export interface PowerSystemMeta {
  readonly id: PowerSystemId;
  readonly label: string;
  readonly nature: PowerNature;
  readonly mainAxis: PowerAxis;
  readonly learnableAsSecond: boolean;
  readonly sensorySignature: string;
}

export const POWER_SYSTEM_META: Readonly<Record<PowerSystemId, PowerSystemMeta>> = Object.freeze({
  haki: {
    id: 'haki',
    label: 'Haki',
    nature: 'ESPIRITO',
    mainAxis: 'HT',
    learnableAsSecond: true,
    sensorySignature: 'pressão seca no ar que faz o joelho ceder antes do golpe',
  },
  chakra: {
    id: 'chakra',
    label: 'Alento / Artes Furtivas',
    nature: 'NATUREZA',
    mainAxis: 'EI',
    learnableAsSecond: true,
    sensorySignature: 'mãos rápidas, ar frio na nuca e fumaça que some sem vento',
  },
  energia_amaldicoada: {
    id: 'energia_amaldicoada',
    label: 'Energia Amaldiçoada',
    nature: 'MALDICAO',
    mainAxis: 'EI',
    learnableAsSecond: false,
    sensorySignature: 'cheiro de ferro molhado e sombra torta no convés',
  },
  mana: {
    id: 'mana',
    label: 'Mana / Grimório',
    nature: 'ARCANO',
    mainAxis: 'EI',
    learnableAsSecond: false,
    sensorySignature: 'páginas que viram sozinhas sob luz de cor viva',
  },
  reiatsu: {
    id: 'reiatsu',
    label: 'Lâmina Espiritual',
    nature: 'ESPIRITO',
    mainAxis: 'PD',
    learnableAsSecond: false,
    sensorySignature: 'peso no ar que apaga a vela e aperta o ouvido',
  },
  nen: {
    id: 'nen',
    label: 'Aura',
    nature: 'VITAL',
    mainAxis: 'EI',
    learnableAsSecond: true,
    sensorySignature: 'ar tremulando em volta do corpo com intenção clara na pele',
  },
  respiracao: {
    id: 'respiracao',
    label: 'Respiração',
    nature: 'VITAL',
    mainAxis: 'PD',
    learnableAsSecond: true,
    sensorySignature: 'fôlego que assobia curto e lâmina deixando rastro quente',
  },
  ki: {
    id: 'ki',
    label: 'Energia Vital',
    nature: 'VITAL',
    mainAxis: 'PD',
    learnableAsSecond: true,
    sensorySignature: 'madeira rachando sob o passo e estalo seco no punho',
  },
  ferro_negro: {
    id: 'ferro_negro',
    label: 'Vontade de Ferro',
    nature: 'FISICO',
    mainAxis: 'RV',
    learnableAsSecond: true,
    sensorySignature: 'ferro rangendo e corpo que segue de pé depois do limite',
  },
  alquimia: {
    id: 'alquimia',
    label: 'Alquimia',
    nature: 'MATERIA',
    mainAxis: 'IP',
    learnableAsSecond: true,
    sensorySignature: 'palmas juntas, cheiro de ozônio e matéria mudando de forma',
  },
  fator_mutante: {
    id: 'fator_mutante',
    label: 'Fator Mutante',
    nature: 'BIOLOGICO',
    mainAxis: 'RV',
    learnableAsSecond: false,
    sensorySignature: 'músculo e pele respondendo antes da voz dar ordem',
  },
  arsenal_vigilante: {
    id: 'arsenal_vigilante',
    label: 'Arsenal do Vigilante',
    nature: 'TECNICO',
    mainAxis: 'IP',
    learnableAsSecond: true,
    sensorySignature: 'engenhoca armada na sombra e gancho cortando o ar sem ruído',
  },
});

const AKUMA_NATURE_BY_CATEGORY: Readonly<Record<AkumaNoMiCategory, PowerNature>> = Object.freeze({
  Logia: 'NATUREZA',
  Paramecia: 'MATERIA',
  Zoan: 'BIOLOGICO',
});

const NATURE_MATRIX: Readonly<Record<PowerNature, Readonly<Partial<Record<PowerNature, number>>>>> =
  Object.freeze({
    ESPIRITO: Object.freeze({ MALDICAO: 1.25 }),
    VITAL: Object.freeze({ MALDICAO: 0.5 }),
    NATUREZA: Object.freeze({ MALDICAO: 0 }),
    MALDICAO: Object.freeze({ MALDICAO: 1, BIOLOGICO: 1.25 }),
    ARCANO: Object.freeze({ MALDICAO: 0.5 }),
    MATERIA: Object.freeze({ MALDICAO: 0, ESPIRITO: 0.75 }),
    BIOLOGICO: Object.freeze({ MALDICAO: 0 }),
    FISICO: Object.freeze({ MALDICAO: 0 }),
    TECNICO: Object.freeze({ MALDICAO: 0 }),
  });

const ELEMENT_STRONG: Readonly<Record<ElementId, readonly ElementId[]>> = Object.freeze({
  fogo: ['gelo', 'vento'],
  agua: ['fogo', 'terra'],
  gelo: ['agua', 'vento', 'terra'],
  raio: ['agua', 'vento'],
  vento: ['terra'],
  terra: ['fogo', 'raio'],
  luz: ['sombra'],
  sombra: ['luz'],
});

const ELEMENT_RESISTED: Readonly<Record<ElementId, readonly ElementId[]>> = Object.freeze({
  fogo: ['fogo', 'agua', 'terra'],
  agua: ['agua', 'vento'],
  gelo: ['fogo', 'gelo'],
  raio: ['raio', 'terra'],
  vento: ['fogo', 'raio'],
  terra: ['vento'],
  luz: ['luz', 'fogo'],
  sombra: ['sombra'],
});

interface NullifierRule {
  readonly id: PowerNullifierId;
  readonly cancelsSystems: readonly PowerLayerId[];
  readonly cancelsNatures: readonly PowerNature[];
  readonly note: string;
}

const NULLIFIERS: Readonly<Record<PowerNullifierId, NullifierRule>> = Object.freeze({
  kairouseki: {
    id: 'kairouseki',
    cancelsSystems: [AKUMA_NO_MI_LAYER_ID],
    cancelsNatures: [],
    note: 'Pedra do Mar desliga a Fruta do Diabo no contato; não alcança os outros 12 sistemas.',
  },
  trevas: {
    id: 'trevas',
    cancelsSystems: [AKUMA_NO_MI_LAYER_ID],
    cancelsNatures: [],
    note: 'Fruta das Trevas cala outra fruta durante o toque; não anula outros sistemas.',
  },
  anti_magia: {
    id: 'anti_magia',
    cancelsSystems: [],
    cancelsNatures: ['ARCANO'],
    note: 'Anti-Magia corta técnica ativa de mana; não corta espírito, chakra, aura nem maldição.',
  },
  selo_shinobi: {
    id: 'selo_shinobi',
    cancelsSystems: ['chakra'],
    cancelsNatures: ['MALDICAO'],
    note: 'Selo dos Clãs sela chakra e contém maldições mediante preparo e contato.',
  },
  selo_vinculante: {
    id: 'selo_vinculante',
    cancelsSystems: ['energia_amaldicoada', 'nen'],
    cancelsNatures: [],
    note: 'Voto quebrado bloqueia a técnica ligada ao próprio juramento.',
  },
  zetsu: {
    id: 'zetsu',
    cancelsSystems: ['nen'],
    cancelsNatures: [],
    note: 'Zetsu fecha a própria aura, escondendo a presença mas retirando a defesa de aura.',
  },
});

const WEAPON_RANK_MULT: Readonly<Record<Rank, number>> = Object.freeze({
  E: 1.0,
  D: 1.06,
  C: 1.12,
  B: 1.2,
  A: 1.3,
  S: 1.42,
  SS: 1.56,
  SSS: 1.72,
});

export interface PowerClashInput {
  readonly attackerSystem: PowerLayerId;
  readonly attackerStage: PowerStage;
  readonly attackerAkumaCategory?: AkumaNoMiCategory;
  readonly attackerElement?: ElementId;
  readonly defenderSystem: PowerLayerId;
  readonly defenderAkumaCategory?: AkumaNoMiCategory;
  readonly defenderElement?: ElementId;
  readonly defenderBody?: BodyKind;
  readonly weapon?: ForgedWeaponProfile;
  readonly activeNullifiers?: readonly PowerNullifierId[];
  readonly activeSpecialRules?: readonly SpecialRuleId[];
  readonly weather?: 'limpo' | 'chuva' | 'submerso';
}

export interface PowerClashResult {
  readonly attackerNature: PowerNature;
  readonly defenderNature: PowerNature;
  readonly damageMult: number;
  readonly weaponBonusMult: number;
  readonly suppressedByNullifier?: PowerNullifierId;
  readonly touchedSpecialBody: boolean;
  readonly selfFatigueExtra: number;
  readonly reasons: readonly string[];
}

export function resolveNature(
  layerId: PowerLayerId,
  akumaCategory?: AkumaNoMiCategory,
): PowerNature {
  if (layerId === AKUMA_NO_MI_LAYER_ID) {
    return AKUMA_NATURE_BY_CATEGORY[akumaCategory ?? 'Paramecia'];
  }
  return POWER_SYSTEM_META[layerId].nature;
}

export function evaluateElementEdge(
  attackerElement?: ElementId,
  defenderElement?: ElementId,
): number {
  if (!attackerElement || !defenderElement) return 1;
  if (ELEMENT_STRONG[attackerElement].includes(defenderElement)) return 1.25;
  if (ELEMENT_RESISTED[attackerElement].includes(defenderElement)) return 0.75;
  return 1;
}

export function evaluateWeaponMultiplier(
  weapon: ForgedWeaponProfile | undefined,
  attackerSystem: PowerLayerId,
  defenderBody: BodyKind = 'humano',
): { readonly mult: number; readonly reasons: readonly string[] } {
  if (!weapon) return { mult: 1, reasons: [] };

  const reasons: string[] = [];
  let mult = WEAPON_RANK_MULT[weapon.rank];
  const rankIndex = RANKS.indexOf(weapon.rank);
  reasons.push(`Arma ${weapon.name} (rank ${weapon.rank}, índice ${rankIndex + 1}) ajusta o golpe.`);

  if (weapon.systemAffinity && weapon.systemAffinity === attackerSystem) {
    mult *= 1.08;
    reasons.push(`Afinidade da forja com ${weapon.systemAffinity} amplifica o fluxo.`);
  }
  if (weapon.named && weapon.deeds >= 5) {
    mult *= 1.1;
    reasons.push(`Arma nomeada (${weapon.deeds} feitos) mantém fio firme sob pressão.`);
  }
  if (weapon.specialRules.includes('forja_solar') && defenderBody === 'maldito') {
    mult *= 1.35;
    reasons.push('Aço de Forja Solar corta entidade amaldiçoada com força plena.');
  }
  if (weapon.specialRules.includes('darkin')) {
    mult *= 1.25;
    reasons.push('Lâmina Darkin amplia o corte cobrando preço de corrupção.');
  }
  if (weapon.specialRules.includes('hextec') || weapon.specialRules.includes('quimtec')) {
    mult *= 1.15;
    reasons.push('Engenharia Hextec/Quimtec eleva o impacto da arma.');
  }

  return {
    mult: Math.round(mult * 1000) / 1000,
    reasons: Object.freeze(reasons),
  };
}

/**
 * Avalia um choque de poderes respeitando estritamente as leis do universo:
 * - Matriz de naturezas + tabela elemental;
 * - Apenas anulações nomeadas (`POWER_NULLIFIERS`), jamais anulação absoluta entre sistemas distintos;
 * - Corpos especiais (`intangivel`, `maldito`, `humano`);
 * - Regras especiais do códex (`petricita`, `vazio`, `forja_solar`, chuva sobre alquimia de fogo);
 * - Armas forjadas de rank E..SSS.
 */
export function evaluatePowerClash(input: PowerClashInput): PowerClashResult {
  const attackerNature = resolveNature(input.attackerSystem, input.attackerAkumaCategory);
  const defenderNature = resolveNature(input.defenderSystem, input.defenderAkumaCategory);
  const defenderBody: BodyKind = input.defenderBody ?? 'humano';
  const reasons: string[] = [];
  let damageMult = 1;
  let selfFatigueExtra = 0;
  let touchedSpecialBody = true;
  let suppressedByNullifier: PowerNullifierId | undefined;

  // 1. Anulações estritamente nomeadas (nenhuma é universal)
  for (const nullifierId of input.activeNullifiers ?? []) {
    const rule = NULLIFIERS[nullifierId];
    const matchesSystem = rule.cancelsSystems.includes(input.attackerSystem);
    const matchesNature = rule.cancelsNatures.includes(attackerNature);
    if (matchesSystem || matchesNature) {
      suppressedByNullifier = nullifierId;
      // Redução severa na camada afetada, mantendo golpe físico residual se não for fruto puro
      damageMult *= input.attackerSystem === AKUMA_NO_MI_LAYER_ID ? 0.1 : 0.2;
      reasons.push(rule.note);
      break;
    }
  }

  // 2. Matriz de naturezas e corpos especiais
  const matrixMult = NATURE_MATRIX[attackerNature][defenderNature] ?? 1;
  if (defenderBody === 'intangivel') {
    const elemEdge = evaluateElementEdge(input.attackerElement, input.defenderElement);
    if (attackerNature === 'ESPIRITO') {
      damageMult *= 1.15;
      reasons.push('Vontade espiritual alcança o corpo intangível.');
    } else if (elemEdge > 1) {
      damageMult *= elemEdge;
      reasons.push('Vantagem elemental toca o corpo intangível.');
    } else {
      touchedSpecialBody = false;
      damageMult *= 0.15;
      reasons.push('Sem espírito ou vantagem elemental, o golpe atravessa quase sem firmeza.');
    }
  } else if (defenderBody === 'maldito') {
    if (input.attackerSystem === 'respiracao') {
      damageMult *= 2;
      reasons.push('Respiração ligada à forja solar fere entidade amaldiçoada por inteiro.');
    } else if (matrixMult === 0) {
      touchedSpecialBody = false;
      damageMult *= 0.1;
      reasons.push('Natureza física/comum quase não alcança entidade amaldiçoada.');
    } else {
      damageMult *= matrixMult;
      if (matrixMult !== 1) {
        reasons.push(`Matriz de natureza (${attackerNature} → ${defenderNature}) aplica ×${matrixMult}.`);
      }
    }
  } else {
    // Corpo humano: piso 0.6 conforme POWER_BODY_RULES.humano
    damageMult *= Math.max(0.6, matrixMult);
  }

  // 3. Tabela elemental (nunca zera)
  const elemMult = evaluateElementEdge(input.attackerElement, input.defenderElement);
  if (elemMult !== 1) {
    damageMult *= elemMult;
    reasons.push(`Relação elemental (${input.attackerElement} vs ${input.defenderElement}) aplica ×${elemMult}.`);
  }

  // 4. Regras especiais do códex (Petricita, Vazio, Alquimia de chama na chuva/submersão)
  const rules = new Set<SpecialRuleId>([
    ...(input.activeSpecialRules ?? []),
    ...(input.weapon?.specialRules ?? []),
  ]);
  if (rules.has('petricita') && input.attackerSystem === 'mana') {
    damageMult *= 0.45;
    reasons.push('Petricita absorve parte da mana ativa (×0.45).');
  }
  if (rules.has('vazio')) {
    selfFatigueExtra += 4;
    reasons.push('Exposição ao Vazio drena o fôlego a cada troca.');
  }
  if (
    input.attackerSystem === 'alquimia' &&
    input.attackerElement === 'fogo' &&
    (input.weather === 'chuva' || input.weather === 'submerso')
  ) {
    const rainMult = input.weather === 'submerso' ? 0.15 : 0.35;
    damageMult *= rainMult;
    selfFatigueExtra += input.weather === 'submerso' ? 6 : 3;
    reasons.push('Umidade enfraquece a faísca da alquimia de chama.');
  }

  // 5. Arma forjada E..SSS
  const weaponEval = evaluateWeaponMultiplier(input.weapon, input.attackerSystem, defenderBody);
  damageMult *= weaponEval.mult;
  for (const r of weaponEval.reasons) reasons.push(r);

  return Object.freeze({
    attackerNature,
    defenderNature,
    damageMult: Math.round(damageMult * 1000) / 1000,
    weaponBonusMult: weaponEval.mult,
    ...(suppressedByNullifier !== undefined ? { suppressedByNullifier } : {}),
    touchedSpecialBody,
    selfFatigueExtra,
    reasons: Object.freeze(reasons),
  });
}
