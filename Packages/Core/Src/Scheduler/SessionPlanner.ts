/**
 * Plans a session (design 5-1): splits the time budget into five blocks by stage, adapts it to mastery and backlog, and fills each block.
 * @packageDocumentation
 */
import type { LearnerStateView, LearningStage } from '../LearnerModel/LearnerStateView.ts';
import { buildCardId } from '../LearnerModel/SkillNodeIds.ts';
import { EXPERIMENT_IDS } from '../Experiments/ExperimentAssigner.ts';
import type { SeededRandom } from '../Math/SeededRandom.ts';
import { AudioCueResolver } from '../Modules/AudioCueResolver.ts';
import { HvptTrialGenerator } from '../Modules/HvptTrialGenerator.ts';
import { NewItemSelector } from '../Modules/NewItemSelector.ts';
import { ReaderTextSelector } from '../Modules/ReaderTextSelector.ts';
import { RuleExerciseGenerator } from '../Modules/RuleExerciseGenerator.ts';
import type { SessionBlock, SessionBlockKind, SessionPlan, SessionStep } from '../Modules/TaskTypes.ts';
import { VocabularyTaskGenerator } from '../Modules/VocabularyTaskGenerator.ts';
import { spreadByKey } from './Interleaver.ts';

/** Minutes per block for a 20-minute session, by stage (provisional table). */
const BASE_MINUTES: Record<LearningStage, Record<SessionBlockKind, number>> = {
  0: { perception: 9, review: 4, new: 5, integration: 1, closing: 1 },
  1: { perception: 5, review: 6, new: 6, integration: 2, closing: 1 },
  2: { perception: 3, review: 7, new: 4, integration: 5, closing: 1 },
};

const LETTERS_PER_SESSION = 3;
const CLOSING_ITEMS = 2;

/** Builds session plans. */
export class SessionPlanner {
  private readonly _hvpt: HvptTrialGenerator;
  private readonly _cards: VocabularyTaskGenerator;
  private readonly _rules: RuleExerciseGenerator;
  private readonly _newItems: NewItemSelector;
  private readonly _reader: ReaderTextSelector;
  private readonly _audio: AudioCueResolver;

  /** Creates a planner over a learner view. */
  constructor(private readonly _view: LearnerStateView) {
    this._hvpt = new HvptTrialGenerator(_view);
    this._cards = new VocabularyTaskGenerator(_view);
    this._rules = new RuleExerciseGenerator(_view);
    this._newItems = new NewItemSelector(_view);
    this._reader = new ReaderTextSelector(_view);
    this._audio = new AudioCueResolver(_view.index);
  }

  /** Allocates minutes to blocks: less perception as contrasts are mastered, no new items when the review backlog is too large. */
  allocateMinutes(stage: LearningStage, budgetMinutes: number, now: Date, day: number): Record<SessionBlockKind, number> {
    const scale = budgetMinutes / 20;
    const minutes = Object.fromEntries(Object.entries(BASE_MINUTES[stage]).map(([kind, value]) => [kind, value * scale])) as Record<SessionBlockKind, number>;
    const active = this._view.listActivePerceptionNodes(day);
    const masteredShare = active.length > 0 ? active.filter((node) => this._view.checkNodeMastered(node.nodeId, day)).length / active.length : 0;
    const freed = minutes.perception * 0.6 * masteredShare;
    minutes.perception -= freed;
    minutes.review += freed / 2;
    minutes.new += freed / 2;
    const { secondsPerReview, backlogStopRatio } = this._view.config.scheduling;
    const due = this._view.listDueCards(now).length;
    const capacity = (minutes.review * 60) / secondsPerReview;
    if (due > capacity * backlogStopRatio) {
      minutes.review += minutes.new;
      minutes.new = 0;
    } else if (due > capacity) {
      const shift = Math.min(minutes.new, ((due - capacity) * secondsPerReview) / 60);
      minutes.review += shift;
      minutes.new -= shift;
    } else {
      const spare = minutes.review - (due * secondsPerReview) / 60;
      minutes.review -= spare;
      minutes.new += spare;
    }
    return minutes;
  }

  /** Plans a session (without the closing block, which is built at the end from the updated state). */
  planSession(now: Date, day: number, budgetMinutes: number, sessionId: string, random: SeededRandom): SessionPlan {
    const stage = this._view.computeStage(now);
    const minutes = this.allocateMinutes(stage, budgetMinutes, now, day);
    const diagnoses = this._view.listConfirmedDiagnoses();
    const focusNodes = this._collectFocusNodes(
      diagnoses.filter((diagnosis) => diagnosis.pattern === 'perception').map((diagnosis) => diagnosis.lexemeId),
      day,
    );
    const focusRules = new Set(diagnoses.filter((diagnosis) => diagnosis.pattern === 'script').flatMap((diagnosis) => this._view.index.getLexeme(diagnosis.lexemeId).ruleIds));
    const productionFocus = new Set(diagnoses.filter((diagnosis) => diagnosis.pattern === 'production').map((diagnosis) => diagnosis.lexemeId));
    const reintroduce = diagnoses.filter((diagnosis) => diagnosis.pattern === 'unlearned').map((diagnosis) => diagnosis.lexemeId);

    const blocks: SessionBlock[] = [
      { kind: 'perception', minutes: minutes.perception, steps: this._buildPerceptionSteps(minutes.perception, day, random, focusNodes) },
      { kind: 'review', minutes: minutes.review, steps: this._buildReviewSteps(minutes.review, now, day, random, productionFocus) },
      { kind: 'new', minutes: minutes.new, steps: this._buildNewSteps(minutes.new, stage, day, random, reintroduce) },
      { kind: 'integration', minutes: minutes.integration, steps: this._buildIntegrationSteps(minutes.integration, stage, day, random, focusRules, focusNodes) },
    ];
    return { sessionId, stage, budgetMinutes, blocks: blocks.filter((block) => block.steps.length > 0) };
  }

  /** Closing check: one or two items from the weakest node (perception or rule). */
  buildClosingSteps(day: number, random: SeededRandom): SessionStep[] {
    const practiced = this._view.listActivePerceptionNodes(day).filter((node) => (this._view.state.perception[node.nodeId]?.overall.trials ?? 0) > 0);
    const weakestNode = practiced.map((node) => ({ node, mean: this._view.summarizePerceptionNode(node.nodeId, day).mean })).sort((a, b) => a.mean - b.mean)[0];
    const weakestRule = Object.keys(this._view.state.introducedRules)
      .filter((id) => (this._view.state.bkt[id]?.attempts ?? 0) > 0)
      .map((id) => ({ id, pKnown: this._view.readBkt(id) }))
      .sort((a, b) => a.pKnown - b.pKnown)[0];
    if (weakestRule && (!weakestNode || weakestRule.pKnown < weakestNode.mean)) {
      const exercises = this._rules.buildExercises(CLOSING_ITEMS, random, new Set(), new Set([weakestRule.id])).filter((exercise) => exercise.skillNodeIds.includes(weakestRule.id));
      if (exercises.length > 0) return exercises.map((exercise) => ({ type: 'rule', exercise: { ...exercise, taskId: `closing-${exercise.taskId}` } }));
    }
    if (!weakestNode) return [];
    let previous = null;
    const steps: SessionStep[] = [];
    for (let index = 0; index < CLOSING_ITEMS; index++) {
      const trial = this._hvpt.buildTrial(weakestNode.node, random, previous, `closing-hvpt-${index}`);
      steps.push({ type: 'hvpt', trial });
      previous = trial;
    }
    return steps;
  }

  private _collectFocusNodes(lexemeIds: string[], day: number): Set<string> {
    const focus = new Set<string>();
    const active = this._view.listActivePerceptionNodes(day);
    for (const lexemeId of lexemeIds) {
      const syllables = this._view.index.getLexeme(lexemeId).syllables;
      for (const node of active) {
        const matchesTone = node.dimension === 'tone' && syllables.some((syllable) => node.contrast.includes(syllable.tone));
        const matchesInitial = node.dimension === 'initial' && syllables.some((syllable) => node.contrast.split(/[:-]/).includes(syllable.initial));
        if (matchesTone || matchesInitial) focus.add(node.nodeId);
      }
    }
    return focus;
  }

  private _buildPerceptionSteps(minutes: number, day: number, random: SeededRandom, focusNodes: ReadonlySet<string>): SessionStep[] {
    if (minutes <= 0) return [];
    const { secondsPerHvptTrial, hvptBlockMin, hvptBlockMax } = this._view.config.scheduling;
    const count = Math.round(Math.min(hvptBlockMax, Math.max(hvptBlockMin, (minutes * 60) / secondsPerHvptTrial)));
    return this._hvpt.buildBlock(count, day, random, focusNodes).map((trial) => ({ type: 'hvpt', trial }));
  }

  private _buildReviewSteps(minutes: number, now: Date, day: number, random: SeededRandom, productionFocus: ReadonlySet<string>): SessionStep[] {
    const count = Math.floor((minutes * 60) / this._view.config.scheduling.secondsPerReview);
    if (count <= 0) return [];
    const due = this._view.listDueCards(now);
    const prioritized = [...due.filter((card) => card.direction === 'speak' && productionFocus.has(card.lexemeId)), ...due.filter((card) => !(card.direction === 'speak' && productionFocus.has(card.lexemeId)))];
    const selected = spreadByKey(prioritized.slice(0, count), (card) => card.lexemeId);
    return selected.map((card, index) => ({ type: 'card', task: this._cards.buildTask(card, random, day, `review-${index}`) }));
  }

  /** Up to three example words for a rule: readable with this session's new letters if possible, otherwise the most frequent. */
  private _selectRuleExamples(ruleCaseId: string, newLetterIds: string[]): string[] {
    const matches = (derivation: { ruleCaseId: string; leaderCaseId: string | null }): boolean => derivation.ruleCaseId === ruleCaseId || derivation.leaderCaseId === ruleCaseId;
    const readable = [
      ...new Set(
        this._rules
          .listCandidates(new Set(), new Set([...newLetterIds, ruleCaseId]))
          .filter((candidate) => matches(candidate.derivation))
          .map((candidate) => candidate.lexeme.id),
      ),
    ];
    if (readable.length > 0) return readable.slice(0, 3);
    return this._view.index.pack.lexemes
      .filter((lexeme) => lexeme.ruleIds.includes(ruleCaseId))
      .sort((a, b) => a.freqRank - b.freqRank)
      .slice(0, 3)
      .map((lexeme) => lexeme.id);
  }

  private _buildNewSteps(minutes: number, stage: LearningStage, day: number, random: SeededRandom, reintroduce: string[]): SessionStep[] {
    const steps: SessionStep[] = [];
    let seconds = minutes * 60;
    const { secondsPerNewWord, secondsPerNewScriptItem } = this._view.config.scheduling;
    for (const lexemeId of reintroduce.slice(0, 2)) {
      steps.push({ type: 'intro-lexeme', lexemeId, cardDirections: [], audio: this._audio.resolveCue(lexemeId, 'train', Number.POSITIVE_INFINITY, random), conditions: [] });
      seconds -= secondsPerNewWord / 2;
    }
    if (seconds <= 0) return steps;
    if (stage >= 1) {
      const letterCount = Math.min(LETTERS_PER_SESSION, Math.floor(seconds / 2 / secondsPerNewScriptItem));
      const newLetterIds = this._newItems.selectLetters(letterCount);
      for (const letterId of newLetterIds) {
        steps.push({ type: 'intro-letter', letterId });
        seconds -= secondsPerNewScriptItem;
      }
      const ruleCaseId = seconds >= secondsPerNewScriptItem ? this._newItems.selectRuleCase() : null;
      if (ruleCaseId) {
        steps.push({ type: 'intro-rule', ruleCaseId, exampleLexemeIds: this._selectRuleExamples(ruleCaseId, newLetterIds) });
        seconds -= secondsPerNewScriptItem;
      }
      for (const cardId of this._newItems.listPendingReadCards()) steps.push({ type: 'intro-card', cardId });
    }
    const wordCount = Math.floor(Math.max(0, seconds) / secondsPerNewWord);
    const lexemes = wordCount > 0 ? this._newItems.selectLexemes(wordCount, day, stage) : [];
    const followUps: SessionStep[] = [];
    lexemes.forEach((lexeme, index) => {
      const cardDirections = this._newItems.listCardDirections(lexeme);
      steps.push({ type: 'intro-lexeme', lexemeId: lexeme.id, cardDirections, audio: this._audio.resolveCue(lexeme.id, 'train', Number.POSITIVE_INFINITY, random), conditions: this._view.assigner.buildConditions(EXPERIMENT_IDS.production, lexeme.id) });
      followUps.push({ type: 'card', task: this._cards.buildTask({ cardId: buildCardId(lexeme.id, 'listen'), lexemeId: lexeme.id, direction: 'listen' }, random, day, `new-${index}`) });
    });
    return [...steps, ...followUps];
  }

  private _buildIntegrationSteps(minutes: number, stage: LearningStage, day: number, random: SeededRandom, focusRules: ReadonlySet<string>, focusNodes: ReadonlySet<string>): SessionStep[] {
    if (minutes <= 0) return [];
    if (stage === 2) {
      const selection = this._reader.selectText('train');
      if (selection) {
        const seriesId = selection.text.seriesId;
        return [{ type: 'reader', textId: selection.text.id, boundaryMode: this._view.computeBoundaryMode(seriesId), conditions: this._view.assigner.buildConditions(EXPERIMENT_IDS.boundaryFade, seriesId) }];
      }
    }
    if (stage >= 1) {
      const count = Math.max(1, Math.floor((minutes * 60) / this._view.config.scheduling.secondsPerRuleExercise));
      const exercises = this._rules.buildExercises(count, random, new Set(), focusRules);
      if (exercises.length > 0) return exercises.map((exercise) => ({ type: 'rule', exercise }));
    }
    const count = Math.max(1, Math.round((minutes * 60) / this._view.config.scheduling.secondsPerHvptTrial));
    return this._hvpt.buildBlock(count, day, random, focusNodes).map((trial, index) => ({ type: 'hvpt', trial: { ...trial, taskId: `integration-${index}` } }));
  }
}
