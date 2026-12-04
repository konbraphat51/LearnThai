/**
 * Applies events to the learner state (the "event -> learner model" edge of the loop); assessment events never update the model.
 * @packageDocumentation
 */
import type { Grade } from 'ts-fsrs';
import { Rating } from 'ts-fsrs';
import type { ModelConfig } from '../Config/ModelConfig.ts';
import { BetaEstimator } from '../LearnerModel/BetaEstimator.ts';
import { BktModel } from '../LearnerModel/BktModel.ts';
import { addConfusion } from '../LearnerModel/ConfusionMatrix.ts';
import { DiagnosisEngine } from '../LearnerModel/DiagnosisEngine.ts';
import { FsrsGrader } from '../LearnerModel/FsrsGrader.ts';
import { createLearnerState, type LearnerState, type PerceptionNodeState } from '../LearnerModel/LearnerState.ts';
import { buildCardId, buildPerceptionNodeId, buildTonePairContrast, parseCardId, type CardDirection } from '../LearnerModel/SkillNodeIds.ts';
import { VocabularyCardScheduler } from '../LearnerModel/VocabularyCardScheduler.ts';
import type { Tone } from '../Content/ContentTypes.ts';
import { toDayIndex } from './DayIndex.ts';
import type { LearningEvent, PerceptionEvidence } from './LearningEvent.ts';

/** Folds events into learner state. */
export class LearnerModelUpdater {
  private readonly _beta: BetaEstimator;
  private readonly _bkt: BktModel;
  private readonly _grader: FsrsGrader;
  private readonly _cards: VocabularyCardScheduler;
  private readonly _diagnosis: DiagnosisEngine;

  /** Creates an updater with a configuration. */
  constructor(private readonly _config: ModelConfig) {
    this._beta = new BetaEstimator(_config.perception.dailyDecay);
    this._bkt = new BktModel(_config.bkt);
    this._grader = new FsrsGrader(_config.grading);
    this._cards = new VocabularyCardScheduler(_config.desiredRetention);
    this._diagnosis = new DiagnosisEngine(_config.diagnosis);
  }

  /** Rebuilds state from a full event log (events must be in chronological order). */
  rebuildState(events: readonly LearningEvent[]): LearnerState {
    const state = createLearnerState();
    for (const event of events) this.applyEvent(state, event);
    return state;
  }

  /** Applies one event in place and returns the state. */
  applyEvent(state: LearnerState, event: LearningEvent): LearnerState {
    const day = toDayIndex(event.timestamp);
    state.eventCount += 1;
    state.firstDay ??= day;
    if (event.isAssessment) {
      if (event.kind === 'session-end') state.lastAssessmentDay = day;
      return state;
    }
    switch (event.kind) {
      case 'session-end':
        state.sessionsCompleted += 1;
        break;
      case 'introduce':
        this._applyIntroduce(state, event, day);
        break;
      case 'answer':
        this._applyAnswer(state, event, day);
        break;
      case 'reader-lookup':
        state.reader.lookups += 1;
        break;
      case 'reader-finish':
        state.reader.wordsRead += event.reader?.wordsRead ?? 0;
        if (!state.reader.readTextIds.includes(event.itemId)) state.reader.readTextIds.push(event.itemId);
        break;
      default:
        break;
    }
    return state;
  }

  private _applyIntroduce(state: LearnerState, event: LearningEvent, day: number): void {
    const now = new Date(event.timestamp);
    switch (event.introduce?.introType) {
      case 'lexeme':
        state.introducedLexemes[event.itemId] ??= day;
        state.exposedLexemes[event.itemId] = true;
        for (const direction of event.introduce.cardDirections ?? []) this._ensureCard(state, event.itemId, direction as CardDirection, now);
        break;
      case 'letter':
        state.introducedLetters[event.itemId] ??= day;
        break;
      case 'rule':
        state.introducedRules[event.itemId] ??= day;
        break;
      case 'card': {
        const { lexemeId, direction } = parseCardId(event.itemId);
        this._ensureCard(state, lexemeId, direction, now);
        break;
      }
      default:
        break;
    }
  }

  private _ensureCard(state: LearnerState, lexemeId: string, direction: CardDirection, now: Date): void {
    const cardId = buildCardId(lexemeId, direction);
    state.cards[cardId] ??= this._cards.createCard(lexemeId, direction, cardId, now);
  }

  private _applyAnswer(state: LearnerState, event: LearningEvent, day: number): void {
    const isCorrect = event.correct === true;
    for (const id of [event.itemId, ...(event.options ?? [])]) if (id.startsWith('lex-')) state.exposedLexemes[id] = true;
    if (event.perception) this._applyPerception(state, event.perception, isCorrect, day);
    for (const nodeId of event.skillNodeIds) state.bkt[nodeId] = this._bkt.updateState(state.bkt[nodeId] ?? this._bkt.createState(), isCorrect);
    if (event.cardId) this._applyCardReview(state, event, isCorrect, day);
  }

  private _applyPerception(state: LearnerState, evidence: PerceptionEvidence, isCorrect: boolean, day: number): void {
    const dimensionKey = evidence.dimension === 'tone' ? 'tone' : (evidence.contrast ?? evidence.dimension);
    addConfusion((state.confusion[dimensionKey] ??= {}), evidence.target, evidence.response);
    if (evidence.dimension !== 'tone') {
      this._updatePerceptionNode(state, buildPerceptionNodeId(evidence.contrast ?? evidence.dimension, evidence.level), isCorrect, day);
      return;
    }
    // tone: a correct answer is evidence for every (target, distractor) pair; an error only for the confused pair
    const target = evidence.target as Tone;
    const others = isCorrect ? evidence.options.filter((option) => option !== target) : [evidence.response];
    for (const other of new Set(others)) this._updatePerceptionNode(state, buildPerceptionNodeId(buildTonePairContrast(target, other as Tone), evidence.level), isCorrect, day);
  }

  private _updatePerceptionNode(state: LearnerState, nodeId: string, isCorrect: boolean, day: number): void {
    const node: PerceptionNodeState = state.perception[nodeId] ?? { nodeId, overall: this._beta.createState(day), talkerStage: 0, stage: this._beta.createState(day) };
    node.overall = this._beta.updateState(node.overall, isCorrect, day);
    node.stage = this._beta.updateState(node.stage, isCorrect, day);
    const { talkerAdvanceAccuracy, talkerAdvanceMinTrials, talkerStageSizes } = this._config.perception;
    const summary = this._beta.summarizeState(node.stage);
    if (node.talkerStage < talkerStageSizes.length - 1 && summary.trials >= talkerAdvanceMinTrials && summary.mean >= talkerAdvanceAccuracy) {
      node.talkerStage += 1;
      node.stage = this._beta.createState(day);
    }
    state.perception[nodeId] = node;
  }

  private _applyCardReview(state: LearnerState, event: LearningEvent, isCorrect: boolean, day: number): void {
    const cardId = event.cardId as string;
    const card = state.cards[cardId];
    if (!card) return;
    const now = new Date(event.timestamp);
    const rts = (state.correctRtsByDirection[card.direction] ??= []);
    const grade: Grade = event.selfRating ? (event.selfRating as Grade) : this._grader.gradeAnswer({ isCorrect, hintUsed: event.hintUsed ?? false, rtMs: event.rtMs ?? 0 }, rts);
    const outcome = event.selfRating ? event.selfRating !== Rating.Again : isCorrect;
    state.cards[cardId] = this._cards.reviewCard(card, grade, outcome, now, day);
    if (outcome && !event.selfRating && event.rtMs !== undefined) {
      rts.push(event.rtMs);
      if (rts.length > this._config.grading.rtWindow) rts.shift();
    }
    this._observeDiagnosis(state, card.lexemeId, day);
  }

  private _observeDiagnosis(state: LearnerState, lexemeId: string, day: number): void {
    const pattern = this._diagnosis.classifyPattern({
      listen: state.cards[buildCardId(lexemeId, 'listen')],
      read: state.cards[buildCardId(lexemeId, 'read')],
      speak: state.cards[buildCardId(lexemeId, 'speak')],
    });
    if (pattern) this._diagnosis.recordObservation(state.diagnosisObservations, lexemeId, pattern, day);
  }
}
