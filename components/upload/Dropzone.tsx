"use client";

import { useCallback, useRef, useState } from "react";
import { parseCsvFile } from "@/lib/csv";
import type { RawRow } from "@/lib/ml/types";
import { cx } from "@/components/ui/primitives";

// The whole pipeline (SMOTE's k-NN is ~O(n²) on the minority class, plus the
// gradient-boosting matrix ops) runs synchronously in a single Web Worker on
// the user's own machine. Past ~100k rows a typical laptop will lock up with no
// feedback, so we refuse honestly up front rather than freezing the tab. This is
// the real scaling ceiling for a client-side model — raise it only once streamed
// /chunked training exists, not speculatively.
const MAX_ROWS = 100_000;

export function Dropzone({
  onParsed,
}: {
  onParsed: (rows: RawRow[], name: string) => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
        setError("Please choose a .csv file.");
        return;
      }
      setBusy(true);
      try {
        const { rows, errors } = await parseCsvFile(file);
        if (rows.length === 0) {
          setError("That file looks empty — no rows found.");
        } else if (errors.length > 0 && rows.length < 5) {
          setError(`Could not parse the file: ${errors[0]}`);
        } else if (rows.length > MAX_ROWS) {
          setError(
            `That file has ${rows.length.toLocaleString()} rows. The model trains entirely in your browser, so it's capped at ${MAX_ROWS.toLocaleString()} rows — take a random sample of your customers and try again.`,
          );
        } else {
          onParsed(rows, file.name);
        }
      } catch {
        setError("Something went wrong reading that file.");
      } finally {
        setBusy(false);
      }
    },
    [onParsed],
  );

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) handleFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        aria-describedby={error ? "upload-error" : undefined}
        className={cx(
          "flex w-full cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-20 text-center transition-colors",
          dragging
            ? "border-brand-400 bg-brand-50"
            : "border-line bg-white hover:border-brand-300 hover:bg-paper",
        )}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-paper text-ink">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M12 16V4m0 0L8 8m4-4l4 4M5 20h14"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <p className="mt-4 text-base font-medium text-ink">
          {busy ? "Reading your file…" : "Drop your customer CSV here"}
        </p>
        <p className="mt-1 text-sm text-ink/60">
          or click to browse · processed locally, never uploaded
        </p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        aria-label="Customer CSV"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />
      {error && (
        <p id="upload-error" className="mt-3 text-sm text-rose-700" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
