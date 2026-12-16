// SMOTE (Synthetic Minority Over-sampling Technique).
//
// CRITICAL: this must run on the TRAINING split only, AFTER the train/test split.
// Synthesising neighbours using any test-set point would leak information and
// inflate the reported metrics. The pipeline enforces this ordering.

import { Rng } from "./random";

export interface BalancedSet {
  X: number[][];
  y: number[];
  /** How many synthetic minority rows were created (0 if the data was already balanced). */
  syntheticCount: number;
}

function euclidean(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return sum; // squared distance is fine for nearest-neighbour ranking
}

// Exact kNN is quadratic. Past this many minority rows, each point looks at a
// random pool instead of every other minority row. Synthetic points are still
// interpolations of real minority customers — never of the majority or of a
// held-out row (the caller only passes training rows).
const EXACT_KNN_MAX = 500;
const APPROX_POOL = 400;

function nearestMinority(minority: number[][], kEff: number, rng: Rng): number[][] {
  const n = minority.length;
  const exact = n - 1 <= EXACT_KNN_MAX;
  return minority.map((point, i) => {
    const candidates: number[] = [];
    if (exact) {
      for (let j = 0; j < n; j++) if (j !== i) candidates.push(j);
    } else {
      const chosen = new Set<number>();
      const pool = Math.min(APPROX_POOL, n - 1);
      while (chosen.size < pool) {
        const j = rng.int(n);
        if (j !== i) chosen.add(j);
      }
      candidates.push(...chosen);
    }
    candidates.sort((a, b) => euclidean(point, minority[a]) - euclidean(point, minority[b]));
    return candidates.slice(0, kEff);
  });
}

/**
 * Oversample the minority class (label = 1) up to parity with the majority class
 * by interpolating between a minority point and one of its k nearest minority
 * neighbours: x_new = x + r * (x' - x), r ~ U(0,1).
 */
export function smote(
  X: number[][],
  y: number[],
  rng: Rng,
  k = 5,
): BalancedSet {
  const minority: number[][] = [];
  for (let i = 0; i < X.length; i++) if (y[i] === 1) minority.push(X[i]);
  const majorityCount = y.length - minority.length;
  const needed = majorityCount - minority.length;

  // Already balanced (or minority is actually the majority), or too few to interpolate.
  if (needed <= 0 || minority.length < 2) {
    return { X: [...X], y: [...y], syntheticCount: 0 };
  }

  const kEff = Math.max(1, Math.min(k, minority.length - 1));
  const neighbours = nearestMinority(minority, kEff, rng);

  const synthX: number[][] = [];
  for (let s = 0; s < needed; s++) {
    const i = rng.int(minority.length);
    const base = minority[i];
    const neighbour = minority[rng.pick(neighbours[i])];
    const r = rng.next();
    const newPoint = base.map((v, d) => v + r * (neighbour[d] - v));
    synthX.push(newPoint);
  }

  const outX = [...X, ...synthX];
  const outY = [...y, ...synthX.map(() => 1)];

  // Shuffle so synthetic rows aren't clustered at the end.
  const order = outX.map((_, i) => i);
  rng.shuffle(order);
  return {
    X: order.map((i) => outX[i]),
    y: order.map((i) => outY[i]),
    syntheticCount: synthX.length,
  };
}
