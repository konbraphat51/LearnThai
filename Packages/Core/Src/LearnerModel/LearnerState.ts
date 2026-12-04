/**
 * Serializable aggregate of everything the learner model knows; rebuilt by folding the event log.
 * @packageDocumentation
 */
import type { BetaState } from './BetaEstimator.ts';
import type { BktState } from './BktModel.ts';
import type { ConfusionMatrix } from './ConfusionMatrix.ts';
import type { DiagnosisObservations } from './DiagnosisEngine.ts';
import type { VocabularyCardState } from './VocabularyCardScheduler.ts';

/** State of one perception node. */
export interface PerceptionNodeState {
  /** Node id. */
  nodeId: string;
  /** Overall accuracy posterior (mastery judgment). */
  overall: BetaState;
  /** Talker stage index (0 = fewest talkers). */
  talkerStage: number;
  /** Accuracy posterior on the current talker set. */
  stage: BetaState;
}

/** Full learner state. */
export interface LearnerState {
  /** Perception nodes by id. */
  perception: Record<string, PerceptionNodeState>;
  /** Confusion matrices by dimension key ('tone', 'initial:p-pʰ-b'...). */
  confusion: Record<string, ConfusionMatrix>;
  /** BKT nodes by id (letters, rule cases, grammar). */
  bkt: Record<string, BktState>;
  /** Vocabulary cards by id. */
  cards: Record<string, VocabularyCardState>;
  /** Recent correct RTs per card direction (ms). */
  correctRtsByDirection: Record<string, number[]>;
  /** Introduced lexemes -> day. */
  introducedLexemes: Record<string, number>;
  /** Introduced letters -> day. */
  introducedLetters: Record<string, number>;
  /** Introduced rule cases -> day. */
  introducedRules: Record<string, number>;
  /** Lexemes shown in any training item -> true. */
  exposedLexemes: Record<string, true>;
  /** Diagnosis observation history. */
  diagnosisObservations: DiagnosisObservations;
  /** Reader statistics. */
  reader: { wordsRead: number; lookups: number; readTextIds: string[] };
  /** Completed (non-assessment) sessions. */
  sessionsCompleted: number;
  /** Day of the first event. */
  firstDay: number | null;
  /** Day of the last completed assessment. */
  lastAssessmentDay: number | null;
  /** Number of events applied. */
  eventCount: number;
}

/** Creates an empty learner state. */
export function createLearnerState(): LearnerState {
  return {
    perception: {},
    confusion: {},
    bkt: {},
    cards: {},
    correctRtsByDirection: {},
    introducedLexemes: {},
    introducedLetters: {},
    introducedRules: {},
    exposedLexemes: {},
    diagnosisObservations: {},
    reader: { wordsRead: 0, lookups: 0, readTextIds: [] },
    sessionsCompleted: 0,
    firstDay: null,
    lastAssessmentDay: null,
    eventCount: 0,
  };
}
