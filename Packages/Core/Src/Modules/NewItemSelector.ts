/**
 * Chooses what to introduce next (letters, rule cases, words, read cards) under prerequisites and daily caps (design 5-2).
 * @packageDocumentation
 */
import type { Lexeme } from '../Content/ContentTypes.ts';
import type { LearnerStateView } from '../LearnerModel/LearnerStateView.ts';
import { buildCardId, type CardDirection } from '../LearnerModel/SkillNodeIds.ts';

const RULE_PACING_BKT = 0.6;
const RULE_PACING_ATTEMPTS = 6;

/** Selects new items. */
export class NewItemSelector {
  /** Creates a selector. */
  constructor(private readonly _view: LearnerStateView) {}

  /** Next letters in introduction order. */
  selectLetters(max: number): string[] {
    return this._view.index.pack.letters
      .filter((letter) => !(letter.id in this._view.state.introducedLetters))
      .sort((a, b) => a.order - b.order)
      .slice(0, max)
      .map((letter) => letter.id);
  }

  /** Next rule case, only when earlier rule cases are reasonably practiced. */
  selectRuleCase(): string | null {
    const introduced = Object.keys(this._view.state.introducedRules);
    const isPaced = introduced.every((id) => this._view.readBkt(id) >= RULE_PACING_BKT || (this._view.state.bkt[id]?.attempts ?? 0) >= RULE_PACING_ATTEMPTS);
    if (!isPaced) return null;
    const next = [...this._view.index.pack.ruleCases].sort((a, b) => a.order - b.order).find((ruleCase) => !introduced.includes(ruleCase.id));
    return next?.id ?? null;
  }

  /** Words introduced on a given day. */
  countWordsIntroducedOn(day: number): number {
    return Object.values(this._view.state.introducedLexemes).filter((introducedDay) => introducedDay === day).length;
  }

  /** Next words by frequency; from stage 1 a word needs its letters and rules introduced. */
  selectLexemes(max: number, day: number, stage: 0 | 1 | 2): Lexeme[] {
    const remaining = Math.max(0, Math.min(max, this._view.config.scheduling.newWordsPerDay - this.countWordsIntroducedOn(day)));
    return this._view.index.pack.lexemes
      .filter((lexeme) => lexeme.isVocabulary && !(lexeme.id in this._view.state.introducedLexemes))
      .filter((lexeme) => stage === 0 || this._view.checkLexemeReadable(lexeme))
      .sort((a, b) => a.freqRank - b.freqRank)
      .slice(0, remaining);
  }

  /** Card directions created when a word is introduced. */
  listCardDirections(lexeme: Lexeme): CardDirection[] {
    const directions: CardDirection[] = ['listen'];
    if (this._view.checkProductionEnabled(lexeme.id)) directions.push('speak');
    if (this._view.checkScriptUnlocked() && this._view.checkLexemeReadable(lexeme)) directions.push('read');
    if (this._view.index.pack.chunkItems.some((item) => item.lexemeId === lexeme.id)) directions.push('chunk');
    return directions;
  }

  /** Read cards to add for known words that became readable. */
  listPendingReadCards(): string[] {
    if (!this._view.checkScriptUnlocked()) return [];
    return Object.keys(this._view.state.introducedLexemes)
      .filter((lexemeId) => !(buildCardId(lexemeId, 'read') in this._view.state.cards))
      .filter((lexemeId) => this._view.checkLexemeReadable(this._view.index.getLexeme(lexemeId)))
      .map((lexemeId) => buildCardId(lexemeId, 'read'));
  }
}
