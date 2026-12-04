/**
 * Deterministic tone derivation from spelling facts (rules R1-R5), with a step-by-step explanation.
 * @packageDocumentation
 */
import type { ConsonantClass, FinalSound, Tone, ToneMark, VowelLength } from '../Content/ContentTypes.ts';
import { findLetter, UNPAIRED_LOW_LETTERS } from './ThaiAlphabet.ts';

/** Facts a reader extracts from the spelling of one syllable. */
export interface ToneDerivationInput {
  /** Class-bearing initial letter. */
  initialLetter: string;
  /** Leading letter: written ห/อ or an implicit leader consonant. */
  leader: string | null;
  /** Tone mark, if any. */
  toneMark: ToneMark | null;
  /** Vowel length. */
  vowelLength: VowelLength;
  /** Final sound. */
  final: FinalSound;
}

/** One explanation step; the client renders it with a localized template keyed by `key`. */
export interface ToneDerivationStep {
  /** Rule applied. */
  ruleId: 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
  /** Localization key of the step template. */
  key: string;
  /** Template parameters. */
  params: Record<string, string>;
}

/** Result of a tone derivation. */
export interface ToneDerivation {
  /** Predicted tone. */
  tone: Tone;
  /** Class after leader rules. */
  effectiveClass: ConsonantClass;
  /** Live or dead syllable. */
  live: boolean;
  /** R3/R4 rule-case skill node id. */
  ruleCaseId: string;
  /** R5 rule-case skill node id, if a leader applied. */
  leaderCaseId: string | null;
  /** Ordered explanation. */
  steps: ToneDerivationStep[];
  /** False when the spelling is not covered by the rules (e.g. mai tri on a low consonant). */
  isValid: boolean;
}

const MARK_NAMES: Record<ToneMark, 'ek' | 'tho' | 'tri' | 'chattawa'> = {
  '่': 'ek',
  '้': 'tho',
  '๊': 'tri',
  '๋': 'chattawa',
};

/** Live/dead judgment (R2): sonorant finals and long open syllables are live. */
export function judgeLiveness(vowelLength: VowelLength, final: FinalSound): boolean {
  if (final === null) return vowelLength === 'long';
  return !['p', 't', 'k'].includes(final);
}

/** Pure rule engine that derives tones and explains each step. */
export class ToneRuleEngine {
  /** Derives the tone of one syllable from its spelling facts. */
  deriveTone(input: ToneDerivationInput): ToneDerivation {
    const steps: ToneDerivationStep[] = [];
    const letter = findLetter(input.initialLetter);
    if (!letter) throw new Error(`Not a consonant letter: ${input.initialLetter}`);

    // R1: base class of the initial letter
    let effectiveClass = letter.consonantClass;
    steps.push({ ruleId: 'R1', key: 'rule.step.class', params: { letter: letter.char, cls: effectiveClass } });

    // R5: leading letters override the class
    const leaderCaseId = this._resolveLeaderCase(input.leader, input.initialLetter);
    if (leaderCaseId && input.leader) {
      const leaderLetter = findLetter(input.leader);
      effectiveClass = leaderCaseId === 'rule:R5:leader-o' ? 'mid' : (leaderLetter?.consonantClass ?? effectiveClass);
      steps.push({ ruleId: 'R5', key: 'rule.step.leader', params: { leader: input.leader, letter: input.initialLetter, cls: effectiveClass } });
    }

    // R2: live or dead
    const live = judgeLiveness(input.vowelLength, input.final);
    steps.push({ ruleId: 'R2', key: live ? 'rule.step.live' : 'rule.step.dead', params: { length: input.vowelLength, final: input.final ?? '-' } });

    // R3/R4: final tone
    const { tone, ruleCaseId, isValid } = input.toneMark ? this._applyToneMark(input.toneMark, effectiveClass) : this._applyUnmarked(effectiveClass, live, input.vowelLength);
    steps.push({
      ruleId: input.toneMark ? 'R4' : 'R3',
      key: input.toneMark ? 'rule.step.marked' : 'rule.step.unmarked',
      params: { mark: input.toneMark ? MARK_NAMES[input.toneMark] : '-', cls: effectiveClass, tone },
    });

    return { tone, effectiveClass, live, ruleCaseId, leaderCaseId, steps, isValid };
  }

  private _resolveLeaderCase(leader: string | null, initialLetter: string): string | null {
    if (!leader) return null;
    if (leader === 'ห' && UNPAIRED_LOW_LETTERS.has(initialLetter)) return 'rule:R5:leader-h';
    if (leader === 'อ' && initialLetter === 'ย') return 'rule:R5:leader-o';
    const leaderLetter = findLetter(leader);
    if (leaderLetter && leaderLetter.consonantClass !== 'low' && UNPAIRED_LOW_LETTERS.has(initialLetter)) return 'rule:R5:leader-implicit';
    return null;
  }

  private _applyToneMark(mark: ToneMark, cls: ConsonantClass): { tone: Tone; ruleCaseId: string; isValid: boolean } {
    const name = MARK_NAMES[mark];
    const isLow = cls === 'low';
    switch (name) {
      case 'ek':
        return { tone: isLow ? 'F' : 'L', ruleCaseId: isLow ? 'rule:R4:ek-low' : 'rule:R4:ek-midhigh', isValid: true };
      case 'tho':
        return { tone: isLow ? 'H' : 'F', ruleCaseId: isLow ? 'rule:R4:tho-low' : 'rule:R4:tho-midhigh', isValid: true };
      case 'tri':
        return { tone: 'H', ruleCaseId: 'rule:R4:tri-mid', isValid: cls === 'mid' };
      case 'chattawa':
        return { tone: 'R', ruleCaseId: 'rule:R4:chattawa-mid', isValid: cls === 'mid' };
    }
  }

  private _applyUnmarked(cls: ConsonantClass, live: boolean, length: VowelLength): { tone: Tone; ruleCaseId: string; isValid: boolean } {
    if (live) {
      const tone: Tone = cls === 'high' ? 'R' : 'M';
      return { tone, ruleCaseId: `rule:R3:live-${cls}`, isValid: true };
    }
    if (cls !== 'low') return { tone: 'L', ruleCaseId: 'rule:R3:dead-midhigh', isValid: true };
    return length === 'short' ? { tone: 'H', ruleCaseId: 'rule:R3:dead-low-short', isValid: true } : { tone: 'F', ruleCaseId: 'rule:R3:dead-low-long', isValid: true };
  }
}
