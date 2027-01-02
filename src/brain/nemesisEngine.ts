/**
 * NemesisEngine — gestão de rivais persistentes com:
 * 1. Adaptações estritamente PARCIAIS (nunca anulação absoluta: redução máxima 45%,
 *    multiplicador residual mínimo 0.55);
 * 2. Cicatrizes, escalada de rank (E..SSS) e memória de confrontos;
 * 3. Vazio de poder (PowerVacuum) quando um Nêmesis ou chefe cai, promovendo sucessores.
 */

import type { Mulberry32 } from './prng';
import {
  RANKS,
  type EntityId,
  type EventId,
  type FactionId,
  type LocationId,
  type PowerLayerId,
  type PowerSystemId,
  type Rank,
} from './types';

/**
 * Lei inviolável herdada do jogo: nenhum Nêmesis anula 100% um sistema de poder.
 * Redução máxima = 0.45 (multiplicador de dano recebido nunca cai abaixo de 0.55).
 */
export const MAX_ADAPTATION_REDUCTION = 0.45 as const;
export const MIN_RESIDUAL_DAMAGE_MULT = 0.55 as const;

export type NemesisStatus = 'active' | 'wounded' | 'defeated' | 'dead';

export interface NemesisAdaptation {
  readonly againstSystem: PowerLayerId;
  readonly level: number; // 1..3
  readonly damageReduction: number; // <= 0.45
  readonly residualDamageMult: number; // >= 0.55
  readonly tacticNote: string;
  readonly learnedAtTurn: number;
}

export interface NemesisProfile {
  readonly id: EntityId;
  readonly name: string;
  readonly factionId: FactionId;
  readonly locationId: LocationId;
  readonly rank: Rank;
  readonly primarySystem: PowerSystemId;
  readonly status: NemesisStatus;
  readonly encounters: number;
  readonly vendetta: number; // 0..100
  readonly scars: readonly string[];
  readonly adaptations: Readonly<Partial<Record<PowerLayerId, NemesisAdaptation>>>;
  readonly lastSeenTurn: number;
}

export interface PowerVacuum {
  readonly id: string;
  readonly factionId: FactionId;
  readonly locationId: LocationId;
  readonly fallenLeaderId: EntityId;
  readonly fallenLeaderName: string;
  readonly openedAtTurn: number;
  readonly severity: number; // 0..100
  readonly resolved: boolean;
  readonly successorId?: EntityId;
  readonly successorName?: string;
  readonly resolvedAtTurn?: number;
  readonly causeEventId?: EventId;
}

export interface NemesisEncounterInput {
  readonly nemesisId: EntityId;
  readonly turn: number;
  readonly locationId: LocationId;
  readonly playerPowerUsed: PowerLayerId;
  readonly outcome: 'nemesis_escaped' | 'nemesis_won' | 'nemesis_defeated' | 'nemesis_killed';
  readonly scarNote?: string;
  readonly causeEventId?: EventId;
}

export interface NemesisEncounterResult {
  readonly nemesis: NemesisProfile;
  readonly adaptationGained?: NemesisAdaptation;
  readonly vacuumOpened?: PowerVacuum;
}

export interface NemesisEngineSnapshot {
  readonly nextVacuumSeq: number;
  readonly nextSuccessorSeq: number;
  readonly nemeses: readonly NemesisProfile[];
  readonly vacuums: readonly PowerVacuum[];
}

const ADAPTATION_STEPS: readonly number[] = Object.freeze([0.18, 0.32, MAX_ADAPTATION_REDUCTION]);

const SUCCESSOR_EPITHETS: readonly string[] = Object.freeze([
  'do Convés Quebrado',
  'da Maré Alta',
  'do Ferro Frio',
  'da Lanterna Apagada',
  'do Cais Fundo',
  'da Âncora Curta',
]);

const SUCCESSOR_NAMES: readonly string[] = Object.freeze([
  'Vasco',
  'Rute',
  'Breno',
  'Cora',
  'Silas',
  'Iara',
  'Dário',
  'Nadia',
]);

function nextRank(current: Rank): Rank {
  const idx = RANKS.indexOf(current);
  if (idx < 0 || idx >= RANKS.length - 1) return current;
  return RANKS[idx + 1] ?? current;
}

function tacticForSystem(system: PowerLayerId): string {
  switch (system) {
    case 'haki':
      return 'Antecipa a postura e absorve parte do impacto sem ceder terreno.';
    case 'akuma_no_mi':
      return 'Carrega correntes de sal e mantém distância do alcance da fruta.';
    case 'chakra':
      return 'Quebra a linha de selos com fumaça e ataques curtos.';
    case 'energia_amaldicoada':
      return 'Mantém talismãs de contenção para amortecer parte da maldição.';
    case 'mana':
      return 'Encurta o espaço antes que o grimório complete o traço.';
    case 'reiatsu':
      return 'Firma a respiração e reduz a pressão no primeiro choque de lâminas.';
    case 'nen':
      return 'Lê o fluxo de aura e protege os pontos abertos.';
    case 'respiracao':
      return 'Quebra a cadência do fôlego com poeira e terreno irregular.';
    case 'ki':
      return 'Desvia o eixo do golpe em vez de segurar a carga de frente.';
    case 'ferro_negro':
      return 'Busca as juntas da armadura e evita troca de força bruta.';
    case 'alquimia':
      return 'Risca o chão para quebrar círculos e força combate em movimento.';
    case 'fator_mutante':
      return 'Explora o desgaste do corpo desperto com pressão contínua.';
    case 'arsenal_vigilante':
      return 'Varre telhados e desarma armadilhas antes de avançar.';
  }
}

export class NemesisEngine {
  private nextVacuumSeq = 1;
  private nextSuccessorSeq = 1;
  private readonly nemeses = new Map<EntityId, NemesisProfile>();
  private readonly vacuums = new Map<string, PowerVacuum>();

  static fromSnapshot(snapshot: NemesisEngineSnapshot): NemesisEngine {
    const engine = new NemesisEngine();
    engine.nextVacuumSeq = snapshot.nextVacuumSeq;
    engine.nextSuccessorSeq = snapshot.nextSuccessorSeq;
    for (const nemesis of snapshot.nemeses) {
      engine.nemeses.set(nemesis.id, Object.freeze({ ...nemesis }));
    }
    for (const vacuum of snapshot.vacuums) {
      engine.vacuums.set(vacuum.id, Object.freeze({ ...vacuum }));
    }
    return engine;
  }

  registerNemesis(profile: Omit<NemesisProfile, 'encounters' | 'scars' | 'adaptations'> & {
    readonly encounters?: number;
    readonly scars?: readonly string[];
    readonly adaptations?: Readonly<Partial<Record<PowerLayerId, NemesisAdaptation>>>;
  }): NemesisProfile {
    const created: NemesisProfile = Object.freeze({
      id: profile.id,
      name: profile.name,
      factionId: profile.factionId,
      locationId: profile.locationId,
      rank: profile.rank,
      primarySystem: profile.primarySystem,
      status: profile.status,
      encounters: profile.encounters ?? 0,
      vendetta: Math.max(0, Math.min(100, Math.round(profile.vendetta))),
      scars: Object.freeze((profile.scars ?? []).slice()),
      adaptations: Object.freeze({ ...(profile.adaptations ?? {}) }),
      lastSeenTurn: profile.lastSeenTurn,
    });
    this.nemeses.set(created.id, created);
    return created;
  }

  getNemesis(id: EntityId): NemesisProfile | undefined {
    return this.nemeses.get(id);
  }

  getActiveNemeses(): readonly NemesisProfile[] {
    const out: NemesisProfile[] = [];
    for (const n of this.nemeses.values()) {
      if (n.status === 'active' || n.status === 'wounded') {
        out.push(n);
      }
    }
    return out;
  }

  getOpenVacuums(): readonly PowerVacuum[] {
    const out: PowerVacuum[] = [];
    for (const v of this.vacuums.values()) {
      if (!v.resolved) out.push(v);
    }
    return out;
  }

  /**
   * Retorna o multiplicador efetivo de dano contra o Nêmesis para um poder.
   * Garante matematicamente o piso mínimo `MIN_RESIDUAL_DAMAGE_MULT` (0.55).
   */
  getEffectiveDamageMultiplier(nemesisId: EntityId, system: PowerLayerId): number {
    const nemesis = this.nemeses.get(nemesisId);
    if (!nemesis) return 1;
    const adaptation = nemesis.adaptations[system];
    if (!adaptation) return 1;
    return Math.max(MIN_RESIDUAL_DAMAGE_MULT, adaptation.residualDamageMult);
  }

  recordEncounter(input: NemesisEncounterInput): NemesisEncounterResult {
    const existing = this.nemeses.get(input.nemesisId);
    if (!existing) {
      throw new Error(`Nêmesis não registrado: ${input.nemesisId}`);
    }

    const nextEncounters = existing.encounters + 1;
    const scars =
      input.scarNote && input.scarNote.trim().length > 0
        ? Object.freeze([...existing.scars, input.scarNote.trim()])
        : existing.scars;

    let nextStatus: NemesisStatus = existing.status;
    let rank = existing.rank;
    let vendetta = existing.vendetta;
    let adaptationGained: NemesisAdaptation | undefined;
    const adaptations: Partial<Record<PowerLayerId, NemesisAdaptation>> = {
      ...existing.adaptations,
    };

    if (input.outcome === 'nemesis_escaped' || input.outcome === 'nemesis_won') {
      nextStatus = input.outcome === 'nemesis_escaped' ? 'wounded' : 'active';
      vendetta = Math.min(100, existing.vendetta + (input.outcome === 'nemesis_escaped' ? 18 : 8));
      if (input.outcome === 'nemesis_won' && nextEncounters % 2 === 0) {
        rank = nextRank(existing.rank);
      }

      const prev = adaptations[input.playerPowerUsed];
      const nextLevel = Math.min(3, (prev?.level ?? 0) + 1);
      const rawReduction = ADAPTATION_STEPS[nextLevel - 1] ?? MAX_ADAPTATION_REDUCTION;
      const clampedReduction = Math.min(MAX_ADAPTATION_REDUCTION, rawReduction);
      const residual = Math.max(
        MIN_RESIDUAL_DAMAGE_MULT,
        Math.round((1 - clampedReduction) * 100) / 100,
      );

      adaptationGained = Object.freeze({
        againstSystem: input.playerPowerUsed,
        level: nextLevel,
        damageReduction: clampedReduction,
        residualDamageMult: residual,
        tacticNote: tacticForSystem(input.playerPowerUsed),
        learnedAtTurn: input.turn,
      });
      adaptations[input.playerPowerUsed] = adaptationGained;
    } else if (input.outcome === 'nemesis_defeated') {
      nextStatus = 'defeated';
      vendetta = Math.min(100, existing.vendetta + 25);
    } else {
      nextStatus = 'dead';
    }

    const updated: NemesisProfile = Object.freeze({
      ...existing,
      locationId: input.locationId,
      rank,
      status: nextStatus,
      encounters: nextEncounters,
      vendetta,
      scars,
      adaptations: Object.freeze(adaptations),
      lastSeenTurn: input.turn,
    });
    this.nemeses.set(updated.id, updated);

    let vacuumOpened: PowerVacuum | undefined;
    if (nextStatus === 'defeated' || nextStatus === 'dead') {
      const vacId = `VAC-${String(this.nextVacuumSeq).padStart(5, '0')}`;
      this.nextVacuumSeq += 1;
      const rankWeight = (RANKS.indexOf(updated.rank) + 1) * 11;
      vacuumOpened = Object.freeze({
        id: vacId,
        factionId: updated.factionId,
        locationId: input.locationId,
        fallenLeaderId: updated.id,
        fallenLeaderName: updated.name,
        openedAtTurn: input.turn,
        severity: Math.max(25, Math.min(100, rankWeight)),
        resolved: false,
        ...(input.causeEventId !== undefined ? { causeEventId: input.causeEventId } : {}),
      });
      this.vacuums.set(vacId, vacuumOpened);
    }

    return Object.freeze({
      nemesis: updated,
      ...(adaptationGained !== undefined ? { adaptationGained } : {}),
      ...(vacuumOpened !== undefined ? { vacuumOpened } : {}),
    });
  }

  /**
   * Resolve um vazio de poder promovendo deterministicamente um novo Nêmesis
   * na facção/região após a queda do líder anterior.
   */
  resolvePowerVacuum(
    vacuumId: string,
    currentTurn: number,
    rng: Mulberry32,
  ): { readonly vacuum: PowerVacuum; readonly successor: NemesisProfile } {
    const existing = this.vacuums.get(vacuumId);
    if (!existing) {
      throw new Error(`Vazio de poder inexistente: ${vacuumId}`);
    }
    const fallen = this.nemeses.get(existing.fallenLeaderId);
    const successorId: EntityId = `NEM-SUC-${String(this.nextSuccessorSeq).padStart(4, '0')}`;
    this.nextSuccessorSeq += 1;

    const successorName = `${rng.pick(SUCCESSOR_NAMES)} ${rng.pick(SUCCESSOR_EPITHETS)}`;
    const successor = this.registerNemesis({
      id: successorId,
      name: successorName,
      factionId: existing.factionId,
      locationId: existing.locationId,
      rank: fallen ? fallen.rank : 'C',
      primarySystem: fallen ? fallen.primarySystem : 'haki',
      status: 'active',
      vendetta: 45,
      lastSeenTurn: currentTurn,
    });

    const resolvedVacuum: PowerVacuum = Object.freeze({
      ...existing,
      resolved: true,
      successorId: successor.id,
      successorName: successor.name,
      resolvedAtTurn: currentTurn,
    });
    this.vacuums.set(vacuumId, resolvedVacuum);

    return Object.freeze({ vacuum: resolvedVacuum, successor });
  }

  toSnapshot(): NemesisEngineSnapshot {
    return {
      nextVacuumSeq: this.nextVacuumSeq,
      nextSuccessorSeq: this.nextSuccessorSeq,
      nemeses: Array.from(this.nemeses.values()),
      vacuums: Array.from(this.vacuums.values()),
    };
  }
}
