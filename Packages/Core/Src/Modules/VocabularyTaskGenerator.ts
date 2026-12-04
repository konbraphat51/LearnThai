/**
 * Builds vocabulary card tasks (M2): listen->meaning with tone-neighbor distractors, script->reading with tone variants, speak, chunk.
 * @packageDocumentation
 */
import type { Lexeme, Tone } from '../Content/ContentTypes.ts';
import { TONES_ALL } from '../Content/ContentTypes.ts';
import { EXPERIMENT_IDS } from '../Experiments/ExperimentAssigner.ts';
import type { LearnerStateView } from '../LearnerModel/LearnerStateView.ts';
import type { CardDirection } from '../LearnerModel/SkillNodeIds.ts';
import type { SeededRandom } from '../Math/SeededRandom.ts';
import { retoneIpaSyllable } from '../Script/IpaParser.ts';
import { AudioCueResolver } from './AudioCueResolver.ts';
import type { CardTask, ReadingOption } from './TaskTypes.ts';

const OPTION_COUNT = 4;

/** Joins syllable IPA for display. */
export function joinIpa(ipas: readonly string[]): string {
  return ipas.join(' ');
}

/** Generates card tasks. */
export class VocabularyTaskGenerator {
  private readonly _audio: AudioCueResolver;

  /** Creates a generator. */
  constructor(private readonly _view: LearnerStateView) {
    this._audio = new AudioCueResolver(_view.index);
  }

  /** Builds the task for a card (the card may not exist yet when planned right after an introduction). */
  buildTask(card: { cardId: string; lexemeId: string; direction: CardDirection }, random: SeededRandom, day: number, taskId: string, split: 'train' | 'test' = 'train'): CardTask {
    const lexeme = this._view.index.getLexeme(card.lexemeId);
    const base: CardTask = {
      taskId,
      cardId: card.cardId,
      lexemeId: lexeme.id,
      direction: card.direction,
      audio: this._audio.resolveCue(lexeme.id, split, Number.POSITIVE_INFINITY, random),
      optionIds: [],
      readingOptions: [],
      correctOptionId: lexeme.id,
      chunkItemId: null,
      isPhoneticHidden: this._view.checkPhoneticHidden(lexeme, day),
      skillNodeIds: [],
      conditions: [...this._view.assigner.buildConditions(EXPERIMENT_IDS.phoneticFade, lexeme.id), ...this._view.assigner.buildConditions(EXPERIMENT_IDS.production, lexeme.id)],
    };
    switch (card.direction) {
      case 'listen':
        return { ...base, optionIds: this._buildMeaningOptions(lexeme, random) };
      case 'read': {
        const readingOptions = this._buildReadingOptions(lexeme, random);
        const correct = readingOptions.find((option) => option.ipa === joinIpa(lexeme.syllables.map((syllable) => syllable.ipa)));
        return { ...base, readingOptions, correctOptionId: correct?.id ?? 'read-0', skillNodeIds: [...lexeme.ruleIds, ...lexeme.letterIds] };
      }
      case 'chunk': {
        const chunk = this._view.index.pack.chunkItems.find((item) => item.lexemeId === lexeme.id);
        return { ...base, chunkItemId: chunk?.id ?? null, correctOptionId: chunk ? String(chunk.answerIndex) : '0', skillNodeIds: chunk ? [`gram:${chunk.grammarId}:comprehension`] : [] };
      }
      case 'speak':
        return base;
    }
  }

  private _buildMeaningOptions(lexeme: Lexeme, random: SeededRandom): string[] {
    const neighbors = random.shuffle(this._view.index.listToneNeighbors(lexeme.id)).slice(0, 2);
    const introduced = new Set(Object.keys(this._view.state.introducedLexemes));
    const fillers = random.shuffle(this._view.index.pack.lexemes.filter((candidate) => candidate.isVocabulary && candidate.id !== lexeme.id && !neighbors.includes(candidate)));
    fillers.sort((a, b) => Number(introduced.has(b.id)) - Number(introduced.has(a.id)));
    const options = [lexeme, ...neighbors, ...fillers].slice(0, OPTION_COUNT);
    return random.shuffle(options.map((option) => option.id));
  }

  private _buildReadingOptions(lexeme: Lexeme, random: SeededRandom): ReadingOption[] {
    const ipas = lexeme.syllables.map((syllable) => syllable.ipa);
    const readings = new Set([joinIpa(ipas)]);
    for (let attempt = 0; readings.size < OPTION_COUNT && attempt < 30; attempt++) {
      const syllableIndex = attempt % ipas.length;
      const syllable = lexeme.syllables[syllableIndex];
      if (!syllable) continue;
      const tone = random.pickOne(TONES_ALL.filter((candidate: Tone) => candidate !== syllable.tone));
      readings.add(joinIpa(ipas.map((ipa, index) => (index === syllableIndex ? retoneIpaSyllable(ipa, tone) : ipa))));
    }
    return random.shuffle([...readings]).map((ipa, index) => ({ id: `read-${index}`, ipa }));
  }
}
