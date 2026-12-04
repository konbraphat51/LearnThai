/**
 * Generates tone-rule exercises (M3) from real words readable with the letters and rules introduced so far.
 * @packageDocumentation
 */
import type { Lexeme, Syllable } from '../Content/ContentTypes.ts';
import type { LearnerStateView } from '../LearnerModel/LearnerStateView.ts';
import type { SeededRandom } from '../Math/SeededRandom.ts';
import { ToneRuleEngine, type ToneDerivation } from '../Script/ToneRuleEngine.ts';
import { AudioCueResolver } from './AudioCueResolver.ts';
import type { RuleExercise } from './TaskTypes.ts';

/** Re-derives the stored syllable's tone with the rule engine (for explanations). */
export function deriveStoredSyllable(syllable: Syllable, engine: ToneRuleEngine = new ToneRuleEngine()): ToneDerivation {
  return engine.deriveTone({ initialLetter: syllable.initialLetter, leader: syllable.leader, toneMark: syllable.toneMark, vowelLength: syllable.vowelLength, final: syllable.final });
}

/** Generates rule exercises. */
export class RuleExerciseGenerator {
  private readonly _engine = new ToneRuleEngine();
  private readonly _audio: AudioCueResolver;

  /** Creates a generator. */
  constructor(private readonly _view: LearnerStateView) {
    this._audio = new AudioCueResolver(_view.index);
  }

  /** Readable, rule-regular candidate syllables. */
  listCandidates(excludeLexemeIds: ReadonlySet<string> = new Set(), assumedIntroducedIds: ReadonlySet<string> = new Set()): { lexeme: Lexeme; syllableIndex: number; derivation: ToneDerivation }[] {
    const candidates: { lexeme: Lexeme; syllableIndex: number; derivation: ToneDerivation }[] = [];
    for (const lexeme of this._view.index.pack.lexemes) {
      if (excludeLexemeIds.has(lexeme.id) || !this._view.checkLexemeReadable(lexeme, assumedIntroducedIds)) continue;
      lexeme.syllables.forEach((syllable, syllableIndex) => {
        if (syllable.tone !== syllable.ruleTone) return;
        candidates.push({ lexeme, syllableIndex, derivation: deriveStoredSyllable(syllable, this._engine) });
      });
    }
    return candidates;
  }

  /** Builds up to `count` exercises, weighted toward weak rule cases and `focusRuleIds` (diagnosis follow-up). */
  buildExercises(count: number, random: SeededRandom, excludeLexemeIds: ReadonlySet<string> = new Set(), focusRuleIds: ReadonlySet<string> = new Set()): RuleExercise[] {
    let candidates = this.listCandidates(excludeLexemeIds);
    const exercises: RuleExercise[] = [];
    let previousRule: string | null = null;
    for (let index = 0; index < count && candidates.length > 0; index++) {
      const varied = candidates.filter((candidate) => candidate.derivation.ruleCaseId !== previousRule);
      const pick = random.pickWeighted(varied.length > 0 ? varied : candidates, (candidate) => 1.1 - this._view.readBkt(candidate.derivation.ruleCaseId) + (focusRuleIds.has(candidate.derivation.ruleCaseId) ? 1 : 0));
      candidates = candidates.filter((candidate) => candidate.lexeme.id !== pick.lexeme.id);
      previousRule = pick.derivation.ruleCaseId;
      exercises.push(this.buildExercise(pick.lexeme, pick.syllableIndex, random, `rule-${index}`));
    }
    return exercises;
  }

  /** Builds one exercise. */
  buildExercise(lexeme: Lexeme, syllableIndex: number, random: SeededRandom, taskId: string): RuleExercise {
    const syllable = lexeme.syllables[syllableIndex] as Syllable;
    const derivation = deriveStoredSyllable(syllable, this._engine);
    const skillNodeIds = [derivation.ruleCaseId, ...(derivation.leaderCaseId ? [derivation.leaderCaseId] : []), `letter:${syllable.initialLetter}`];
    return { taskId, lexemeId: lexeme.id, syllableIndex, correctTone: syllable.tone, skillNodeIds, audio: this._audio.resolveCue(lexeme.id, 'train', Number.POSITIVE_INFINITY, random) };
  }
}
