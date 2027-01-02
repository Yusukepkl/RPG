/**
 * ThreadTracker — rastreador de fios narrativos abertos que NUNCA caducam.
 * Fios podem ficar dormentes por centenas de turnos e ainda assim reemergir
 * com toda a sua memória intacta quando o mundo ou o jogador os toca.
 */

import type {
  EntityId,
  EventId,
  FactionId,
  LocationId,
  ThreadId,
  WorldEvent,
} from './types';

export type ThreadStatus = 'open' | 'escalating' | 'dormant' | 'resolved';

export type ThreadKind =
  | 'vendetta'
  | 'debt'
  | 'mystery'
  | 'alliance'
  | 'bounty'
  | 'power_vacuum'
  | 'oath';

export interface NarrativeThreadInput {
  readonly title: string;
  readonly kind: ThreadKind;
  readonly openedAtTurn: number;
  readonly urgency: number;
  readonly stakes: string;
  readonly entityIds: readonly EntityId[];
  readonly locationIds?: readonly LocationId[];
  readonly factionIds?: readonly FactionId[];
  readonly sourceEventIds?: readonly EventId[];
}

export interface NarrativeThread {
  readonly id: ThreadId;
  readonly title: string;
  readonly kind: ThreadKind;
  readonly status: ThreadStatus;
  readonly openedAtTurn: number;
  readonly lastUpdatedTurn: number;
  readonly resolvedAtTurn?: number;
  readonly urgency: number;
  readonly stakes: string;
  readonly entityIds: readonly EntityId[];
  readonly locationIds: readonly LocationId[];
  readonly factionIds: readonly FactionId[];
  readonly sourceEventIds: readonly EventId[];
  readonly resolutionEventId?: EventId;
  readonly resolutionNote?: string;
}

export interface ThreadTrackerSnapshot {
  readonly nextSeq: number;
  readonly threads: readonly NarrativeThread[];
}

function dedupe(values: readonly string[] | undefined): readonly string[] {
  if (!values || values.length === 0) return Object.freeze([]);
  return Object.freeze(Array.from(new Set(values)));
}

function clampUrgency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export class ThreadTracker {
  private nextSeq = 1;
  private readonly threads = new Map<ThreadId, NarrativeThread>();

  static fromSnapshot(snapshot: ThreadTrackerSnapshot): ThreadTracker {
    const tracker = new ThreadTracker();
    tracker.nextSeq = snapshot.nextSeq;
    for (const raw of snapshot.threads) {
      tracker.threads.set(
        raw.id,
        Object.freeze({
          ...raw,
          entityIds: dedupe(raw.entityIds),
          locationIds: dedupe(raw.locationIds),
          factionIds: dedupe(raw.factionIds),
          sourceEventIds: dedupe(raw.sourceEventIds),
        }),
      );
    }
    return tracker;
  }

  get size(): number {
    return this.threads.size;
  }

  openThread(input: NarrativeThreadInput): NarrativeThread {
    const id: ThreadId = `THR-${String(this.nextSeq).padStart(5, '0')}`;
    this.nextSeq += 1;

    const thread: NarrativeThread = Object.freeze({
      id,
      title: input.title.trim(),
      kind: input.kind,
      status: 'open',
      openedAtTurn: input.openedAtTurn,
      lastUpdatedTurn: input.openedAtTurn,
      urgency: clampUrgency(input.urgency),
      stakes: input.stakes.trim(),
      entityIds: dedupe(input.entityIds),
      locationIds: dedupe(input.locationIds),
      factionIds: dedupe(input.factionIds),
      sourceEventIds: dedupe(input.sourceEventIds),
    });

    this.threads.set(id, thread);
    return thread;
  }

  getThread(id: ThreadId): NarrativeThread | undefined {
    return this.threads.get(id);
  }

  /**
   * Retorna todos os fios NÃO resolvidos (`open`, `escalating` ou `dormant`).
   * Fios abertos nunca são descartados por idade.
   */
  getActiveThreads(): readonly NarrativeThread[] {
    const active: NarrativeThread[] = [];
    for (const thread of this.threads.values()) {
      if (thread.status !== 'resolved') {
        active.push(thread);
      }
    }
    return active;
  }

  getThreadsByEntity(entityId: EntityId): readonly NarrativeThread[] {
    const out: NarrativeThread[] = [];
    for (const thread of this.threads.values()) {
      if (thread.entityIds.includes(entityId)) {
        out.push(thread);
      }
    }
    return out;
  }

  getThreadsByLocation(locationId: LocationId): readonly NarrativeThread[] {
    const out: NarrativeThread[] = [];
    for (const thread of this.threads.values()) {
      if (thread.locationIds.includes(locationId)) {
        out.push(thread);
      }
    }
    return out;
  }

  /**
   * Atualiza estado de dormência sem NUNCA expirar ou remover um fio aberto.
   */
  advanceTurn(currentTurn: number, dormancyThresholdTurns = 25): readonly NarrativeThread[] {
    const transitioned: NarrativeThread[] = [];
    for (const [id, thread] of this.threads.entries()) {
      if (thread.status === 'resolved') continue;
      const idleTurns = currentTurn - thread.lastUpdatedTurn;
      if (thread.status === 'open' && idleTurns >= dormancyThresholdTurns) {
        const dormant: NarrativeThread = Object.freeze({
          ...thread,
          status: 'dormant',
        });
        this.threads.set(id, dormant);
        transitioned.push(dormant);
      }
    }
    return transitioned;
  }

  /**
   * Reacende ou escala um fio (mesmo se estivesse dormente há centenas de turnos).
   */
  escalateThread(
    id: ThreadId,
    currentTurn: number,
    urgencyDelta: number,
    eventId?: EventId,
  ): NarrativeThread {
    const existing = this.threads.get(id);
    if (!existing) {
      throw new Error(`Fio narrativo inexistente: ${id}`);
    }
    if (existing.status === 'resolved') {
      return existing;
    }
    const updated: NarrativeThread = Object.freeze({
      ...existing,
      status: 'escalating',
      lastUpdatedTurn: Math.max(existing.lastUpdatedTurn, currentTurn),
      urgency: clampUrgency(existing.urgency + urgencyDelta),
      sourceEventIds:
        eventId !== undefined
          ? dedupe([...existing.sourceEventIds, eventId])
          : existing.sourceEventIds,
    });
    this.threads.set(id, updated);
    return updated;
  }

  resolveThread(
    id: ThreadId,
    currentTurn: number,
    resolutionNote: string,
    resolutionEventId?: EventId,
  ): NarrativeThread {
    const existing = this.threads.get(id);
    if (!existing) {
      throw new Error(`Fio narrativo inexistente: ${id}`);
    }
    const resolved: NarrativeThread = Object.freeze({
      ...existing,
      status: 'resolved',
      lastUpdatedTurn: Math.max(existing.lastUpdatedTurn, currentTurn),
      resolvedAtTurn: currentTurn,
      resolutionNote: resolutionNote.trim(),
      ...(resolutionEventId !== undefined ? { resolutionEventId } : {}),
    });
    this.threads.set(id, resolved);
    return resolved;
  }

  /**
   * Observa um WorldEvent: vincula o evento a fios abertos/dormentes relacionados
   * e os traz de volta à superfície se envolverem as mesmas entidades ou locais.
   */
  observeEvent(event: WorldEvent): readonly NarrativeThread[] {
    const touched: NarrativeThread[] = [];
    const eventEntities = new Set<EntityId>([
      ...event.actorIds,
      ...event.targetIds,
      ...event.witnessIds,
    ]);

    for (const [id, thread] of this.threads.entries()) {
      if (thread.status === 'resolved') continue;
      const sharesEntity = thread.entityIds.some((e) => eventEntities.has(e));
      const sharesLocation = thread.locationIds.includes(event.locationId);
      const sharesFaction = thread.factionIds.some((f) => event.factionIds.includes(f));
      if (!sharesEntity && !sharesLocation && !sharesFaction) continue;

      const urgencyBoost = sharesEntity ? Math.max(4, Math.round(event.intensity * 0.15)) : 2;
      const nextStatus: ThreadStatus =
        thread.status === 'dormant' || thread.urgency + urgencyBoost >= 70
          ? 'escalating'
          : thread.status;

      const updated: NarrativeThread = Object.freeze({
        ...thread,
        status: nextStatus,
        lastUpdatedTurn: Math.max(thread.lastUpdatedTurn, event.turn),
        urgency: clampUrgency(thread.urgency + urgencyBoost),
        sourceEventIds: dedupe([...thread.sourceEventIds, event.id]),
      });
      this.threads.set(id, updated);
      touched.push(updated);
    }

    return touched;
  }

  /**
   * Prioriza fios ativos para o Diretor (urgência + tempo dormente acumulado).
   */
  rankActiveThreads(currentTurn: number): readonly NarrativeThread[] {
    const active = this.getActiveThreads().slice();
    active.sort((a, b) => {
      const scoreA = a.urgency + Math.min(35, Math.max(0, currentTurn - a.lastUpdatedTurn) * 0.25);
      const scoreB = b.urgency + Math.min(35, Math.max(0, currentTurn - b.lastUpdatedTurn) * 0.25);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.openedAtTurn - b.openedAtTurn;
    });
    return active;
  }

  toSnapshot(): ThreadTrackerSnapshot {
    return {
      nextSeq: this.nextSeq,
      threads: Array.from(this.threads.values()),
    };
  }
}
