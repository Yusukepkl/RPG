/**
 * ProseEngine — motor de prosa procedural de 5 camadas com cache LRU de 30 fragmentos
 * totalmente serializável (`toSnapshot()` / `fromSnapshot()`).
 * Zero LLM, zero React/DOM, determinístico via Mulberry32 e alinhado ao guia de voz.
 */

import type { Mulberry32 } from './prng';
import type { DirectorBeat, PowerLayerId, SeaRegion } from './types';
import {
  BEAT_MOVEMENT,
  BEAT_PRESSURE,
  POWER_SENSORY_LINES,
  REGION_ATMOSPHERE,
  WORLD_HOOKS,
  type LexiconFragment,
} from './lexicon';
import { countSentences, countWords, ensurePeriod, normalizeSpaces } from './grammarPtBr';

export const PROSE_LRU_CAPACITY = 30 as const;

export interface ProseContext {
  readonly turn: number;
  readonly beat: DirectorBeat;
  readonly region: SeaRegion;
  readonly locationName: string;
  readonly activePower?: PowerLayerId;
  readonly memoryEcho?: string;
  readonly storyletHook?: string;
  readonly worldEventSummary?: string;
}

export interface ProseLayers {
  readonly atmosphere: string; // Camada 1: imagem sensorial do lugar/região
  readonly movement: string; // Camada 2: ação concreta no convés/cais
  readonly resonance: string; // Camada 3: assinatura de poder ou eco de memória/fio
  readonly pressure: string; // Camada 4: custo imediato ou pressão da cena
  readonly worldHook: string; // Camada 5: mundo andando fora de cena
}

export interface ProseOutput {
  readonly turn: number;
  readonly paragraph: string;
  readonly worldHook: string;
  readonly layers: ProseLayers;
  readonly usedFragmentIds: readonly string[];
  readonly wordCount: number;
  readonly sentenceCount: number;
}

export interface ProseEngineSnapshot {
  readonly lruCapacity: number;
  readonly recentFragmentIds: readonly string[];
  readonly lastParagraph: string | null;
}

export class ProseEngine {
  private readonly lruCapacity: number;
  private readonly recentIds: string[] = [];
  private lastParagraph: string | null = null;

  constructor(lruCapacity: number = PROSE_LRU_CAPACITY) {
    this.lruCapacity = Math.max(1, Math.floor(lruCapacity));
  }

  static fromSnapshot(snapshot: ProseEngineSnapshot): ProseEngine {
    const engine = new ProseEngine(snapshot.lruCapacity);
    for (const id of snapshot.recentFragmentIds.slice(-engine.lruCapacity)) {
      engine.recentIds.push(id);
    }
    engine.lastParagraph = snapshot.lastParagraph;
    return engine;
  }

  get lruSize(): number {
    return this.recentIds.length;
  }

  getRecentFragmentIds(): readonly string[] {
    return this.recentIds.slice();
  }

  /**
   * Compõe uma cena em 5 camadas respeitando:
   * - Cache LRU de 30 fragmentos (evita repetição recente);
   * - Parágrafo principal conciso (3 a 4 frases, <= 70 palavras);
   * - Garantia de zero repetição consecutiva de parágrafo.
   */
  compose(ctx: ProseContext, rng: Mulberry32): ProseOutput {
    const usedIds: string[] = [];

    // Camada 1: Atmosfera / Imagem sensorial da região
    const atmFrag = this.pickWithLRU(REGION_ATMOSPHERE[ctx.region], rng);
    usedIds.push(atmFrag.id);
    const atmosphere = ensurePeriod(atmFrag.text);

    // Camada 2: Movimento concreto do beat (ou gancho do storylet quando fornecido)
    const movFrag = this.pickWithLRU(BEAT_MOVEMENT[ctx.beat], rng);
    usedIds.push(movFrag.id);
    const movement = ensurePeriod(
      ctx.storyletHook && ctx.storyletHook.trim().length > 0 ? ctx.storyletHook : movFrag.text,
    );

    // Camada 3: Assinatura sensorial de poder ou eco de memória/fio
    let resonance = '';
    if (ctx.memoryEcho && ctx.memoryEcho.trim().length > 0) {
      resonance = ensurePeriod(ctx.memoryEcho);
    } else if (ctx.activePower) {
      const pwrFrag = this.pickWithLRU(POWER_SENSORY_LINES[ctx.activePower], rng);
      usedIds.push(pwrFrag.id);
      resonance = ensurePeriod(pwrFrag.text);
    }

    // Camada 4: Pressão imediata da cena
    const prsFrag = this.pickWithLRU(BEAT_PRESSURE[ctx.beat], rng);
    usedIds.push(prsFrag.id);
    const pressure = ensurePeriod(prsFrag.text);

    // Camada 5: Gancho do mundo (fora de cena)
    const hookFrag = this.pickWithLRU(WORLD_HOOKS, rng);
    usedIds.push(hookFrag.id);
    const worldHook = ensurePeriod(
      ctx.worldEventSummary && ctx.worldEventSummary.trim().length > 0
        ? ctx.worldEventSummary
        : hookFrag.text,
    );

    // Monta parágrafo principal dentro do limite de 70 palavras e 2-4 frases
    const primaryParts = [atmosphere, movement];
    if (resonance.length > 0 && countWords(`${atmosphere} ${movement} ${resonance} ${pressure}`) <= 68) {
      primaryParts.push(resonance);
    }
    primaryParts.push(pressure);

    let paragraph = normalizeSpaces(primaryParts.join(' '));

    // Garantia estrita contra repetição consecutiva de parágrafo
    if (paragraph === this.lastParagraph) {
      const altAtm = this.pickWithLRU(REGION_ATMOSPHERE[ctx.region], rng);
      usedIds.push(altAtm.id);
      const altPrs = this.pickWithLRU(BEAT_PRESSURE[ctx.beat], rng);
      usedIds.push(altPrs.id);
      paragraph = normalizeSpaces([ensurePeriod(altAtm.text), movement, ensurePeriod(altPrs.text)].join(' '));
    }

    this.lastParagraph = paragraph;

    return Object.freeze({
      turn: ctx.turn,
      paragraph,
      worldHook,
      layers: Object.freeze({
        atmosphere,
        movement,
        resonance,
        pressure,
        worldHook,
      }),
      usedFragmentIds: Object.freeze(usedIds),
      wordCount: countWords(paragraph),
      sentenceCount: countSentences(paragraph),
    });
  }

  toSnapshot(): ProseEngineSnapshot {
    return {
      lruCapacity: this.lruCapacity,
      recentFragmentIds: this.recentIds.slice(),
      lastParagraph: this.lastParagraph,
    };
  }

  private pickWithLRU(
    pool: readonly LexiconFragment[],
    rng: Mulberry32,
  ): LexiconFragment {
    const recentSet = new Set<string>(this.recentIds);
    const fresh = pool.filter((item) => !recentSet.has(item.id));
    let chosen: LexiconFragment;

    if (fresh.length > 0) {
      chosen = rng.pick(fresh);
    } else {
      // Todos do pool estão no LRU: escolhe o menos recentemente usado (menor índice)
      let oldest = pool[0]!;
      let oldestIdx = Number.POSITIVE_INFINITY;
      for (const item of pool) {
        const idx = this.recentIds.indexOf(item.id);
        if (idx < oldestIdx) {
          oldestIdx = idx;
          oldest = item;
        }
      }
      chosen = oldest;
    }

    this.touchLRU(chosen.id);
    return chosen;
  }

  private touchLRU(fragmentId: string): void {
    const existingIndex = this.recentIds.indexOf(fragmentId);
    if (existingIndex >= 0) {
      this.recentIds.splice(existingIndex, 1);
    }
    this.recentIds.push(fragmentId);
    while (this.recentIds.length > this.lruCapacity) {
      this.recentIds.shift();
    }
  }
}
