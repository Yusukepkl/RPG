/**
 * ConstraintGuard — guardião das travas herdadas do jogo:
 * - Mundo único (zero "multiverso", "universo", "dimensão", ano numérico, "CM", "timeskip");
 * - Voz do narrador (zero termos de sistema, zero adjetivos gastos, limite de palavras);
 * - Anti-anulação absoluta em adaptações de Nêmesis.
 */

import { countWords, normalizeSpaces } from './grammarPtBr';
import { MIN_RESIDUAL_DAMAGE_MULT, type NemesisAdaptation } from './nemesisEngine';

export interface ConstraintViolation {
  readonly code:
    | 'FORBIDDEN_WORLD_TERM'
    | 'FORBIDDEN_NUMERIC_YEAR'
    | 'FORBIDDEN_SYSTEM_TERM'
    | 'FORBIDDEN_CLICHE_ADJECTIVE'
    | 'FORBIDDEN_SPOILER_TOKEN'
    | 'EXCEEDS_WORD_LIMIT'
    | 'ABSOLUTE_NULLIFICATION_BREACH';
  readonly match: string;
  readonly message: string;
}

export interface ConstraintAuditResult {
  readonly ok: boolean;
  readonly violations: readonly ConstraintViolation[];
}

interface PatternRule {
  readonly code: ConstraintViolation['code'];
  readonly regex: RegExp;
  readonly message: string;
}

const PROSE_RULES: readonly PatternRule[] = Object.freeze([
  {
    code: 'FORBIDDEN_WORLD_TERM',
    regex: /(?<![\p{L}\p{N}_])(multiverso|universo|universos|dimens[aã]o|dimens[oõ]es|outro planeta|outra realidade|timeskip)(?![\p{L}\p{N}_])/giu,
    message: 'Mundo único: use "cultura" ou "tradição", nunca "universo/multiverso/dimensão".',
  },
  {
    code: 'FORBIDDEN_NUMERIC_YEAR',
    regex: /(?<![\p{L}\p{N}_])(1[0-9]{3}|2[0-9]{3}|CM)(?![\p{L}\p{N}_])/gu,
    message: 'Proibido citar ano numérico ou sigla CM na prosa.',
  },
  {
    code: 'FORBIDDEN_SYSTEM_TERM',
    regex: /(?<![\p{L}\p{N}_])(rank|n[ií]vel|hp|xp|miss[aã]o|progresso|regress[aã]o|porcentagem|jogador|sistema)(?![\p{L}\p{N}_])|%/giu,
    message: 'Narrador nunca fala em termos de sistema, rank, nível ou porcentagem.',
  },
  {
    code: 'FORBIDDEN_CLICHE_ADJECTIVE',
    regex: /(?<![\p{L}\p{N}_])([eé]pic[oa]s?|lend[aá]ri[oa]s?|misterios[oa]s?|sombri[oa]s?|imponentes?)(?![\p{L}\p{N}_])/giu,
    message: 'Evite adjetivos gastos na prosa.',
  },
  {
    code: 'FORBIDDEN_SPOILER_TOKEN',
    regex: /(?<![\p{L}\p{N}_])(authorTruth|trueVersion|EXCL-\d{3})(?![\p{L}\p{N}_])/giu,
    message: 'Token interno/spoiler proibido na prosa.',
  },
]);

export class ConstraintGuard {
  auditProse(text: string, kind: 'paragraph' | 'dialogue' = 'paragraph'): ConstraintAuditResult {
    const violations: ConstraintViolation[] = [];

    for (const rule of PROSE_RULES) {
      rule.regex.lastIndex = 0;
      let match = rule.regex.exec(text);
      while (match !== null) {
        violations.push({
          code: rule.code,
          match: match[0],
          message: rule.message,
        });
        match = rule.regex.exec(text);
      }
    }

    const maxWords = kind === 'paragraph' ? 70 : 30;
    const words = countWords(text);
    if (words > maxWords) {
      violations.push({
        code: 'EXCEEDS_WORD_LIMIT',
        match: `${words} palavras`,
        message: `Texto excedeu o limite de ${maxWords} palavras (${words}).`,
      });
    }

    return Object.freeze({
      ok: violations.length === 0,
      violations: Object.freeze(violations),
    });
  }

  auditNemesisAdaptation(adaptation: NemesisAdaptation): ConstraintAuditResult {
    if (adaptation.residualDamageMult < MIN_RESIDUAL_DAMAGE_MULT) {
      const violation: ConstraintViolation = {
        code: 'ABSOLUTE_NULLIFICATION_BREACH',
        match: String(adaptation.residualDamageMult),
        message: `Adaptação viola o piso mínimo ${MIN_RESIDUAL_DAMAGE_MULT}.`,
      };
      return Object.freeze({
        ok: false,
        violations: Object.freeze([violation]),
      });
    }
    return Object.freeze({ ok: true, violations: Object.freeze([]) });
  }

  sanitizeProse(raw: string): string {
    let clean = raw
      .replace(/<[^>]*>/g, '')
      .replace(/(?<![\p{L}\p{N}_])(multiverso|universos?)(?![\p{L}\p{N}_])/giu, 'oceano')
      .replace(/(?<![\p{L}\p{N}_])(dimens[aã]o|dimens[oõ]es|outra realidade)(?![\p{L}\p{N}_])/giu, 'outro mar')
      .replace(/(?<![\p{L}\p{N}_])(1[0-9]{3}|2[0-9]{3})(?![\p{L}\p{N}_])/gu, '')
      .replace(/(?<![\p{L}\p{N}_])(CM|timeskip|authorTruth|trueVersion|EXCL-\d{3})(?![\p{L}\p{N}_])/giu, '')
      .replace(/(?<![\p{L}\p{N}_])([eé]pic[oa]s?|lend[aá]ri[oa]s?|misterios[oa]s?|sombri[oa]s?|imponentes?)(?![\p{L}\p{N}_])/giu, 'pesado')
      .replace(/(?<![\p{L}\p{N}_])(rank|n[ií]vel|hp|xp|miss[aã]o|progresso|regress[aã]o|porcentagem|jogador|sistema)(?![\p{L}\p{N}_])/giu, 'ofício')
      .replace(/%/g, '');

    clean = normalizeSpaces(clean);
    return clean;
  }
}
