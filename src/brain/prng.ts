/**
 * PRNG determinístico Mulberry32 para o Cérebro Narrativo (`src/brain/`).
 * Zero `Math.random()`. Totalmente serializável para replay bit a bit.
 */

import type { PRNGState } from './types';

export interface WeightedItem<T> {
  readonly item: T;
  readonly weight: number;
}

function normalizeUint32(value: number): number {
  if (!Number.isFinite(value)) {
    return 0x9e3779b9;
  }
  return value >>> 0;
}

/**
 * Converte uma string qualquer em seed uint32 determinística (FNV-1a 32-bit).
 */
export function hashStringToSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export class Mulberry32 {
  private readonly initialSeed: number;
  private state: number;
  private calls: number;

  constructor(seed: number | string) {
    const normalized =
      typeof seed === 'string' ? hashStringToSeed(seed) : normalizeUint32(seed);
    this.initialSeed = normalized;
    this.state = normalized;
    this.calls = 0;
  }

  static fromState(snapshot: PRNGState): Mulberry32 {
    const rng = new Mulberry32(snapshot.seed);
    rng.restoreState(snapshot);
    return rng;
  }

  /**
   * Avança o gerador Mulberry32 e retorna um float em [0, 1).
   */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    this.calls += 1;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Retorna um inteiro determinístico no intervalo inclusivo [min, max].
   */
  nextInt(min: number, max: number): number {
    const lo = Math.ceil(Math.min(min, max));
    const hi = Math.floor(Math.max(min, max));
    if (lo >= hi) {
      this.next();
      return lo;
    }
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  /**
   * Retorna um float determinístico no intervalo [min, max).
   */
  nextFloat(min: number, max: number): number {
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    return lo + this.next() * (hi - lo);
  }

  /**
   * Retorna true com probabilidade `probability` (clamped em [0, 1]).
   */
  chance(probability: number): boolean {
    const clamped = Math.max(0, Math.min(1, probability));
    return this.next() < clamped;
  }

  /**
   * Seleciona um item de uma lista não vazia.
   */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new RangeError('Mulberry32.pick requires a non-empty array');
    }
    const index = this.nextInt(0, items.length - 1);
    const chosen = items[index];
    if (chosen === undefined) {
      throw new RangeError('Mulberry32.pick resolved an undefined element');
    }
    return chosen;
  }

  /**
   * Seleciona um item proporcionalmente ao peso positivo.
   */
  weightedPick<T>(entries: readonly WeightedItem<T>[]): T {
    if (entries.length === 0) {
      throw new RangeError('Mulberry32.weightedPick requires a non-empty array');
    }
    let totalWeight = 0;
    for (const entry of entries) {
      if (entry.weight > 0 && Number.isFinite(entry.weight)) {
        totalWeight += entry.weight;
      }
    }
    if (totalWeight <= 0) {
      return this.pick(entries).item;
    }
    let threshold = this.next() * totalWeight;
    for (const entry of entries) {
      const w = entry.weight > 0 && Number.isFinite(entry.weight) ? entry.weight : 0;
      if (w <= 0) continue;
      threshold -= w;
      if (threshold < 0) {
        return entry.item;
      }
    }
    const last = entries[entries.length - 1];
    if (last === undefined) {
      throw new RangeError('Mulberry32.weightedPick fallback failed');
    }
    return last.item;
  }

  /**
   * Retorna uma cópia embaralhada via Fisher-Yates determinístico.
   */
  shuffle<T>(items: readonly T[]): T[] {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = this.nextInt(0, i);
      const current = copy[i];
      const swap = copy[j];
      if (current !== undefined && swap !== undefined) {
        copy[i] = swap;
        copy[j] = current;
      }
    }
    return copy;
  }

  /**
   * Cria um gerador derivado determinístico sem consumir o estado principal se desejado,
   * combinando o estado atual com um salt textual.
   */
  fork(salt: string): Mulberry32 {
    const combined = (this.state ^ hashStringToSeed(salt)) >>> 0;
    return new Mulberry32(combined);
  }

  getState(): PRNGState {
    return {
      seed: this.initialSeed,
      state: this.state,
      calls: this.calls,
    };
  }

  restoreState(snapshot: PRNGState): void {
    this.state = normalizeUint32(snapshot.state);
    this.calls = Math.max(0, Math.floor(snapshot.calls));
  }
}
