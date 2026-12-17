import Link from "next/link";
import metrics from "@/lib/ml/models/telecom.metrics.json";
import { TrySample } from "@/components/TrySample";
import { Card, Eyebrow } from "@/components/ui/primitives";

const mean = metrics.evaluation.tuned_cv_roc_auc_mean;
const std = metrics.evaluation.tuned_cv_roc_auc_std;
const fmt = (n: number) => n.toFixed(3);

const OUTPUTS = [
  {
    title: "Who",
    body: "Every still-active customer gets a calibrated churn probability, ranked so the riskiest come first.",
  },
  {
    title: "Why",
    body: "Each flagged customer comes with TreeSHAP: which of their own values pushed the score up or down.",
  },
  {
    title: "What next",
    body: "People who share a top factor are grouped, with one retention note for the group.",
  },
];

export default function Home() {
  return (
    <div>
      <section className="mx-auto max-w-3xl px-5 pb-8 pt-16 sm:px-8 sm:pt-24">
        <Eyebrow>Telecom churn, in the browser</Eyebrow>
        <h1 className="display mt-4 text-5xl font-semibold text-ink sm:text-6xl">
          Who is about to leave,{" "}
          <span className="serif-accent text-brand-600">and why.</span>
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-ink/70">
          Upload a customer CSV. ChurnLens trains a gradient-boosted model in your browser and
          lists who is likely to churn, the factors behind each score, and one next step per
          group. The rows never leave the tab.
        </p>
        <div className="mt-8 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
          <TrySample />
          <Link
            href="/upload"
            className="text-sm font-medium text-ink/70 underline-offset-4 hover:text-ink hover:underline"
          >
            Upload a CSV
          </Link>
        </div>
        <p className="mt-4 text-sm text-ink/55">
          Sample data is synthetic. The benchmark below is the public BigML file, measured
          separately.
        </p>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-16 sm:px-8">
        <Card className="p-6 sm:p-8">
          <Eyebrow>Leakage-free ROC-AUC</Eyebrow>
          <p className="mt-3 text-4xl font-semibold tracking-tight text-ink tabular-nums">
            {fmt(mean)} <span className="text-ink/40">±</span> {fmt(std)}
          </p>
          <p className="mt-1 text-sm font-medium text-ink">
            5-fold, on the training file only. Mean {mean.toFixed(4)}, fold sd {std.toFixed(4)}.
          </p>
          <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-ink/55">Holdout ROC-AUC</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {fmt(metrics.test_roc_auc)}
              </dd>
            </div>
            <div>
              <dt className="text-ink/55">Train / holdout</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {metrics.n_train.toLocaleString()} / {metrics.n_test.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-ink/55">Churn base rate</dt>
              <dd className="mt-1 text-lg font-semibold tabular-nums text-ink">
                {(metrics.positive_rate * 100).toFixed(1)}%
              </dd>
            </div>
          </dl>
          <p className="mt-6 max-w-xl text-sm leading-relaxed text-ink/70">
            SMOTE is fit inside each training fold. Calibration and the default cutoff are chosen
            on out-of-fold scores; the holdout is scored once after those choices. No row is in
            both files.{" "}
            <Link href="/science" className="font-medium text-ink underline-offset-4 hover:underline">
              How it was measured
            </Link>
            .
          </p>
        </Card>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto grid max-w-5xl gap-px bg-line sm:grid-cols-3">
          {OUTPUTS.map((item, i) => (
            <div key={item.title} className="bg-paper px-6 py-10 sm:px-8">
              <p className="text-sm tabular-nums text-ink/40">0{i + 1}</p>
              <h2 className="mt-3 text-2xl font-semibold tracking-tight text-ink">{item.title}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink/65">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">What it will not claim</h2>
        <ul className="mt-4 space-y-3 text-[15px] leading-relaxed text-ink/70">
          <li>Accuracy is a poor headline when about 14% of customers churn. The score above is ROC-AUC.</li>
          <li>A customer who landed in the training split is scored in-sample. The ROC-AUC is not.</li>
          <li>SHAP says what moved a score. It does not prove a retention offer will work.</li>
        </ul>
        <p className="mt-6 text-sm text-ink/55">
          Research: A. Patel and A. G. Kumar, IEEE R10-HTC 2023.{" "}
          <a
            href="https://doi.org/10.1109/R10-HTC57504.2023.10461822"
            className="underline-offset-4 hover:underline"
          >
            DOI 10.1109/R10-HTC57504.2023.10461822
          </a>
          . That paper applied SMOTE before the split. This app does not.
        </p>
      </section>
    </div>
  );
}
