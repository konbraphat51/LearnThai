import { Rating } from 'ts-fsrs';
import { describe, expect, it } from 'vitest';
import { MODEL_CONFIG_DEFAULT } from '../../Src/Config/ModelConfig.ts';
import { BetaEstimator } from '../../Src/LearnerModel/BetaEstimator.ts';
import { BktModel } from '../../Src/LearnerModel/BktModel.ts';
import { addConfusion, computeDPrime, listTopConfusions } from '../../Src/LearnerModel/ConfusionMatrix.ts';
import { DiagnosisEngine } from '../../Src/LearnerModel/DiagnosisEngine.ts';
import { FsrsGrader } from '../../Src/LearnerModel/FsrsGrader.ts';
import { buildTonePairContrast, listTonePairContrasts, parseCardId, parsePerceptionNodeId } from '../../Src/LearnerModel/SkillNodeIds.ts';
import { VocabularyCardScheduler, type VocabularyCardState } from '../../Src/LearnerModel/VocabularyCardScheduler.ts';

describe('BetaEstimator', () => {
  const estimator = new BetaEstimator(0.97);
  const criteria = MODEL_CONFIG_DEFAULT.perception;

  it('requires 20 trials, mean >= 0.8 and lower bound >= 0.7 for mastery', () => {
    let state = estimator.createState(0);
    for (let index = 0; index < 19; index++) state = estimator.updateState(state, true, 0);
    expect(estimator.checkMastery(state, criteria)).toBe(false);
    state = estimator.updateState(state, true, 0);
    expect(estimator.checkMastery(state, criteria)).toBe(true);
  });

  it('rejects mastery with a wide interval', () => {
    let state = estimator.createState(0);
    for (let index = 0; index < 30; index++) state = estimator.updateState(state, index % 4 !== 0, 0);
    expect(estimator.summarizeState(state).mean).toBeLessThan(0.8);
    expect(estimator.checkMastery(state, criteria)).toBe(false);
  });

  it('decays evidence toward the prior', () => {
    let state = estimator.createState(0);
    for (let index = 0; index < 10; index++) state = estimator.updateState(state, true, 0);
    const decayed = estimator.decayState(state, 30);
    expect(decayed.alpha).toBeCloseTo(1 + 10 * Math.pow(0.97, 30), 8);
    expect(decayed.trials).toBe(10);
  });
});

describe('BktModel', () => {
  it('raises knowledge after correct answers and lowers it after errors', () => {
    const model = new BktModel(MODEL_CONFIG_DEFAULT.bkt);
    const prior = model.createState();
    const afterCorrect = model.updateState(prior, true);
    const afterWrong = model.updateState(prior, false);
    expect(afterCorrect.pKnown).toBeGreaterThan(prior.pKnown);
    expect(afterWrong.pKnown).toBeLessThan(afterCorrect.pKnown);
    let state = prior;
    for (let index = 0; index < 8; index++) state = model.updateState(state, true);
    expect(state.pKnown).toBeGreaterThan(0.95);
    expect(model.predictCorrect(state)).toBeGreaterThan(0.85);
  });
});

describe('ConfusionMatrix', () => {
  it('computes d-prime and top confusions', () => {
    const matrix = {};
    for (let index = 0; index < 18; index++) addConfusion(matrix, 'M', 'M');
    for (let index = 0; index < 2; index++) addConfusion(matrix, 'M', 'L');
    for (let index = 0; index < 6; index++) addConfusion(matrix, 'L', 'M');
    for (let index = 0; index < 14; index++) addConfusion(matrix, 'L', 'L');
    expect(computeDPrime(matrix, 'M', 'L')).toBeGreaterThan(1);
    expect(listTopConfusions(matrix, 1)).toEqual([{ target: 'L', response: 'M', count: 6 }]);
  });
});

describe('SkillNodeIds', () => {
  it('builds canonical ids', () => {
    expect(buildTonePairContrast('R', 'M')).toBe('tone:M-R');
    expect(listTonePairContrasts()).toHaveLength(10);
    expect(parsePerceptionNodeId('perc:initial:p-pʰ-b:syllable')).toEqual({ contrast: 'initial:p-pʰ-b', level: 'syllable' });
    expect(parseCardId('lex-a#b#listen')).toEqual({ lexemeId: 'lex-a#b', direction: 'listen' });
  });
});

describe('FsrsGrader', () => {
  const grader = new FsrsGrader(MODEL_CONFIG_DEFAULT.grading);
  const rts = [1000, 1000, 1000, 1000, 1000];

  it.each([
    [{ isCorrect: false, hintUsed: false, rtMs: 900 }, rts, Rating.Again],
    [{ isCorrect: true, hintUsed: true, rtMs: 900 }, rts, Rating.Hard],
    [{ isCorrect: true, hintUsed: false, rtMs: 2500 }, rts, Rating.Hard],
    [{ isCorrect: true, hintUsed: false, rtMs: 1500 }, rts, Rating.Good],
    [{ isCorrect: true, hintUsed: false, rtMs: 400 }, rts, Rating.Easy],
    [{ isCorrect: true, hintUsed: false, rtMs: 100 }, [1000], Rating.Good],
  ])('grades %o', (answer, recent, expected) => {
    expect(grader.gradeAnswer(answer, recent)).toBe(expected);
  });
});

describe('VocabularyCardScheduler', () => {
  it('schedules longer intervals after good reviews and survives serialization', () => {
    const scheduler = new VocabularyCardScheduler(0.9);
    const start = new Date('2026-12-01T09:00:00Z');
    let card = scheduler.createCard('lex-a', 'listen', 'lex-a#listen', start);
    expect(scheduler.checkDue(card, start)).toBe(true);
    expect(scheduler.computeRetrievability(card, start)).toBe(0);
    let now = start;
    for (let index = 0; index < 4; index++) {
      card = JSON.parse(JSON.stringify(scheduler.reviewCard(card, Rating.Good, true, now, index))) as VocabularyCardState;
      now = new Date(card.fsrs.due);
    }
    expect(card.fsrs.stability).toBeGreaterThan(3);
    expect(card.recentOutcomes).toEqual([true, true, true, true]);
    expect(scheduler.computeRetrievability(card, now)).toBeGreaterThan(0.8);
  });
});

describe('DiagnosisEngine', () => {
  const engine = new DiagnosisEngine(MODEL_CONFIG_DEFAULT.diagnosis);
  const makeCard = (outcomes: boolean[]) => ({ recentOutcomes: outcomes }) as VocabularyCardState;

  it('classifies patterns', () => {
    expect(engine.classifyPattern({ read: makeCard([true, true, true]), listen: makeCard([false, false, true]) })).toBe('perception');
    expect(engine.classifyPattern({ read: makeCard([false, false]), listen: makeCard([true, true]) })).toBe('script');
    expect(engine.classifyPattern({ listen: makeCard([true, true]), speak: makeCard([false, false]) })).toBe('production');
    expect(engine.classifyPattern({ listen: makeCard([false, false]), speak: makeCard([false, false]) })).toBe('unlearned');
    expect(engine.classifyPattern({ listen: makeCard([true]) })).toBeNull();
  });

  it('confirms only after two distinct days', () => {
    const observations = {};
    engine.recordObservation(observations, 'lex-a', 'perception', 1);
    engine.recordObservation(observations, 'lex-a', 'perception', 1);
    expect(engine.confirmDiagnosis(observations, 'lex-a', 'perception')).toBeNull();
    engine.recordObservation(observations, 'lex-a', 'perception', 2);
    expect(engine.confirmDiagnosis(observations, 'lex-a', 'perception')?.nextActivity).toBe('hvpt-focus');
  });
});
