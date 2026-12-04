/**
 * Read-only queries over learner state: mastery, unlock conditions (design 5-3), due cards, known words and progress metrics.
 * @packageDocumentation
 */
import type { ModelConfig } from '../Config/ModelConfig.ts';
import { PERCEPTION_LEVELS_ALL, type Lexeme } from '../Content/ContentTypes.ts';
import type { ContentIndex, PerceptionNodeDefinition } from '../Content/ContentIndex.ts';
import { EXPERIMENT_IDS, type ExperimentAssigner } from '../Experiments/ExperimentAssigner.ts';
import { BetaEstimator, type BetaSummary } from './BetaEstimator.ts';
import { DiagnosisEngine, type Diagnosis } from './DiagnosisEngine.ts';
import type { LearnerState } from './LearnerState.ts';
import { buildCardId, buildPerceptionNodeId } from './SkillNodeIds.ts';
import { VocabularyCardScheduler, type VocabularyCardState } from './VocabularyCardScheduler.ts';

/** Learning stage (design 5-1 table). */
export type LearningStage = 0 | 1 | 2;

/** Word-boundary display mode in the reader. */
export type BoundaryMode = 'none' | 'thin' | 'space';

/** Letters regarded as the core mid consonants for unlocking the reader. */
const CORE_MID_LETTER_IDS = ['letter:ก', 'letter:ด', 'letter:ต', 'letter:บ', 'letter:ป', 'letter:อ', 'letter:จ'];

/** Query facade over a learner state snapshot. */
export class LearnerStateView {
  private readonly _beta: BetaEstimator;
  private readonly _cards: VocabularyCardScheduler;
  private readonly _diagnosis: DiagnosisEngine;

  /** Creates a view. */
  constructor(
    readonly state: LearnerState,
    readonly index: ContentIndex,
    readonly config: ModelConfig,
    readonly assigner: ExperimentAssigner,
  ) {
    this._beta = new BetaEstimator(config.perception.dailyDecay);
    this._cards = new VocabularyCardScheduler(config.desiredRetention);
    this._diagnosis = new DiagnosisEngine(config.diagnosis);
  }

  /** Whether the script module is open. */
  checkScriptUnlocked(): boolean {
    return this.state.sessionsCompleted >= this.config.unlock.scriptAfterSessions;
  }

  /** Current learning stage. */
  computeStage(now: Date): LearningStage {
    if (!this.checkScriptUnlocked()) return 0;
    return this.checkReaderUnlocked(now) ? 2 : 1;
  }

  /** Summary of a perception node (prior when never practiced). */
  summarizePerceptionNode(nodeId: string, day: number): BetaSummary {
    const node = this.state.perception[nodeId];
    return this._beta.summarizeState(node ? this._beta.decayState(node.overall, day) : this._beta.createState(day));
  }

  /** Whether a perception node meets the mastery criteria. */
  checkNodeMastered(nodeId: string, day: number): boolean {
    const node = this.state.perception[nodeId];
    return node ? this._beta.checkMastery(this._beta.decayState(node.overall, day), this.config.perception) : false;
  }

  /** Nodes currently open for training: syllable level, plus higher levels once the lower level is mastered. */
  listActivePerceptionNodes(day: number): PerceptionNodeDefinition[] {
    return this.index.perceptionNodes.filter((node) => {
      const levelIndex = PERCEPTION_LEVELS_ALL.indexOf(node.level);
      if (levelIndex === 0) return true;
      const previousLevel = PERCEPTION_LEVELS_ALL[levelIndex - 1];
      return previousLevel !== undefined && this.checkNodeMastered(buildPerceptionNodeId(node.contrast, previousLevel), day);
    });
  }

  /** Number of training talkers allowed for a node (experiment arm 'high' starts with all talkers). */
  computeTalkerCount(node: PerceptionNodeDefinition): number {
    const sizes = this.config.perception.talkerStageSizes;
    const arm = this.assigner.assignArm(EXPERIMENT_IDS.talkerCount, node.contrast);
    const stage = arm === 'high' ? sizes.length - 1 : (this.state.perception[node.nodeId]?.talkerStage ?? 0);
    return Math.min(sizes[stage] ?? Number.POSITIVE_INFINITY, this.index.trainSpeakers.length);
  }

  /** Cards due now, lowest retrievability first. */
  listDueCards(now: Date): VocabularyCardState[] {
    return Object.values(this.state.cards)
      .filter((card) => this._cards.checkDue(card, now))
      .map((card) => ({ card, retrievability: this._cards.computeRetrievability(card, now) }))
      .sort((a, b) => a.retrievability - b.retrievability)
      .map((entry) => entry.card);
  }

  /** Retrievability of a card now. */
  computeRetrievability(cardId: string, now: Date): number {
    const card = this.state.cards[cardId];
    return card ? this._cards.computeRetrievability(card, now) : 0;
  }

  /** Lexemes known well enough for reader coverage (listen or read stability >= threshold). */
  listKnownLexemeIds(): Set<string> {
    const threshold = this.config.unlock.knownWordStabilityDays;
    const known = new Set<string>();
    for (const card of Object.values(this.state.cards)) if ((card.direction === 'listen' || card.direction === 'read') && card.fsrs.stability >= threshold) known.add(card.lexemeId);
    return known;
  }

  /** Whether the graded reader is open. */
  checkReaderUnlocked(_now: Date): boolean {
    const lettersReady = CORE_MID_LETTER_IDS.every((id) => id in this.state.introducedLetters);
    const longVowelsReady = 'rule:R3:live-mid' in this.state.introducedRules;
    return lettersReady && longVowelsReady && this.listKnownLexemeIds().size >= this.config.unlock.readerKnownWords;
  }

  /** BKT knowledge probability of a node. */
  readBkt(nodeId: string): number {
    return this.state.bkt[nodeId]?.pKnown ?? this.config.bkt.pInit;
  }

  /** Whether every letter and rule a lexeme needs has been introduced (or is about to be, via `assumedIds`). */
  checkLexemeReadable(lexeme: Lexeme, assumedIds: ReadonlySet<string> = new Set()): boolean {
    return lexeme.letterIds.every((id) => id in this.state.introducedLetters || assumedIds.has(id)) && lexeme.ruleIds.every((id) => id in this.state.introducedRules || assumedIds.has(id));
  }

  /** Whether to hide the phonetic transcription of a word (per-word fade, or uniform fade in the control arm). */
  checkPhoneticHidden(lexeme: Lexeme, day: number): boolean {
    if (!this.checkScriptUnlocked()) return false;
    const arm = this.assigner.assignArm(EXPERIMENT_IDS.phoneticFade, lexeme.id);
    if (arm === 'uniform') return this.state.firstDay !== null && day - this.state.firstDay >= 28;
    const rulesReady = lexeme.ruleIds.length > 0 && lexeme.ruleIds.every((id) => this.readBkt(id) >= this.config.unlock.phoneticHideBkt);
    const readCard = this.state.cards[buildCardId(lexeme.id, 'read')];
    return rulesReady && (readCard?.fsrs.stability ?? 0) >= this.config.unlock.phoneticHideStabilityDays;
  }

  /** Default boundary mode for a text series. */
  computeBoundaryMode(seriesId: string): BoundaryMode {
    if (this.assigner.assignArm(EXPERIMENT_IDS.boundaryFade, seriesId) === 'always') return 'thin';
    const { wordsRead, lookups } = this.state.reader;
    const tapRate = wordsRead > 0 ? lookups / wordsRead : 1;
    return wordsRead >= this.config.unlock.boundaryOffWordsRead && tapRate < this.config.unlock.boundaryOffTapRate ? 'none' : 'thin';
  }

  /** Whether a lexeme gets a production (speak) card. */
  checkProductionEnabled(lexemeId: string): boolean {
    return this.assigner.assignArm(EXPERIMENT_IDS.production, lexemeId) !== 'perception-only';
  }

  /** Confirmed diagnoses for introduced lexemes. */
  listConfirmedDiagnoses(): Diagnosis[] {
    const diagnoses: Diagnosis[] = [];
    for (const lexemeId of Object.keys(this.state.introducedLexemes)) {
      const pattern = this._diagnosis.classifyPattern({
        listen: this.state.cards[buildCardId(lexemeId, 'listen')],
        read: this.state.cards[buildCardId(lexemeId, 'read')],
        speak: this.state.cards[buildCardId(lexemeId, 'speak')],
      });
      const diagnosis = this._diagnosis.confirmDiagnosis(this.state.diagnosisObservations, lexemeId, pattern);
      if (diagnosis) diagnoses.push(diagnosis);
    }
    return diagnoses;
  }

  /** Whether an assessment is due (baseline after the first session, then every interval). */
  checkAssessmentDue(day: number): boolean {
    if (this.state.lastAssessmentDay === null) return this.state.sessionsCompleted >= 1;
    return day - this.state.lastAssessmentDay >= this.config.assessment.intervalDays;
  }

  /** Mastery-oriented progress metrics shown instead of streaks (design principle 7). */
  computeProgress(day: number): { masteredContrasts: number; activeContrasts: number; knownWords: number; introducedWords: number; masteredRules: number; textsRead: number; wordsRead: number } {
    const active = this.listActivePerceptionNodes(day);
    return {
      masteredContrasts: active.filter((node) => this.checkNodeMastered(node.nodeId, day)).length,
      activeContrasts: active.length,
      knownWords: this.listKnownLexemeIds().size,
      introducedWords: Object.keys(this.state.introducedLexemes).length,
      masteredRules: Object.keys(this.state.introducedRules).filter((id) => this.readBkt(id) >= this.config.bkt.masteryThreshold).length,
      textsRead: this.state.reader.readTextIds.length,
      wordsRead: this.state.reader.wordsRead,
    };
  }
}
