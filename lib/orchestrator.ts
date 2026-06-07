import { runAgentWorkflow } from "@/lib/agents/graph";
import type { AnalysisResult } from "@/types/ai";

export interface OrchestratorInput {
  resumeText: string;
  jobText: string;
}

export async function orchestrate(input: OrchestratorInput): Promise<AnalysisResult> {
  return runAgentWorkflow(input.resumeText, input.jobText);
}
