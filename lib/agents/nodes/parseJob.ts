import { parseJob } from "@/app/api/tools/parse-job";
import type { AgentState } from "@/types/ai";

export async function parseJobNode(
  state: AgentState
): Promise<Partial<AgentState>> {
  try {
    const job = await parseJob(state.jobText);
    return {
      job,
      currentStep: "parseJob",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Job parse failed";
    return {
      errors: [...state.errors, message],
      currentStep: "parseJob",
    };
  }
}
