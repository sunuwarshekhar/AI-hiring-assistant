import { generateReport } from "@/app/api/tools/generate-report";
import type { AgentState } from "@/types/ai";

export async function finalReportNode(
  state: AgentState
): Promise<Partial<AgentState>> {
  if (!state.resume || !state.job || !state.score) {
    return {
      errors: [...state.errors, "Cannot generate report: missing required data"],
      currentStep: "finalReport",
    };
  }

  try {
    const report = await generateReport(
      state.resume,
      state.job,
      state.score,
      state.improvements
    );
    return {
      report,
      currentStep: "finalReport",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Report generation failed";
    return {
      errors: [...state.errors, message],
      currentStep: "finalReport",
    };
  }
}
