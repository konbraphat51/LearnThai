import { describe, expect, it } from 'vitest';
import { PackAnnotator } from '../../Src/Content/PackAnnotator.ts';
import { createRawPackFixture } from '../Helpers/RawPackFixture.ts';

describe('PackAnnotator', () => {
  it('annotates lexemes with rule and letter ids', () => {
    const { pack, issues } = new PackAnnotator().annotatePack(createRawPackFixture());
    expect(issues).toEqual([]);
    const dog = pack.lexemes.find((lexeme) => lexeme.id === 'lex-maa-R');
    expect(dog?.ruleIds.sort()).toEqual(['rule:R3:live-high', 'rule:R5:leader-h']);
    expect(dog?.letterIds).toEqual(['letter:ห', 'letter:ม']);
    expect(pack.letters).toHaveLength(44);
  });

  it('keeps implicit leaders and excludes exception syllables from rule ids', () => {
    const { pack } = new PackAnnotator().annotatePack(createRawPackFixture());
    const fun = pack.lexemes.find((lexeme) => lexeme.id === 'lex-sanuk');
    expect(fun?.ruleIds).toContain('rule:R5:leader-implicit');
    const also = pack.lexemes.find((lexeme) => lexeme.id === 'lex-kɔ̂-F');
    expect(also?.ruleIds).toEqual([]);
    expect(also?.isException).toBe(true);
  });

  it('reports unflagged rule mismatches, external mismatches and bad references', () => {
    const raw = createRawPackFixture();
    raw.lexemes.push({ ...raw.lexemes[0]!, id: 'lex-bad', syllables: [{ thai: 'มา', ipa: 'máa' }] });
    raw.externalTones = { 'lex-maa-M': ['H'] };
    raw.productionPromptIds.push('lex-missing');
    const { issues, pack } = new PackAnnotator().annotatePack(raw);
    expect(issues.map((issue) => issue.kind).sort()).toEqual(['external-mismatch', 'rule-mismatch', 'unknown-reference']);
    expect(pack.lexemes.find((lexeme) => lexeme.id === 'lex-bad')?.isException).toBe(true);
  });

  it('records parse errors without crashing', () => {
    const raw = createRawPackFixture();
    raw.lexemes.push({ ...raw.lexemes[0]!, id: 'lex-broken', syllables: [{ thai: 'มา', ipa: '???' }] });
    const { issues } = new PackAnnotator().annotatePack(raw);
    expect(issues).toEqual([expect.objectContaining({ lexemeId: 'lex-broken', kind: 'parse-error' })]);
  });
});
