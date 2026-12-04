/**
 * Derives FSRS ratings from answers instead of self-ratings (design 4-2), using per-kind response-time medians.
 * @packageDocumentation
 */
import { Rating, type Grade } from 'ts-fsrs';

/** Grading thresholds. */
export interface FsrsGradingConfig {
  /** RT above median times this is Hard. */
  hardRtRatio: number;
  /** RT below median times this is Easy. */
  easyRtRatio: number;
  /** Minimum samples before using RT. */
  minRtSamples: number;
}

/** Answer facts used for grading. */
export interface GradedAnswer {
  /** Whether the answer was correct. */
  isCorrect: boolean;
  /** Whether a hint was used. */
  hintUsed: boolean;
  /** Response time in milliseconds. */
  rtMs: number;
}

/** Computes the median of a numeric array (NaN when empty). */
export function computeMedian(values: readonly number[]): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? (sorted[middle] as number) : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2;
}

/** Maps an answer to Again/Hard/Good/Easy. */
export class FsrsGrader {
  /** Creates a grader. */
  constructor(private readonly _config: FsrsGradingConfig) {}

  /** Grades one answer given recent correct RTs of the same card kind. */
  gradeAnswer(answer: GradedAnswer, recentCorrectRts: readonly number[]): Grade {
    if (!answer.isCorrect) return Rating.Again;
    if (answer.hintUsed) return Rating.Hard;
    if (recentCorrectRts.length < this._config.minRtSamples) return Rating.Good;
    const median = computeMedian(recentCorrectRts);
    if (answer.rtMs > median * this._config.hardRtRatio) return Rating.Hard;
    if (answer.rtMs < median * this._config.easyRtRatio) return Rating.Easy;
    return Rating.Good;
  }
}
