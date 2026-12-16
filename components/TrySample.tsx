"use client";

import { buildDefaultMapping } from "@/lib/ml/preprocess";
import { generateSampleData } from "@/lib/sampleData";
import { useAnalysis } from "@/lib/state/AnalysisProvider";
import { Button } from "@/components/ui/primitives";

/** Synthetic telecom rows through the same pipeline as an upload. */
export function TrySample({
  label = "Try sample data",
  size = "lg",
}: {
  label?: string;
  size?: "sm" | "md" | "lg";
}) {
  const { runAnalysis } = useAnalysis();

  return (
    <Button
      size={size}
      onClick={() => {
        const rows = generateSampleData(4000);
        const mapping = buildDefaultMapping(rows);
        if (mapping) {
          runAnalysis(rows, mapping, "Sample telecom data (4,000 synthetic customers)");
        }
      }}
    >
      {label}
    </Button>
  );
}
