/**
 * Drives one session or assessment: walks the steps, turns answers into events, and appends the closing check at the end.
 */
import { markRaw, reactive, shallowReactive } from 'vue';
import { AnswerEventFactory, SeededRandom, SessionPlanner, StepEventBuilder, type AnswerFields, type SessionStep } from '@learnthai/core';
import type { LearnerStore } from './LearnerStore.ts';

/** Outcome of one answered step (for the summary). */
export interface StepOutcome {
  /** Step type. */
  type: SessionStep['type'];
  /** Correctness, when scored. */
  isCorrect: boolean | null;
  /** Assessment section. */
  section: string | null;
}

/** A step tagged with its block or assessment section. */
export interface RunnerStep {
  /** The step. */
  step: SessionStep;
  /** Block kind or assessment section id. */
  group: string;
}

/** Session state machine. */
export class SessionRunner {
  /** Reactive progress observed by the UI (the runner itself stays non-reactive). */
  readonly progress = reactive({ steps: shallowReactive<RunnerStep[]>([]), position: 0, outcomes: shallowReactive<StepOutcome[]>([]), isFinished: false });
  private _hasClosing: boolean;
  private readonly _builder: StepEventBuilder;
  private readonly _factory: AnswerEventFactory;
  private readonly _random: SeededRandom;

  /** Creates a runner; assessments have no closing block. */
  constructor(
    private readonly _store: LearnerStore,
    steps: RunnerStep[],
    readonly sessionId: string,
    readonly isAssessment: boolean,
  ) {
    this.progress.steps.push(...steps);
    this._hasClosing = isAssessment;
    this._builder = markRaw(new StepEventBuilder(_store.createEventContext(sessionId, isAssessment)));
    this._factory = markRaw(new AnswerEventFactory(_store.index));
    this._random = markRaw(new SeededRandom(sessionId));
    markRaw(this);
  }

  /** Steps to run (the closing block is appended at the end). */
  get steps(): RunnerStep[] {
    return this.progress.steps;
  }

  /** Current step index. */
  get position(): number {
    return this.progress.position;
  }

  /** Outcomes so far. */
  get outcomes(): StepOutcome[] {
    return this.progress.outcomes;
  }

  /** Whether the session-end event was written. */
  get isFinished(): boolean {
    return this.progress.isFinished;
  }

  /** Answer-event factory for step components. */
  get factory(): AnswerEventFactory {
    return this._factory;
  }

  /** Current step, or null when done. */
  get current(): RunnerStep | null {
    return this.steps[this.position] ?? null;
  }

  /** Writes the session-start event and skips automatic steps. */
  async startSession(): Promise<void> {
    await this._store.recordEvent(this._builder.buildSessionStart(new Date()));
    await this._skipAutomaticSteps();
  }

  /** Records introduction events of the current step. */
  async submitIntroduction(step: SessionStep): Promise<void> {
    for (const event of this._builder.buildIntroEvents(step, new Date())) await this._store.recordEvent(event);
  }

  /** Records an answer and its outcome. */
  async submitAnswer(fields: AnswerFields, rtMs: number, hintUsed = false): Promise<void> {
    const group = this.current?.group ?? null;
    await this._store.recordEvent(this._builder.buildAnswerEvent(fields, new Date(), rtMs, hintUsed, this.isAssessment ? (group ?? undefined) : undefined));
    this.outcomes.push({ type: this.current?.step.type ?? 'card', isCorrect: fields.correct ?? null, section: group });
  }

  /** Records a reader lookup. */
  async submitReaderLookup(textId: string, lexemeId: string): Promise<void> {
    await this._store.recordEvent(this._builder.buildReaderLookup(textId, lexemeId, new Date()));
  }

  /** Records a finished text. */
  async submitReaderFinish(textId: string, wordsRead: number, durationMs: number): Promise<void> {
    await this._store.recordEvent(this._builder.buildReaderFinish(textId, wordsRead, durationMs, new Date(), this.isAssessment ? this.current?.group : undefined));
  }

  /** Records a production recording. */
  async submitRecording(lexemeId: string, blob: Blob | null): Promise<void> {
    if (blob) await this._store.saveRecording(lexemeId, this.sessionId, blob);
    await this._store.recordEvent(this._builder.buildRecording(lexemeId, new Date(), this.isAssessment ? this.current?.group : undefined));
  }

  /** Moves to the next step, appending the closing check once at the end. */
  async advanceStep(): Promise<void> {
    this.progress.position += 1;
    if (this.position >= this.steps.length && !this._hasClosing) {
      this._hasClosing = true;
      const closing = new SessionPlanner(this._store.createView()).buildClosingSteps(this._store.readClock().day, this._random);
      this.steps.push(...closing.map((step) => ({ step, group: 'closing' })));
    }
    await this._skipAutomaticSteps();
    if (!this.current && !this.isFinished) await this.finishSession();
  }

  /** Writes the session-end event. */
  async finishSession(): Promise<void> {
    if (this.isFinished) return;
    this.progress.isFinished = true;
    await this._store.recordEvent(this._builder.buildSessionEnd(new Date()));
  }

  private async _skipAutomaticSteps(): Promise<void> {
    while (this.current?.step.type === 'intro-card') {
      await this.submitIntroduction(this.current.step);
      this.progress.position += 1;
    }
  }
}
