/**
 * WorldClock — relógio sistêmico do mundo com LOD narrativo (`high` / `medium` / `low`).
 * Simula projetos de facções, pressão territorial e eventos de fundo sem depender do jogador,
 * mantendo o custo por turno estritamente abaixo de 5 ms.
 */

import type { Mulberry32 } from './prng';
import type { FactionId, LocationId, SeaRegion } from './types';

export type NarrativeLOD = 'high' | 'medium' | 'low';

export interface FactionClockState {
  readonly factionId: FactionId;
  readonly name: string;
  readonly region: SeaRegion;
  readonly homeLocationId: LocationId;
  readonly strength: number; // 0..100
  readonly tension: number; // 0..100
  readonly projectName: string;
  readonly projectProgress: number; // 0..100
  readonly lastSimulatedTurn: number;
}

export interface WorldClockMilestone {
  readonly turn: number;
  readonly factionId: FactionId;
  readonly locationId: LocationId;
  readonly region: SeaRegion;
  readonly lod: NarrativeLOD;
  readonly summary: string;
  readonly intensity: number;
}

export interface WorldClockTickResult {
  readonly turn: number;
  readonly simulatedFactions: readonly FactionId[];
  readonly lodByFaction: Readonly<Record<FactionId, NarrativeLOD>>;
  readonly milestones: readonly WorldClockMilestone[];
}

export interface WorldClockSnapshot {
  readonly currentTurn: number;
  readonly factions: readonly FactionClockState[];
}

const FACTION_PROJECTS: readonly string[] = Object.freeze([
  'reforçar o bloqueio da barra',
  'cobrar taxa extra nos estaleiros',
  'recrutar vigias para a rota do sal',
  'levantar novo entreposto na enseada',
  'apertar a patrulha noturna no cais',
]);

function clamp100(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export class WorldClock {
  private currentTurn = 0;
  private readonly factions = new Map<FactionId, FactionClockState>();

  static fromSnapshot(snapshot: WorldClockSnapshot): WorldClock {
    const clock = new WorldClock();
    clock.currentTurn = snapshot.currentTurn;
    for (const f of snapshot.factions) {
      clock.factions.set(f.factionId, Object.freeze({ ...f }));
    }
    return clock;
  }

  get turn(): number {
    return this.currentTurn;
  }

  registerFaction(state: Omit<FactionClockState, 'lastSimulatedTurn'> & { readonly lastSimulatedTurn?: number }): FactionClockState {
    const normalized: FactionClockState = Object.freeze({
      factionId: state.factionId,
      name: state.name,
      region: state.region,
      homeLocationId: state.homeLocationId,
      strength: clamp100(state.strength),
      tension: clamp100(state.tension),
      projectName: state.projectName,
      projectProgress: clamp100(state.projectProgress),
      lastSimulatedTurn: state.lastSimulatedTurn ?? this.currentTurn,
    });
    this.factions.set(normalized.factionId, normalized);
    return normalized;
  }

  getFaction(factionId: FactionId): FactionClockState | undefined {
    return this.factions.get(factionId);
  }

  getAllFactions(): readonly FactionClockState[] {
    return Array.from(this.factions.values());
  }

  /**
   * Calcula o nível de detalhe narrativo (LOD) com base na proximidade do jogador:
   * - `high`: mesma ilha ou mesma região (simula todo turno)
   * - `medium`: região vizinha / conectada (simula a cada 3 turnos)
   * - `low`: mares distantes (simula de forma agregada a cada 10 turnos)
   */
  resolveLOD(
    faction: FactionClockState,
    playerRegion: SeaRegion,
    nearbyRegions: ReadonlySet<SeaRegion>,
  ): NarrativeLOD {
    if (faction.region === playerRegion) return 'high';
    if (nearbyRegions.has(faction.region)) return 'medium';
    return 'low';
  }

  tick(
    nextTurn: number,
    playerRegion: SeaRegion,
    nearbyRegions: readonly SeaRegion[],
    rng: Mulberry32,
  ): WorldClockTickResult {
    this.currentTurn = nextTurn;
    const nearbySet = new Set<SeaRegion>(nearbyRegions);
    const simulatedFactions: FactionId[] = [];
    const lodByFaction: Record<FactionId, NarrativeLOD> = {};
    const milestones: WorldClockMilestone[] = [];

    for (const [factionId, faction] of this.factions.entries()) {
      const lod = this.resolveLOD(faction, playerRegion, nearbySet);
      lodByFaction[factionId] = lod;

      const cadence = lod === 'high' ? 1 : lod === 'medium' ? 3 : 10;
      const elapsed = nextTurn - faction.lastSimulatedTurn;
      if (elapsed < cadence) {
        continue;
      }

      simulatedFactions.push(factionId);

      // Avanço proporcional ao tempo acumulado (LOD agregado preserva coerência sem custo O(N*T))
      const stepBase = lod === 'high' ? rng.nextInt(4, 9) : lod === 'medium' ? rng.nextInt(9, 16) : rng.nextInt(18, 28);
      const tensionDelta = rng.nextInt(-3, 5);
      let nextProgress = faction.projectProgress + stepBase;
      let nextStrength = faction.strength;
      let nextTension = clamp100(faction.tension + tensionDelta);
      let nextProject = faction.projectName;

      if (nextProgress >= 100) {
        nextProgress = nextProgress - 100;
        nextStrength = clamp100(faction.strength + 4);
        nextTension = clamp100(nextTension + 6);
        milestones.push(
          Object.freeze({
            turn: nextTurn,
            factionId: faction.factionId,
            locationId: faction.homeLocationId,
            region: faction.region,
            lod,
            summary: `${faction.name} concluiu o plano de ${faction.projectName}.`,
            intensity: Math.max(35, Math.min(90, Math.round((nextStrength + nextTension) * 0.5))),
          }),
        );
        nextProject = rng.pick(FACTION_PROJECTS);
      }

      const updated: FactionClockState = Object.freeze({
        ...faction,
        strength: nextStrength,
        tension: nextTension,
        projectName: nextProject,
        projectProgress: clamp100(nextProgress),
        lastSimulatedTurn: nextTurn,
      });
      this.factions.set(factionId, updated);
    }

    return Object.freeze({
      turn: nextTurn,
      simulatedFactions: Object.freeze(simulatedFactions),
      lodByFaction: Object.freeze(lodByFaction),
      milestones: Object.freeze(milestones),
    });
  }

  toSnapshot(): WorldClockSnapshot {
    return {
      currentTurn: this.currentTurn,
      factions: Array.from(this.factions.values()),
    };
  }
}
