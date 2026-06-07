import type { HiringReport } from "@/types/ai";

/** Align hiring decision with computed match score (same thresholds as the LangGraph router). */
export function deriveRecommendationFromScore(overall: number): Pick<
  HiringReport,
  "recommendation" | "confidence"
> {
  if (overall >= 85) {
    return { recommendation: "strong_hire", confidence: overall };
  }
  if (overall >= 70) {
    return { recommendation: "hire", confidence: overall };
  }
  if (overall >= 50) {
    return { recommendation: "maybe", confidence: overall };
  }
  return { recommendation: "no_hire", confidence: Math.max(100 - overall, overall) };
}
