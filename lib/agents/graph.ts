import { toUserFacingMessage } from "@/lib/llm/rateLimit";
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import type { AgentState, AnalysisResult } from "@/types/ai";
import { getLLM } from "@/lib/llm/model";
import { STEP_LABELS, type WorkflowStreamEvent } from "@/lib/stream/events";
import { finalReportNode } from "./nodes/finalReport";
import { improveNode } from "./nodes/improve";
import { parseJobNode } from "./nodes/parseJob";
import { parseResumeNode } from "./nodes/parseResume";
import { scoreNode } from "./nodes/score";

const SCORE_THRESHOLD_STRONG = 70;
const SCORE_THRESHOLD_MAYBE = 50;

const AgentAnnotation = Annotation.Root({
  resumeText: Annotation<string>,
  jobText: Annotation<string>,
  resume: Annotation<AgentState["resume"]>,
  job: Annotation<AgentState["job"]>,
  score: Annotation<AgentState["score"]>,
  improvements: Annotation<AgentState["improvements"]>,
  report: Annotation<AgentState["report"]>,
  errors: Annotation<string[]>({
    reducer: (prev, next) => [...prev, ...next],
    default: () => [],
  }),
  currentStep: Annotation<string | undefined>,
});

function routeAfterScore(state: typeof AgentAnnotation.State): string {
  const overall = state.score?.overall ?? 0;

  if (overall >= SCORE_THRESHOLD_STRONG) {
    return "finalReport";
  }
  if (overall >= SCORE_THRESHOLD_MAYBE) {
    return "improve";
  }
  return "finalReport";
}

export function buildHiringGraph() {
  const graph = new StateGraph(AgentAnnotation)
    .addNode("parseResume", parseResumeNode)
    .addNode("parseJob", parseJobNode)
    .addNode("computeScore", scoreNode)
    .addNode("improve", improveNode)
    .addNode("finalReport", finalReportNode)
    .addEdge(START, "parseResume")
    .addEdge("parseResume", "parseJob")
    .addEdge("parseJob", "computeScore")
    .addConditionalEdges("computeScore", routeAfterScore, {
      improve: "improve",
      finalReport: "finalReport",
    })
    .addEdge("improve", "finalReport")
    .addEdge("finalReport", END);

  return graph.compile();
}

let compiledGraph: ReturnType<typeof buildHiringGraph> | null = null;

export function getHiringGraph() {
  if (!compiledGraph) {
    compiledGraph = buildHiringGraph();
  }
  return compiledGraph;
}

export async function runAgentWorkflow(
  resumeText: string,
  jobText: string
): Promise<AnalysisResult> {
  const start = Date.now();
  const graph = getHiringGraph();

  const finalState = await graph.invoke({
    resumeText,
    jobText,
    errors: [],
  });

  return buildAnalysisResult(finalState, start);
}

function buildAnalysisResult(
  finalState: typeof AgentAnnotation.State,
  start: number
): AnalysisResult {
  if (!finalState.resume || !finalState.job || !finalState.score || !finalState.report) {
    const uniqueErrors = [...new Set(finalState.errors)];
    throw new Error(
      toUserFacingMessage(
        uniqueErrors[0],
        "Analysis could not be completed. Please try again."
      )
    );
  }

  return {
    resume: finalState.resume,
    job: finalState.job,
    score: finalState.score,
    improvements: finalState.improvements,
    report: finalState.report,
    metadata: {
      mode: "agent",
      model: getLLM().getDefaultModel(),
      provider: getLLM().name,
      processingMs: Date.now() - start,
    },
  };
}

export async function* runAgentWorkflowStream(
  resumeText: string,
  jobText: string
): AsyncGenerator<WorkflowStreamEvent> {
  const start = Date.now();
  const graph = getHiringGraph();
  const seenSteps = new Set<string>();
  let scoreSent = false;
  let finalState: typeof AgentAnnotation.State | null = null;

  const stream = await graph.stream(
    { resumeText, jobText, errors: [] },
    { streamMode: "values" }
  );

  for await (const state of stream) {
    finalState = state;

    if (state.currentStep && !seenSteps.has(state.currentStep)) {
      seenSteps.add(state.currentStep);
      yield {
        event: "step",
        step: state.currentStep,
        label: STEP_LABELS[state.currentStep] ?? state.currentStep,
      };
    }

    if (state.score && !scoreSent) {
      scoreSent = true;
      yield { event: "score", score: state.score };
    }
  }

  if (!finalState) {
    throw new Error("Agent workflow incomplete: no output");
  }

  yield { event: "done", result: buildAnalysisResult(finalState, start) };
}
