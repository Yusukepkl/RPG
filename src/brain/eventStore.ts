/**
 * EventStore append-only com índices O(1) e CatalogValidator.
 * Fonte de verdade imutável da linha do tempo do Cérebro Narrativo (`src/brain/`).
 */

import {
  isEventCategory,
  isPowerLayerId,
  type EntityId,
  type EventCategory,
  type EventId,
  type EventPayload,
  type EventStoreSnapshot,
  type FactionId,
  type LocationId,
  type ValidationIssue,
  type ValidationResult,
  type WorldCatalog,
  type WorldEvent,
  type WorldEventInput,
} from './types';

function dedupeStrings(values: readonly string[] | undefined): readonly string[] {
  if (!values || values.length === 0) return Object.freeze([]);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    if (!seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return Object.freeze(out);
}

function freezePayload(payload: EventPayload | undefined): EventPayload {
  if (!payload) return Object.freeze({});
  const copy: Record<string, EventPayload[string]> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (Array.isArray(value)) {
      copy[key] = Object.freeze(value.slice()) as EventPayload[string];
    } else {
      copy[key] = value;
    }
  }
  return Object.freeze(copy);
}

export class CatalogValidator {
  private readonly catalog: WorldCatalog;

  constructor(catalog: WorldCatalog) {
    this.catalog = catalog;
  }

  hasLocation(locationId: LocationId): boolean {
    return Object.prototype.hasOwnProperty.call(this.catalog.locations, locationId);
  }

  hasEntity(entityId: EntityId): boolean {
    return Object.prototype.hasOwnProperty.call(this.catalog.entities, entityId);
  }

  hasFaction(factionId: FactionId): boolean {
    return Object.prototype.hasOwnProperty.call(this.catalog.factions, factionId);
  }

  validateEvent(
    input: WorldEventInput,
    hasEvent?: (eventId: EventId) => boolean,
  ): ValidationResult {
    const issues: ValidationIssue[] = [];

    if (!Number.isInteger(input.turn) || input.turn < 0) {
      issues.push({
        code: 'INVALID_TURN',
        field: 'turn',
        message: `Turno inválido: ${String(input.turn)} (esperado inteiro >= 0).`,
      });
    }

    if (!isEventCategory(input.category)) {
      issues.push({
        code: 'INVALID_CATEGORY',
        field: 'category',
        message: `Categoria de evento inválida: ${String(input.category)}.`,
      });
    }

    if (!Number.isFinite(input.intensity) || input.intensity < 0 || input.intensity > 100) {
      issues.push({
        code: 'INVALID_INTENSITY',
        field: 'intensity',
        message: `Intensidade inválida: ${String(input.intensity)} (esperado 0..100).`,
      });
    }

    if (input.summary.trim().length === 0) {
      issues.push({
        code: 'EMPTY_SUMMARY',
        field: 'summary',
        message: 'Resumo do evento não pode ser vazio.',
      });
    }

    if (input.actorIds.length === 0) {
      issues.push({
        code: 'EMPTY_ACTORS',
        field: 'actorIds',
        message: 'Evento deve ter ao menos um ator em actorIds.',
      });
    }

    if (!this.hasLocation(input.locationId)) {
      issues.push({
        code: 'UNKNOWN_LOCATION',
        field: 'locationId',
        message: `Local desconhecido no catálogo: ${input.locationId}.`,
      });
    }

    for (const actorId of input.actorIds) {
      if (!this.hasEntity(actorId)) {
        issues.push({
          code: 'UNKNOWN_ENTITY',
          field: 'actorIds',
          message: `Ator desconhecido no catálogo: ${actorId}.`,
        });
      }
    }

    for (const targetId of input.targetIds ?? []) {
      if (!this.hasEntity(targetId)) {
        issues.push({
          code: 'UNKNOWN_ENTITY',
          field: 'targetIds',
          message: `Alvo desconhecido no catálogo: ${targetId}.`,
        });
      }
    }

    for (const witnessId of input.witnessIds ?? []) {
      if (!this.hasEntity(witnessId)) {
        issues.push({
          code: 'UNKNOWN_ENTITY',
          field: 'witnessIds',
          message: `Testemunha desconhecida no catálogo: ${witnessId}.`,
        });
      }
    }

    for (const factionId of input.factionIds ?? []) {
      if (!this.hasFaction(factionId)) {
        issues.push({
          code: 'UNKNOWN_FACTION',
          field: 'factionIds',
          message: `Facção desconhecida no catálogo: ${factionId}.`,
        });
      }
    }

    for (const systemId of input.powerSystems ?? []) {
      if (!isPowerLayerId(systemId)) {
        issues.push({
          code: 'UNKNOWN_POWER_SYSTEM',
          field: 'powerSystems',
          message: `Sistema de poder fora dos 12 IDs reais (+ akuma_no_mi): ${String(systemId)}.`,
        });
      }
    }

    if (input.causedByEventId !== undefined && hasEvent && !hasEvent(input.causedByEventId)) {
      issues.push({
        code: 'UNKNOWN_CAUSE_EVENT',
        field: 'causedByEventId',
        message: `Evento causador inexistente: ${input.causedByEventId}.`,
      });
    }

    return Object.freeze({
      valid: issues.length === 0,
      issues: Object.freeze(issues),
    });
  }
}

export class EventValidationError extends Error {
  readonly issues: readonly ValidationIssue[];

  constructor(issues: readonly ValidationIssue[]) {
    super(
      `Falha ao validar evento no EventStore: ${issues.map((i) => `${i.code}(${i.field})`).join(', ')}`,
    );
    this.name = 'EventValidationError';
    this.issues = issues;
  }
}

export interface EventStoreOptions {
  readonly validator?: CatalogValidator;
}

const EMPTY_EVENTS: readonly WorldEvent[] = Object.freeze([]);

export class EventStore {
  private nextSeq = 1;
  private readonly events: WorldEvent[] = [];
  private readonly validator?: CatalogValidator;

  private readonly byId = new Map<EventId, WorldEvent>();
  private readonly byTurn = new Map<number, WorldEvent[]>();
  private readonly byEntity = new Map<EntityId, WorldEvent[]>();
  private readonly byLocation = new Map<LocationId, WorldEvent[]>();
  private readonly byCategory = new Map<EventCategory, WorldEvent[]>();
  private readonly byFaction = new Map<FactionId, WorldEvent[]>();
  private readonly byTag = new Map<string, WorldEvent[]>();
  private readonly byCause = new Map<EventId, WorldEvent[]>();

  constructor(options?: EventStoreOptions) {
    this.validator = options?.validator;
  }

  static fromSnapshot(snapshot: EventStoreSnapshot, options?: EventStoreOptions): EventStore {
    const store = new EventStore(options);
    let maxSeq = 0;
    for (const raw of snapshot.events) {
      const frozen = Object.freeze({
        ...raw,
        actorIds: Object.freeze(raw.actorIds.slice()),
        targetIds: Object.freeze(raw.targetIds.slice()),
        witnessIds: Object.freeze(raw.witnessIds.slice()),
        factionIds: Object.freeze(raw.factionIds.slice()),
        powerSystems: Object.freeze(raw.powerSystems.slice()),
        tags: Object.freeze(raw.tags.slice()),
        payload: freezePayload(raw.payload),
      });
      store.indexEvent(frozen);
      if (frozen.seq > maxSeq) {
        maxSeq = frozen.seq;
      }
    }
    store.nextSeq = Math.max(snapshot.nextSeq, maxSeq + 1);
    return store;
  }

  get size(): number {
    return this.events.length;
  }

  has(eventId: EventId): boolean {
    return this.byId.has(eventId);
  }

  append(input: WorldEventInput): WorldEvent {
    if (this.validator) {
      const validation = this.validator.validateEvent(input, (id) => this.byId.has(id));
      if (!validation.valid) {
        throw new EventValidationError(validation.issues);
      }
    } else if (input.causedByEventId !== undefined && !this.byId.has(input.causedByEventId)) {
      throw new EventValidationError([
        {
          code: 'UNKNOWN_CAUSE_EVENT',
          field: 'causedByEventId',
          message: `Evento causador inexistente: ${input.causedByEventId}.`,
        },
      ]);
    }

    const seq = this.nextSeq;
    this.nextSeq += 1;
    const id: EventId = `EVT-${String(seq).padStart(6, '0')}`;

    const event: WorldEvent = Object.freeze({
      id,
      seq,
      turn: input.turn,
      category: input.category,
      locationId: input.locationId,
      actorIds: dedupeStrings(input.actorIds),
      targetIds: dedupeStrings(input.targetIds),
      witnessIds: dedupeStrings(input.witnessIds),
      factionIds: dedupeStrings(input.factionIds),
      powerSystems: Object.freeze((input.powerSystems ?? []).slice()),
      tags: dedupeStrings(input.tags),
      intensity: input.intensity,
      summary: input.summary.trim(),
      payload: freezePayload(input.payload),
      ...(input.causedByEventId !== undefined ? { causedByEventId: input.causedByEventId } : {}),
    });

    this.indexEvent(event);
    return event;
  }

  getById(id: EventId): WorldEvent | undefined {
    return this.byId.get(id);
  }

  getByTurn(turn: number): readonly WorldEvent[] {
    return this.byTurn.get(turn) ?? EMPTY_EVENTS;
  }

  getByEntity(entityId: EntityId): readonly WorldEvent[] {
    return this.byEntity.get(entityId) ?? EMPTY_EVENTS;
  }

  getByLocation(locationId: LocationId): readonly WorldEvent[] {
    return this.byLocation.get(locationId) ?? EMPTY_EVENTS;
  }

  getByCategory(category: EventCategory): readonly WorldEvent[] {
    return this.byCategory.get(category) ?? EMPTY_EVENTS;
  }

  getByFaction(factionId: FactionId): readonly WorldEvent[] {
    return this.byFaction.get(factionId) ?? EMPTY_EVENTS;
  }

  getByTag(tag: string): readonly WorldEvent[] {
    return this.byTag.get(tag) ?? EMPTY_EVENTS;
  }

  getEffectsOf(causeEventId: EventId): readonly WorldEvent[] {
    return this.byCause.get(causeEventId) ?? EMPTY_EVENTS;
  }

  getAll(): readonly WorldEvent[] {
    return this.events;
  }

  getRangeByTurn(minTurn: number, maxTurn: number): readonly WorldEvent[] {
    const out: WorldEvent[] = [];
    for (let t = minTurn; t <= maxTurn; t += 1) {
      const bucket = this.byTurn.get(t);
      if (bucket) {
        for (const ev of bucket) {
          out.push(ev);
        }
      }
    }
    return out;
  }

  toSnapshot(): EventStoreSnapshot {
    return {
      nextSeq: this.nextSeq,
      events: this.events.slice(),
    };
  }

  private indexEvent(event: WorldEvent): void {
    this.events.push(event);
    this.byId.set(event.id, event);
    this.pushIndex(this.byTurn, event.turn, event);
    this.pushIndex(this.byLocation, event.locationId, event);
    this.pushIndex(this.byCategory, event.category, event);

    const participantSet = new Set<EntityId>();
    for (const id of event.actorIds) participantSet.add(id);
    for (const id of event.targetIds) participantSet.add(id);
    for (const id of event.witnessIds) participantSet.add(id);
    for (const entityId of participantSet) {
      this.pushIndex(this.byEntity, entityId, event);
    }

    for (const factionId of event.factionIds) {
      this.pushIndex(this.byFaction, factionId, event);
    }

    for (const tag of event.tags) {
      this.pushIndex(this.byTag, tag, event);
    }

    if (event.causedByEventId !== undefined) {
      this.pushIndex(this.byCause, event.causedByEventId, event);
    }
  }

  private pushIndex<K>(map: Map<K, WorldEvent[]>, key: K, event: WorldEvent): void {
    const bucket = map.get(key);
    if (bucket) {
      bucket.push(event);
    } else {
      map.set(key, [event]);
    }
  }
}
