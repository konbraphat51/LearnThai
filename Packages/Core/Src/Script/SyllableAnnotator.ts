/**
 * Combines spelling facts (letters, tone mark, leader) with IPA facts (length, final, tone) into a full Syllable.
 * @packageDocumentation
 */
import type { Syllable, ToneMark } from '../Content/ContentTypes.ts';
import { parseIpaSyllable } from './IpaParser.ts';
import { isConsonantChar, isToneMarkChar, LEADING_VOWEL_CHARS, THANTHAKHAT_CHAR, UNPAIRED_LOW_LETTERS } from './ThaiAlphabet.ts';
import { ToneRuleEngine, type ToneDerivation } from './ToneRuleEngine.ts';

/** Spelling facts extracted from one written syllable chunk. */
export interface SpellingFacts {
  /** Class-bearing initial letter. */
  initialLetter: string;
  /** Written leader (ห/อ), or null. */
  writtenLeader: string | null;
  /** Tone mark, or null. */
  toneMark: ToneMark | null;
  /** Pronounced consonant letters in the chunk (silent letters removed). */
  consonantLetters: string[];
}

/** Seed input for one syllable. */
export interface SyllableSeed {
  /** Written chunk. */
  thai: string;
  /** IPA with tone diacritic. */
  ipa: string;
  /** Implicit leader from a preceding unwritten syllable (e.g. 'ส' for สนุก's นุก). */
  leader?: string;
}

/** Removes letters silenced by thanthakhat together with marks between them. */
function removeSilentLetters(chars: string[]): string[] {
  const result: string[] = [];
  for (const char of chars) {
    if (char !== THANTHAKHAT_CHAR) {
      result.push(char);
      continue;
    }
    // pop marks until the silenced consonant is removed
    while (result.length > 0) {
      const popped = result.pop() as string;
      if (isConsonantChar(popped)) break;
    }
  }
  return result;
}

/** Extracts spelling facts; `ipaInitial` disambiguates ห/อ as leaders vs. real initials. */
export function analyzeSpelling(thai: string, ipaInitial: string): SpellingFacts {
  const chars = removeSilentLetters([...thai.normalize('NFC')]);
  const consonants = chars.filter(isConsonantChar);
  const toneMark = (chars.find(isToneMarkChar) as ToneMark | undefined) ?? null;
  let index = chars.findIndex((char) => !LEADING_VOWEL_CHARS.has(char));
  const first = chars[index];
  if (!first || !isConsonantChar(first)) throw new Error(`No initial consonant in: ${thai}`);
  const second = chars[index + 1];
  let writtenLeader: string | null = null;
  if (first === 'ห' && second && UNPAIRED_LOW_LETTERS.has(second) && !ipaInitial.startsWith('h')) {
    writtenLeader = 'ห';
    index += 1;
  } else if (first === 'อ' && second === 'ย' && ipaInitial === 'j') {
    writtenLeader = 'อ';
    index += 1;
  }
  const consonantLetters = writtenLeader ? consonants.slice(1) : consonants;
  return { initialLetter: chars[index] as string, writtenLeader, toneMark, consonantLetters };
}

/** Annotated syllable plus the derivation used to build it. */
export interface AnnotatedSyllable {
  /** Full syllable record. */
  syllable: Syllable;
  /** Rule derivation (for explanations and rule-node ids). */
  derivation: ToneDerivation;
  /** Letter skill-node ids needed to read it. */
  letterIds: string[];
}

/** Builds Syllable records from seeds using the rule engine. */
export class SyllableAnnotator {
  private readonly _engine = new ToneRuleEngine();

  /** Annotates one syllable seed. */
  annotateSyllable(seed: SyllableSeed): AnnotatedSyllable {
    const ipa = parseIpaSyllable(seed.ipa);
    const spelling = analyzeSpelling(seed.thai, ipa.initial);
    const leader = spelling.writtenLeader ?? seed.leader ?? null;
    const derivation = this._engine.deriveTone({
      initialLetter: spelling.initialLetter,
      leader,
      toneMark: spelling.toneMark,
      vowelLength: ipa.vowelLength,
      final: ipa.final,
    });
    const letters = new Set([...(leader ? [leader] : []), ...spelling.consonantLetters]);
    return {
      syllable: {
        thai: seed.thai,
        ipa: seed.ipa.normalize('NFC'),
        tone: ipa.tone,
        initialClass: derivation.effectiveClass,
        initial: ipa.initial,
        vowelLength: ipa.vowelLength,
        final: ipa.final,
        live: derivation.live,
        initialLetter: spelling.initialLetter,
        leader,
        toneMark: spelling.toneMark,
        ruleTone: derivation.tone,
      },
      derivation,
      letterIds: [...letters].map((char) => `letter:${char}`),
    };
  }
}
