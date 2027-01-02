/**
 * NarrativeDirector — controla ritmo dramático e seleção de beat usando os 4 beats reais
 * do jogo (`exploracao`, `politica`, `respiro`, `combate`), mantendo curva de tensão,
 * anti-repetição e resposta a fios abertos e vazios de poder.
 */

import type { Mulberry32 } from './prng';
import { DIRECTOR_BEATS, type DirectorBeat } from './types';

export interface DirectorInput {
  readonly turn: number;
  readonly activeThreadCount: number;
  readonly maxThreadUrgency: number; // 0..100
  readonly openVacuumCount: number;
  readonly nearbyNemesisCount: number;
  readonly factionTension: number; // 0..100
  readonly crewFatigue: number; // 0..100
}

export interface DirectorDecision {
  readonly turn: number;
  readonly beat: DirectorBeat;
  readonly tension: number; // 0..100
  readonly rationale: string;
}

export interface DirectorSnapshot {
  readonly tension: number;
  readonly recentBeats: readonly DirectorBeat[];
  readonly turnsSinceRespiro: number;
  readonly turnsSinceCombate: number;
}

function clamp100(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export class NarrativeDirector {
  private tension = 30;
  private recentBeats: DirectorBeat[] = [];
  private turnsSinceRespiro = 0;
  private turnsSinceCombate = 0;

  static fromSnapshot(snapshot: DirectorSnapshot): NarrativeDirector {
    const director = new NarrativeDirector();
    director.tension = clamp100(snapshot.tension);
    director.recentBeats = snapshot.recentBeats.slice(-8);
    director.turnsSinceRespiro = Math.max(0, Math.floor(snapshot.turnsSinceRespiro));
    director.turnsSinceCombate = Math.max(0, Math.floor(snapshot.turnsSinceCombate));
    return director;
  }

  get currentTension(): number {
    return this.tension;
  }

  get lastBeat(): DirectorBeat | undefined {
    return this.recentBeats[this.recentBeats.length - 1];
  }

  decideBeat(input: DirectorInput, rng: Mulberry32): DirectorDecision {
    // Atualiza curva de tensão com base no estado do mundo
    const targetTension = clamp100(
      20 +
        input.factionTension * 0.35 +
        input.maxThreadUrgency * 0.25 +
        input.nearbyNemesisCount * 12 +
        input.openVacuumCount * 8 -
        (this.lastBeat === 'combate' ? 18 : 0),
    );
    this.tension = clamp100(this.tension * 0.55 + targetTension * 0.45);

    const last = this.lastBeat;
    // Regra herdada do motor 11: evitar repetir o mesmo beat consecutivamente
    const candidates = DIRECTOR_BEATS.filter((b) => b !== last);

    const weighted = candidates.map((beat) => {
      let weight = 10;
      if (beat === 'respiro') {
        weight += this.turnsSinceRespiro >= 3 ? 28 : 4;
        weight += input.crewFatigue >= 60 ? 22 : 0;
        weight += last === 'combate' ? 24 : 0;
      } else if (beat === 'combate') {
        weight += this.tension >= 65 ? 30 : 8;
        weight += input.nearbyNemesisCount > 0 ? 18 : 0;
        weight += this.turnsSinceCombate >= 5 ? 12 : 0;
        if (input.crewFatigue >= 80) weight = Math.max(2, weight - 20);
      } else if (beat === 'politica') {
        weight += input.openVacuumCount > 0 ? 24 : 0;
        weight += input.factionTension >= 50 ? 20 : 6;
        weight += input.activeThreadCount > 0 ? 10 : 0;
      } else if (beat === 'exploracao') {
        weight += this.tension <= 55 ? 20 : 8;
        weight += last === 'respiro' ? 16 : 0;
      }
      return { item: beat, weight: Math.max(1, weight) };
    });

    const chosen = rng.weightedPick(weighted);

    this.recentBeats.push(chosen);
    if (this.recentBeats.length > 8) {
      this.recentBeats.shift();
    }

    if (chosen === 'respiro') {
      this.turnsSinceRespiro = 0;
      this.tension = clamp100(this.tension - 14);
    } else {
      this.turnsSinceRespiro += 1;
    }

    if (chosen === 'combate') {
      this.turnsSinceCombate = 0;
      this.tension = clamp100(this.tension + 10);
    } else {
      this.turnsSinceCombate += 1;
    }

    return Object.freeze({
      turn: input.turn,
      beat: chosen,
      tension: this.tension,
      rationale: this.describeRationale(chosen, input),
    });
  }

  toSnapshot(): DirectorSnapshot {
    return {
      tension: this.tension,
      recentBeats: this.recentBeats.slice(),
      turnsSinceRespiro: this.turnsSinceRespiro,
      turnsSinceCombate: this.turnsSinceCombate,
    };
  }

  private describeRationale(beat: DirectorBeat, input: DirectorInput): string {
    switch (beat) {
      case 'combate':
        return `Tensão em ${this.tension} com pressão ativa pede choque direto.`;
      case 'politica':
        return input.openVacuumCount > 0
          ? 'Vazio de poder aberto puxa disputa de bastidor no porto.'
          : 'Tensão de facção pede negociação e subtexto.';
      case 'respiro':
        return 'Ritmo pede fôlego no convés antes da próxima virada.';
      case 'exploracao':
        return 'Espaço aberto para rastro novo e detalhe de porto.';
    }
  }
}
