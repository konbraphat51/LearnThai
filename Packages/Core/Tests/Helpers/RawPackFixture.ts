// Small raw pack used across tests.
import type { RawContentPack } from '../../Src/Content/PackAnnotator.ts';

const review = { state: 'auto-checked' as const };
const sense = (ja: string, en: string) => [{ ja, en }];

/** Builds a fresh raw pack fixture. */
export function createRawPackFixture(): RawContentPack {
  return {
    version: '0.0.1-test',
    builtAt: '2026-12-01T00:00:00Z',
    lexemes: [
      { id: 'lex-maa-M', thai: 'มา', syllables: [{ thai: 'มา', ipa: 'maa' }], senses: sense('来る', 'come'), freqRank: 10, freqSource: 'test', register: 'neutral', review },
      { id: 'lex-maa-R', thai: 'หมา', syllables: [{ thai: 'หมา', ipa: 'mǎa' }], senses: sense('犬', 'dog'), freqRank: 300, freqSource: 'test', register: 'spoken', review },
      { id: 'lex-maa-H', thai: 'ม้า', syllables: [{ thai: 'ม้า', ipa: 'máa' }], senses: sense('馬', 'horse'), freqRank: 900, freqSource: 'test', register: 'neutral', review },
      { id: 'lex-paa-M', thai: 'ปา', syllables: [{ thai: 'ปา', ipa: 'paa' }], senses: sense('投げる', 'throw'), freqRank: 2000, freqSource: 'test', register: 'neutral', review, isVocabulary: false },
      { id: 'lex-pʰaa-M', thai: 'พา', syllables: [{ thai: 'พา', ipa: 'pʰaa' }], senses: sense('連れて行く', 'take along'), freqRank: 400, freqSource: 'test', register: 'neutral', review },
      { id: 'lex-baa-M', thai: 'บา', syllables: [{ thai: 'บา', ipa: 'baa' }], senses: sense('（音節）', '(syllable)'), freqRank: 99999, freqSource: 'test', register: 'neutral', review, isVocabulary: false },
      { id: 'lex-kɔ̂-F', thai: 'ก็', syllables: [{ thai: 'ก็', ipa: 'kɔ̂' }], senses: sense('〜も', 'also'), freqRank: 5, freqSource: 'test', register: 'neutral', review, isException: true },
      {
        id: 'lex-sanuk',
        thai: 'สนุก',
        syllables: [
          { thai: 'ส', ipa: 'sà' },
          { thai: 'นุก', ipa: 'nùk', leader: 'ส' },
        ],
        senses: sense('楽しい', 'fun'),
        freqRank: 500,
        freqSource: 'test',
        register: 'neutral',
        review,
      },
      { id: 'lex-kin', thai: 'กิน', syllables: [{ thai: 'กิน', ipa: 'kin' }], senses: sense('食べる', 'eat'), freqRank: 50, freqSource: 'test', register: 'neutral', review },
      { id: 'lex-naam', thai: 'น้ำ', syllables: [{ thai: 'น้ำ', ipa: 'náam' }], senses: sense('水', 'water'), freqRank: 60, freqSource: 'test', register: 'neutral', review, isException: true },
    ],
    speakers: [
      { id: 'spk-01', source: 'tts', split: 'train' },
      { id: 'spk-02', source: 'tts', split: 'train' },
      { id: 'spk-03', source: 'tts', split: 'train' },
      { id: 'spk-04', source: 'tts', split: 'train' },
      { id: 'spk-05', source: 'tts', split: 'train' },
      { id: 'spk-09', source: 'tts', split: 'test' },
    ],
    audioClips: [],
    minimalPairSets: [
      { id: 'mps-tone-maa', dimension: 'tone', contrast: 'tone:M-R-H', level: 'syllable', itemIds: ['lex-maa-M', 'lex-maa-R', 'lex-maa-H'], syllableIndex: 0, use: 'train' },
      { id: 'mps-init-paa', dimension: 'initial', contrast: 'initial:p-pʰ-b', level: 'syllable', itemIds: ['lex-paa-M', 'lex-pʰaa-M', 'lex-baa-M'], syllableIndex: 0, use: 'train' },
    ],
    texts: [
      {
        id: 'txt-1',
        seriesId: 'series-a',
        episode: 1,
        title: 'test',
        tokens: [
          { surface: 'หมา', lexemeId: 'lex-maa-R', isContent: true },
          { surface: 'มา', lexemeId: 'lex-maa-M', isContent: true },
          { surface: ' ', isContent: false },
          { surface: 'กิน', lexemeId: 'lex-kin', isContent: true },
          { surface: 'น้ำ', lexemeId: 'lex-naam', isContent: true },
        ],
        questions: [],
        lexemeIds: ['lex-maa-R', 'lex-maa-M', 'lex-kin', 'lex-naam'],
        generatedBy: 'human',
        segmentationChecked: true,
        use: 'train',
        review,
      },
    ],
    grammarPoints: [],
    chunkItems: [],
    experiments: [],
    productionPromptIds: ['lex-maa-R'],
  };
}
