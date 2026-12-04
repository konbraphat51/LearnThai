import { describe, expect, it } from 'vitest';
import { parseIpaSyllable, retoneIpaSyllable } from '../../Src/Script/IpaParser.ts';
import { SyllableAnnotator } from '../../Src/Script/SyllableAnnotator.ts';
import { LETTERS_ALL } from '../../Src/Script/ThaiAlphabet.ts';

const annotator = new SyllableAnnotator();

describe('ThaiAlphabet', () => {
  it('lists all 44 consonants with a unique order', () => {
    expect(LETTERS_ALL).toHaveLength(44);
    expect(new Set(LETTERS_ALL.map((letter) => letter.order)).size).toBe(44);
    expect(LETTERS_ALL.every((letter) => letter.order >= 0)).toBe(true);
    expect(LETTERS_ALL[0]?.char).toBe('ก');
  });
});

describe('parseIpaSyllable', () => {
  it.each([
    ['mǎa', { initial: 'm', vowel: 'aa', vowelLength: 'long', final: null, tone: 'R' }],
    ['kʰâaw', { initial: 'kʰ', vowel: 'aa', vowelLength: 'long', final: 'w', tone: 'F' }],
    ['plaa', { initial: 'pl', vowel: 'aa', vowelLength: 'long', final: null, tone: 'M' }],
    ['kʰá', { initial: 'kʰ', vowel: 'a', vowelLength: 'short', final: null, tone: 'H' }],
    ['dǐaw', { initial: 'd', vowel: 'ia', vowelLength: 'long', final: 'w', tone: 'R' }],
    ['tɛ̀ɛ', { initial: 't', vowel: 'ɛɛ', vowelLength: 'long', final: null, tone: 'L' }],
  ])('parses %s', (ipa, expected) => {
    expect(parseIpaSyllable(ipa)).toEqual(expected);
  });

  it('rejects unsupported shapes', () => {
    expect(() => parseIpaSyllable('xyz')).toThrow();
  });

  it('retones a syllable', () => {
    expect(retoneIpaSyllable('mǎa', 'H')).toBe('máa');
    expect(retoneIpaSyllable('kʰâaw', 'M')).toBe('kʰaaw');
    expect(retoneIpaSyllable('tɛɛ', 'L')).toBe('tɛ̀ɛ'.normalize('NFC'));
  });
});

describe('SyllableAnnotator', () => {
  it.each([
    ['มา', 'maa', undefined, 'M', 'rule:R3:live-low', null],
    ['หมา', 'mǎa', undefined, 'R', 'rule:R3:live-high', 'rule:R5:leader-h'],
    ['ม้า', 'máa', undefined, 'H', 'rule:R4:tho-low', null],
    ['ไม่', 'mâj', undefined, 'F', 'rule:R4:ek-low', null],
    ['ไก่', 'kàj', undefined, 'L', 'rule:R4:ek-midhigh', null],
    ['ข้าว', 'kʰâaw', undefined, 'F', 'rule:R4:tho-midhigh', null],
    ['ขา', 'kʰǎa', undefined, 'R', 'rule:R3:live-high', null],
    ['คะ', 'kʰá', undefined, 'H', 'rule:R3:dead-low-short', null],
    ['มาก', 'mâak', undefined, 'F', 'rule:R3:dead-low-long', null],
    ['จะ', 'cà', undefined, 'L', 'rule:R3:dead-midhigh', null],
    ['อยู่', 'jùu', undefined, 'L', 'rule:R4:ek-midhigh', 'rule:R5:leader-o'],
    ['นุก', 'nùk', 'ส', 'L', 'rule:R3:dead-midhigh', 'rule:R5:leader-implicit'],
    ['โต๊ะ', 'tó', undefined, 'H', 'rule:R4:tri-mid', null],
    ['เดี๋ยว', 'dǐaw', undefined, 'R', 'rule:R4:chattawa-mid', null],
    ['เหมือน', 'mɯ̌an', undefined, 'R', 'rule:R3:live-high', 'rule:R5:leader-h'],
    ['หวย', 'hǔaj', undefined, 'R', 'rule:R3:live-high', null],
  ])('derives %s (%s) as %s', (thai, ipa, leader, tone, ruleCaseId, leaderCaseId) => {
    const result = annotator.annotateSyllable({ thai, ipa, ...(leader ? { leader } : {}) });
    expect(result.syllable.ruleTone).toBe(tone);
    expect(result.syllable.tone).toBe(tone);
    expect(result.derivation.ruleCaseId).toBe(ruleCaseId);
    expect(result.derivation.leaderCaseId).toBe(leaderCaseId);
  });

  it('flags spelling-pronunciation mismatches through ruleTone', () => {
    const result = annotator.annotateSyllable({ thai: 'ก็', ipa: 'kɔ̂' });
    expect(result.syllable.tone).toBe('F');
    expect(result.syllable.ruleTone).toBe('L');
  });

  it('drops letters silenced by thanthakhat', () => {
    const result = annotator.annotateSyllable({ thai: 'ศัพท์', ipa: 'sàp' });
    expect(result.letterIds).toEqual(['letter:ศ', 'letter:พ']);
    expect(result.syllable.ruleTone).toBe('L');
  });

  it('marks mai tri on a non-mid consonant as invalid', () => {
    const result = annotator.annotateSyllable({ thai: 'น๊ะ', ipa: 'ná' });
    expect(result.derivation.isValid).toBe(false);
  });

  it('produces an explanation with R1, R2 and R3/R4 steps', () => {
    const result = annotator.annotateSyllable({ thai: 'สวย', ipa: 'sǔaj' });
    expect(result.derivation.steps.map((step) => step.ruleId)).toEqual(['R1', 'R2', 'R3']);
  });
});
