import type { AnalysisResult, MatchScore } from "@/types/ai";

export const STEP_LABELS: Record<string, string> = {
  parseResume: "Parsing resume",
  parseJob: "Parsing job description",
  computeScore: "Computing match score",
  improve: "Suggesting improvements",
  finalReport: "Generating hiring report",
};

export type WorkflowStreamEvent =
  | { event: "step"; step: string; label: string }
  | { event: "score"; score: MatchScore }
  | { event: "done"; result: AnalysisResult };

export function formatSse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}
