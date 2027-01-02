/**
 * Núcleo de tipos do Cérebro Narrativo Sistêmico (`src/brain/`).
 * Alinhado aos 12 IDs reais do repositório + camada paralela `akuma_no_mi`,
 * matriz de naturezas, ranks E..SSS e beats reais do diretor.
 * Zero `any`, zero `as unknown as`, zero dependência de React/DOM/LLM.
 */

export const POWER_SYSTEM_IDS = [
  'haki',
  'chakra',
  'energia_amaldicoada',
  'mana',
  'reiatsu',
  'nen',
  'respiracao',
  'ki',
  'ferro_negro',
  'alquimia',
  'fator_mutante',
  'arsenal_vigilante',
] as const;

export type PowerSystemId = (typeof POWER_SYSTEM_IDS)[number];

export const AKUMA_NO_MI_LAYER_ID = 'akuma_no_mi' as const;
export type AkumaNoMiLayerId = typeof AKUMA_NO_MI_LAYER_ID;

export type AkumaNoMiCategory = 'Logia' | 'Paramecia' | 'Zoan';

export type PowerLayerId = PowerSystemId | AkumaNoMiLayerId;

export const POWER_NATURES = [
  'ESPIRITO',
  'VITAL',
  'NATUREZA',
  'MALDICAO',
  'ARCANO',
  'MATERIA',
  'BIOLOGICO',
  'FISICO',
  'TECNICO',
] as const;

export type PowerNature = (typeof POWER_NATURES)[number];

export const ELEMENT_IDS = [
  'fogo',
  'agua',
  'gelo',
  'raio',
  'vento',
  'terra',
  'luz',
  'sombra',
] as const;

export type ElementId = (typeof ELEMENT_IDS)[number];

export const POWER_NULLIFIER_IDS = [
  'kairouseki',
  'trevas',
  'anti_magia',
  'selo_shinobi',
  'selo_vinculante',
  'zetsu',
] as const;

export type PowerNullifierId = (typeof POWER_NULLIFIER_IDS)[number];

export const SPECIAL_RULE_IDS = [
  'petricita',
  'gelo_verdadeiro',
  'vazio',
  'darkin',
  'nevoa_negra',
  'hextec',
  'quimtec',
  'kairouseki',
  'forja_solar',
] as const;

export type SpecialRuleId = (typeof SPECIAL_RULE_IDS)[number];

export const RANKS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'] as const;
export type Rank = (typeof RANKS)[number];

export type PowerStage = 1 | 2 | 3 | 4 | 5;

export type PowerAxis = 'HT' | 'EI' | 'PD' | 'RV' | 'IP';

export type BodyKind = 'humano' | 'intangivel' | 'maldito';

export const DIRECTOR_BEATS = [
  'exploracao',
  'politica',
  'respiro',
  'combate',
] as const;

export type DirectorBeat = (typeof DIRECTOR_BEATS)[number];

export const SEA_ROUTE_TYPES = ['direta', 'tempestade', 'recife', 'dono'] as const;
export type SeaRouteType = (typeof SEA_ROUTE_TYPES)[number];

export const SEA_REGIONS = [
  'east_blue',
  'west_blue',
  'north_blue',
  'south_blue',
  'grand_line',
  'new_world',
] as const;

export type SeaRegion = (typeof SEA_REGIONS)[number];

export type EntityId = string;
export type LocationId = string;
export type FactionId = string;
export type EventId = string;
export type ThreadId = string;

export interface AkumaNoMiProfile {
  readonly layerId: AkumaNoMiLayerId;
  readonly fruitName: string;
  readonly category: AkumaNoMiCategory;
  readonly rank: Rank;
  readonly stage: PowerStage;
  readonly element?: ElementId;
  readonly awakened?: boolean;
}

export interface PowerProfile {
  readonly primarySystem: PowerSystemId;
  readonly stage: PowerStage;
  readonly secondarySystem?: PowerSystemId;
  readonly secondaryStage?: PowerStage;
  readonly akumaNoMi?: AkumaNoMiProfile;
  readonly bodyKind?: BodyKind;
  readonly element?: ElementId;
}

export interface ForgedWeaponProfile {
  readonly id: string;
  readonly name: string;
  readonly rank: Rank;
  readonly systemAffinity?: PowerSystemId;
  readonly specialRules: readonly SpecialRuleId[];
  readonly deeds: number;
  readonly named: boolean;
}

export const EVENT_CATEGORIES = [
  'combat',
  'diplomacy',
  'voyage',
  'discovery',
  'betrayal',
  'alliance',
  'economy',
  'rumor',
  'faction_shift',
  'power_awakening',
  'nemesis_action',
  'world_clock',
  'storylet',
] as const;

export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export type EventPayloadValue =
  | string
  | number
  | boolean
  | null
  | readonly string[]
  | readonly number[];

export type EventPayload = Readonly<Record<string, EventPayloadValue>>;

export interface WorldEventInput {
  readonly turn: number;
  readonly category: EventCategory;
  readonly locationId: LocationId;
  readonly actorIds: readonly EntityId[];
  readonly targetIds?: readonly EntityId[];
  readonly witnessIds?: readonly EntityId[];
  readonly factionIds?: readonly FactionId[];
  readonly powerSystems?: readonly PowerLayerId[];
  readonly tags?: readonly string[];
  readonly intensity: number;
  readonly summary: string;
  readonly payload?: EventPayload;
  readonly causedByEventId?: EventId;
}

export interface WorldEvent {
  readonly id: EventId;
  readonly seq: number;
  readonly turn: number;
  readonly category: EventCategory;
  readonly locationId: LocationId;
  readonly actorIds: readonly EntityId[];
  readonly targetIds: readonly EntityId[];
  readonly witnessIds: readonly EntityId[];
  readonly factionIds: readonly FactionId[];
  readonly powerSystems: readonly PowerLayerId[];
  readonly tags: readonly string[];
  readonly intensity: number;
  readonly summary: string;
  readonly payload: EventPayload;
  readonly causedByEventId?: EventId;
}

export interface EntityCatalogEntry {
  readonly id: EntityId;
  readonly name: string;
  readonly rank: Rank;
  readonly factionId?: FactionId;
  readonly power?: PowerProfile;
}

export interface LocationCatalogEntry {
  readonly id: LocationId;
  readonly name: string;
  readonly region: SeaRegion;
  readonly rankFloor: Rank;
  readonly rankCeiling: Rank;
}

export interface FactionCatalogEntry {
  readonly id: FactionId;
  readonly name: string;
  readonly region: SeaRegion;
}

export interface WorldCatalog {
  readonly entities: Readonly<Record<EntityId, EntityCatalogEntry>>;
  readonly locations: Readonly<Record<LocationId, LocationCatalogEntry>>;
  readonly factions: Readonly<Record<FactionId, FactionCatalogEntry>>;
}

export interface ValidationIssue {
  readonly code:
    | 'INVALID_TURN'
    | 'INVALID_CATEGORY'
    | 'INVALID_INTENSITY'
    | 'EMPTY_SUMMARY'
    | 'EMPTY_ACTORS'
    | 'UNKNOWN_LOCATION'
    | 'UNKNOWN_ENTITY'
    | 'UNKNOWN_FACTION'
    | 'UNKNOWN_POWER_SYSTEM'
    | 'UNKNOWN_CAUSE_EVENT';
  readonly field: string;
  readonly message: string;
}

export interface ValidationResult {
  readonly valid: boolean;
  readonly issues: readonly ValidationIssue[];
}

export interface PRNGState {
  readonly seed: number;
  readonly state: number;
  readonly calls: number;
}

export interface EventStoreSnapshot {
  readonly nextSeq: number;
  readonly events: readonly WorldEvent[];
}

export const BRAIN_SCHEMA_VERSION = 1 as const;

export interface BrainSnapshotPayload {
  readonly schemaVersion: number;
  readonly savedAtTurn: number;
  readonly prng: PRNGState;
  readonly eventStore: EventStoreSnapshot;
  readonly subsystemState?: Readonly<Record<string, unknown>>;
}

export interface PersistedEnvelope {
  readonly schemaVersion: number;
  readonly slotId: string;
  readonly savedAtTurn: number;
  readonly checksum: string;
  readonly payload: BrainSnapshotPayload;
}

export interface LoadResult {
  readonly ok: boolean;
  readonly envelope?: PersistedEnvelope;
  readonly migratedFrom?: number;
  readonly error?: 'NOT_FOUND' | 'CORRUPTED_CHECKSUM' | 'INVALID_ENVELOPE' | 'UNSUPPORTED_SCHEMA';
  readonly message?: string;
}

export function isPowerSystemId(value: string): value is PowerSystemId {
  return (POWER_SYSTEM_IDS as readonly string[]).includes(value);
}

export function isPowerLayerId(value: string): value is PowerLayerId {
  return value === AKUMA_NO_MI_LAYER_ID || isPowerSystemId(value);
}

export function isRank(value: string): value is Rank {
  return (RANKS as readonly string[]).includes(value);
}

export function isEventCategory(value: string): value is EventCategory {
  return (EVENT_CATEGORIES as readonly string[]).includes(value);
}

export function isDirectorBeat(value: string): value is DirectorBeat {
  return (DIRECTOR_BEATS as readonly string[]).includes(value);
}
