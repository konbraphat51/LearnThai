/**
 * Deterministic pseudo-random numbers and string hashing (for reproducible item selection and experiment assignment).
 * @packageDocumentation
 */

/** FNV-1a 32-bit hash of a string. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Mulberry32 PRNG with helpers for picking and shuffling. */
export class SeededRandom {
  private _state: number;

  /** Creates a generator from a numeric or string seed. */
  constructor(seed: number | string) {
    this._state = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
  }

  /** Returns a float in [0, 1). */
  nextFloat(): number {
    this._state = (this._state + 0x6d2b79f5) >>> 0;
    let t = this._state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns an integer in [0, maxExclusive). */
  nextInt(maxExclusive: number): number {
    return Math.floor(this.nextFloat() * maxExclusive);
  }

  /** Picks one element uniformly; throws on an empty array. */
  pickOne<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Cannot pick from an empty array');
    return items[this.nextInt(items.length)] as T;
  }

  /** Picks one element with probability proportional to its weight. */
  pickWeighted<T>(items: readonly T[], weightOf: (item: T) => number): T {
    const total = items.reduce((sum, item) => sum + Math.max(0, weightOf(item)), 0);
    if (total <= 0) return this.pickOne(items);
    let threshold = this.nextFloat() * total;
    for (const item of items) {
      threshold -= Math.max(0, weightOf(item));
      if (threshold < 0) return item;
    }
    return items[items.length - 1] as T;
  }

  /** Returns a shuffled copy (Fisher-Yates). */
  shuffle<T>(items: readonly T[]): T[] {
    const copy = [...items];
    for (let index = copy.length - 1; index > 0; index--) {
      const swapIndex = this.nextInt(index + 1);
      [copy[index], copy[swapIndex]] = [copy[swapIndex] as T, copy[index] as T];
    }
    return copy;
  }
}
