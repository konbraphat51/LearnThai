/**
 * Task shapes produced by generators and consumed by UI modules (M1-M4).
 * @packageDocumentation
 */
import type { ContrastDimension, PerceptionLevel, Tone } from '../Content/ContentTypes.ts';
import type { ExperimentCondition } from '../Events/LearningEvent.ts';
import type { CardDirection } from '../LearnerModel/SkillNodeIds.ts';

/** What to play: a pack clip, or on-device synthesis with a speaker's voice settings. */
export interface AudioCue {
  /** Target lexeme or text id. */
  targetId: string;
  /** Text to synthesize when no clip file exists. */
  text: string;
  /** Speaker id. */
  speakerId: string;
  /** Clip id, null for on-device synthesis. */
  clipId: string | null;
  /** Clip path relative to the pack root, null for on-device synthesis. */
  path: string | null;
}

/** One HVPT identification trial (M1). */
export interface HvptTrial {
  /** Task id. */
  taskId: string;
  /** Perception node trained. */
  nodeId: string;
  /** Minimal-pair set. */
  setId: string;
  /** Dimension. */
  dimension: ContrastDimension;
  /** Level. */
  level: PerceptionLevel;
  /** Contrast label for non-tone sets. */
  contrast: string | null;
  /** Correct lexeme. */
  targetId: string;
  /** Option lexemes (shuffled). */
  optionIds: string[];
  /** Category of each option. */
  categoryById: Record<string, string>;
  /** Stimulus. */
  audio: AudioCue;
  /** Experiment conditions. */
  conditions: ExperimentCondition[];
}

/** One option of a reading card. */
export interface ReadingOption {
  /** Option id. */
  id: string;
  /** IPA reading. */
  ipa: string;
}

/** One vocabulary card task (M2). */
export interface CardTask {
  /** Task id. */
  taskId: string;
  /** Card id. */
  cardId: string;
  /** Lexeme id. */
  lexemeId: string;
  /** Direction. */
  direction: CardDirection;
  /** Audio (listen prompt, or reference for speak/read feedback). */
  audio: AudioCue;
  /** Meaning options for listen cards. */
  optionIds: string[];
  /** Reading options for read cards. */
  readingOptions: ReadingOption[];
  /** Correct option id (lexeme id or reading option id). */
  correctOptionId: string;
  /** Chunk item for chunk cards. */
  chunkItemId: string | null;
  /** Whether the phonetic transcription is hidden for this word. */
  isPhoneticHidden: boolean;
  /** BKT nodes evidenced by the answer. */
  skillNodeIds: string[];
  /** Experiment conditions. */
  conditions: ExperimentCondition[];
}

/** One rule exercise (M3): name the tone of a syllable from its spelling. */
export interface RuleExercise {
  /** Task id. */
  taskId: string;
  /** Lexeme id. */
  lexemeId: string;
  /** Syllable asked. */
  syllableIndex: number;
  /** Correct tone. */
  correctTone: Tone;
  /** BKT nodes evidenced. */
  skillNodeIds: string[];
  /** Audio played after answering. */
  audio: AudioCue;
}

/** A step inside a session. */
export type SessionStep = { type: 'hvpt'; trial: HvptTrial } | { type: 'card'; task: CardTask } | { type: 'intro-lexeme'; lexemeId: string; cardDirections: CardDirection[]; audio: AudioCue; conditions: ExperimentCondition[] } | { type: 'intro-letter'; letterId: string } | { type: 'intro-rule'; ruleCaseId: string; exampleLexemeIds: string[] } | { type: 'intro-card'; cardId: string } | { type: 'rule'; exercise: RuleExercise } | { type: 'reader'; textId: string; boundaryMode: 'none' | 'thin' | 'space'; conditions: ExperimentCondition[] } | { type: 'record'; lexemeId: string; audio: AudioCue };

/** Session block kinds (design 5-1). */
export type SessionBlockKind = 'perception' | 'review' | 'new' | 'integration' | 'closing';

/** A block of steps. */
export interface SessionBlock {
  /** Block kind. */
  kind: SessionBlockKind;
  /** Planned minutes. */
  minutes: number;
  /** Steps. */
  steps: SessionStep[];
}

/** A planned session. */
export interface SessionPlan {
  /** Session id. */
  sessionId: string;
  /** Stage at planning time. */
  stage: 0 | 1 | 2;
  /** Budget in minutes. */
  budgetMinutes: number;
  /** Blocks in order (closing is appended at the end via the planner). */
  blocks: SessionBlock[];
}
