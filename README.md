# ChurnLens

Every subscription business is a bucket with a hole in it. New customers pour in at the top; old ones leak out the bottom. Most companies measure the pouring and ignore the leak.

ChurnLens looks at the leak. Upload a list of your customers and it tells you three things: **who is about to leave, why, and what to do about it.**

**[churnlens-one.vercel.app →](https://churnlens-one.vercel.app)**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000.svg)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-ML%20pipeline-3178C6.svg)](#why-you-can-trust-the-math)
[![ROC-AUC](https://img.shields.io/badge/ROC--AUC-0.911%20±%200.016-22c55e.svg)](#the-honest-number)
[![IEEE](https://img.shields.io/badge/IEEE-R10--HTC%202023-00629B.svg)](https://doi.org/10.1109/R10-HTC57504.2023.10461822)

## For reviewers

| | |
| --- | --- |
| **Problem** | Telecom churn — identify at-risk customers before they leave |
| **Approach** | XGBoost with SMOTE, calibrated probabilities, leakage-free train/test split |
| **Differentiator** | Entire ML pipeline rewritten in TypeScript (`lib/ml/`), runs client-side — no server sees customer data |
| **Verification** | Parity-checked against scikit-learn to 0.000001; `./build.sh` retrains and self-checks |

## Your data stays yours

When you upload a file, all the math runs in your browser. There is no server in the loop. Close the tab and your data is gone — because it never went anywhere in the first place.

## The honest number

The model scores **0.911** on the standard telecom dataset. In plain words: show it one customer who left and one who stayed, and it points to the leaver about 91 times out of 100. (The measure is called ROC-AUC; that sentence is what it means.)

That number is measured the honest way — the model is never graded on data it saw during training. The published paper this builds on made exactly that mistake: synthetic copies of test customers slipped into the training data, which quietly inflates every score. This rebuild fixes it and reports what is true: **0.911 ± 0.016**, checked five separate ways, plus **0.913** on data the model had never seen at all.

One more honest step most tools skip: the probabilities are calibrated, so when it says "30% risk," about 30% of those customers really do leave.

> **Research:** A. Patel and A. G. Kumar, "Predicting Customer Churn in Telecom Industry: A Machine Learning Approach for Improving Customer Retention," *IEEE R10-HTC 2023*. DOI: [10.1109/R10-HTC57504.2023.10461822](https://doi.org/10.1109/R10-HTC57504.2023.10461822)

## Why you can trust the math

The entire pipeline is hand-written in TypeScript — [`lib/ml/`](lib/ml/) — and checked, number for number, against the standard Python tools. They agree to within 0.000001. Don't trust it; check it:

```bash
npx tsx scripts/smoke.ts         # run the full pipeline on sample data
npx tsx scripts/parity.test.ts   # prove it matches the Python tools
```

The model itself is rebuilt from scratch with one command — training, calibration, self-checking, and syncing into the app:

```bash
./build.sh
```

## Stack

Next.js 16 · React 19 · TypeScript · Tailwind CSS · PapaParse (CSV) · Comlink (Web Workers)

Optional: Supabase for saved summary results (never raw customer rows).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Nothing to configure. Accounts and the optional Python API are add-ons, never requirements — and even with accounts on, only summary results are ever saved, never a customer row.

---

*An honest number beats an impressive one. Every time.*