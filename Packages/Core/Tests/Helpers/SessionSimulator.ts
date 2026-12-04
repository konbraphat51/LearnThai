// Drives planned sessions headlessly, answering with a policy, to test the full model loop.
import { ContentIndex } from '../../Src/Content/ContentIndex.ts';
import { PackAnnotator } from '../../Src/Content/PackAnnotator.ts';
import type { ContentPack } from '../../Src/Content/ContentTypes.ts';
import { MODEL_CONFIG_DEFAULT } from '../../Src/Config/ModelConfig.ts';
import { formatLocalTimestamp, toDayIndex } from '../../Src/Events/DayIndex.ts';
import { LearnerModelUpdater } from '../../Src/Events/LearnerModelUpdater.ts';
import type { LearningEvent } from '../../Src/Events/LearningEvent.ts';
import { ExperimentAssigner } from '../../Src/Experiments/ExperimentAssigner.ts';
import { createLearnerState, type LearnerState } from '../../Src/LearnerModel/LearnerState.ts';
import { LearnerStateView } from '../../Src/LearnerModel/LearnerStateView.ts';
import { SeededRandom } from '../../Src/Math/SeededRandom.ts';
import { AnswerEventFactory } from '../../Src/Modules/AnswerEventFactory.ts';
import type { SessionStep } from '../../Src/Modules/TaskTypes.ts';
import { SessionPlanner } from '../../Src/Scheduler/SessionPlanner.ts';
import { StepEventBuilder } from '../../Src/Session/StepEventBuilder.ts';
import { createRawPackFixture } from './RawPackFixture.ts';

/** Answer policy: return true to answer correctly. */
export type AnswerPolicy = (step: SessionStep, random: SeededRandom) => boolean;

/** Headless session driver. */
export class SessionSimulator {
  readonly index: ContentIndex;
  readonly updater = new LearnerModelUpdater(MODEL_CONFIG_DEFAULT);
  readonly events: LearningEvent[] = [];
  state: LearnerState = createLearnerState();
  private _counter = 0;

  constructor(pack: ContentPack = new PackAnnotator().annotatePack(createRawPackFixture()).pack) {
    this.index = new ContentIndex(pack);
  }

  createView(): LearnerStateView {
    return new LearnerStateView(this.state, this.index, MODEL_CONFIG_DEFAULT, new ExperimentAssigner(this.index.pack.experiments, 'learner-1'));
  }

  runSession(now: Date, policy: AnswerPolicy, budgetMinutes = 20): SessionStep[] {
    const random = new SeededRandom(`session-${this._counter}`);
    const sessionId = `s-${this._counter++}`;
    const builder = new StepEventBuilder({ learnerId: 'learner-1', sessionId, contentPackVersion: this.index.pack.version, appVersion: 'test', isAssessment: false, createId: () => `e-${this.events.length}`, formatTimestamp: (date) => formatLocalTimestamp(date, 540) });
    const plan = new SessionPlanner(this.createView()).planSession(now, toDayIndex(formatLocalTimestamp(now, 540)), budgetMinutes, sessionId, random);
    const steps = plan.blocks.flatMap((block) => block.steps);
    this.record(builder.buildSessionStart(now));
    for (const step of steps) this.answerStep(step, builder, now, policy, random);
    const closing = new SessionPlanner(this.createView()).buildClosingSteps(toDayIndex(formatLocalTimestamp(now, 540)), random);
    for (const step of closing) this.answerStep(step, builder, now, policy, random);
    this.record(builder.buildSessionEnd(now));
    return [...steps, ...closing];
  }

  answerStep(step: SessionStep, builder: StepEventBuilder, now: Date, policy: AnswerPolicy, random: SeededRandom): void {
    const factory = new AnswerEventFactory(this.index);
    for (const event of builder.buildIntroEvents(step, now)) this.record(event);
    const isCorrect = policy(step, random);
    if (step.type === 'hvpt') {
      const wrong = step.trial.optionIds.find((id) => id !== step.trial.targetId) as string;
      this.record(builder.buildAnswerEvent(factory.evaluateHvptAnswer(step.trial, isCorrect ? step.trial.targetId : wrong), now, 1500, false));
    } else if (step.type === 'card') {
      const task = step.task;
      if (task.direction === 'speak') this.record(builder.buildAnswerEvent(factory.evaluateSpeakRating(task, isCorrect ? 3 : 1), now, 3000, false));
      else {
        const ids = task.direction === 'read' ? task.readingOptions.map((option) => option.id) : task.optionIds;
        const wrong = ids.find((id) => id !== task.correctOptionId) ?? task.correctOptionId;
        this.record(builder.buildAnswerEvent(factory.evaluateCardAnswer(task, isCorrect ? task.correctOptionId : wrong), now, 2000, false));
      }
    } else if (step.type === 'rule') {
      this.record(builder.buildAnswerEvent(factory.evaluateRuleAnswer(step.exercise, isCorrect ? step.exercise.correctTone : 'M'), now, 2500, false));
    } else if (step.type === 'reader') {
      const text = this.index.textById.get(step.textId);
      this.record(builder.buildReaderFinish(step.textId, text?.tokens.filter((token) => token.isContent).length ?? 0, 60000, now));
    }
  }

  record(event: LearningEvent): void {
    this.events.push(event);
    this.updater.applyEvent(this.state, event);
  }
}

/** Always answers correctly. */
export const answerAlwaysCorrect: AnswerPolicy = () => true;
