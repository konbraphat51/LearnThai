/**
 * Read-only teaching-material types shipped in a content pack (design section 7-1).
 * @packageDocumentation
 */

/** Thai tone code: Mid, Low, Falling, High, Rising. */
export type Tone = 'M' | 'L' | 'F' | 'H' | 'R';

/** All tones in canonical order. */
export const TONES_ALL: readonly Tone[] = ['M', 'L', 'F', 'H', 'R'];

/** Consonant class used by the tone rules (R1). */
export type ConsonantClass = 'mid' | 'high' | 'low';

/** Vowel length. */
export type VowelLength = 'short' | 'long';

/** Phonological final of a syllable (null = open syllable). */
export type FinalSound = 'p' | 't' | 'k' | 'm' | 'n' | 'ŋ' | 'j' | 'w' | null;

/** Thai tone mark characters. */
export type ToneMark = '่' | '้' | '๊' | '๋';

/** Human QA status of a content entry. */
export interface ReviewStatus {
  /** Current QA state. */
  state: 'draft' | 'auto-checked' | 'human-reviewed';
  /** Who reviewed it. */
  reviewer?: string;
  /** Free-form notes. */
  notes?: string;
}

/** Phonological and orthographic analysis of one syllable. */
export interface Syllable {
  /** Written form of this syllable chunk. */
  thai: string;
  /** IPA with tone diacritics. */
  ipa: string;
  /** Tone actually pronounced. */
  tone: Tone;
  /** Effective consonant class after leading-letter rules. */
  initialClass: ConsonantClass;
  /** Initial sound, e.g. 'p', 'pʰ', 'b'. */
  initial: string;
  /** Vowel length. */
  vowelLength: VowelLength;
  /** Final sound, null for open syllables. */
  final: FinalSound;
  /** Live (true) or dead (false) syllable. */
  live: boolean;
  /** Class-bearing initial letter. */
  initialLetter: string;
  /** Leading letter (ห/อ written, or an implicit leader from the previous unwritten syllable). */
  leader: string | null;
  /** Tone mark on the syllable, if any. */
  toneMark: ToneMark | null;
  /** Tone predicted by the rule engine (may differ for exceptions). */
  ruleTone: Tone;
}

/** One meaning of a lexeme. */
export interface Sense {
  /** Japanese gloss. */
  ja: string;
  /** English gloss. */
  en: string;
  /** Usage note. */
  note?: string;
}

/** Core lexical entry; one per headword. */
export interface Lexeme {
  /** Stable id, e.g. 'lex-maa-R'. */
  id: string;
  /** Written form. */
  thai: string;
  /** Per-syllable analysis. */
  syllables: Syllable[];
  /** Meanings. */
  senses: Sense[];
  /** Rank in the chosen frequency list (lower = more frequent). */
  freqRank: number;
  /** Which list the rank came from. */
  freqSource: string;
  /** Default classifier for nouns. */
  classifier?: string;
  /** Register. */
  register: 'spoken' | 'written' | 'neutral';
  /** Rule skill nodes needed to read it (e.g. 'rule:R3:live-mid'). */
  ruleIds: string[];
  /** Letters needed to read it. */
  letterIds: string[];
  /** Spelling-pronunciation mismatch (R6). */
  isException: boolean;
  /** Whether it is taught as vocabulary (false = perception stimulus only). */
  isVocabulary: boolean;
  /** Human QA status. */
  review: ReviewStatus;
}

/** One recording or synthesized clip. */
export interface AudioClip {
  /** Clip id. */
  id: string;
  /** Lexeme, minimal-pair item or text id. */
  targetId: string;
  /** Speaker id. */
  speakerId: string;
  /** Natural or synthesized. */
  source: 'human' | 'tts';
  /** Test speakers are never used in training. */
  split: 'train' | 'test';
  /** Speech rate. */
  rateLabel: 'normal' | 'slow';
  /** Path relative to the pack root; absent means the client must synthesize on device. */
  path?: string;
  /** Recording consent record for human speakers. */
  consentId?: string;
}

/** A speaker (human or TTS voice). */
export interface Speaker {
  /** Speaker id. */
  id: string;
  /** Natural or synthesized voice. */
  source: 'human' | 'tts';
  /** Reserved for assessment or used in training. */
  split: 'train' | 'test';
  /** Voice hint for on-device synthesis (BCP-47 voice name fragment). */
  voiceHint?: string;
  /** Pitch multiplier for on-device synthesis, used to fake talker variability. */
  pitch?: number;
  /** Rate multiplier for on-device synthesis. */
  rate?: number;
}

/** Perceptual dimension of a minimal-pair set. */
export type ContrastDimension = 'tone' | 'initial' | 'length' | 'final';

/** Presentation level for perception training. */
export type PerceptionLevel = 'syllable' | 'disyllable' | 'phrase' | 'sentence';

/** All perception levels in unlock order. */
export const PERCEPTION_LEVELS_ALL: readonly PerceptionLevel[] = ['syllable', 'disyllable', 'phrase', 'sentence'];

/** A set of items that differ only in one contrast. */
export interface MinimalPairSet {
  /** Set id. */
  id: string;
  /** Contrasted dimension. */
  dimension: ContrastDimension;
  /** Contrast label, e.g. 'tone:M-R-H', 'initial:p-pʰ-b', 'length:a-aa'. */
  contrast: string;
  /** Presentation level. */
  level: PerceptionLevel;
  /** Lexeme ids of the items. */
  itemIds: string[];
  /** Index of the syllable that carries the contrast. */
  syllableIndex: number;
  /** Training sets vs. held-out assessment sets. */
  use: 'train' | 'assessment';
}

/** One token of a segmented reading text. */
export interface Token {
  /** Surface form. */
  surface: string;
  /** Linked lexeme, absent for punctuation or names. */
  lexemeId?: string;
  /** Whether the token counts for known-word coverage. */
  isContent: boolean;
  /** Audio start time in seconds. */
  start?: number;
  /** Audio end time in seconds. */
  end?: number;
}

/** A comprehension question for a text. */
export interface ComprehensionQuestion {
  /** Question id. */
  id: string;
  /** Prompt in Japanese. */
  promptJa: string;
  /** Prompt in English. */
  promptEn: string;
  /** Choices (Japanese / English pairs). */
  choices: { ja: string; en: string }[];
  /** Index of the correct choice. */
  answerIndex: number;
}

/** A graded reading text. */
export interface Text {
  /** Text id. */
  id: string;
  /** Recurring characters and setting. */
  seriesId: string;
  /** Order inside the series. */
  episode: number;
  /** Title. */
  title: string;
  /** Segmented tokens with audio timing. */
  tokens: Token[];
  /** Comprehension questions. */
  questions: ComprehensionQuestion[];
  /** Lexemes used, for coverage. */
  lexemeIds: string[];
  /** Human or LLM authored. */
  generatedBy: 'human' | 'llm';
  /** Human-verified word boundaries. */
  segmentationChecked: boolean;
  /** Reserved for assessment or used in training. */
  use: 'train' | 'assessment';
  /** Human QA status. */
  review: ReviewStatus;
}

/** A consonant letter with its class and sounds. */
export interface Letter {
  /** Letter id, e.g. 'letter:ก'. */
  id: string;
  /** The character. */
  char: string;
  /** Consonant class. */
  consonantClass: ConsonantClass;
  /** Initial sound. */
  initial: string;
  /** Final sound or null when it cannot close a syllable. */
  final: FinalSound;
  /** Acrophonic name, e.g. 'ก ไก่'. */
  name: string;
  /** Introduction order (lower first). */
  order: number;
}

/** A tone-rule case that is introduced and tracked as a BKT node. */
export interface RuleCase {
  /** Skill node id, e.g. 'rule:R3:live-mid'. */
  id: string;
  /** Parent rule. */
  rule: 'R3' | 'R4' | 'R5';
  /** Introduction order. */
  order: number;
}

/** A grammar point. */
export interface GrammarPoint {
  /** Grammar id. */
  id: string;
  /** Name in Japanese. */
  nameJa: string;
  /** Name in English. */
  nameEn: string;
  /** Prerequisite grammar ids. */
  prerequisiteIds: string[];
  /** Explanation in Japanese. */
  explanationJa: string;
  /** Explanation in English. */
  explanationEn: string;
}

/** A cloze chunk exercise (card D). */
export interface ChunkItem {
  /** Item id. */
  id: string;
  /** Lexeme this chunk belongs to. */
  lexemeId: string;
  /** Grammar point practiced. */
  grammarId: string;
  /** Sentence with '＿' marking the gap. */
  sentence: string;
  /** Japanese translation. */
  translationJa: string;
  /** English translation. */
  translationEn: string;
  /** Choices for the gap. */
  choices: string[];
  /** Index of the correct choice. */
  answerIndex: number;
}

/** An experiment definition (design section 8-3). */
export interface ExperimentDefinition {
  /** Experiment id. */
  id: string;
  /** Unit of randomization. */
  unit: 'lexeme' | 'contrast' | 'series' | 'learner';
  /** Arm labels. */
  arms: string[];
  /** Whether the experiment is active in this pack. */
  isActive: boolean;
}

/** A complete, versioned content pack. */
export interface ContentPack {
  /** Semantic version of the pack. */
  version: string;
  /** Build timestamp (ISO 8601). */
  builtAt: string;
  /** Lexicon. */
  lexemes: Lexeme[];
  /** Consonant letters. */
  letters: Letter[];
  /** Rule cases. */
  ruleCases: RuleCase[];
  /** Speakers. */
  speakers: Speaker[];
  /** Audio clips. */
  audioClips: AudioClip[];
  /** Minimal-pair sets. */
  minimalPairSets: MinimalPairSet[];
  /** Reading texts. */
  texts: Text[];
  /** Grammar points. */
  grammarPoints: GrammarPoint[];
  /** Chunk exercises. */
  chunkItems: ChunkItem[];
  /** Experiments. */
  experiments: ExperimentDefinition[];
  /** Fixed read-aloud prompts for the production assessment (lexeme ids). */
  productionPromptIds: string[];
}
