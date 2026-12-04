// Store and session-runner tests against the real content pack with an in-memory IndexedDB.
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SeededRandom, SessionPlanner, type ContentPack, type SessionStep } from '@learnthai/core';
import { LearnerStore } from '../Src/Services/LearnerStore.ts';
import { LocalDatabase } from '../Src/Services/LocalDatabase.ts';
import { SessionRunner } from '../Src/Services/SessionRunner.ts';

const latest = JSON.parse(readFileSync(resolve(__dirname, '../public/ContentPacks/Latest.json'), 'utf8')) as { version: string };
const pack = JSON.parse(readFileSync(resolve(__dirname, `../public/ContentPacks/${latest.version}/Pack.json`), 'utf8')) as ContentPack;

/** Creates an initialized store over a fresh database. */
async function createStore(name: string): Promise<LearnerStore> {
  const store = new LearnerStore(new LocalDatabase(name));
  await store.initialize(async () => ({ pack, baseUrl: './' }));
  return store;
}

/** Plans a session and answers every scored step correctly via the runner. */
async function runSession(store: LearnerStore, sessionId: string): Promise<SessionRunner> {
  const { now, day } = store.readClock();
  const plan = new SessionPlanner(store.createView()).planSession(now, day, 15, sessionId, new SeededRandom(sessionId));
  const runner = new SessionRunner(
    store,
    plan.blocks.flatMap((block) => block.steps.map((step) => ({ step, group: block.kind }))),
    sessionId,
    false,
  );
  await runner.startSession();
  let guard = 0;
  while (runner.current && guard < 500) {
    guard += 1;
    const step: SessionStep = runner.current.step;
    if (step.type === 'hvpt') await runner.submitAnswer(runner.factory.evaluateHvptAnswer(step.trial, step.trial.targetId), 1500);
    else if (step.type === 'card' && step.task.direction === 'speak') await runner.submitAnswer(runner.factory.evaluateSpeakRating(step.task, 3), 1500);
    else if (step.type === 'card') await runner.submitAnswer(runner.factory.evaluateCardAnswer(step.task, step.task.correctOptionId ?? ''), 1500);
    else if (step.type === 'rule') await runner.submitAnswer(runner.factory.evaluateRuleAnswer(step.exercise, step.exercise.correctTone), 1500);
    else if (step.type.startsWith('intro-')) await runner.submitIntroduction(step);
    await runner.advanceStep();
  }
  return runner;
}

describe('LearnerStore', () => {
  it('initializes with default settings and the pack', async () => {
    const store = await createStore('test-init');
    expect(store.ui.status).toBe('ready');
    expect(store.ui.settings.uiLanguage).toBe('en');
    expect(store.ui.packVersion).toBe(pack.version);
  });

  it('persists events and rebuilds the same state after reload', async () => {
    const store = await createStore('test-persist');
    const runner = await runSession(store, 'session-a');
    expect(runner.isFinished).toBe(true);
    expect(runner.steps.some((entry) => entry.group === 'closing')).toBe(true);
    const reloaded = await createStore('test-persist');
    expect(reloaded.events.length).toBe(store.events.length);
    expect(reloaded.createView().state.sessionsCompleted).toBe(1);
    expect(reloaded.createView().state.cards).toEqual(store.createView().state.cards);
  });

  it('round-trips export and import without duplicates', async () => {
    const source = await createStore('test-export');
    await runSession(source, 'session-b');
    const target = await createStore('test-import');
    expect(await target.importEventsJson(source.exportEventsJson())).toBe(source.events.length);
    expect(await target.importEventsJson(source.exportEventsJson())).toBe(0);
    expect(target.exportEventsCsv().split('\n').length).toBeGreaterThan(source.events.length);
  });

  it('reset clears learning data', async () => {
    const store = await createStore('test-reset');
    await runSession(store, 'session-c');
    await store.resetLearningData();
    expect(store.events.length).toBe(0);
    expect(store.createView().state.sessionsCompleted).toBe(0);
  });
});
