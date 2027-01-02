/**
 * UtilityAI — motor determinístico de decisão por utilidade para NPCs e facções.
 * Avalia ações candidatas com curvas de resposta normalizadas e traços de personalidade.
 */

import type { Mulberry32 } from './prng';
import type { EntityId, FactionId } from './types';

export type ResponseCurveKind = 'linear' | 'quadratic' | 'inverse' | 'logistic';

export interface PersonalityProfile {
  readonly ambition: number; // 0..1
  readonly caution: number; // 0..1
  readonly loyalty: number; // 0..1
  readonly vengeance: number; // 0..1
  readonly greed: number; // 0..1
}

export interface UtilityContext {
  readonly actorId: EntityId;
  readonly factionId?: FactionId;
  readonly turn: number;
  readonly healthRatio: number; // 0..1
  readonly resourceRatio: number; // 0..1
  readonly threatLevel: number; // 0..1
  readonly grievanceLevel: number; // 0..1
  readonly opportunityLevel: number; // 0..1
  readonly allySupport: number; // 0..1
  readonly knowsTargetWeakness: boolean;
}

export interface UtilityConsideration {
  readonly name: string;
  readonly curve: ResponseCurveKind;
  readonly weight: number;
  readonly evaluate: (ctx: UtilityContext, personality: PersonalityProfile) => number;
}

export type ActionIntent =
  | 'attack'
  | 'ambush'
  | 'retreat'
  | 'fortify'
  | 'negotiate'
  | 'recruit'
  | 'expand_territory'
  | 'gather_intel'
  | 'betray';

export interface UtilityAction {
  readonly id: string;
  readonly intent: ActionIntent;
  readonly label: string;
  readonly baseBonus?: number;
  readonly considerations: readonly UtilityConsideration[];
}

export interface ScoredAction {
  readonly action: UtilityAction;
  readonly score: number;
  readonly breakdown: Readonly<Record<string, number>>;
}

export interface UtilityDecision {
  readonly chosen: ScoredAction;
  readonly ranked: readonly ScoredAction[];
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function applyResponseCurve(rawInput: number, curve: ResponseCurveKind): number {
  const x = clamp01(rawInput);
  switch (curve) {
    case 'linear':
      return x;
    case 'quadratic':
      return x * x;
    case 'inverse':
      return 1 - x;
    case 'logistic': {
      const k = 8;
      return 1 / (1 + Math.exp(-k * (x - 0.5)));
    }
  }
}

export const DEFAULT_NPC_ACTIONS: readonly UtilityAction[] = Object.freeze([
  {
    id: 'act-attack',
    intent: 'attack',
    label: 'Investir de frente',
    considerations: [
      { name: 'saude', curve: 'linear', weight: 1.2, evaluate: (c) => c.healthRatio },
      { name: 'vinganca', curve: 'quadratic', weight: 1.3, evaluate: (c, p) => (c.grievanceLevel + p.vengeance) * 0.5 },
      { name: 'cautela', curve: 'inverse', weight: 0.9, evaluate: (_, p) => p.caution },
    ],
  },
  {
    id: 'act-ambush',
    intent: 'ambush',
    label: 'Armar emboscada',
    considerations: [
      { name: 'oportunidade', curve: 'logistic', weight: 1.3, evaluate: (c) => c.opportunityLevel },
      { name: 'fraqueza_conhecida', curve: 'linear', weight: 1.2, evaluate: (c) => (c.knowsTargetWeakness ? 0.95 : 0.25) },
      { name: 'ambicao', curve: 'linear', weight: 0.8, evaluate: (_, p) => p.ambition },
    ],
  },
  {
    id: 'act-retreat',
    intent: 'retreat',
    label: 'Recuar e reagrupar',
    considerations: [
      { name: 'ferimento', curve: 'inverse', weight: 1.5, evaluate: (c) => c.healthRatio },
      { name: 'ameaca', curve: 'quadratic', weight: 1.2, evaluate: (c) => c.threatLevel },
      { name: 'cautela', curve: 'linear', weight: 1.1, evaluate: (_, p) => p.caution },
    ],
  },
  {
    id: 'act-negotiate',
    intent: 'negotiate',
    label: 'Negociar acordo no cais',
    considerations: [
      { name: 'recursos_baixos', curve: 'inverse', weight: 1.0, evaluate: (c) => c.resourceRatio },
      { name: 'cautela', curve: 'linear', weight: 1.0, evaluate: (_, p) => p.caution },
      { name: 'baixo_rancor', curve: 'inverse', weight: 1.0, evaluate: (c) => c.grievanceLevel },
    ],
  },
  {
    id: 'act-fortify',
    intent: 'fortify',
    label: 'Reforçar defesas do porto',
    considerations: [
      { name: 'ameaca', curve: 'linear', weight: 1.1, evaluate: (c) => c.threatLevel },
      { name: 'recursos', curve: 'linear', weight: 0.9, evaluate: (c) => c.resourceRatio },
      { name: 'lealdade', curve: 'linear', weight: 0.8, evaluate: (_, p) => p.loyalty },
    ],
  },
  {
    id: 'act-expand',
    intent: 'expand_territory',
    label: 'Avançar sobre rota vizinha',
    considerations: [
      { name: 'ambicao', curve: 'quadratic', weight: 1.4, evaluate: (_, p) => p.ambition },
      { name: 'ganancia', curve: 'linear', weight: 1.0, evaluate: (_, p) => p.greed },
      { name: 'apoio', curve: 'linear', weight: 1.0, evaluate: (c) => c.allySupport },
    ],
  },
  {
    id: 'act-intel',
    intent: 'gather_intel',
    label: 'Levantar informações sem alarde',
    considerations: [
      { name: 'desconhecimento', curve: 'linear', weight: 1.2, evaluate: (c) => (c.knowsTargetWeakness ? 0.2 : 0.85) },
      { name: 'cautela', curve: 'linear', weight: 0.9, evaluate: (_, p) => p.caution },
      { name: 'oportunidade', curve: 'linear', weight: 0.7, evaluate: (c) => c.opportunityLevel },
    ],
  },
]);

export class UtilityAI {
  private readonly actions: readonly UtilityAction[];

  constructor(actions: readonly UtilityAction[] = DEFAULT_NPC_ACTIONS) {
    this.actions = actions;
  }

  scoreAction(
    action: UtilityAction,
    context: UtilityContext,
    personality: PersonalityProfile,
  ): ScoredAction {
    const breakdown: Record<string, number> = {};
    let weightedSum = 0;
    let totalWeight = 0;

    for (const c of action.considerations) {
      const raw = c.evaluate(context, personality);
      const curved = applyResponseCurve(raw, c.curve);
      const w = Math.max(0.01, c.weight);
      breakdown[c.name] = Math.round(curved * 1000) / 1000;
      weightedSum += curved * w;
      totalWeight += w;
    }

    const avg = totalWeight > 0 ? weightedSum / totalWeight : 0;
    const score = Math.round(clamp01(avg + (action.baseBonus ?? 0)) * 10000) / 10000;

    return Object.freeze({
      action,
      score,
      breakdown: Object.freeze(breakdown),
    });
  }

  /**
   * Avalia todas as ações candidatas e seleciona deterministicamente entre as melhores.
   * `temperature = 0` escolhe sempre a maior pontuação; `> 0` pondera entre top-3 via Mulberry32.
   */
  decide(
    context: UtilityContext,
    personality: PersonalityProfile,
    rng: Mulberry32,
    temperature = 0.08,
  ): UtilityDecision {
    const ranked = this.actions
      .map((action) => this.scoreAction(action, context, personality))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return a.action.id < b.action.id ? -1 : a.action.id > b.action.id ? 1 : 0;
      });

    const first = ranked[0];
    if (!first) {
      throw new Error('UtilityAI.decide requer ao menos uma ação candidata.');
    }

    if (temperature <= 0 || ranked.length === 1) {
      return Object.freeze({ chosen: first, ranked: Object.freeze(ranked) });
    }

    const topCandidates = ranked.slice(0, Math.min(3, ranked.length));
    const weighted = topCandidates.map((entry) => ({
      item: entry,
      weight: Math.exp(entry.score / Math.max(0.01, temperature)),
    }));
    const chosen = rng.weightedPick(weighted);

    return Object.freeze({
      chosen,
      ranked: Object.freeze(ranked),
    });
  }
}
