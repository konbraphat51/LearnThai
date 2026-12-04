/**
 * Thin, serializable wrapper around ts-fsrs for per-direction vocabulary cards (design M2).
 * @packageDocumentation
 */
import { createEmptyCard, fsrs, generatorParameters, State, type Card, type FSRS, type Grade } from 'ts-fsrs';
import type { CardDirection } from './SkillNodeIds.ts';

/** JSON-safe FSRS card. */
export interface SerializedFsrsCard {
  /** Due timestamp (ISO). */
  due: string;
  /** Memory stability in days. */
  stability: number;
  /** Difficulty. */
  difficulty: number;
  /** Days scheduled at last review. */
  scheduledDays: number;
  /** Learning step index. */
  learningSteps: number;
  /** Review count. */
  reps: number;
  /** Lapse count. */
  lapses: number;
  /** FSRS state (New/Learning/Review/Relearning). */
  state: State;
  /** Last review timestamp (ISO). */
  lastReview: string | null;
}

/** State of one vocabulary card. */
export interface VocabularyCardState {
  /** Card id. */
  cardId: string;
  /** Lexeme id. */
  lexemeId: string;
  /** Direction. */
  direction: CardDirection;
  /** FSRS memory state. */
  fsrs: SerializedFsrsCard;
  /** Recent outcomes, newest last (max 10). */
  recentOutcomes: boolean[];
  /** Day indices of recent reviews, aligned with recentOutcomes. */
  recentDays: number[];
  /** Creation timestamp (ISO). */
  createdAt: string;
}

const RECENT_LIMIT = 10;

/** Converts a ts-fsrs card to JSON-safe form. */
function serializeCard(card: Card): SerializedFsrsCard {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReview: card.last_review ? card.last_review.toISOString() : null,
  };
}

/** Converts a JSON-safe card back to a ts-fsrs card. */
function deserializeCard(card: SerializedFsrsCard, now: Date): Card {
  const lastReview = card.lastReview ? new Date(card.lastReview) : undefined;
  return {
    due: new Date(card.due),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: lastReview ? Math.max(0, Math.floor((now.getTime() - lastReview.getTime()) / 86400000)) : 0,
    scheduled_days: card.scheduledDays,
    learning_steps: card.learningSteps,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    ...(lastReview ? { last_review: lastReview } : {}),
  };
}

/** Creates, reviews and queries vocabulary cards. */
export class VocabularyCardScheduler {
  private readonly _fsrs: FSRS;

  /** Creates a scheduler with a desired retention. */
  constructor(desiredRetention: number) {
    this._fsrs = fsrs(generatorParameters({ request_retention: desiredRetention, enable_fuzz: false }));
  }

  /** Creates a new card state. */
  createCard(lexemeId: string, direction: CardDirection, cardId: string, now: Date): VocabularyCardState {
    return { cardId, lexemeId, direction, fsrs: serializeCard(createEmptyCard(now)), recentOutcomes: [], recentDays: [], createdAt: now.toISOString() };
  }

  /** Applies one review. */
  reviewCard(state: VocabularyCardState, grade: Grade, isCorrect: boolean, now: Date, day: number): VocabularyCardState {
    const next = this._fsrs.next(deserializeCard(state.fsrs, now), now, grade);
    return {
      ...state,
      fsrs: serializeCard(next.card),
      recentOutcomes: [...state.recentOutcomes, isCorrect].slice(-RECENT_LIMIT),
      recentDays: [...state.recentDays, day].slice(-RECENT_LIMIT),
    };
  }

  /** Current probability of recall (0 for never-reviewed cards). */
  computeRetrievability(state: VocabularyCardState, now: Date): number {
    if (state.fsrs.state === State.New) return 0;
    return this._fsrs.get_retrievability(deserializeCard(state.fsrs, now), now, false);
  }

  /** Whether the card is due now. */
  checkDue(state: VocabularyCardState, now: Date): boolean {
    return new Date(state.fsrs.due).getTime() <= now.getTime();
  }
}
