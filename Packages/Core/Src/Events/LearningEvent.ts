/**
 * Event-log schema (design 8-2); every learner action is stored as one event and state is rebuilt from the log.
 * @packageDocumentation
 */
import type { ContrastDimension, PerceptionLevel } from '../Content/ContentTypes.ts';

/** Producing module. */
export type EventModule = 'hvpt' | 'srs' | 'rule' | 'reader' | 'intro' | 'session' | 'assessment' | 'production';

/** Event kind. */
export type EventKind = 'answer' | 'introduce' | 'session-start' | 'session-end' | 'reader-lookup' | 'reader-finish' | 'recording';

/** Experiment condition attached to an event. */
export interface ExperimentCondition {
  /** Experiment id. */
  experiment: string;
  /** Assigned arm. */
  arm: string;
}

/** Perceptual evidence carried by an answer. */
export interface PerceptionEvidence {
  /** Dimension. */
  dimension: ContrastDimension;
  /** Level. */
  level: PerceptionLevel;
  /** Contrast label for non-tone dimensions (e.g. 'initial:p-pʰ-b'). */
  contrast: string | null;
  /** Category of the target (tone code, initial sound...). */
  target: string;
  /** Category chosen. */
  response: string;
  /** Categories of all options. */
  options: string[];
}

/** What a lexeme introduction creates. */
export interface IntroducePayload {
  /** Kind of introduced item. */
  introType: 'lexeme' | 'letter' | 'rule' | 'card';
  /** Card directions created (lexeme introductions). */
  cardDirections?: string[];
}

/** One logged event. */
export interface LearningEvent {
  /** Unique id. */
  eventId: string;
  /** Learner id. */
  learnerId: string;
  /** Session id. */
  sessionId: string;
  /** ISO timestamp with local offset. */
  timestamp: string;
  /** Producing module. */
  module: EventModule;
  /** Event kind. */
  kind: EventKind;
  /** Item id (trial target, card id, lexeme id, letter id, text id...). */
  itemId: string;
  /** BKT skill nodes this answer is evidence for. */
  skillNodeIds: string[];
  /** Experiment conditions. */
  conditions: ExperimentCondition[];
  /** Stimulus details. */
  stimulus?: { audioId?: string; speakerId?: string };
  /** Option ids shown. */
  options?: string[];
  /** Response id. */
  response?: string;
  /** Correct response id. */
  correctResponse?: string;
  /** Whether the answer was correct. */
  correct?: boolean;
  /** Response time in ms. */
  rtMs?: number;
  /** Whether a hint was used. */
  hintUsed?: boolean;
  /** Self rating 1-4 (Again..Easy) for self-graded cards. */
  selfRating?: 1 | 2 | 3 | 4;
  /** Vocabulary card id for SRS answers. */
  cardId?: string;
  /** Perceptual evidence. */
  perception?: PerceptionEvidence;
  /** Introduction details. */
  introduce?: IntroducePayload;
  /** Reader details. */
  reader?: { wordsRead?: number; durationMs?: number; lexemeId?: string };
  /** Assessment section, when isAssessment. */
  assessmentSection?: string;
  /** Assessment events never update the learner model. */
  isAssessment: boolean;
  /** Content pack version. */
  contentPackVersion: string;
  /** App version. */
  appVersion: string;
}
