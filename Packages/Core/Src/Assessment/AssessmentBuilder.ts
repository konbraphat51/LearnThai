/**
 * Builds the biweekly built-in assessment (design 8-1) from held-out speakers, held-out items and unread texts.
 * @packageDocumentation
 */
import type { MinimalPairSet } from '../Content/ContentTypes.ts';
import type { LearnerStateView } from '../LearnerModel/LearnerStateView.ts';
import { buildCardId } from '../LearnerModel/SkillNodeIds.ts';
import type { SeededRandom } from '../Math/SeededRandom.ts';
import { AudioCueResolver } from '../Modules/AudioCueResolver.ts';
import { RuleExerciseGenerator } from '../Modules/RuleExerciseGenerator.ts';
import { ReaderTextSelector } from '../Modules/ReaderTextSelector.ts';
import type { HvptTrial, SessionStep } from '../Modules/TaskTypes.ts';
import { VocabularyTaskGenerator } from '../Modules/VocabularyTaskGenerator.ts';

/** Assessment section ids. */
export type AssessmentSectionId = 'tone' | 'segmental' | 'recall' | 'rule-reading' | 'reading' | 'production';

/** One section. */
export interface AssessmentSection {
  /** Section id. */
  id: AssessmentSectionId;
  /** Steps. */
  steps: SessionStep[];
}

/** Item counts per section (design 8-1). */
const COUNTS = { toneSyllable: 20, toneDisyllable: 20, segmental: 30, recall: 30, ruleReading: 20 };

/** Builds assessments. */
export class AssessmentBuilder {
  private readonly _audio: AudioCueResolver;

  /** Creates a builder. */
  constructor(private readonly _view: LearnerStateView) {
    this._audio = new AudioCueResolver(_view.index);
  }

  /** Builds all sections that have material; empty sections are omitted. */
  buildAssessment(now: Date, day: number, random: SeededRandom): AssessmentSection[] {
    const sets = this._view.index.listSets('assessment');
    const toneSets = sets.filter((set) => set.dimension === 'tone');
    const sections: AssessmentSection[] = [
      {
        id: 'tone',
        steps: [
          ...this._buildTrials(
            toneSets.filter((set) => set.level === 'syllable'),
            COUNTS.toneSyllable,
            random,
            'tone-s',
          ),
          ...this._buildTrials(
            toneSets.filter((set) => set.level === 'disyllable'),
            COUNTS.toneDisyllable,
            random,
            'tone-d',
          ),
        ],
      },
      {
        id: 'segmental',
        steps: this._buildTrials(
          sets.filter((set) => set.dimension !== 'tone'),
          COUNTS.segmental,
          random,
          'seg',
        ),
      },
      { id: 'recall', steps: this._buildRecallSteps(now, day, random) },
      { id: 'rule-reading', steps: this._buildRuleReadingSteps(random) },
      { id: 'reading', steps: this._buildReadingSteps() },
      { id: 'production', steps: this._view.index.pack.productionPromptIds.map((lexemeId) => ({ type: 'record', lexemeId, audio: this._audio.resolveCue(lexemeId, 'test', Number.POSITIVE_INFINITY, random) })) },
    ];
    return sections.filter((section) => section.steps.length > 0);
  }

  private _buildTrials(sets: MinimalPairSet[], count: number, random: SeededRandom, prefix: string): SessionStep[] {
    if (sets.length === 0 || this._view.index.testSpeakers.length === 0) return [];
    const steps: SessionStep[] = [];
    let previous: HvptTrial | null = null;
    for (let index = 0; index < count; index++) {
      const set = random.pickOne(sets);
      const categoryById: Record<string, string> = {};
      for (const id of set.itemIds) categoryById[id] = this._view.index.getCategory(id, set.dimension, set.syllableIndex);
      const candidates = set.itemIds.filter((id) => id !== previous?.targetId);
      const targetId = random.pickOne(candidates.length > 0 ? candidates : set.itemIds);
      const trial: HvptTrial = {
        taskId: `${prefix}-${index}`,
        nodeId: `assessment:${set.contrast}:${set.level}`,
        setId: set.id,
        dimension: set.dimension,
        level: set.level,
        contrast: set.dimension === 'tone' ? null : set.contrast,
        targetId,
        optionIds: random.shuffle(set.itemIds),
        categoryById,
        audio: this._audio.resolveCue(targetId, 'test', Number.POSITIVE_INFINITY, random, previous?.audio.speakerId ?? null),
        conditions: [],
      };
      steps.push({ type: 'hvpt', trial });
      previous = trial;
    }
    return steps;
  }

  private _buildRecallSteps(now: Date, day: number, random: SeededRandom): SessionStep[] {
    const { delayedRecallMinAgeDays, delayedRecallQuietDays } = this._view.config.assessment;
    const quietSince = now.getTime() - delayedRecallQuietDays * 86400000;
    const eligible = Object.entries(this._view.state.introducedLexemes)
      .filter(([, introducedDay]) => day - introducedDay >= delayedRecallMinAgeDays)
      .map(([lexemeId]) => lexemeId)
      .filter((lexemeId) => {
        const lastReview = this._view.state.cards[buildCardId(lexemeId, 'listen')]?.fsrs.lastReview;
        return !lastReview || new Date(lastReview).getTime() <= quietSince;
      });
    const split = this._view.index.testSpeakers.length > 0 ? 'test' : 'train';
    const generator = new VocabularyTaskGenerator(this._view);
    return random
      .shuffle(eligible)
      .slice(0, COUNTS.recall)
      .map((lexemeId, index) => ({ type: 'card', task: generator.buildTask({ cardId: buildCardId(lexemeId, 'listen'), lexemeId, direction: 'listen' }, random, day, `recall-${index}`, split) }));
  }

  private _buildRuleReadingSteps(random: SeededRandom): SessionStep[] {
    if (Object.keys(this._view.state.introducedRules).length === 0) return [];
    const exposed = new Set([...Object.keys(this._view.state.exposedLexemes), ...Object.keys(this._view.state.introducedLexemes)]);
    return new RuleExerciseGenerator(this._view).buildExercises(COUNTS.ruleReading, random, exposed).map((exercise) => ({ type: 'rule', exercise }));
  }

  private _buildReadingSteps(): SessionStep[] {
    const selection = new ReaderTextSelector(this._view).selectText('assessment');
    return selection ? [{ type: 'reader', textId: selection.text.id, boundaryMode: 'none', conditions: [] }] : [];
  }
}
