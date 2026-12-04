/**
 * Deterministic within-learner condition assignment by unit (word, contrast, series, learner) for design 8-3.
 * @packageDocumentation
 */
import type { ExperimentDefinition } from '../Content/ContentTypes.ts';
import type { ExperimentCondition } from '../Events/LearningEvent.ts';
import { hashString } from '../Math/SeededRandom.ts';

/** Well-known experiment ids with hooks in the scheduler. */
export const EXPERIMENT_IDS = {
  talkerCount: 'exp-talker-count',
  phoneticFade: 'exp-phonetic-fade',
  boundaryFade: 'exp-boundary-fade',
  production: 'exp-production',
  scriptOrder: 'exp-script-order',
} as const;

/** Assigns arms by hashing experiment id and unit id. */
export class ExperimentAssigner {
  private readonly _experiments: ReadonlyMap<string, ExperimentDefinition>;

  /** Creates an assigner for the active experiments of a pack. */
  constructor(
    experiments: readonly ExperimentDefinition[],
    private readonly _learnerId: string,
  ) {
    this._experiments = new Map(experiments.filter((experiment) => experiment.isActive).map((experiment) => [experiment.id, experiment]));
  }

  /** Returns the arm for a unit, or null when the experiment is inactive. */
  assignArm(experimentId: string, unitId: string): string | null {
    const experiment = this._experiments.get(experimentId);
    if (!experiment || experiment.arms.length === 0) return null;
    const unit = experiment.unit === 'learner' ? this._learnerId : unitId;
    return experiment.arms[hashString(`${experiment.id}|${unit}`) % experiment.arms.length] ?? null;
  }

  /** Builds the condition record for an event, or an empty list when inactive. */
  buildConditions(experimentId: string, unitId: string): ExperimentCondition[] {
    const arm = this.assignArm(experimentId, unitId);
    return arm ? [{ experiment: experimentId, arm }] : [];
  }
}
