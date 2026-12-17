# ChurnLens

A telecom churn model that trains in the browser, and reports the ROC-AUC the split actually supports.

**Live:** [churnlens-one.vercel.app](https://churnlens-one.vercel.app)

![ChurnLens homepage, with the leakage-free ROC-AUC](docs/screenshot.png)

On the public BigML telecom files (2,666 train / 667 holdout, no shared rows) the tuned gradient booster’s 5-fold ROC-AUC is **0.911 ± 0.017** (mean 0.9107, fold sd 0.0165). The holdout, scored once, is **0.913**. SMOTE runs inside each training fold. The calibrator is chosen on out-of-fold scores, not on the holdout.

The IEEE R10-HTC 2023 paper this rebuilds applied SMOTE before splitting and led with accuracy. That leaks, and accuracy is the wrong headline when about 14% of customers churn. This repo does not repeat that accuracy.

## Quickstart

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # split, SMOTE, calibration, and the published number
```

Open the app and try the sample, or upload a CSV with one row per customer and a yes/no churn column. Nothing else is required.

Retrain the published telecom model (Python 3.11+, writes `lib/ml/models/`):

```bash
./build.sh
```

## How it works

1. A stratified holdout is cut first. Five-fold CV runs on the training rows only.
2. SMOTE is fit on each fold’s training rows, then thrown away before that fold is scored.
3. Platt and isotonic maps, and the default decision cutoff, are fit on out-of-fold scores. The holdout is scored once after those choices.
4. Exact TreeSHAP explains each flagged customer. `npm run parity` checks the TypeScript port against scikit-learn to within 10⁻⁶.

An upload trains a new model in a Web Worker. The 0.911 figure is this telecom benchmark, not a promise about your file.

## Limitations

- The browser cap is 100,000 rows. Past 500 minority rows, SMOTE searches a random neighbour pool instead of every other churner.
- Customers who fell in the training split are scored in-sample. The reported ROC-AUC is not.
- Explanations are attributions. They are not evidence that a retention offer will work.
- Saved history needs Supabase, and it stores summaries only. Without it, closing the tab drops the run.
- The optional FastAPI wrapper in `model/serve.py` is local. The public site does not call it.
