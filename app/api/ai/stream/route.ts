import { toUserFacingMessage } from "@/lib/llm/rateLimit";
import { NextRequest } from "next/server";
import { z } from "zod";
import "@/app/api/tools/parse-resume";
import "@/app/api/tools/parse-job";
import "@/app/api/tools/compute-score";
import "@/app/api/tools/suggest-improvements";
import "@/app/api/tools/generate-report";
import { runAgentWorkflowStream } from "@/lib/agents/graph";
import { formatSse } from "@/lib/stream/events";
import { AnalysisResultSchema } from "@/types/ai";

export const maxDuration = 120;

const AIRequestSchema = z.object({
  resumeText: z.string().min(10, "Resume text must be at least 10 characters"),
  jobText: z.string().min(10, "Job description must be at least 10 characters"),
});

export async function POST(req: NextRequest) {
  let body: z.infer<typeof AIRequestSchema>;

  try {
    body = AIRequestSchema.parse(await req.json());
  } catch (error) {
    if (error instanceof z.ZodError) {
      return Response.json(
        { error: "Validation failed", details: error.flatten() },
        { status: 400 }
      );
    }
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: "step" | "score" | "done" | "error", data: unknown) => {
        controller.enqueue(encoder.encode(formatSse(event, data)));
      };

      try {
        for await (const evt of runAgentWorkflowStream(body.resumeText, body.jobText)) {
          if (evt.event === "step") {
            send("step", { step: evt.step, label: evt.label });
          } else if (evt.event === "score") {
            send("score", evt.score);
          } else {
            const validated = AnalysisResultSchema.parse(evt.result);
            send("done", { result: validated });
          }
        }
        controller.close();
      } catch (error) {
        const message = toUserFacingMessage(error, "Analysis failed");
        send("error", { message });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
