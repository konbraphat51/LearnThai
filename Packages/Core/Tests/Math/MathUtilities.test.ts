import { describe, expect, it } from 'vitest';
import { computeBetaCdf, computeBetaQuantile } from '../../Src/Math/BetaDistribution.ts';
import { computeNormalQuantile } from '../../Src/Math/NormalDistribution.ts';
import { hashString, SeededRandom } from '../../Src/Math/SeededRandom.ts';

describe('BetaDistribution', () => {
  it('matches closed forms', () => {
    expect(computeBetaCdf(0.3, 1, 1)).toBeCloseTo(0.3, 10);
    expect(computeBetaCdf(0.5, 2, 2)).toBeCloseTo(0.5, 10);
    // Beta(2,1) CDF = x^2
    expect(computeBetaCdf(0.6, 2, 1)).toBeCloseTo(0.36, 10);
  });

  it('inverts the CDF', () => {
    const q = computeBetaQuantile(0.05, 17, 5);
    expect(computeBetaCdf(q, 17, 5)).toBeCloseTo(0.05, 6);
  });
});

describe('NormalDistribution', () => {
  it('returns known quantiles', () => {
    expect(computeNormalQuantile(0.5)).toBeCloseTo(0, 6);
    expect(computeNormalQuantile(0.975)).toBeCloseTo(1.959964, 4);
    expect(computeNormalQuantile(0.01)).toBeCloseTo(-2.326348, 4);
  });
});

describe('SeededRandom', () => {
  it('is deterministic per seed', () => {
    const a = new SeededRandom('seed');
    const b = new SeededRandom('seed');
    expect([a.nextFloat(), a.nextFloat()]).toEqual([b.nextFloat(), b.nextFloat()]);
    expect(hashString('abc')).toBe(hashString('abc'));
  });

  it('shuffles without losing items and respects weights', () => {
    const random = new SeededRandom(1);
    expect(random.shuffle([1, 2, 3, 4]).sort()).toEqual([1, 2, 3, 4]);
    const picks = Array.from({ length: 200 }, () => random.pickWeighted(['a', 'b'], (item) => (item === 'a' ? 1 : 0)));
    expect(picks.every((pick) => pick === 'a')).toBe(true);
  });
});
