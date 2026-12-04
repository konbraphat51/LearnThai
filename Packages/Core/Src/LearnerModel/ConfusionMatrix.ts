/**
 * Target-by-response confusion counts per perceptual dimension, with pairwise d-prime (design 4-3).
 * @packageDocumentation
 */
import { computeNormalQuantile } from '../Math/NormalDistribution.ts';

/** Counts indexed as matrix[target][response]. */
export type ConfusionMatrix = Record<string, Record<string, number>>;

/** Adds one observation to the matrix (mutates and returns it). */
export function addConfusion(matrix: ConfusionMatrix, target: string, response: string): ConfusionMatrix {
  const row = (matrix[target] ??= {});
  row[response] = (row[response] ?? 0) + 1;
  return matrix;
}

/** Reads one cell. */
export function readConfusion(matrix: ConfusionMatrix, target: string, response: string): number {
  return matrix[target]?.[response] ?? 0;
}

/** d-prime for discriminating category a (signal) from b, with log-linear correction. */
export function computeDPrime(matrix: ConfusionMatrix, a: string, b: string): number {
  const hits = readConfusion(matrix, a, a);
  const misses = readConfusion(matrix, a, b);
  const falseAlarms = readConfusion(matrix, b, a);
  const correctRejections = readConfusion(matrix, b, b);
  const hitRate = (hits + 0.5) / (hits + misses + 1);
  const falseAlarmRate = (falseAlarms + 0.5) / (falseAlarms + correctRejections + 1);
  return computeNormalQuantile(hitRate) - computeNormalQuantile(falseAlarmRate);
}

/** Lists the most frequent confusions (target != response), descending. */
export function listTopConfusions(matrix: ConfusionMatrix, limit: number): { target: string; response: string; count: number }[] {
  const cells: { target: string; response: string; count: number }[] = [];
  for (const [target, row] of Object.entries(matrix)) for (const [response, count] of Object.entries(row)) if (target !== response && count > 0) cells.push({ target, response, count });
  return cells.sort((x, y) => y.count - x.count).slice(0, limit);
}
