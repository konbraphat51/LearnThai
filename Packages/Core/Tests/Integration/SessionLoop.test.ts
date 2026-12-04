import { describe, expect, it } from 'vitest';
import { MODEL_CONFIG_DEFAULT } from '../../Src/Config/ModelConfig.ts';
import { exportEventsToCsv } from '../../Src/Events/EventCsvExporter.ts';
import { LearnerModelUpdater } from '../../Src/Events/LearnerModelUpdater.ts';
import { answerAlwaysCorrect, SessionSimulator } from '../Helpers/SessionSimulator.ts';

const DAY_MS = 86400000;
const start = new Date('2026-12-01T00:00:00Z');

describe('session loop', () => {
  it('plans perception, new words and follow-up cards in the first session', () => {
    const simulator = new SessionSimulator();
    const steps = simulator.runSession(start, answerAlwaysCorrect);
    const types = new Set(steps.map((step) => step.type));
    expect(types.has('hvpt')).toBe(true);
    expect(types.has('intro-lexeme')).toBe(true);
    expect(types.has('card')).toBe(true);
    expect(types.has('intro-letter')).toBe(false);
    expect(Object.keys(simulator.state.introducedLexemes).length).toBeGreaterThan(0);
    expect(Object.keys(simulator.state.perception).length).toBeGreaterThan(0);
    expect(simulator.state.sessionsCompleted).toBe(1);
  });

  it('opens the script module after two sessions and introduces letters and rules', () => {
    const simulator = new SessionSimulator();
    simulator.runSession(start, answerAlwaysCorrect);
    simulator.runSession(new Date(start.getTime() + DAY_MS), answerAlwaysCorrect);
    expect(simulator.createView().computeStage(new Date(start.getTime() + 2 * DAY_MS))).toBe(1);
    const steps = simulator.runSession(new Date(start.getTime() + 2 * DAY_MS), answerAlwaysCorrect);
    expect(steps.some((step) => step.type === 'intro-letter')).toBe(true);
    const ruleIntro = steps.find((step) => step.type === 'intro-rule');
    expect(ruleIntro?.type === 'intro-rule' && ruleIntro.exampleLexemeIds.length).toBeGreaterThan(0);
    expect(Object.keys(simulator.state.introducedLetters)).toContain('letter:ก');
  });

  it('caps new words per day', () => {
    const simulator = new SessionSimulator();
    simulator.runSession(start, answerAlwaysCorrect, 30);
    simulator.runSession(new Date(start.getTime() + 3600000), answerAlwaysCorrect, 30);
    expect(Object.keys(simulator.state.introducedLexemes).length).toBeLessThanOrEqual(MODEL_CONFIG_DEFAULT.scheduling.newWordsPerDay);
  });

  it('rebuilds the same state from the log and ignores assessment events', () => {
    const simulator = new SessionSimulator();
    simulator.runSession(start, answerAlwaysCorrect);
    simulator.runSession(new Date(start.getTime() + DAY_MS), (_step, random) => random.nextFloat() < 0.6);
    const updater = new LearnerModelUpdater(MODEL_CONFIG_DEFAULT);
    const rebuilt = updater.rebuildState(simulator.events);
    expect(rebuilt).toEqual(simulator.state);
    const withAssessment = updater.rebuildState([...simulator.events, ...simulator.events.map((event) => ({ ...event, eventId: `a-${event.eventId}`, isAssessment: true }))]);
    expect(withAssessment.perception).toEqual(simulator.state.perception);
    expect(withAssessment.cards).toEqual(simulator.state.cards);
    expect(withAssessment.lastAssessmentDay).not.toBeNull();
  });

  it('exports the log as CSV with one row per event', () => {
    const simulator = new SessionSimulator();
    simulator.runSession(start, answerAlwaysCorrect);
    const csv = exportEventsToCsv(simulator.events).trim().split('\n');
    expect(csv).toHaveLength(simulator.events.length + 1);
    expect(csv[0]).toContain('perceptionTarget');
  });
});
