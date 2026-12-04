/**
 * Cross-direction diagnosis of which skill limits a word (design 4-5); a pattern counts only after it recurs on separate days.
 * @packageDocumentation
 */
import type { VocabularyCardState } from './VocabularyCardScheduler.ts';

/** Diagnosed deficit pattern. */
export type DiagnosisPattern = 'perception' | 'script' | 'production' | 'unlearned';

/** Recommended follow-up activity per pattern. */
export const NEXT_ACTIVITY_BY_PATTERN: Record<DiagnosisPattern, 'hvpt-focus' | 'rule-practice' | 'production-recall' | 'reintroduce'> = {
  perception: 'hvpt-focus',
  script: 'rule-practice',
  production: 'production-recall',
  unlearned: 'reintroduce',
};

/** Diagnosis thresholds. */
export interface DiagnosisConfig {
  /** High accuracy threshold. */
  highAccuracy: number;
  /** Low accuracy threshold. */
  lowAccuracy: number;
  /** Minimum reviews per direction. */
  minReviews: number;
  /** Distinct days required for confirmation. */
  confirmDays: number;
}

/** Observation history: lexemeId -> pattern -> distinct days observed. */
export type DiagnosisObservations = Record<string, Partial<Record<DiagnosisPattern, number[]>>>;

/** A confirmed diagnosis. */
export interface Diagnosis {
  /** Lexeme concerned. */
  lexemeId: string;
  /** Pattern. */
  pattern: DiagnosisPattern;
  /** Next activity. */
  nextActivity: (typeof NEXT_ACTIVITY_BY_PATTERN)[DiagnosisPattern];
}

/** Recent accuracy of a card, or null when there are too few reviews. */
function computeRecentAccuracy(card: VocabularyCardState | undefined, minReviews: number): number | null {
  if (!card || card.recentOutcomes.length < minReviews) return null;
  const recent = card.recentOutcomes.slice(-5);
  return recent.filter(Boolean).length / recent.length;
}

/** Detects and confirms diagnosis patterns. */
export class DiagnosisEngine {
  /** Creates an engine. */
  constructor(private readonly _config: DiagnosisConfig) {}

  /** Classifies the current pattern of one word from its direction cards, or null if nothing stands out. */
  classifyPattern(cards: Partial<Record<'listen' | 'read' | 'speak', VocabularyCardState>>): DiagnosisPattern | null {
    const { highAccuracy, lowAccuracy, minReviews } = this._config;
    const listen = computeRecentAccuracy(cards.listen, minReviews);
    const read = computeRecentAccuracy(cards.read, minReviews);
    const speak = computeRecentAccuracy(cards.speak, minReviews);
    const known = [listen, read, speak].filter((value): value is number => value !== null);
    if (known.length >= 2 && known.every((value) => value < lowAccuracy)) return 'unlearned';
    if (read !== null && listen !== null && read >= highAccuracy && listen < lowAccuracy) return 'perception';
    if (read !== null && listen !== null && listen >= highAccuracy && read < lowAccuracy) return 'script';
    const comprehension = [listen, read].filter((value): value is number => value !== null);
    if (speak !== null && comprehension.length > 0 && comprehension.every((value) => value >= highAccuracy) && speak < lowAccuracy) return 'production';
    return null;
  }

  /** Records a pattern observed on a given day (mutates and returns observations). */
  recordObservation(observations: DiagnosisObservations, lexemeId: string, pattern: DiagnosisPattern, day: number): DiagnosisObservations {
    const byPattern = (observations[lexemeId] ??= {});
    const days = (byPattern[pattern] ??= []);
    if (!days.includes(day)) days.push(day);
    return observations;
  }

  /** Returns the confirmed diagnosis for a word given its current pattern. */
  confirmDiagnosis(observations: DiagnosisObservations, lexemeId: string, currentPattern: DiagnosisPattern | null): Diagnosis | null {
    if (!currentPattern) return null;
    const days = observations[lexemeId]?.[currentPattern] ?? [];
    if (days.length < this._config.confirmDays) return null;
    return { lexemeId, pattern: currentPattern, nextActivity: NEXT_ACTIVITY_BY_PATTERN[currentPattern] };
  }
}
