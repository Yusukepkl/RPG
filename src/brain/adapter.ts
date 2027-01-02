/**
 * Adapter entre o estado legado dos monolitos (`01`/`02`/`11`) e o Cérebro Narrativo (`src/brain/`).
 * Adota exatamente os 12 IDs reais do repositório + camada paralela `akuma_no_mi`,
 * sem modificar nem importar nenhum monolito.
 */

import {
  AKUMA_NO_MI_LAYER_ID,
  isDirectorBeat,
  isPowerSystemId,
  isRank,
  type AkumaNoMiCategory,
  type DirectorBeat,
  type EntityId,
  type FactionId,
  type LocationId,
  type PowerProfile,
  type PowerStage,
  type PowerSystemId,
  type Rank,
  type SeaRegion,
} from './types';

export interface LegacyFruitData {
  readonly name?: string;
  readonly type?: string;
  readonly rank?: string;
  readonly stage?: number;
}

export interface LegacyPowerSheet {
  readonly primarySystem?: string;
  readonly affinityId?: string;
  readonly stage?: number;
  readonly secondarySystem?: string;
  readonly secondaryStage?: number;
  readonly fruit?: LegacyFruitData | null;
}

export interface LegacyGameStateInput {
  readonly turn?: number;
  readonly captainId?: string;
  readonly captainName?: string;
  readonly locationId?: string;
  readonly locationName?: string;
  readonly region?: string;
  readonly crewFatigue?: number;
  readonly factionTension?: number;
  readonly powerSheet?: LegacyPowerSheet;
  readonly entityLocations?: Readonly<Record<string, string>>;
}

export interface AdaptedTurnContext {
  readonly turn: number;
  readonly captainId: EntityId;
  readonly locationId: LocationId;
  readonly locationName: string;
  readonly region: SeaRegion;
  readonly crewFatigue: number;
  readonly factionTension: number;
  readonly captainPower: PowerProfile;
  readonly entityLocations: Readonly<Record<EntityId, LocationId>>;
}

export interface LegacySceneBridgePayload {
  readonly turn: number;
  readonly directorBeat: DirectorBeat;
  readonly storyletId: string;
  readonly storyletTitle: string;
  readonly narration: string;
  readonly worldHook: string;
  readonly tension: number;
  readonly factionIdsTouched: readonly FactionId[];
}

const REGION_ALIASES: Readonly<Record<string, SeaRegion>> = Object.freeze({
  east_blue: 'east_blue',
  'mar do leste': 'east_blue',
  'east blue': 'east_blue',
  west_blue: 'west_blue',
  'mar do oeste': 'west_blue',
  'west blue': 'west_blue',
  north_blue: 'north_blue',
  'mar do norte': 'north_blue',
  'north blue': 'north_blue',
  south_blue: 'south_blue',
  'mar do sul': 'south_blue',
  'south blue': 'south_blue',
  grand_line: 'grand_line',
  'grande linha': 'grand_line',
  'grand line': 'grand_line',
  new_world: 'new_world',
  'novo mundo': 'new_world',
  'new world': 'new_world',
});

export function normalizePowerSystemId(raw: string | undefined): PowerSystemId {
  const cleaned = String(raw ?? '').trim().toLowerCase();
  if (isPowerSystemId(cleaned)) {
    return cleaned;
  }
  return 'haki';
}

export function normalizeRank(raw: string | undefined): Rank {
  const upper = String(raw ?? '').trim().toUpperCase();
  return isRank(upper) ? upper : 'E';
}

export function normalizeStage(raw: number | undefined): PowerStage {
  const n = Math.floor(Number(raw ?? 1));
  if (n <= 1) return 1;
  if (n === 2) return 2;
  if (n === 3) return 3;
  if (n === 4) return 4;
  return 5;
}

export function normalizeSeaRegion(raw: string | undefined): SeaRegion {
  const key = String(raw ?? '').trim().toLowerCase();
  return REGION_ALIASES[key] ?? 'east_blue';
}

export function normalizeDirectorBeat(raw: string | undefined): DirectorBeat {
  const key = String(raw ?? '').trim().toLowerCase();
  return isDirectorBeat(key) ? key : 'exploracao';
}

function normalizeAkumaCategory(raw: string | undefined): AkumaNoMiCategory {
  const key = String(raw ?? '').trim().toLowerCase();
  if (key === 'logia') return 'Logia';
  if (key === 'zoan') return 'Zoan';
  return 'Paramecia';
}

export function adaptPowerSheet(sheet: LegacyPowerSheet | undefined): PowerProfile {
  const primarySystem = normalizePowerSystemId(sheet?.primarySystem ?? sheet?.affinityId);
  const stage = normalizeStage(sheet?.stage);
  const secondaryRaw = sheet?.secondarySystem?.trim().toLowerCase();
  const secondarySystem =
    secondaryRaw && isPowerSystemId(secondaryRaw) ? secondaryRaw : undefined;

  const fruit = sheet?.fruit;
  const akumaNoMi =
    fruit && fruit.name && fruit.name.trim().length > 0
      ? Object.freeze({
          layerId: AKUMA_NO_MI_LAYER_ID,
          fruitName: fruit.name.trim(),
          category: normalizeAkumaCategory(fruit.type),
          rank: normalizeRank(fruit.rank),
          stage: normalizeStage(fruit.stage),
        })
      : undefined;

  return Object.freeze({
    primarySystem,
    stage,
    ...(secondarySystem !== undefined
      ? { secondarySystem, secondaryStage: normalizeStage(sheet?.secondaryStage) }
      : {}),
    ...(akumaNoMi !== undefined ? { akumaNoMi } : {}),
  });
}

export function adaptLegacyStateToBrainInput(legacy: LegacyGameStateInput): AdaptedTurnContext {
  const captainId = legacy.captainId?.trim() || 'CAP-001';
  const locationId = legacy.locationId?.trim() || 'LOC-001';
  const entityLocations: Record<EntityId, LocationId> = {
    ...(legacy.entityLocations ?? {}),
    [captainId]: locationId,
  };

  return Object.freeze({
    turn: Math.max(0, Math.floor(legacy.turn ?? 0)),
    captainId,
    locationId,
    locationName: legacy.locationName?.trim() || 'Porto de Santa Irene',
    region: normalizeSeaRegion(legacy.region),
    crewFatigue: Math.max(0, Math.min(100, Math.round(legacy.crewFatigue ?? 20))),
    factionTension: Math.max(0, Math.min(100, Math.round(legacy.factionTension ?? 35))),
    captainPower: adaptPowerSheet(legacy.powerSheet),
    entityLocations: Object.freeze(entityLocations),
  });
}
