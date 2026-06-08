import { toUserFacingMessage } from "@/lib/llm/rateLimit";
import type { AnalysisResult, MatchScore } from "@/types/ai";
import type { WorkflowStreamEvent } from "@/lib/stream/events";

export interface StreamCallbacks {
  onStep?: (step: string, label: string) => void;
  onScore?: (score: MatchScore) => void;
  onDone?: (result: AnalysisResult) => void;
}

function parseSseBlock(block: string): { event: string; data: string } | null {
  const lines = block.split("\n");
  let event = "message";
  let data = "";

  for (const line of lines) {
    if (line.startsWith("event: ")) event = line.slice(7).trim();
    if (line.startsWith("data: ")) data = line.slice(6);
  }

  if (!data) return null;
  return { event, data };
}

function dispatchEvent(event: string, payload: unknown, callbacks: StreamCallbacks): void {
  if (event === "error") {
    const { message } = payload as { message: string };
    throw new Error(toUserFacingMessage(message, "Analysis failed"));
  }
  if (event === "step") {
    const { step, label } = payload as { step: string; label: string };
    callbacks.onStep?.(step, label);
    return;
  }
  if (event === "score") {
    callbacks.onScore?.(payload as MatchScore);
    return;
  }
  if (event === "done") {
    callbacks.onDone?.((payload as { result: AnalysisResult }).result);
  }
}

export async function streamAnalysis(
  resumeText: string,
  jobText: string,
  callbacks: StreamCallbacks
): Promise<void> {
  const res = await fetch("/api/ai/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resumeText, jobText }),
  });

  if (!res.ok) {
    const data = (await res.json()) as { error?: string };
    throw new Error(toUserFacingMessage(data.error, "Analysis failed"));
  }

  if (!res.body) {
    throw new Error("No response stream");
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      if (!block.trim()) continue;
      const parsed = parseSseBlock(block);
      if (!parsed) continue;
      dispatchEvent(parsed.event, JSON.parse(parsed.data), callbacks);
    }
  }
}

export type { WorkflowStreamEvent };
