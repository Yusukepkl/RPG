/**
 * RumorEngine — propagação de informações por rotas marítimas com distorção
 * progressiva e anti-onisciência estrita (`doesEntityKnowEvent`).
 * Nenhum NPC sabe de um evento que não testemunhou até que um rumor chegue ao seu porto.
 */

import type { Mulberry32 } from './prng';
import type {
  EntityId,
  EventId,
  LocationId,
  SeaRouteType,
  WorldEvent,
} from './types';

export interface SeaRoute {
  readonly from: LocationId;
  readonly to: LocationId;
  readonly routeType: SeaRouteType;
  readonly travelTurns: number;
  readonly reliability: number;
}

export interface RumorPacket {
  readonly id: string;
  readonly eventId: EventId;
  readonly originLocationId: LocationId;
  readonly currentLocationId: LocationId;
  readonly targetLocationId: LocationId;
  readonly dispatchedAtTurn: number;
  readonly arrivalTurn: number;
  readonly hops: number;
  readonly fidelity: number;
  readonly summary: string;
  readonly perceivedIntensity: number;
  readonly delivered: boolean;
}

export interface EntityKnowledgeRecord {
  readonly entityId: EntityId;
  readonly eventId: EventId;
  readonly source: 'direct' | 'rumor';
  readonly learnedAtTurn: number;
  readonly fidelity: number;
  readonly hops: number;
  readonly heardSummary: string;
}

export interface RumorEngineSnapshot {
  readonly nextPacketSeq: number;
  readonly routes: readonly SeaRoute[];
  readonly packets: readonly RumorPacket[];
  readonly knowledge: readonly EntityKnowledgeRecord[];
  readonly eventSummaries: Readonly<Record<EventId, string>>;
}

const ROUTE_DISTORTION_FACTOR: Readonly<Record<SeaRouteType, number>> = Object.freeze({
  direta: 0.1,
  dono: 0.18,
  recife: 0.25,
  tempestade: 0.35,
});

const DISTORTION_PREFIXES: readonly string[] = Object.freeze([
  'No cais correm versões de que',
  'Marinheiros juram ter ouvido que',
  'A conversa nas tavernas exagera que',
  'Ninguém confirma o nome, mas dizem que',
]);

function knowledgeKey(entityId: EntityId, eventId: EventId): string {
  return `${entityId}::${eventId}`;
}

function locationEventKey(locationId: LocationId, eventId: EventId): string {
  return `${locationId}::${eventId}`;
}

export class RumorEngine {
  private nextPacketSeq = 1;
  private readonly routes: SeaRoute[] = [];
  private readonly adjacency = new Map<LocationId, SeaRoute[]>();
  private readonly packets = new Map<string, RumorPacket>();
  private readonly knowledge = new Map<string, EntityKnowledgeRecord>();
  private readonly reachedLocations = new Set<string>();
  private readonly eventSummaries = new Map<EventId, string>();

  constructor(routes?: readonly SeaRoute[]) {
    if (routes) {
      for (const route of routes) {
        this.addRoute(route);
      }
    }
  }

  static fromSnapshot(snapshot: RumorEngineSnapshot): RumorEngine {
    const engine = new RumorEngine(snapshot.routes);
    engine.nextPacketSeq = snapshot.nextPacketSeq;
    for (const packet of snapshot.packets) {
      const frozen = Object.freeze({ ...packet });
      engine.packets.set(frozen.id, frozen);
      if (frozen.delivered) {
        engine.reachedLocations.add(locationEventKey(frozen.targetLocationId, frozen.eventId));
      }
    }
    for (const record of snapshot.knowledge) {
      engine.knowledge.set(
        knowledgeKey(record.entityId, record.eventId),
        Object.freeze({ ...record }),
      );
    }
    for (const [eventId, summary] of Object.entries(snapshot.eventSummaries)) {
      engine.eventSummaries.set(eventId, summary);
    }
    return engine;
  }

  addRoute(route: SeaRoute): void {
    const normalized: SeaRoute = Object.freeze({
      from: route.from,
      to: route.to,
      routeType: route.routeType,
      travelTurns: Math.max(1, Math.round(route.travelTurns)),
      reliability: Math.max(0.1, Math.min(1, route.reliability)),
    });
    this.routes.push(normalized);
    const list = this.adjacency.get(normalized.from);
    if (list) {
      list.push(normalized);
    } else {
      this.adjacency.set(normalized.from, [normalized]);
    }
  }

  addBidirectionalRoute(
    a: LocationId,
    b: LocationId,
    routeType: SeaRouteType,
    travelTurns: number,
    reliability = 0.85,
  ): void {
    this.addRoute({ from: a, to: b, routeType, travelTurns, reliability });
    this.addRoute({ from: b, to: a, routeType, travelTurns, reliability });
  }

  /**
   * Registra um evento ocorrido no mundo:
   * - Apenas atores, alvos e testemunhas conhecem diretamente (`fidelity = 1`, `hops = 0`).
   * - Dispara pacotes de rumor pelas rotas marítimas que saem do local de origem.
   */
  recordEvent(event: WorldEvent, rng: Mulberry32): readonly RumorPacket[] {
    this.eventSummaries.set(event.id, event.summary);
    this.reachedLocations.add(locationEventKey(event.locationId, event.id));

    const directParticipants = new Set<EntityId>([
      ...event.actorIds,
      ...event.targetIds,
      ...event.witnessIds,
    ]);

    for (const entityId of directParticipants) {
      this.recordKnowledge({
        entityId,
        eventId: event.id,
        source: 'direct',
        learnedAtTurn: event.turn,
        fidelity: 1,
        hops: 0,
        heardSummary: event.summary,
      });
    }

    return this.dispatchFromLocation(
      event.id,
      event.locationId,
      event.locationId,
      event.turn,
      0,
      1,
      event.summary,
      event.intensity,
      rng,
    );
  }

  /**
   * Avança a propagação marítima no turno atual:
   * entrega pacotes cujo `arrivalTurn <= currentTurn`, informa apenas entidades
   * presentes no porto de destino e retransmite para ilhas vizinhas se ainda houver fôlego.
   */
  propagateTick(
    currentTurn: number,
    entityLocations: Readonly<Record<EntityId, LocationId>>,
    rng: Mulberry32,
    maxHops = 4,
  ): readonly RumorPacket[] {
    const deliveredNow: RumorPacket[] = [];

    for (const packet of Array.from(this.packets.values())) {
      if (packet.delivered || packet.arrivalTurn > currentTurn) continue;

      const updated: RumorPacket = Object.freeze({
        ...packet,
        currentLocationId: packet.targetLocationId,
        delivered: true,
      });
      this.packets.set(updated.id, updated);
      deliveredNow.push(updated);

      for (const [entityId, locId] of Object.entries(entityLocations)) {
        if (locId !== updated.targetLocationId) continue;
        this.recordKnowledge({
          entityId,
          eventId: updated.eventId,
          source: 'rumor',
          learnedAtTurn: currentTurn,
          fidelity: updated.fidelity,
          hops: updated.hops,
          heardSummary: updated.summary,
        });
      }

      if (updated.hops < maxHops && updated.fidelity >= 0.25) {
        this.dispatchFromLocation(
          updated.eventId,
          updated.originLocationId,
          updated.targetLocationId,
          currentTurn,
          updated.hops,
          updated.fidelity,
          updated.summary,
          updated.perceivedIntensity,
          rng,
        );
      }
    }

    return deliveredNow;
  }

  /**
   * Anti-onisciência: retorna true somente se a entidade testemunhou o evento
   * diretamente ou recebeu um rumor entregue em seu porto.
   */
  doesEntityKnowEvent(entityId: EntityId, eventId: EventId): boolean {
    return this.knowledge.has(knowledgeKey(entityId, eventId));
  }

  getEntityKnowledge(entityId: EntityId, eventId: EventId): EntityKnowledgeRecord | undefined {
    return this.knowledge.get(knowledgeKey(entityId, eventId));
  }

  getPacketsForEvent(eventId: EventId): readonly RumorPacket[] {
    const out: RumorPacket[] = [];
    for (const packet of this.packets.values()) {
      if (packet.eventId === eventId) out.push(packet);
    }
    return out;
  }

  toSnapshot(): RumorEngineSnapshot {
    const summariesObj: Record<EventId, string> = {};
    for (const [id, summary] of this.eventSummaries.entries()) {
      summariesObj[id] = summary;
    }
    return {
      nextPacketSeq: this.nextPacketSeq,
      routes: this.routes.slice(),
      packets: Array.from(this.packets.values()),
      knowledge: Array.from(this.knowledge.values()),
      eventSummaries: summariesObj,
    };
  }

  private dispatchFromLocation(
    eventId: EventId,
    originLocationId: LocationId,
    fromLocationId: LocationId,
    currentTurn: number,
    currentHops: number,
    currentFidelity: number,
    currentSummary: string,
    currentIntensity: number,
    rng: Mulberry32,
  ): readonly RumorPacket[] {
    const neighbors = this.adjacency.get(fromLocationId) ?? [];
    const created: RumorPacket[] = [];

    for (const route of neighbors) {
      const destKey = locationEventKey(route.to, eventId);
      if (this.reachedLocations.has(destKey)) continue;

      this.reachedLocations.add(destKey);
      const nextHops = currentHops + 1;
      const routePenalty = ROUTE_DISTORTION_FACTOR[route.routeType] + (1 - route.reliability) * 0.25;
      const jitter = rng.nextFloat(0, 0.08);
      const nextFidelity = Math.max(
        0.1,
        Math.round((currentFidelity - routePenalty - jitter) * 1000) / 1000,
      );

      const exaggeration = rng.nextInt(-5, 18);
      const nextIntensity = Math.max(5, Math.min(100, currentIntensity + exaggeration));
      const nextSummary = this.distortSummary(currentSummary, nextFidelity, nextHops, rng);

      const id = `RMR-${String(this.nextPacketSeq).padStart(6, '0')}`;
      this.nextPacketSeq += 1;

      const packet: RumorPacket = Object.freeze({
        id,
        eventId,
        originLocationId,
        currentLocationId: fromLocationId,
        targetLocationId: route.to,
        dispatchedAtTurn: currentTurn,
        arrivalTurn: currentTurn + route.travelTurns,
        hops: nextHops,
        fidelity: nextFidelity,
        summary: nextSummary,
        perceivedIntensity: nextIntensity,
        delivered: false,
      });

      this.packets.set(id, packet);
      created.push(packet);
    }

    return created;
  }

  private distortSummary(
    baseSummary: string,
    fidelity: number,
    hops: number,
    rng: Mulberry32,
  ): string {
    if (fidelity >= 0.82 && hops <= 1) {
      return baseSummary;
    }
    const prefix = rng.pick(DISTORTION_PREFIXES);
    const cleaned = baseSummary.replace(/\.$/, '');
    const lowerFirst =
      cleaned.length > 0 ? cleaned.charAt(0).toLowerCase() + cleaned.slice(1) : cleaned;
    if (fidelity < 0.5) {
      return `${prefix} ${lowerFirst}, e o estrago teria sido bem maior do que contam.`;
    }
    return `${prefix} ${lowerFirst}.`;
  }

  private recordKnowledge(record: EntityKnowledgeRecord): void {
    const key = knowledgeKey(record.entityId, record.eventId);
    const existing = this.knowledge.get(key);
    // Conhecimento direto nunca é rebaixado por rumor posterior
    if (existing && existing.fidelity >= record.fidelity) {
      return;
    }
    this.knowledge.set(key, Object.freeze(record));
  }
}
