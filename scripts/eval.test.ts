// Leakage, metric, and published-number checks. No network, no Python.
//   npm test

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { auc, operatingThreshold } from "../lib/ml/metrics";
import {
  collinearNumericPairs,
  fitEncoder,
  stratifiedFolds,
  stratifiedSplit,
} from "../lib/ml/preprocess";
import { runPipeline } from "../lib/ml/pipeline";
import { Rng } from "../lib/ml/random";
import { smote } from "../lib/ml/smote";
import type { ColumnMapping, RawRow } from "../lib/ml/types";

const ROOT = join(__dirname, "..");

test("ROC-AUC is 1, 0, and 0.5 for perfect, reversed, and tied scores", () => {
  const y = [0, 0, 1, 1];
  assert.equal(auc(y, [0.1, 0.4, 0.6, 0.9]), 1);
  assert.equal(auc(y, [0.9, 0.6, 0.4, 0.1]), 0);
  assert.equal(auc(y, [0.5, 0.5, 0.5, 0.5]), 0.5);
});

test("stratified split keeps classes on both sides and does not overlap", () => {
  const labels = Array.from({ length: 50 }, (_, i) => (i < 10 ? 1 : 0));
  const { trainIdx, testIdx } = stratifiedSplit(labels, 0.2, new Rng(1));
  const train = new Set(trainIdx);
  assert.equal(testIdx.some((i) => train.has(i)), false);
  assert.equal(trainIdx.length + testIdx.length, labels.length);
  for (const part of [trainIdx, testIdx]) {
    const ys = new Set(part.map((i) => labels[i]));
    assert.equal(ys.has(0) && ys.has(1), true);
  }
});

test("a singleton class stays in training instead of vanishing into the holdout", () => {
  const labels = [0, 0, 0, 0, 1];
  const { trainIdx, testIdx } = stratifiedSplit(labels, 0.2, new Rng(2));
  assert.equal(trainIdx.includes(4), true);
  assert.equal(testIdx.includes(4), false);
});

test("CV folds partition the rows", () => {
  const labels = Array.from({ length: 40 }, (_, i) => (i % 5 === 0 ? 1 : 0));
  const folds = stratifiedFolds(labels, 5, new Rng(3));
  const seen = folds.flat();
  assert.equal(new Set(seen).size, labels.length);
  assert.equal(seen.length, labels.length);
});

test("SMOTE only interpolates minority rows", () => {
  const X = [[0], [1], [10], [11], [12]];
  const y = [1, 1, 0, 0, 0];
  const balanced = smote(X, y, new Rng(4));
  assert.equal(balanced.syntheticCount, 1);
  assert.equal(balanced.y.filter((v) => v === 0).length, 3);
  const minority = balanced.X.filter((_, i) => balanced.y[i] === 1).map((row) => row[0]);
  for (const v of minority) assert.ok(v >= 0 && v <= 1, `synthetic escaped the minority hull: ${v}`);
});

test("the encoder does not grow a column for a category seen only at score time", () => {
  const train: RawRow[] = Array.from({ length: 12 }, (_, i) => ({
    city: "Austin",
    spend: i,
  }));
  const mapping: ColumnMapping = {
    churnColumn: "Churn",
    churnPositiveValue: "Yes",
    revenueColumn: null,
    idColumn: null,
    featureColumns: ["city", "spend"],
  };
  const encoder = fitEncoder(train, mapping);
  assert.equal(
    encoder.features.some((f) => f.name.includes("Dallas")),
    false,
  );
  const encoded = encoder.transform([{ city: "Dallas", spend: 3 }])[0];
  const cityFeatures = encoder.features
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => f.sourceColumn === "city");
  assert.ok(cityFeatures.length > 0);
  for (const { i } of cityFeatures) assert.equal(encoded[i], 0);
});

test("near-duplicate numeric columns are reported, not silently kept as two signals", () => {
  const rows: RawRow[] = Array.from({ length: 30 }, (_, i) => ({
    minutes: i,
    charge: +(i * 0.17).toFixed(4),
    calls: i % 4,
  }));
  const pairs = collinearNumericPairs(rows, ["minutes", "charge", "calls"]);
  assert.deepEqual(
    pairs.map((p) => [p.a, p.b]),
    [["minutes", "charge"]],
  );
});

test("the default cutoff follows the sweep it is given, clamped to a usable band", () => {
  const low = operatingThreshold([
    { threshold: 0.01, precision: 0.2, recall: 1, f1: 0.9, flagged: 10 },
    { threshold: 0.4, precision: 0.5, recall: 0.5, f1: 0.2, flagged: 4 },
  ]);
  assert.equal(low, 0.1);
  const mid = operatingThreshold([
    { threshold: 0.2, precision: 0.4, recall: 0.4, f1: 0.2, flagged: 4 },
    { threshold: 0.42, precision: 0.8, recall: 0.7, f1: 0.75, flagged: 3 },
  ]);
  assert.equal(mid, 0.42);
});

test("the pipeline picks an F1 threshold on out-of-fold scores unless the caller sets one", () => {
  const rows: RawRow[] = [];
  for (let i = 0; i < 90; i++) {
    const churn = i % 6 === 0;
    rows.push({
      id: `c${i}`,
      Churn: churn ? "Yes" : "No",
      signal: churn ? 20 + (i % 3) : i % 2,
      noise: (i * 3) % 7,
      plan: i % 2 === 0 ? "A" : "B",
    });
  }
  const mapping: ColumnMapping = {
    churnColumn: "Churn",
    churnPositiveValue: "Yes",
    revenueColumn: null,
    idColumn: "id",
    featureColumns: ["signal", "noise", "plan"],
  };
  const learned = runPipeline(rows, mapping);
  assert.ok(learned.summary.modelAuc > 0.8);
  const pipelineSrc = readFileSync(join(ROOT, "lib/ml/pipeline.ts"), "utf8");
  assert.match(pipelineSrc, /operatingThreshold\(oofSweep\)/);
  assert.doesNotMatch(pipelineSrc, /operatingThreshold\(sweep\)/);
  for (const rec of learned.recommendations) {
    assert.ok(rec.cohortSize <= learned.summary.atRiskCount);
  }
  const forced = runPipeline(rows, mapping, { threshold: 0.5 });
  assert.equal(forced.threshold, 0.5);
  assert.equal(learned.metrics.testSize + (rows.length - learned.metrics.testSize), rows.length);
});

test("published telecom metrics are one tuned model, not a mixed headline", () => {
  const metrics = JSON.parse(
    readFileSync(join(ROOT, "lib/ml/models/telecom.metrics.json"), "utf8"),
  ) as {
    test_roc_auc: number;
    paper: { accuracy?: number; auc?: number };
    evaluation: {
      calibrator_selected_on: string;
      operating_threshold_selected_on: string;
      tuned_cv_roc_auc_mean: number;
      tuned_cv_roc_auc_std: number;
    };
    operating_threshold: number;
    tuned_cv_fold_scores: number[];
    calibration_selection: { on: string; isotonic: { brier: number }; platt: { brier: number } };
  };
  const folds = metrics.tuned_cv_fold_scores;
  const mean = folds.reduce((a, b) => a + b, 0) / folds.length;
  const std = Math.sqrt(folds.reduce((a, b) => a + (b - mean) ** 2, 0) / folds.length);
  assert.ok(Math.abs(mean - metrics.evaluation.tuned_cv_roc_auc_mean) < 1e-12);
  assert.ok(Math.abs(std - metrics.evaluation.tuned_cv_roc_auc_std) < 1e-12);
  assert.ok(Math.abs(metrics.test_roc_auc - 0.9127990430622009) < 1e-12);
  assert.equal(metrics.evaluation.calibrator_selected_on, "out-of-fold training Brier");
  assert.equal(metrics.evaluation.operating_threshold_selected_on, "out-of-fold training F1");
  assert.equal(metrics.operating_threshold, 0.39);
  assert.equal(metrics.calibration_selection.on, "out_of_fold_train");
  assert.ok(metrics.calibration_selection.isotonic.brier < metrics.calibration_selection.platt.brier);
  assert.equal(metrics.paper.accuracy, undefined);
  assert.equal(metrics.paper.auc, undefined);

  const appCopy = ["README.md", "app/page.tsx", "app/science/page.tsx", "lib/ml/gbm.ts"]
    .map((f) => readFileSync(join(ROOT, f), "utf8"))
    .join("\n");
  assert.equal(/\b0\.94\b|94%/.test(appCopy), false);
});
