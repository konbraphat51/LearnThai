/**
 * Turns a raw pack (lexeme seeds) into a validated ContentPack using the tone rule engine (pipeline step 2).
 * @packageDocumentation
 */
import { LETTERS_ALL, RULE_CASES_ALL } from '../Script/ThaiAlphabet.ts';
import { SyllableAnnotator, type SyllableSeed } from '../Script/SyllableAnnotator.ts';
import type { ContentPack, Lexeme, Tone } from './ContentTypes.ts';

/** Lexeme as written by hand in Content/Seeds. */
export interface LexemeSeed extends Omit<Lexeme, 'syllables' | 'ruleIds' | 'letterIds' | 'isException' | 'isVocabulary'> {
  /** Per-syllable spelling chunk and IPA. */
  syllables: SyllableSeed[];
  /** Explicitly registered exception (R6). */
  isException?: boolean;
  /** Defaults to true. */
  isVocabulary?: boolean;
}

/** Pack produced by the Python pipeline before rule annotation. */
export interface RawContentPack extends Omit<ContentPack, 'lexemes' | 'letters' | 'ruleCases'> {
  /** Lexeme seeds. */
  lexemes: LexemeSeed[];
  /** Per-syllable tones computed independently by PyThaiNLP, keyed by lexeme id. */
  externalTones?: Record<string, (Tone | null)[]>;
}

/** One validation finding for human review. */
export interface ValidationIssue {
  /** Lexeme concerned. */
  lexemeId: string;
  /** Kind of finding. */
  kind: 'rule-mismatch' | 'external-mismatch' | 'invalid-spelling' | 'parse-error' | 'unknown-reference';
  /** Human-readable detail. */
  detail: string;
}

/** Output of pack annotation. */
export interface AnnotationResult {
  /** Annotated pack. */
  pack: ContentPack;
  /** Findings to review. */
  issues: ValidationIssue[];
}

/** Annotates and validates raw packs. */
export class PackAnnotator {
  private readonly _syllableAnnotator = new SyllableAnnotator();

  /** Annotates every lexeme and cross-checks references. */
  annotatePack(raw: RawContentPack): AnnotationResult {
    const issues: ValidationIssue[] = [];
    const lexemes: Lexeme[] = [];
    for (const seed of raw.lexemes) {
      const lexeme = this._annotateLexeme(seed, raw.externalTones?.[seed.id], issues);
      if (lexeme) lexemes.push(lexeme);
    }
    const { externalTones: _unused, ...rest } = raw;
    const pack: ContentPack = { ...rest, lexemes, letters: [...LETTERS_ALL], ruleCases: [...RULE_CASES_ALL] };
    this._checkReferences(pack, issues);
    return { pack, issues };
  }

  private _annotateLexeme(seed: LexemeSeed, externalTones: (Tone | null)[] | undefined, issues: ValidationIssue[]): Lexeme | null {
    try {
      const annotated = seed.syllables.map((syllableSeed) => this._syllableAnnotator.annotateSyllable(syllableSeed));
      const ruleIds = new Set<string>();
      const letterIds = new Set<string>();
      let hasMismatch = false;
      annotated.forEach((result, index) => {
        const { syllable, derivation } = result;
        result.letterIds.forEach((id) => letterIds.add(id));
        if (!derivation.isValid) issues.push({ lexemeId: seed.id, kind: 'invalid-spelling', detail: `${syllable.thai}: tone mark not allowed on ${derivation.effectiveClass} class` });
        if (syllable.tone !== syllable.ruleTone) {
          hasMismatch = true;
          if (!seed.isException) issues.push({ lexemeId: seed.id, kind: 'rule-mismatch', detail: `${syllable.thai}: IPA tone ${syllable.tone} vs rule ${syllable.ruleTone}` });
        } else {
          ruleIds.add(derivation.ruleCaseId);
          if (derivation.leaderCaseId) ruleIds.add(derivation.leaderCaseId);
        }
        const external = externalTones?.[index];
        if (external && external !== syllable.ruleTone) issues.push({ lexemeId: seed.id, kind: 'external-mismatch', detail: `${syllable.thai}: PyThaiNLP ${external} vs rule ${syllable.ruleTone}` });
      });
      return {
        ...seed,
        syllables: annotated.map((result) => result.syllable),
        ruleIds: [...ruleIds],
        letterIds: [...letterIds],
        isException: seed.isException ?? hasMismatch,
        isVocabulary: seed.isVocabulary ?? true,
      };
    } catch (error) {
      issues.push({ lexemeId: seed.id, kind: 'parse-error', detail: (error as Error).message });
      return null;
    }
  }

  private _checkReferences(pack: ContentPack, issues: ValidationIssue[]): void {
    const lexemeIds = new Set(pack.lexemes.map((lexeme) => lexeme.id));
    const speakerIds = new Set(pack.speakers.map((speaker) => speaker.id));
    const report = (id: string, detail: string): void => {
      issues.push({ lexemeId: id, kind: 'unknown-reference', detail });
    };
    for (const set of pack.minimalPairSets) for (const itemId of set.itemIds) if (!lexemeIds.has(itemId)) report(itemId, `minimal pair set ${set.id}`);
    for (const text of pack.texts) for (const token of text.tokens) if (token.lexemeId && !lexemeIds.has(token.lexemeId)) report(token.lexemeId, `text ${text.id}`);
    for (const clip of pack.audioClips) if (!speakerIds.has(clip.speakerId)) report(clip.targetId, `clip ${clip.id} speaker ${clip.speakerId}`);
    for (const chunk of pack.chunkItems) if (!lexemeIds.has(chunk.lexemeId)) report(chunk.lexemeId, `chunk ${chunk.id}`);
    for (const id of pack.productionPromptIds) if (!lexemeIds.has(id)) report(id, 'production prompt');
  }
}
