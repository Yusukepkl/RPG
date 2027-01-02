/**
 * Utilitários gramaticais de Português do Brasil para geração procedural de prosa
 * (`src/brain/grammarPtBr.ts`). Contrações, concordância, pontuação e métricas de voz.
 */

export type GrammaticalGender = 'm' | 'f';
export type GrammaticalNumber = 's' | 'p';
export type Preposition = 'de' | 'em' | 'a' | 'por';

export function definiteArticle(
  gender: GrammaticalGender,
  number: GrammaticalNumber = 's',
): 'o' | 'a' | 'os' | 'as' {
  if (gender === 'm') return number === 's' ? 'o' : 'os';
  return number === 's' ? 'a' : 'as';
}

export function indefiniteArticle(
  gender: GrammaticalGender,
  number: GrammaticalNumber = 's',
): 'um' | 'uma' | 'uns' | 'umas' {
  if (gender === 'm') return number === 's' ? 'um' : 'uns';
  return number === 's' ? 'uma' : 'umas';
}

/**
 * Contrai preposição (`de`, `em`, `a`, `por`) com artigo definido conforme gênero e número.
 */
export function contractPrepArticle(
  prep: Preposition,
  gender: GrammaticalGender,
  number: GrammaticalNumber = 's',
): string {
  const key = `${prep}:${gender}:${number}`;
  switch (key) {
    case 'de:m:s': return 'do';
    case 'de:f:s': return 'da';
    case 'de:m:p': return 'dos';
    case 'de:f:p': return 'das';
    case 'em:m:s': return 'no';
    case 'em:f:s': return 'na';
    case 'em:m:p': return 'nos';
    case 'em:f:p': return 'nas';
    case 'a:m:s': return 'ao';
    case 'a:f:s': return 'à';
    case 'a:m:p': return 'aos';
    case 'a:f:p': return 'às';
    case 'por:m:s': return 'pelo';
    case 'por:f:s': return 'pela';
    case 'por:m:p': return 'pelos';
    case 'por:f:p': return 'pelas';
    default: return `${prep} ${definiteArticle(gender, number)}`;
  }
}

export function withPrep(
  prep: Preposition,
  noun: string,
  gender: GrammaticalGender,
  number: GrammaticalNumber = 's',
): string {
  return `${contractPrepArticle(prep, gender, number)} ${noun}`;
}

export function agreeForm(
  masculine: string,
  feminine: string,
  gender: GrammaticalGender,
): string {
  return gender === 'f' ? feminine : masculine;
}

export function joinListPtBr(items: readonly string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} e ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

export function normalizeSpaces(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

export function capitalizeSentence(text: string): string {
  const clean = normalizeSpaces(text);
  if (clean.length === 0) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function ensurePeriod(text: string): string {
  const clean = capitalizeSentence(text);
  if (clean.length === 0) return '';
  if (/[.!?]$/.test(clean)) return clean;
  return `${clean}.`;
}

export function countWords(text: string): number {
  const clean = normalizeSpaces(text);
  if (clean.length === 0) return 0;
  return clean.split(' ').length;
}

export function countSentences(text: string): number {
  const clean = normalizeSpaces(text);
  if (clean.length === 0) return 0;
  const parts = clean.split(/[.!?]+/).filter((p) => p.trim().length > 0);
  return parts.length;
}
