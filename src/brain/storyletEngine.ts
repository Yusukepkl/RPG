/**
 * StoryletEngine — motor QBN (Quality-Based Narrative) determinístico.
 * Avalia pré-condições de mundo, aplica cooldown e garante ZERO repetição consecutiva.
 */

import type { Mulberry32 } from './prng';
import type {
  DirectorBeat,
  EventCategory,
  PowerLayerId,
  SeaRegion,
} from './types';

export interface StoryletCondition {
  readonly beats?: readonly DirectorBeat[];
  readonly regions?: readonly SeaRegion[];
  readonly minTension?: number;
  readonly maxTension?: number;
  readonly minTurn?: number;
  readonly requiresActiveThread?: boolean;
  readonly requiresOpenVacuum?: boolean;
  readonly requiresNearbyNemesis?: boolean;
  readonly powerSystems?: readonly PowerLayerId[];
}

export interface StoryletOption {
  readonly id: string;
  readonly label: string;
  readonly riskHint: string;
  readonly costHint: string;
  readonly intent: 'confront' | 'negotiate' | 'investigate' | 'withdraw' | 'endure';
}

export interface StoryletDefinition {
  readonly id: string;
  readonly title: string;
  readonly beat: DirectorBeat;
  readonly category: EventCategory;
  readonly priority: number; // 1..100
  readonly cooldownTurns: number;
  readonly condition: StoryletCondition;
  readonly tags: readonly string[];
  readonly openingBeatKey: string;
  readonly conflictHook: string;
  readonly options: readonly StoryletOption[];
}

export interface StoryletContext {
  readonly turn: number;
  readonly beat: DirectorBeat;
  readonly region: SeaRegion;
  readonly tension: number; // 0..100
  readonly activeThreadCount: number;
  readonly openVacuumCount: number;
  readonly nearbyNemesisCount: number;
  readonly captainPowerSystems: readonly PowerLayerId[];
}

export interface StoryletSelection {
  readonly storylet: StoryletDefinition;
  readonly score: number;
  readonly turn: number;
}

export interface StoryletEngineSnapshot {
  readonly lastStoryletId: string | null;
  readonly lastTriggeredTurn: Readonly<Record<string, number>>;
}

export class StoryletEngine {
  private readonly catalog: readonly StoryletDefinition[];
  private lastStoryletId: string | null = null;
  private readonly lastTriggeredTurn = new Map<string, number>();

  constructor(catalog: readonly StoryletDefinition[]) {
    if (catalog.length === 0) {
      throw new Error('StoryletEngine requer catálogo não vazio.');
    }
    this.catalog = catalog;
  }

  static fromSnapshot(
    catalog: readonly StoryletDefinition[],
    snapshot: StoryletEngineSnapshot,
  ): StoryletEngine {
    const engine = new StoryletEngine(catalog);
    engine.lastStoryletId = snapshot.lastStoryletId;
    for (const [id, turn] of Object.entries(snapshot.lastTriggeredTurn)) {
      engine.lastTriggeredTurn.set(id, turn);
    }
    return engine;
  }

  get catalogSize(): number {
    return this.catalog.length;
  }

  get previousStoryletId(): string | null {
    return this.lastStoryletId;
  }

  isEligible(storylet: StoryletDefinition, ctx: StoryletContext, ignoreCooldown = false): boolean {
    if (storylet.id === this.lastStoryletId) {
      return false;
    }

    if (!ignoreCooldown) {
      const lastTurn = this.lastTriggeredTurn.get(storylet.id);
      if (lastTurn !== undefined && ctx.turn - lastTurn < storylet.cooldownTurns) {
        return false;
      }
    }

    const cond = storylet.condition;
    if (cond.beats && cond.beats.length > 0 && !cond.beats.includes(ctx.beat)) {
      return false;
    }
    if (cond.regions && cond.regions.length > 0 && !cond.regions.includes(ctx.region)) {
      return false;
    }
    if (cond.minTension !== undefined && ctx.tension < cond.minTension) {
      return false;
    }
    if (cond.maxTension !== undefined && ctx.tension > cond.maxTension) {
      return false;
    }
    if (cond.minTurn !== undefined && ctx.turn < cond.minTurn) {
      return false;
    }
    if (cond.requiresActiveThread && ctx.activeThreadCount <= 0) {
      return false;
    }
    if (cond.requiresOpenVacuum && ctx.openVacuumCount <= 0) {
      return false;
    }
    if (cond.requiresNearbyNemesis && ctx.nearbyNemesisCount <= 0) {
      return false;
    }
    if (cond.powerSystems && cond.powerSystems.length > 0) {
      const hasMatch = cond.powerSystems.some((sys) => ctx.captainPowerSystems.includes(sys));
      if (!hasMatch) return false;
    }

    return true;
  }

  selectNext(ctx: StoryletContext, rng: Mulberry32): StoryletSelection {
    // 1. Candidatos estritos (respeitam beat, condições, cooldown e anti-repetição)
    let candidates = this.catalog.filter((s) => this.isEligible(s, ctx, false));

    // 2. Fallback suave: ignora cooldown, mas mantém beat e anti-repetição consecutiva
    if (candidates.length === 0) {
      candidates = this.catalog.filter((s) => this.isEligible(s, ctx, true));
    }

    // 3. Fallback de segurança: qualquer storylet diferente do último disparado
    if (candidates.length === 0) {
      candidates = this.catalog.filter((s) => s.id !== this.lastStoryletId);
    }

    // 4. Último recurso (só possível se catálogo tiver 1 item)
    if (candidates.length === 0) {
      candidates = [this.catalog[0]!];
    }

    const weighted = candidates.map((storylet) => {
      let score = storylet.priority;
      if (storylet.beat === ctx.beat) score += 15;
      if (storylet.condition.requiresActiveThread && ctx.activeThreadCount > 0) score += 12;
      if (storylet.condition.requiresOpenVacuum && ctx.openVacuumCount > 0) score += 14;
      if (storylet.condition.requiresNearbyNemesis && ctx.nearbyNemesisCount > 0) score += 16;

      const lastTurn = this.lastTriggeredTurn.get(storylet.id);
      if (lastTurn === undefined) {
        score += 10; // favorece novidade
      } else {
        score += Math.min(12, Math.floor((ctx.turn - lastTurn) * 0.5));
      }

      return { item: { storylet, score }, weight: Math.max(1, score) };
    });

    const picked = rng.weightedPick(weighted);
    this.lastStoryletId = picked.storylet.id;
    this.lastTriggeredTurn.set(picked.storylet.id, ctx.turn);

    return Object.freeze({
      storylet: picked.storylet,
      score: picked.score,
      turn: ctx.turn,
    });
  }

  toSnapshot(): StoryletEngineSnapshot {
    const mapObj: Record<string, number> = {};
    for (const [id, turn] of this.lastTriggeredTurn.entries()) {
      mapObj[id] = turn;
    }
    return {
      lastStoryletId: this.lastStoryletId,
      lastTriggeredTurn: mapObj,
    };
  }
}
