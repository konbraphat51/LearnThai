/**
 * Beta-Bernoulli accuracy estimator with daily evidence decay, used for perception nodes (design 4-3).
 * @packageDocumentation
 */
import { computeBetaQuantile } from '../Math/BetaDistribution.ts';

/** Serializable Beta posterior. */
export interface BetaState {
  /** Alpha parameter (prior 1 + weighted successes). */
  alpha: number;
  /** Beta parameter (prior 1 + weighted failures). */
  beta: number;
  /** Raw (undecayed) trial count. */
  trials: number;
  /** Day index of the last update. */
  lastDay: number;
}

/** Posterior summary. */
export interface BetaSummary {
  /** Posterior mean. */
  mean: number;
  /** Lower bound of the 90% credible interval. */
  lower: number;
  /** Upper bound of the 90% credible interval. */
  upper: number;
  /** Raw trials. */
  trials: number;
}

/** Mastery criteria for a Beta posterior. */
export interface BetaMasteryCriteria {
  /** Minimum mean. */
  masteryMean: number;
  /** Minimum 90% CI lower bound. */
  masteryLowerBound: number;
  /** Minimum raw trials. */
  masteryMinTrials: number;
}

/** Stateless operations on BetaState. */
export class BetaEstimator {
  /** Creates an estimator with a daily decay factor. */
  constructor(private readonly _dailyDecay: number) {}

  /** Returns the uniform prior Beta(1, 1). */
  createState(day: number): BetaState {
    return { alpha: 1, beta: 1, trials: 0, lastDay: day };
  }

  /** Shrinks evidence toward the prior for elapsed days. */
  decayState(state: BetaState, day: number): BetaState {
    const elapsed = Math.max(0, day - state.lastDay);
    if (elapsed === 0) return state;
    const factor = Math.pow(this._dailyDecay, elapsed);
    return { alpha: 1 + (state.alpha - 1) * factor, beta: 1 + (state.beta - 1) * factor, trials: state.trials, lastDay: day };
  }

  /** Adds one trial outcome. */
  updateState(state: BetaState, isCorrect: boolean, day: number): BetaState {
    const decayed = this.decayState(state, day);
    return {
      alpha: decayed.alpha + (isCorrect ? 1 : 0),
      beta: decayed.beta + (isCorrect ? 0 : 1),
      trials: decayed.trials + 1,
      lastDay: day,
    };
  }

  /** Summarizes the posterior. */
  summarizeState(state: BetaState): BetaSummary {
    return {
      mean: state.alpha / (state.alpha + state.beta),
      lower: computeBetaQuantile(0.05, state.alpha, state.beta),
      upper: computeBetaQuantile(0.95, state.alpha, state.beta),
      trials: state.trials,
    };
  }

  /** Checks the mastery criteria. */
  checkMastery(state: BetaState, criteria: BetaMasteryCriteria): boolean {
    const summary = this.summarizeState(state);
    return summary.mean >= criteria.masteryMean && summary.lower >= criteria.masteryLowerBound && summary.trials >= criteria.masteryMinTrials;
  }
}
