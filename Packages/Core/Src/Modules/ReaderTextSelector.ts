/**
 * Picks the next graded text by known-word coverage (M4: prefer 95-98%), following series order.
 * @packageDocumentation
 */
import type { Text } from '../Content/ContentTypes.ts';
import type { LearnerStateView } from '../LearnerModel/LearnerStateView.ts';

/** Share of content tokens whose lexeme is known (1 when the text has no content tokens). */
export function computeCoverage(text: Text, knownLexemeIds: ReadonlySet<string>): number {
  const content = text.tokens.filter((token) => token.isContent);
  if (content.length === 0) return 1;
  return content.filter((token) => token.lexemeId !== undefined && knownLexemeIds.has(token.lexemeId)).length / content.length;
}

/** Selects reader texts. */
export class ReaderTextSelector {
  /** Creates a selector. */
  constructor(private readonly _view: LearnerStateView) {}

  /** Next unread text of the given use, or null. */
  selectText(use: 'train' | 'assessment'): { text: Text; coverage: number } | null {
    const known = this._view.listKnownLexemeIds();
    const read = new Set(this._view.state.reader.readTextIds);
    const unread = this._view.index.pack.texts.filter((text) => text.use === use && !read.has(text.id));
    // only the earliest unread episode of each series is eligible
    const nextBySeries = new Map<string, Text>();
    for (const text of unread) {
      const current = nextBySeries.get(text.seriesId);
      if (!current || text.episode < current.episode) nextBySeries.set(text.seriesId, text);
    }
    const scored = [...nextBySeries.values()].map((text) => ({ text, coverage: computeCoverage(text, known) }));
    if (scored.length === 0) return null;
    const { coverageMin, coverageMax } = this._view.config.reader;
    const inRange = scored.filter((entry) => entry.coverage >= coverageMin && entry.coverage <= coverageMax);
    const pool = inRange.length > 0 ? inRange : scored;
    return pool.sort((a, b) => b.coverage - a.coverage)[0] ?? null;
  }
}
