/**
 * Builds complete LearningEvents for session steps so that every client logs the same schema.
 * @packageDocumentation
 */
import type { LearningEvent } from '../Events/LearningEvent.ts';
import type { AnswerFields } from '../Modules/AnswerEventFactory.ts';
import type { SessionStep } from '../Modules/TaskTypes.ts';

/** Per-session context shared by all events. */
export interface EventContext {
  /** Learner id. */
  learnerId: string;
  /** Session id. */
  sessionId: string;
  /** Content pack version. */
  contentPackVersion: string;
  /** App version. */
  appVersion: string;
  /** Whether this session is an assessment. */
  isAssessment: boolean;
  /** Creates unique ids. */
  createId: () => string;
  /** Formats timestamps with the local offset. */
  formatTimestamp: (date: Date) => string;
}

/** Builds events for one session. */
export class StepEventBuilder {
  /** Creates a builder. */
  constructor(private readonly _context: EventContext) {}

  /** Session start marker. */
  buildSessionStart(now: Date): LearningEvent {
    return this._buildBase(now, { module: this._context.isAssessment ? 'assessment' : 'session', kind: 'session-start', itemId: this._context.sessionId });
  }

  /** Session end marker. */
  buildSessionEnd(now: Date): LearningEvent {
    return this._buildBase(now, { module: this._context.isAssessment ? 'assessment' : 'session', kind: 'session-end', itemId: this._context.sessionId });
  }

  /** Introduction events for intro steps (empty for other steps). */
  buildIntroEvents(step: SessionStep, now: Date): LearningEvent[] {
    switch (step.type) {
      case 'intro-lexeme':
        return [this._buildBase(now, { module: 'intro', kind: 'introduce', itemId: step.lexemeId, conditions: step.conditions, introduce: { introType: 'lexeme', cardDirections: step.cardDirections } })];
      case 'intro-letter':
        return [this._buildBase(now, { module: 'intro', kind: 'introduce', itemId: step.letterId, introduce: { introType: 'letter' } })];
      case 'intro-rule':
        return [this._buildBase(now, { module: 'intro', kind: 'introduce', itemId: step.ruleCaseId, introduce: { introType: 'rule' } })];
      case 'intro-card':
        return [this._buildBase(now, { module: 'intro', kind: 'introduce', itemId: step.cardId, introduce: { introType: 'card' } })];
      default:
        return [];
    }
  }

  /** Answer event from factory fields. */
  buildAnswerEvent(fields: AnswerFields, now: Date, rtMs: number, hintUsed: boolean, assessmentSection?: string): LearningEvent {
    return this._buildBase(now, { ...fields, rtMs: Math.round(rtMs), hintUsed, ...(assessmentSection ? { assessmentSection } : {}) });
  }

  /** Reader word lookup. */
  buildReaderLookup(textId: string, lexemeId: string, now: Date): LearningEvent {
    return this._buildBase(now, { module: 'reader', kind: 'reader-lookup', itemId: textId, reader: { lexemeId } });
  }

  /** Reader text finished. */
  buildReaderFinish(textId: string, wordsRead: number, durationMs: number, now: Date, assessmentSection?: string): LearningEvent {
    return this._buildBase(now, { module: 'reader', kind: 'reader-finish', itemId: textId, reader: { wordsRead, durationMs: Math.round(durationMs) }, ...(assessmentSection ? { assessmentSection } : {}) });
  }

  /** Production recording marker (audio stays on device). */
  buildRecording(lexemeId: string, now: Date, assessmentSection?: string): LearningEvent {
    return this._buildBase(now, { module: 'production', kind: 'recording', itemId: lexemeId, ...(assessmentSection ? { assessmentSection } : {}) });
  }

  private _buildBase(now: Date, fields: Partial<LearningEvent> & Pick<LearningEvent, 'module' | 'kind' | 'itemId'>): LearningEvent {
    return {
      eventId: this._context.createId(),
      learnerId: this._context.learnerId,
      sessionId: this._context.sessionId,
      timestamp: this._context.formatTimestamp(now),
      skillNodeIds: [],
      conditions: [],
      isAssessment: this._context.isAssessment,
      contentPackVersion: this._context.contentPackVersion,
      appVersion: this._context.appVersion,
      ...fields,
    };
  }
}
