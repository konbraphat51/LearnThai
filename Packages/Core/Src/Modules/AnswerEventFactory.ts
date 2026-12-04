/**
 * Turns task answers into event fields (correctness, perceptual evidence, BKT nodes); the client adds ids and timestamps.
 * @packageDocumentation
 */
import type { ContentIndex } from '../Content/ContentIndex.ts';
import type { PerceptionLevel } from '../Content/ContentTypes.ts';
import type { LearningEvent, PerceptionEvidence } from '../Events/LearningEvent.ts';
import type { CardTask, HvptTrial, RuleExercise } from './TaskTypes.ts';

/** Event fields derived from an answer. */
export type AnswerFields = Pick<LearningEvent, 'module' | 'kind' | 'itemId' | 'skillNodeIds' | 'conditions' | 'stimulus' | 'options' | 'response' | 'correctResponse' | 'correct'> & Partial<Pick<LearningEvent, 'perception' | 'cardId' | 'selfRating'>>;

/** Builds answer event fields. */
export class AnswerEventFactory {
  /** Creates a factory. */
  constructor(private readonly _index: ContentIndex) {}

  /** HVPT identification answer. */
  evaluateHvptAnswer(trial: HvptTrial, responseId: string): AnswerFields {
    return {
      module: 'hvpt',
      kind: 'answer',
      itemId: trial.setId,
      skillNodeIds: [],
      conditions: trial.conditions,
      stimulus: { ...(trial.audio.clipId ? { audioId: trial.audio.clipId } : {}), speakerId: trial.audio.speakerId },
      options: trial.optionIds,
      response: responseId,
      correctResponse: trial.targetId,
      correct: responseId === trial.targetId,
      perception: {
        dimension: trial.dimension,
        level: trial.level,
        contrast: trial.contrast,
        target: trial.categoryById[trial.targetId] as string,
        response: trial.categoryById[responseId] as string,
        options: trial.optionIds.map((id) => trial.categoryById[id] as string),
      },
    };
  }

  /** Automatically scored card answer (listen, read, chunk). */
  evaluateCardAnswer(task: CardTask, responseId: string): AnswerFields {
    const isCorrect = responseId === task.correctOptionId;
    const perception = task.direction === 'listen' ? this._buildToneEvidence(task, responseId) : null;
    return {
      module: 'srs',
      kind: 'answer',
      itemId: task.cardId,
      cardId: task.cardId,
      skillNodeIds: task.skillNodeIds,
      conditions: task.conditions,
      stimulus: { ...(task.audio.clipId ? { audioId: task.audio.clipId } : {}), speakerId: task.audio.speakerId },
      options: task.direction === 'read' ? task.readingOptions.map((option) => option.id) : task.optionIds,
      response: responseId,
      correctResponse: task.correctOptionId,
      correct: isCorrect,
      ...(perception ? { perception } : {}),
    };
  }

  /** Self-rated production card (B); scored separately from automatic cards in analysis. */
  evaluateSpeakRating(task: CardTask, rating: 1 | 2 | 3 | 4): AnswerFields {
    return {
      module: 'srs',
      kind: 'answer',
      itemId: task.cardId,
      cardId: task.cardId,
      skillNodeIds: [],
      conditions: task.conditions,
      options: [],
      response: String(rating),
      correctResponse: '',
      correct: rating > 1,
      selfRating: rating,
    };
  }

  /** Rule exercise answer (tone code). */
  evaluateRuleAnswer(exercise: RuleExercise, tone: string): AnswerFields {
    return {
      module: 'rule',
      kind: 'answer',
      itemId: exercise.lexemeId,
      skillNodeIds: exercise.skillNodeIds,
      conditions: [],
      options: ['M', 'L', 'F', 'H', 'R'],
      response: tone,
      correctResponse: exercise.correctTone,
      correct: tone === exercise.correctTone,
    };
  }

  /** Tone evidence when a tone-only neighbor was among the meaning options. */
  private _buildToneEvidence(task: CardTask, responseId: string): PerceptionEvidence | null {
    const target = this._index.getLexeme(task.lexemeId);
    const level: PerceptionLevel | null = target.syllables.length === 1 ? 'syllable' : target.syllables.length === 2 ? 'disyllable' : null;
    if (!level) return null;
    const neighborIds = new Set(this._index.listToneNeighbors(target.id).map((lexeme) => lexeme.id));
    const shownNeighbors = task.optionIds.filter((id) => neighborIds.has(id));
    const reference = responseId !== target.id && neighborIds.has(responseId) ? responseId : shownNeighbors[0];
    if (!reference || (responseId !== target.id && !neighborIds.has(responseId))) return null;
    const syllableIndex = target.syllables.findIndex((syllable, index) => syllable.tone !== this._index.getLexeme(reference).syllables[index]?.tone);
    const toneAt = (id: string): string => this._index.getLexeme(id).syllables[syllableIndex]?.tone as string;
    const comparable = shownNeighbors.filter((id) => target.syllables.every((syllable, index) => index === syllableIndex || syllable.tone === this._index.getLexeme(id).syllables[index]?.tone));
    return { dimension: 'tone', level, contrast: null, target: toneAt(target.id), response: toneAt(responseId), options: [target.id, ...comparable].map(toneAt) };
  }
}
