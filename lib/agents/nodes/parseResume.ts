import { parseResume } from "@/app/api/tools/parse-resume";
import type { AgentState } from "@/types/ai";

export async function parseResumeNode(
  state: AgentState
): Promise<Partial<AgentState>> {
  try {
    const resume = await parseResume(state.resumeText);
    return {
      resume,
      currentStep: "parseResume",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Resume parse failed";
    return {
      errors: [...state.errors, message],
      currentStep: "parseResume",
    };
  }
}
