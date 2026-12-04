/**
 * Static tables of Thai consonant letters, tone marks and rule cases (rule R1 data).
 * @packageDocumentation
 */
import type { ConsonantClass, FinalSound, Letter, RuleCase, ToneMark } from '../Content/ContentTypes.ts';

/** Raw consonant row: char, class, initial sound, final sound, acrophonic name. */
type ConsonantRow = [string, ConsonantClass, string, FinalSound, string];

const CONSONANT_ROWS: readonly ConsonantRow[] = [
  ['ก', 'mid', 'k', 'k', 'ก ไก่'],
  ['ข', 'high', 'kʰ', 'k', 'ข ไข่'],
  ['ฃ', 'high', 'kʰ', 'k', 'ฃ ขวด'],
  ['ค', 'low', 'kʰ', 'k', 'ค ควาย'],
  ['ฅ', 'low', 'kʰ', 'k', 'ฅ คน'],
  ['ฆ', 'low', 'kʰ', 'k', 'ฆ ระฆัง'],
  ['ง', 'low', 'ŋ', 'ŋ', 'ง งู'],
  ['จ', 'mid', 'c', 't', 'จ จาน'],
  ['ฉ', 'high', 'cʰ', null, 'ฉ ฉิ่ง'],
  ['ช', 'low', 'cʰ', 't', 'ช ช้าง'],
  ['ซ', 'low', 's', 't', 'ซ โซ่'],
  ['ฌ', 'low', 'cʰ', 't', 'ฌ เฌอ'],
  ['ญ', 'low', 'j', 'n', 'ญ หญิง'],
  ['ฎ', 'mid', 'd', 't', 'ฎ ชฎา'],
  ['ฏ', 'mid', 't', 't', 'ฏ ปฏัก'],
  ['ฐ', 'high', 'tʰ', 't', 'ฐ ฐาน'],
  ['ฑ', 'low', 'tʰ', 't', 'ฑ มณโฑ'],
  ['ฒ', 'low', 'tʰ', 't', 'ฒ ผู้เฒ่า'],
  ['ณ', 'low', 'n', 'n', 'ณ เณร'],
  ['ด', 'mid', 'd', 't', 'ด เด็ก'],
  ['ต', 'mid', 't', 't', 'ต เต่า'],
  ['ถ', 'high', 'tʰ', 't', 'ถ ถุง'],
  ['ท', 'low', 'tʰ', 't', 'ท ทหาร'],
  ['ธ', 'low', 'tʰ', 't', 'ธ ธง'],
  ['น', 'low', 'n', 'n', 'น หนู'],
  ['บ', 'mid', 'b', 'p', 'บ ใบไม้'],
  ['ป', 'mid', 'p', 'p', 'ป ปลา'],
  ['ผ', 'high', 'pʰ', null, 'ผ ผึ้ง'],
  ['ฝ', 'high', 'f', null, 'ฝ ฝา'],
  ['พ', 'low', 'pʰ', 'p', 'พ พาน'],
  ['ฟ', 'low', 'f', 'p', 'ฟ ฟัน'],
  ['ภ', 'low', 'pʰ', 'p', 'ภ สำเภา'],
  ['ม', 'low', 'm', 'm', 'ม ม้า'],
  ['ย', 'low', 'j', 'j', 'ย ยักษ์'],
  ['ร', 'low', 'r', 'n', 'ร เรือ'],
  ['ล', 'low', 'l', 'n', 'ล ลิง'],
  ['ว', 'low', 'w', 'w', 'ว แหวน'],
  ['ศ', 'high', 's', 't', 'ศ ศาลา'],
  ['ษ', 'high', 's', 't', 'ษ ฤๅษี'],
  ['ส', 'high', 's', 't', 'ส เสือ'],
  ['ห', 'high', 'h', null, 'ห หีบ'],
  ['ฬ', 'low', 'l', 'n', 'ฬ จุฬา'],
  ['อ', 'mid', 'ʔ', null, 'อ อ่าง'],
  ['ฮ', 'low', 'h', null, 'ฮ นกฮูก'],
];

/** Introduction order: frequent mid consonants, low sonorants, paired lows, highs, then rare letters. */
const INTRODUCTION_ORDER = 'กดตบปอจนมงยรลวคทพชซฟฮขถผสหฝฉญณฎฏฐฑฒธภศษฆฌฬฃฅ';

/** Low consonants without a high-class partner; they can take a leading ห (R5). */
export const UNPAIRED_LOW_LETTERS: ReadonlySet<string> = new Set(['ง', 'ญ', 'ณ', 'น', 'ม', 'ย', 'ร', 'ล', 'ว', 'ฬ']);

/** Leading vowels written before the onset consonant. */
export const LEADING_VOWEL_CHARS: ReadonlySet<string> = new Set(['เ', 'แ', 'โ', 'ใ', 'ไ']);

/** Tone mark characters in order: mai ek, mai tho, mai tri, mai chattawa. */
export const TONE_MARK_CHARS: readonly ToneMark[] = ['่', '้', '๊', '๋'];

/** Thanthakhat (silencer) character. */
export const THANTHAKHAT_CHAR = '์';

/** Every consonant letter with metadata, sorted by introduction order. */
export const LETTERS_ALL: readonly Letter[] = CONSONANT_ROWS.map(([char, consonantClass, initial, final, name]) => ({
  id: `letter:${char}`,
  char,
  consonantClass,
  initial,
  final,
  name,
  order: INTRODUCTION_ORDER.indexOf(char),
})).sort((a, b) => a.order - b.order);

const LETTER_BY_CHAR: ReadonlyMap<string, Letter> = new Map(LETTERS_ALL.map((letter) => [letter.char, letter]));

/** Looks up a consonant letter; returns undefined for non-consonants. */
export function findLetter(char: string): Letter | undefined {
  return LETTER_BY_CHAR.get(char);
}

/** Returns whether the character is a Thai consonant letter. */
export function isConsonantChar(char: string): boolean {
  return LETTER_BY_CHAR.has(char);
}

/** Returns whether the character is a tone mark. */
export function isToneMarkChar(char: string): char is ToneMark {
  return (TONE_MARK_CHARS as readonly string[]).includes(char);
}

/** Tone-rule cases tracked as BKT skill nodes, in introduction order (unmarked live, classes, marks, dead, leaders). */
export const RULE_CASES_ALL: readonly RuleCase[] = ['rule:R3:live-mid', 'rule:R3:live-low', 'rule:R3:live-high', 'rule:R4:ek-midhigh', 'rule:R4:ek-low', 'rule:R4:tho-midhigh', 'rule:R4:tho-low', 'rule:R3:dead-midhigh', 'rule:R3:dead-low-short', 'rule:R3:dead-low-long', 'rule:R4:tri-mid', 'rule:R4:chattawa-mid', 'rule:R5:leader-h', 'rule:R5:leader-o', 'rule:R5:leader-implicit'].map((id, order) => ({ id, rule: id.split(':')[1] as RuleCase['rule'], order }));
