import { suggestImprovements } from "@/app/api/tools/suggest-improvements";
import type { AgentState } from "@/types/ai";

export async function improveNode(
  state: AgentState
): Promise<Partial<AgentState>> {
  if (!state.resume || !state.job || !state.score) {
    return {
      errors: [...state.errors, "Cannot improve: missing resume, job, or score"],
      currentStep: "improve",
    };
  }

  try {
    const improvements = await suggestImprovements(
      state.resume,
      state.job,
      state.score
    );
    return {
      improvements,
      currentStep: "improve",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Improvement analysis failed";
    return {
      errors: [...state.errors, message],
      currentStep: "improve",
    };
  }
}
