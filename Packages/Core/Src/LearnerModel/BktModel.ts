/**
 * Bayesian Knowledge Tracing for letters, rule cases and grammar stages (design 4-4).
 * @packageDocumentation
 */

/** BKT parameters. */
export interface BktParameters {
  /** Initial knowledge probability. */
  pInit: number;
  /** Learning (transit) probability. */
  pLearn: number;
  /** Slip probability. */
  pSlip: number;
  /** Guess probability. */
  pGuess: number;
}

/** Serializable BKT node state. */
export interface BktState {
  /** Probability the skill is known. */
  pKnown: number;
  /** Observed attempts. */
  attempts: number;
  /** Correct attempts. */
  correct: number;
}

/** Stateless BKT operations. */
export class BktModel {
  /** Creates a model with fixed parameters. */
  constructor(private readonly _parameters: BktParameters) {}

  /** Returns the prior state. */
  createState(): BktState {
    return { pKnown: this._parameters.pInit, attempts: 0, correct: 0 };
  }

  /** Bayesian update with one observation followed by the learning transition. */
  updateState(state: BktState, isCorrect: boolean): BktState {
    const { pLearn, pSlip, pGuess } = this._parameters;
    const known = state.pKnown;
    const posterior = isCorrect ? (known * (1 - pSlip)) / (known * (1 - pSlip) + (1 - known) * pGuess) : (known * pSlip) / (known * pSlip + (1 - known) * (1 - pGuess));
    return { pKnown: posterior + (1 - posterior) * pLearn, attempts: state.attempts + 1, correct: state.correct + (isCorrect ? 1 : 0) };
  }

  /** Probability of answering the next item correctly. */
  predictCorrect(state: BktState): number {
    return state.pKnown * (1 - this._parameters.pSlip) + (1 - state.pKnown) * this._parameters.pGuess;
  }
}
