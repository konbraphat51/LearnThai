import { describe, expect, it } from 'vitest';
import { AssessmentBuilder } from '../../Src/Assessment/AssessmentBuilder.ts';
import { PackAnnotator } from '../../Src/Content/PackAnnotator.ts';
import { ExperimentAssigner } from '../../Src/Experiments/ExperimentAssigner.ts';
import { SeededRandom } from '../../Src/Math/SeededRandom.ts';
import { AnswerEventFactory } from '../../Src/Modules/AnswerEventFactory.ts';
import { HvptTrialGenerator } from '../../Src/Modules/HvptTrialGenerator.ts';
import { computeCoverage } from '../../Src/Modules/ReaderTextSelector.ts';
import { RuleExerciseGenerator } from '../../Src/Modules/RuleExerciseGenerator.ts';
import { VocabularyTaskGenerator } from '../../Src/Modules/VocabularyTaskGenerator.ts';
import { spreadByKey } from '../../Src/Scheduler/Interleaver.ts';
import { SessionPlanner } from '../../Src/Scheduler/SessionPlanner.ts';
import { createRawPackFixture } from '../Helpers/RawPackFixture.ts';
import { SessionSimulator } from '../Helpers/SessionSimulator.ts';

const now = new Date('2026-12-01T00:00:00Z');
const day = 20423;

describe('HvptTrialGenerator', () => {
  it('builds trials from training speakers only, never repeating the target back to back', () => {
    const simulator = new SessionSimulator();
    const trials = new HvptTrialGenerator(simulator.createView()).buildBlock(40, day, new SeededRandom(3));
    expect(trials).toHaveLength(40);
    for (const trial of trials) {
      expect(simulator.index.speakerById.get(trial.audio.speakerId)?.split).toBe('train');
      expect(trial.optionIds).toContain(trial.targetId);
    }
    trials.slice(1).forEach((trial, index) => {
      if (trial.setId === trials[index]?.setId) expect(trial.targetId).not.toBe(trials[index]?.targetId);
    });
    // talker stage 0 allows only the first two training speakers
    expect(new Set(trials.map((trial) => trial.audio.speakerId))).toEqual(new Set(['spk-01', 'spk-02']));
  });

  it('starts with all talkers in the high-variability arm', () => {
    const raw = createRawPackFixture();
    raw.experiments = [{ id: 'exp-talker-count', unit: 'contrast', arms: ['high'], isActive: true }];
    const simulator = new SessionSimulator(new PackAnnotator().annotatePack(raw).pack);
    const trials = new HvptTrialGenerator(simulator.createView()).buildBlock(60, day, new SeededRandom(4));
    expect(new Set(trials.map((trial) => trial.audio.speakerId)).size).toBe(5);
    expect(trials[0]?.conditions).toEqual([{ experiment: 'exp-talker-count', arm: 'high' }]);
  });
});

describe('VocabularyTaskGenerator and AnswerEventFactory', () => {
  it('includes tone neighbors as distractors and yields tone evidence', () => {
    const simulator = new SessionSimulator();
    const view = simulator.createView();
    const task = new VocabularyTaskGenerator(view).buildTask({ cardId: 'lex-maa-R#listen', lexemeId: 'lex-maa-R', direction: 'listen' }, new SeededRandom(1), day, 't');
    expect(task.optionIds).toHaveLength(4);
    expect(task.optionIds).toEqual(expect.arrayContaining(['lex-maa-R', 'lex-maa-M', 'lex-maa-H']));
    const factory = new AnswerEventFactory(simulator.index);
    const wrong = factory.evaluateCardAnswer(task, 'lex-maa-M');
    expect(wrong.correct).toBe(false);
    expect(wrong.perception).toMatchObject({ dimension: 'tone', target: 'R', response: 'M', level: 'syllable' });
    const right = factory.evaluateCardAnswer(task, 'lex-maa-R');
    expect(right.perception?.options.sort()).toEqual(['H', 'M', 'R']);
    const unrelated = task.optionIds.find((id) => !id.startsWith('lex-maa')) as string;
    expect(factory.evaluateCardAnswer(task, unrelated).perception).toBeUndefined();
  });

  it('builds reading options that differ only by tone', () => {
    const simulator = new SessionSimulator();
    const task = new VocabularyTaskGenerator(simulator.createView()).buildTask({ cardId: 'lex-sanuk#read', lexemeId: 'lex-sanuk', direction: 'read' }, new SeededRandom(2), day, 't');
    expect(task.readingOptions).toHaveLength(4);
    expect(task.readingOptions.find((option) => option.id === task.correctOptionId)?.ipa).toBe('sà nùk');
    const strip = (text: string) => text.normalize('NFD').replace(/[̀-̌]/g, '');
    expect(new Set(task.readingOptions.map((option) => strip(option.ipa)))).toEqual(new Set(['sa nuk']));
  });
});

describe('RuleExerciseGenerator', () => {
  it('only uses words readable with introduced letters and rules', () => {
    const simulator = new SessionSimulator();
    simulator.state.introducedLetters = { 'letter:ม': 1, 'letter:ห': 1 };
    simulator.state.introducedRules = { 'rule:R3:live-low': 1 };
    const generator = new RuleExerciseGenerator(simulator.createView());
    expect(generator.listCandidates().map((candidate) => candidate.lexeme.id)).toEqual(['lex-maa-M']);
    simulator.state.introducedRules['rule:R3:live-high'] = 1;
    simulator.state.introducedRules['rule:R5:leader-h'] = 1;
    const exercises = generator.buildExercises(5, new SeededRandom(1));
    expect(exercises.map((exercise) => exercise.lexemeId).sort()).toEqual(['lex-maa-M', 'lex-maa-R']);
    expect(exercises.find((exercise) => exercise.lexemeId === 'lex-maa-R')?.skillNodeIds).toEqual(['rule:R3:live-high', 'rule:R5:leader-h', 'letter:ม']);
  });
});

describe('SessionPlanner.allocateMinutes', () => {
  it('scales the stage table and moves spare review time to new items', () => {
    const simulator = new SessionSimulator();
    const minutes = new SessionPlanner(simulator.createView()).allocateMinutes(0, 30, now, day);
    expect(minutes.perception).toBeCloseTo(13.5);
    expect(minutes.review).toBeCloseTo(0);
    expect(minutes.new).toBeCloseTo(13.5);
  });

  it('stops new items when the backlog exceeds 1.5x capacity', () => {
    const simulator = new SessionSimulator();
    const view = simulator.createView();
    for (let index = 0; index < 60; index++) simulator.state.cards[`lex-${index}#listen`] = { cardId: `lex-${index}#listen`, lexemeId: `lex-${index}`, direction: 'listen', fsrs: { due: '2026-11-01T00:00:00Z', stability: 1, difficulty: 5, scheduledDays: 1, learningSteps: 0, reps: 3, lapses: 0, state: 2, lastReview: '2026-10-31T00:00:00Z' }, recentOutcomes: [], recentDays: [], createdAt: '2026-10-01T00:00:00Z' };
    const minutes = new SessionPlanner(view).allocateMinutes(1, 20, now, day);
    expect(minutes.new).toBe(0);
    expect(minutes.review).toBeCloseTo(12);
  });
});

describe('ExperimentAssigner', () => {
  it('assigns arms deterministically and roughly evenly', () => {
    const assigner = new ExperimentAssigner([{ id: 'exp-x', unit: 'lexeme', arms: ['a', 'b'], isActive: true }], 'learner');
    const arms = Array.from({ length: 400 }, (_, index) => assigner.assignArm('exp-x', `lex-${index}`));
    expect(assigner.assignArm('exp-x', 'lex-1')).toBe(arms[1]);
    const share = arms.filter((arm) => arm === 'a').length / arms.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
    expect(assigner.assignArm('exp-missing', 'lex-1')).toBeNull();
  });
});

describe('ReaderTextSelector.computeCoverage', () => {
  it('counts content tokens only', () => {
    const simulator = new SessionSimulator();
    const text = simulator.index.textById.get('txt-1');
    expect(computeCoverage(text!, new Set(['lex-maa-R', 'lex-maa-M', 'lex-kin']))).toBeCloseTo(0.75);
  });
});

describe('AssessmentBuilder', () => {
  it('uses held-out speakers and skips sections without material', () => {
    const raw = createRawPackFixture();
    raw.minimalPairSets.push({ ...raw.minimalPairSets[0]!, id: 'mps-assess', use: 'assessment' });
    const simulator = new SessionSimulator(new PackAnnotator().annotatePack(raw).pack);
    const sections = new AssessmentBuilder(simulator.createView()).buildAssessment(now, day, new SeededRandom(1));
    expect(sections.map((section) => section.id)).toEqual(['tone', 'production']);
    const tone = sections[0]!;
    expect(tone.steps).toHaveLength(20);
    for (const step of tone.steps) if (step.type === 'hvpt') expect(step.trial.audio.speakerId).toBe('spk-09');
  });
});

describe('spreadByKey', () => {
  it('avoids adjacent duplicates when possible', () => {
    expect(spreadByKey(['a1', 'a2', 'b1', 'b2'], (item) => item[0] as string)).toEqual(['a1', 'b1', 'a2', 'b2']);
  });
});
