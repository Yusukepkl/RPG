/**
 * Grafo de Fatos (FactGraph) com consultas rápidas de 1 e 2 saltos.
 * Mantém vínculos históricos de longo prazo (ex.: turno 42 -> turno 442)
 * sem expiração, 100% serializável.
 */

import type { EventId, WorldEvent } from './types';

export type FactNodeKind = 'entity' | 'location' | 'faction' | 'event' | 'tag';

export type FactPredicate =
  | 'acted_in'
  | 'targeted_in'
  | 'witnessed'
  | 'happened_at'
  | 'involved_faction'
  | 'tagged_with'
  | 'caused_by'
  | 'ally_of'
  | 'rival_of'
  | 'owes_debt_to'
  | 'betrayed'
  | 'protected'
  | 'associated_with';

export interface FactNode {
  readonly id: string;
  readonly kind: FactNodeKind;
  readonly firstSeenTurn: number;
  readonly lastSeenTurn: number;
}

export interface FactEdge {
  readonly id: string;
  readonly from: string;
  readonly to: string;
  readonly predicate: FactPredicate;
  readonly eventId?: EventId;
  readonly turn: number;
  readonly weight: number;
}

export interface FactPath {
  readonly from: string;
  readonly to: string;
  readonly hops: 1 | 2;
  readonly via?: string;
  readonly edges: readonly FactEdge[];
  readonly eventIds: readonly EventId[];
  readonly earliestTurn: number;
  readonly latestTurn: number;
}

export interface FactQueryFilter {
  readonly predicate?: FactPredicate;
  readonly minTurn?: number;
  readonly maxTurn?: number;
  readonly minWeight?: number;
}

export interface FactGraphSnapshot {
  readonly nextEdgeSeq: number;
  readonly nodes: readonly FactNode[];
  readonly edges: readonly FactEdge[];
}

export class FactGraph {
  private nextEdgeSeq = 1;
  private readonly nodes = new Map<string, FactNode>();
  private readonly edges = new Map<string, FactEdge>();
  private readonly outgoing = new Map<string, FactEdge[]>();
  private readonly incoming = new Map<string, FactEdge[]>();

  static fromSnapshot(snapshot: FactGraphSnapshot): FactGraph {
    const graph = new FactGraph();
    graph.nextEdgeSeq = snapshot.nextEdgeSeq;
    for (const node of snapshot.nodes) {
      graph.nodes.set(node.id, Object.freeze({ ...node }));
    }
    for (const edge of snapshot.edges) {
      const frozen = Object.freeze({ ...edge });
      graph.edges.set(frozen.id, frozen);
      graph.pushAdj(graph.outgoing, frozen.from, frozen);
      graph.pushAdj(graph.incoming, frozen.to, frozen);
    }
    return graph;
  }

  get nodeCount(): number {
    return this.nodes.size;
  }

  get edgeCount(): number {
    return this.edges.size;
  }

  upsertNode(id: string, kind: FactNodeKind, turn: number): FactNode {
    const existing = this.nodes.get(id);
    if (existing) {
      const updated: FactNode = Object.freeze({
        id: existing.id,
        kind: existing.kind,
        firstSeenTurn: Math.min(existing.firstSeenTurn, turn),
        lastSeenTurn: Math.max(existing.lastSeenTurn, turn),
      });
      this.nodes.set(id, updated);
      return updated;
    }
    const created: FactNode = Object.freeze({
      id,
      kind,
      firstSeenTurn: turn,
      lastSeenTurn: turn,
    });
    this.nodes.set(id, created);
    return created;
  }

  getNode(id: string): FactNode | undefined {
    return this.nodes.get(id);
  }

  addFact(
    from: string,
    fromKind: FactNodeKind,
    predicate: FactPredicate,
    to: string,
    toKind: FactNodeKind,
    turn: number,
    options?: { readonly eventId?: EventId; readonly weight?: number },
  ): FactEdge {
    this.upsertNode(from, fromKind, turn);
    this.upsertNode(to, toKind, turn);

    const id = `FACT-${String(this.nextEdgeSeq).padStart(6, '0')}`;
    this.nextEdgeSeq += 1;
    const edge: FactEdge = Object.freeze({
      id,
      from,
      to,
      predicate,
      turn,
      weight: options?.weight ?? 1,
      ...(options?.eventId !== undefined ? { eventId: options.eventId } : {}),
    });

    this.edges.set(id, edge);
    this.pushAdj(this.outgoing, from, edge);
    this.pushAdj(this.incoming, to, edge);
    return edge;
  }

  /**
   * Indexa automaticamente todas as relações estruturais de um WorldEvent.
   */
  ingestEvent(event: WorldEvent): readonly FactEdge[] {
    const created: FactEdge[] = [];
    const weight = Math.max(0.1, event.intensity / 100);
    const opts = { eventId: event.id, weight };

    this.upsertNode(event.id, 'event', event.turn);
    created.push(
      this.addFact(event.id, 'event', 'happened_at', event.locationId, 'location', event.turn, opts),
    );

    for (const actorId of event.actorIds) {
      created.push(this.addFact(actorId, 'entity', 'acted_in', event.id, 'event', event.turn, opts));
    }
    for (const targetId of event.targetIds) {
      created.push(this.addFact(targetId, 'entity', 'targeted_in', event.id, 'event', event.turn, opts));
    }
    for (const witnessId of event.witnessIds) {
      created.push(this.addFact(witnessId, 'entity', 'witnessed', event.id, 'event', event.turn, opts));
    }
    for (const factionId of event.factionIds) {
      created.push(
        this.addFact(event.id, 'event', 'involved_faction', factionId, 'faction', event.turn, opts),
      );
    }
    for (const tag of event.tags) {
      created.push(this.addFact(event.id, 'event', 'tagged_with', `tag:${tag}`, 'tag', event.turn, opts));
    }
    if (event.causedByEventId !== undefined) {
      created.push(
        this.addFact(event.id, 'event', 'caused_by', event.causedByEventId, 'event', event.turn, opts),
      );
    }

    if (event.category === 'betrayal') {
      for (const actorId of event.actorIds) {
        for (const targetId of event.targetIds) {
          created.push(this.addFact(actorId, 'entity', 'betrayed', targetId, 'entity', event.turn, opts));
        }
      }
    } else if (event.category === 'alliance') {
      for (const actorId of event.actorIds) {
        for (const targetId of event.targetIds) {
          created.push(this.addFact(actorId, 'entity', 'ally_of', targetId, 'entity', event.turn, opts));
        }
      }
    }

    return created;
  }

  /**
   * Consulta de 1 salto (arestas conectadas ao nó, bidirecionalmente).
   */
  queryOneHop(nodeId: string, filter?: FactQueryFilter): readonly FactEdge[] {
    const out = this.outgoing.get(nodeId) ?? [];
    const inc = this.incoming.get(nodeId) ?? [];
    const results: FactEdge[] = [];
    for (const edge of out) {
      if (this.matchesFilter(edge, filter)) results.push(edge);
    }
    for (const edge of inc) {
      if (edge.from !== edge.to && this.matchesFilter(edge, filter)) {
        results.push(edge);
      }
    }
    return results;
  }

  /**
   * Consulta de 2 saltos a partir de `startNodeId`, retornando todos os caminhos
   * de comprimento 1 ou 2 (útil para recuperar memórias indiretas).
   */
  queryTwoHops(startNodeId: string, filter?: FactQueryFilter): readonly FactPath[] {
    const paths: FactPath[] = [];
    const firstEdges = this.queryOneHop(startNodeId, filter);

    for (const e1 of firstEdges) {
      const mid = e1.from === startNodeId ? e1.to : e1.from;
      paths.push(this.buildPath(startNodeId, mid, 1, undefined, [e1]));

      const secondEdges = this.queryOneHop(mid, filter);
      for (const e2 of secondEdges) {
        if (e2.id === e1.id) continue;
        const dest = e2.from === mid ? e2.to : e2.from;
        if (dest === startNodeId) continue;
        paths.push(this.buildPath(startNodeId, dest, 2, mid, [e1, e2]));
      }
    }

    return paths;
  }

  /**
   * Busca caminhos de até `maxHops` (1 ou 2) entre dois nós específicos.
   */
  findPaths(
    fromNodeId: string,
    toNodeId: string,
    maxHops: 1 | 2 = 2,
    filter?: FactQueryFilter,
  ): readonly FactPath[] {
    const paths: FactPath[] = [];
    const firstEdges = this.queryOneHop(fromNodeId, filter);

    for (const e1 of firstEdges) {
      const mid = e1.from === fromNodeId ? e1.to : e1.from;
      if (mid === toNodeId) {
        paths.push(this.buildPath(fromNodeId, toNodeId, 1, undefined, [e1]));
        continue;
      }
      if (maxHops < 2) continue;

      const secondEdges = this.queryOneHop(mid, filter);
      for (const e2 of secondEdges) {
        if (e2.id === e1.id) continue;
        const dest = e2.from === mid ? e2.to : e2.from;
        if (dest === toNodeId) {
          paths.push(this.buildPath(fromNodeId, toNodeId, 2, mid, [e1, e2]));
        }
      }
    }

    return paths;
  }

  toSnapshot(): FactGraphSnapshot {
    return {
      nextEdgeSeq: this.nextEdgeSeq,
      nodes: Array.from(this.nodes.values()),
      edges: Array.from(this.edges.values()),
    };
  }

  private buildPath(
    from: string,
    to: string,
    hops: 1 | 2,
    via: string | undefined,
    edges: readonly FactEdge[],
  ): FactPath {
    const eventSet = new Set<EventId>();
    let earliestTurn = Number.POSITIVE_INFINITY;
    let latestTurn = Number.NEGATIVE_INFINITY;
    for (const edge of edges) {
      if (edge.eventId !== undefined) eventSet.add(edge.eventId);
      if (edge.turn < earliestTurn) earliestTurn = edge.turn;
      if (edge.turn > latestTurn) latestTurn = edge.turn;
    }
    return Object.freeze({
      from,
      to,
      hops,
      ...(via !== undefined ? { via } : {}),
      edges: Object.freeze(edges.slice()),
      eventIds: Object.freeze(Array.from(eventSet)),
      earliestTurn: Number.isFinite(earliestTurn) ? earliestTurn : 0,
      latestTurn: Number.isFinite(latestTurn) ? latestTurn : 0,
    });
  }

  private matchesFilter(edge: FactEdge, filter?: FactQueryFilter): boolean {
    if (!filter) return true;
    if (filter.predicate !== undefined && edge.predicate !== filter.predicate) return false;
    if (filter.minTurn !== undefined && edge.turn < filter.minTurn) return false;
    if (filter.maxTurn !== undefined && edge.turn > filter.maxTurn) return false;
    if (filter.minWeight !== undefined && edge.weight < filter.minWeight) return false;
    return true;
  }

  private pushAdj(map: Map<string, FactEdge[]>, key: string, edge: FactEdge): void {
    const list = map.get(key);
    if (list) {
      list.push(edge);
    } else {
      map.set(key, [edge]);
    }
  }
}
