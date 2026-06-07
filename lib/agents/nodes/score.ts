import { computeScore } from "@/app/api/tools/compute-score";
import type { AgentState } from "@/types/ai";

export async function scoreNode(state: AgentState): Promise<Partial<AgentState>> {
  if (!state.resume || !state.job) {
    return {
      errors: [...state.errors, "Cannot score: resume or job not parsed"],
      currentStep: "computeScore",
    };
  }

  try {
    const score = await computeScore(state.resume, state.job);
    return {
      score,
      currentStep: "computeScore",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scoring failed";
    return {
      errors: [...state.errors, message],
      currentStep: "computeScore",
    };
  }
}
