/**
 * Reorders items so that items sharing a key are not adjacent where possible (interleaving, design 5-2).
 * @packageDocumentation
 */

/** Greedy spread: repeatedly takes the earliest item whose key differs from the previous one. */
export function spreadByKey<T>(items: readonly T[], keyOf: (item: T) => string): T[] {
  const remaining = [...items];
  const result: T[] = [];
  let previousKey: string | null = null;
  while (remaining.length > 0) {
    let index = remaining.findIndex((item) => keyOf(item) !== previousKey);
    if (index < 0) index = 0;
    const [item] = remaining.splice(index, 1) as [T];
    result.push(item);
    previousKey = keyOf(item);
  }
  return result;
}
