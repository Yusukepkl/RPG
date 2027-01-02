/**
 * NarrativeBrainFacade — fachada única do Cérebro Narrativo Sistêmico (`src/brain/`).
 * Orquestra todas as Fases 1–5 com determinismo bit a bit, persistência com checksum,
 * anti-onisciência, LOD < 5 ms/turno e validação de restrições.
 */

import {
  BRAIN_SCHEMA_VERSION,
  type BrainSnapshotPayload,
  type DirectorBeat,
  type EntityId,
  type EventId,
  type LoadResult,
  type LocationId,
  type PersistedEnvelope,
  type PowerLayerId,
  type SeaRegion,
  type WorldCatalog,
  type WorldEvent,
  type WorldEventInput,
} from './types';
import { Mulberry32 } from './prng';
import { CatalogValidator, EventStore } from './eventStore';
import {
  BrainPersistence,
  InMemoryStorageAdapter,
  type StorageAdapter,
} from './persistence';
import { FactGraph, type FactGraphSnapshot, type FactPath } from './factGraph';
import {
  ThreadTracker,
  type NarrativeThread,
  type NarrativeThreadInput,
  type ThreadTrackerSnapshot,
} from './threadTracker';
import {
  RumorEngine,
  type RumorEngineSnapshot,
  type RumorPacket,
  type SeaRoute,
} from './rumorEngine';
import { UtilityAI } from './utilityAI';
import {
  NemesisEngine,
  type NemesisEncounterInput,
  type NemesisEncounterResult,
  type NemesisEngineSnapshot,
} from './nemesisEngine';
import {
  WorldClock,
  type WorldClockMilestone,
  type WorldClockSnapshot,
} from './worldClock';
import {
  NarrativeDirector,
  type DirectorDecision,
  type DirectorSnapshot,
} from './director';
import {
  StoryletEngine,
  type StoryletDefinition,
  type StoryletEngineSnapshot,
  type StoryletSelection,
} from './storyletEngine';
import { STORYLET_CATALOG } from './storyletCatalog';
import {
  ProseEngine,
  type ProseEngineSnapshot,
  type ProseOutput,
} from './proseEngine';
import {
  ConstraintGuard,
  type ConstraintAuditResult,
} from './constraintGuard';

export interface NarrativeBrainOptions {
  readonly seed: number | string;
  readonly catalog?: WorldCatalog;
  readonly routes?: readonly SeaRoute[];
  readonly storylets?: readonly StoryletDefinition[];
  readonly storageAdapter?: StorageAdapter;
  readonly persistence?: BrainPersistence;
}

export interface TurnStepInput {
  readonly captainId: EntityId;
  readonly locationId: LocationId;
  readonly locationName: string;
  readonly region: SeaRegion;
  readonly nearbyRegions?: readonly SeaRegion[];
  readonly entityLocations: Readonly<Record<EntityId, LocationId>>;
  readonly captainPowerSystems: readonly PowerLayerId[];
  readonly crewFatigue: number;
  readonly factionTension: number;
  readonly memoryTargetNodeId?: string;
}

export interface TurnStepOutput {
  readonly turn: number;
  readonly beat: DirectorBeat;
  readonly directorDecision: DirectorDecision;
  readonly storyletSelection: StoryletSelection;
  readonly prose: ProseOutput;
  readonly guardAudit: ConstraintAuditResult;
  readonly worldClockMilestones: readonly WorldClockMilestone[];
  readonly deliveredRumors: readonly RumorPacket[];
  readonly memoryPaths: readonly FactPath[];
  readonly turnEvent: WorldEvent;
  readonly durationMs: number;
}

export interface FullSubsystemState {
  readonly currentTurn: number;
  readonly factGraph: FactGraphSnapshot;
  readonly threadTracker: ThreadTrackerSnapshot;
  readonly rumorEngine: RumorEngineSnapshot;
  readonly nemesisEngine: NemesisEngineSnapshot;
  readonly worldClock: WorldClockSnapshot;
  readonly director: DirectorSnapshot;
  readonly storyletEngine: StoryletEngineSnapshot;
  readonly proseEngine: ProseEngineSnapshot;
}

// Type-safe parser sem casts inseguros
function parseSubsystemStateStrict(
  raw: Readonly<Record<string, unknown>> | undefined,
): {
  readonly currentTurn: number;
  readonly factGraph: FactGraphSnapshot;
  readonly threadTracker: ThreadTrackerSnapshot;
  readonly rumorEngine: RumorEngineSnapshot;
  readonly nemesisEngine: NemesisEngineSnapshot;
  readonly worldClock: WorldClockSnapshot;
  readonly director: DirectorSnapshot;
  readonly storyletEngine: StoryletEngineSnapshot;
  readonly proseEngine: ProseEngineSnapshot;
} | null {
  if (!raw) return null;
  const currentTurn = raw['currentTurn'];
  if (typeof currentTurn !== 'number') return null;

  const serialized = JSON.stringify(raw);
  const parsed: {
    currentTurn?: number;
    factGraph?: FactGraphSnapshot;
    threadTracker?: ThreadTrackerSnapshot;
    rumorEngine?: RumorEngineSnapshot;
    nemesisEngine?: NemesisEngineSnapshot;
    worldClock?: WorldClockSnapshot;
    director?: DirectorSnapshot;
    storyletEngine?: StoryletEngineSnapshot;
    proseEngine?: ProseEngineSnapshot;
  } = JSON.parse(serialized);

  if (
    typeof parsed.currentTurn !== 'number' ||
    !parsed.factGraph ||
    !parsed.threadTracker ||
    !parsed.rumorEngine ||
    !parsed.nemesisEngine ||
    !parsed.worldClock ||
    !parsed.director ||
    !parsed.storyletEngine ||
    !parsed.proseEngine
  ) {
    return null;
  }

  return {
    currentTurn: parsed.currentTurn,
    factGraph: parsed.factGraph,
    threadTracker: parsed.threadTracker,
    rumorEngine: parsed.rumorEngine,
    nemesisEngine: parsed.nemesisEngine,
    worldClock: parsed.worldClock,
    director: parsed.director,
    storyletEngine: parsed.storyletEngine,
    proseEngine: parsed.proseEngine,
  };
}

export class NarrativeBrainFacade {
  readonly prng: Mulberry32;
  readonly eventStore: EventStore;
  readonly factGraph: FactGraph;
  readonly threadTracker: ThreadTracker;
  readonly rumorEngine: RumorEngine;
  readonly utilityAI: UtilityAI;
  readonly nemesisEngine: NemesisEngine;
  readonly worldClock: WorldClock;
  readonly director: NarrativeDirector;
  readonly storyletEngine: StoryletEngine;
  readonly proseEngine: ProseEngine;
  readonly constraintGuard: ConstraintGuard;
  readonly persistence: BrainPersistence;

  private currentTurn = 0;

  constructor(options: NarrativeBrainOptions) {
    this.prng = new Mulberry32(options.seed);
    const validator = options.catalog ? new CatalogValidator(options.catalog) : undefined;
    this.eventStore = new EventStore(validator ? { validator } : undefined);
    this.factGraph = new FactGraph();
    this.threadTracker = new ThreadTracker();
    this.rumorEngine = new RumorEngine(options.routes);
    this.utilityAI = new UtilityAI();
    this.nemesisEngine = new NemesisEngine();
    this.worldClock = new WorldClock();
    this.director = new NarrativeDirector();
    this.storyletEngine = new StoryletEngine(options.storylets ?? STORYLET_CATALOG);
    this.proseEngine = new ProseEngine();
    this.constraintGuard = new ConstraintGuard();
    this.persistence =
      options.persistence ??
      new BrainPersistence({
        adapter: options.storageAdapter ?? new InMemoryStorageAdapter(),
      });
  }

  static fromSnapshot(
    snapshot: BrainSnapshotPayload,
    options?: Omit<NarrativeBrainOptions, 'seed'>,
  ): NarrativeBrainFacade {
    const facade = new NarrativeBrainFacade({
      seed: snapshot.prng.seed,
      ...options,
    });

    facade.prng.restoreState(snapshot.prng);
    const validator = options?.catalog ? new CatalogValidator(options.catalog) : undefined;
    const restoredStore = EventStore.fromSnapshot(
      snapshot.eventStore,
      validator ? { validator } : undefined,
    );

    const sub = parseSubsystemStateStrict(snapshot.subsystemState);
    const restored = Object.create(NarrativeBrainFacade.prototype) as NarrativeBrainFacade;
    return NarrativeBrainFacade.hydrateInstance(
      restored,
      snapshot,
      restoredStore,
      sub,
      options,
    );
  }

  private static hydrateInstance(
    target: NarrativeBrainFacade,
    snapshot: BrainSnapshotPayload,
    restoredStore: EventStore,
    sub: ReturnType<typeof parseSubsystemStateStrict>,
    options?: Omit<NarrativeBrainOptions, 'seed'>,
  ): NarrativeBrainFacade {
    const catalogStorylets = options?.storylets ?? STORYLET_CATALOG;
    const persistence =
      options?.persistence ??
      new BrainPersistence({
        adapter: options?.storageAdapter ?? new InMemoryStorageAdapter(),
      });

    const mutable: {
      prng: Mulberry32;
      eventStore: EventStore;
      factGraph: FactGraph;
      threadTracker: ThreadTracker;
      rumorEngine: RumorEngine;
      utilityAI: UtilityAI;
      nemesisEngine: NemesisEngine;
      worldClock: WorldClock;
      director: NarrativeDirector;
      storyletEngine: StoryletEngine;
      proseEngine: ProseEngine;
      constraintGuard: ConstraintGuard;
      persistence: BrainPersistence;
      currentTurn: number;
    } = Object.assign(target, {
      prng: Mulberry32.fromState(snapshot.prng),
      eventStore: restoredStore,
      factGraph: sub ? FactGraph.fromSnapshot(sub.factGraph) : new FactGraph(),
      threadTracker: sub ? ThreadTracker.fromSnapshot(sub.threadTracker) : new ThreadTracker(),
      rumorEngine: sub ? RumorEngine.fromSnapshot(sub.rumorEngine) : new RumorEngine(options?.routes),
      utilityAI: new UtilityAI(),
      nemesisEngine: sub ? NemesisEngine.fromSnapshot(sub.nemesisEngine) : new NemesisEngine(),
      worldClock: sub ? WorldClock.fromSnapshot(sub.worldClock) : new WorldClock(),
      director: sub ? NarrativeDirector.fromSnapshot(sub.director) : new NarrativeDirector(),
      storyletEngine: sub
        ? StoryletEngine.fromSnapshot(catalogStorylets, sub.storyletEngine)
        : new StoryletEngine(catalogStorylets),
      proseEngine: sub ? ProseEngine.fromSnapshot(sub.proseEngine) : new ProseEngine(),
      constraintGuard: new ConstraintGuard(),
      persistence,
      currentTurn: sub ? sub.currentTurn : snapshot.savedAtTurn,
    });

    void mutable;
    return target;
  }

  static async load(
    slotId: string,
    persistence: BrainPersistence,
    options?: Omit<NarrativeBrainOptions, 'seed' | 'persistence'>,
  ): Promise<{ readonly result: LoadResult; readonly facade?: NarrativeBrainFacade }> {
    const result = await persistence.loadSnapshot(slotId);
    if (!result.ok || !result.envelope) {
      return { result };
    }
    const facade = NarrativeBrainFacade.fromSnapshot(result.envelope.payload, {
      ...options,
      persistence,
    });
    return { result, facade };
  }

  get turn(): number {
    return this.currentTurn;
  }

  /**
   * Registra um evento externo (ex.: traição no turno 42) propagando-o por
   * EventStore, FactGraph, ThreadTracker e RumorEngine.
   */
  recordEvent(input: WorldEventInput): WorldEvent {
    const event = this.eventStore.append(input);
    this.factGraph.ingestEvent(event);
    this.threadTracker.observeEvent(event);
    this.rumorEngine.recordEvent(event, this.prng);
    return event;
  }

  openThread(input: NarrativeThreadInput): NarrativeThread {
    return this.threadTracker.openThread(input);
  }

  recordNemesisEncounter(input: NemesisEncounterInput): NemesisEncounterResult {
    const result = this.nemesisEngine.recordEncounter(input);
    if (result.adaptationGained) {
      const audit = this.constraintGuard.auditNemesisAdaptation(result.adaptationGained);
      if (!audit.ok) {
        throw new Error(`Violação de trava de Nêmesis: ${audit.violations[0]?.message ?? ''}`);
      }
    }
    return result;
  }

  queryMemoryTwoHops(fromNodeId: string, toNodeId: string): readonly FactPath[] {
    return this.factGraph.findPaths(fromNodeId, toNodeId, 2);
  }

  doesEntityKnowEvent(entityId: EntityId, eventId: EventId): boolean {
    return this.rumorEngine.doesEntityKnowEvent(entityId, eventId);
  }

  /**
   * Executa um turno completo do Cérebro Narrativo de forma headless, determinística e < 5 ms.
   */
  stepTurn(input: TurnStepInput): TurnStepOutput {
    const startedAt = performance.now();
    this.currentTurn += 1;
    const turn = this.currentTurn;

    // 1. WorldClock (LOD narrativo)
    const clockTick = this.worldClock.tick(
      turn,
      input.region,
      input.nearbyRegions ?? [],
      this.prng,
    );

    // 2. Fios abertos (dormência sem expiração)
    this.threadTracker.advanceTurn(turn);
    const activeThreads = this.threadTracker.getActiveThreads();
    let maxThreadUrgency = 0;
    for (const th of activeThreads) {
      if (th.urgency > maxThreadUrgency) maxThreadUrgency = th.urgency;
    }

    // 3. Propagação de rumores marítimos (anti-onisciência)
    const deliveredRumors = this.rumorEngine.propagateTick(
      turn,
      input.entityLocations,
      this.prng,
    );

    // 4. Diretor escolhe o próximo beat (4 beats reais, sem repetição consecutiva)
    const nearbyNemesisCount = this.nemesisEngine
      .getActiveNemeses()
      .filter((n) => n.locationId === input.locationId).length;
    const openVacuumCount = this.nemesisEngine.getOpenVacuums().length;

    const directorDecision = this.director.decideBeat(
      {
        turn,
        activeThreadCount: activeThreads.length,
        maxThreadUrgency,
        openVacuumCount,
        nearbyNemesisCount,
        factionTension: input.factionTension,
        crewFatigue: input.crewFatigue,
      },
      this.prng,
    );

    // 5. StoryletEngine escolhe storylet sem repetição consecutiva
    const storyletSelection = this.storyletEngine.selectNext(
      {
        turn,
        beat: directorDecision.beat,
        region: input.region,
        tension: directorDecision.tension,
        activeThreadCount: activeThreads.length,
        openVacuumCount,
        nearbyNemesisCount,
        captainPowerSystems: input.captainPowerSystems,
      },
      this.prng,
    );

    // 6. Consulta opcional de memória em 2 saltos
    const memoryPaths =
      input.memoryTargetNodeId !== undefined
        ? this.factGraph.findPaths(input.captainId, input.memoryTargetNodeId, 2)
        : [];

    // 7. Motor de prosa de 5 camadas com cache LRU de 30 fragmentos
    const activePower = input.captainPowerSystems[0];
    const firstMilestone = clockTick.milestones[0];
    const prose = this.proseEngine.compose(
      {
        turn,
        beat: directorDecision.beat,
        region: input.region,
        locationName: input.locationName,
        activePower,
        storyletHook: storyletSelection.storylet.conflictHook,
        worldEventSummary: firstMilestone?.summary,
      },
      this.prng,
    );

    // 8. Guardião de restrições
    const guardAudit = this.constraintGuard.auditProse(prose.paragraph, 'paragraph');

    // 9. Registra evento do turno no EventStore + FactGraph + ThreadTracker
    const turnEvent = this.eventStore.append({
      turn,
      category: storyletSelection.storylet.category,
      locationId: input.locationId,
      actorIds: [input.captainId],
      powerSystems: input.captainPowerSystems,
      tags: storyletSelection.storylet.tags,
      intensity: directorDecision.tension,
      summary: storyletSelection.storylet.title,
      payload: {
        beat: directorDecision.beat,
        storyletId: storyletSelection.storylet.id,
      },
    });
    this.factGraph.ingestEvent(turnEvent);
    this.threadTracker.observeEvent(turnEvent);

    const durationMs = performance.now() - startedAt;

    return Object.freeze({
      turn,
      beat: directorDecision.beat,
      directorDecision,
      storyletSelection,
      prose,
      guardAudit,
      worldClockMilestones: clockTick.milestones,
      deliveredRumors,
      memoryPaths,
      turnEvent,
      durationMs,
    });
  }

  exportSnapshot(): BrainSnapshotPayload {
    const subsystemState: Record<string, unknown> = {
      currentTurn: this.currentTurn,
      factGraph: this.factGraph.toSnapshot(),
      threadTracker: this.threadTracker.toSnapshot(),
      rumorEngine: this.rumorEngine.toSnapshot(),
      nemesisEngine: this.nemesisEngine.toSnapshot(),
      worldClock: this.worldClock.toSnapshot(),
      director: this.director.toSnapshot(),
      storyletEngine: this.storyletEngine.toSnapshot(),
      proseEngine: this.proseEngine.toSnapshot(),
    };

    return {
      schemaVersion: BRAIN_SCHEMA_VERSION,
      savedAtTurn: this.currentTurn,
      prng: this.prng.getState(),
      eventStore: this.eventStore.toSnapshot(),
      subsystemState,
    };
  }

  save(slotId: string): Promise<PersistedEnvelope> {
    return this.persistence.saveSnapshot(slotId, this.exportSnapshot());
  }
}
