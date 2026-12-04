/**
 * Parses the simplified IPA used in the lexicon (e.g. 'mǎa', 'kʰâaw', 'pʰûut') into phonological facts.
 * @packageDocumentation
 */
import type { FinalSound, Tone, VowelLength } from '../Content/ContentTypes.ts';

/** Phonological facts of one IPA syllable. */
export interface IpaSyllable {
  /** Onset consonant(s), e.g. 'kʰ', 'pl'. */
  initial: string;
  /** Vowel nucleus without tone marks, e.g. 'aa', 'ia'. */
  vowel: string;
  /** Vowel length. */
  vowelLength: VowelLength;
  /** Final sound. */
  final: FinalSound;
  /** Tone from the diacritic. */
  tone: Tone;
}

const TONE_BY_DIACRITIC: Record<string, Tone> = {
  '̀': 'L',
  '́': 'H',
  '̂': 'F',
  '̌': 'R',
};

/** Diacritic used to write each tone (mid has none). */
export const DIACRITIC_BY_TONE: Record<Tone, string> = { M: '', L: '̀', H: '́', F: '̂', R: '̌' };

const SYLLABLE_PATTERN = /^(pʰ|tʰ|kʰ|cʰ|p|t|k|c|b|d|ʔ|f|s|h|m|n|ŋ|j|r|l|w)(r|l|w)?(ia|ɯa|ua|aa|ii|ɯɯ|uu|ee|ɛɛ|oo|ɔɔ|ɤɤ|a|i|ɯ|u|e|ɛ|o|ɔ|ɤ)(p|t|k|m|n|ŋ|j|w|ʔ)?$/u;

/** Diphthongs are treated as long nuclei. */
const LONG_SINGLE_VOWELS = new Set(['ia', 'ɯa', 'ua']);

/** Parses one IPA syllable; throws on unsupported shapes. */
export function parseIpaSyllable(ipa: string): IpaSyllable {
  const decomposed = ipa.normalize('NFD').trim();
  let tone: Tone = 'M';
  let bare = '';
  for (const char of decomposed) {
    const marked = TONE_BY_DIACRITIC[char];
    if (marked) tone = marked;
    else bare += char;
  }
  const match = SYLLABLE_PATTERN.exec(bare.normalize('NFC'));
  if (!match) throw new Error(`Unsupported IPA syllable: ${ipa}`);
  const [, onset = '', cluster = '', vowel = '', coda] = match;
  const vowelLength: VowelLength = vowel.length === 2 && (vowel[0] === vowel[1] || LONG_SINGLE_VOWELS.has(vowel)) ? 'long' : 'short';
  const final: FinalSound = !coda || coda === 'ʔ' ? null : (coda as FinalSound);
  return { initial: onset + cluster, vowel, vowelLength, final, tone };
}

/** Rewrites an IPA syllable with another tone diacritic placed on the first vowel letter. */
export function retoneIpaSyllable(ipa: string, tone: Tone): string {
  const bare = [...ipa.normalize('NFD')].filter((char) => !TONE_BY_DIACRITIC[char]).join('');
  const vowelIndex = [...bare].findIndex((char) => 'aiɯueɛoɔɤ'.includes(char));
  if (vowelIndex < 0) return bare.normalize('NFC');
  const chars = [...bare];
  chars.splice(vowelIndex + 1, 0, DIACRITIC_BY_TONE[tone]);
  return chars.join('').normalize('NFC');
}
