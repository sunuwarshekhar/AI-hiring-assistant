import { toUserFacingMessage } from "@/lib/llm/rateLimit";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import "@/app/api/tools/parse-resume";
import "@/app/api/tools/parse-job";
import "@/app/api/tools/compute-score";
import "@/app/api/tools/suggest-improvements";
import "@/app/api/tools/generate-report";
import { orchestrate } from "@/lib/orchestrator";
import { AnalysisResultSchema } from "@/types/ai";

export const maxDuration = 120;

const AIRequestSchema = z.object({
  resumeText: z.string().min(10, "Resume text must be at least 10 characters"),
  jobText: z.string().min(10, "Job description must be at least 10 characters"),
});

export async function POST(req: NextRequest) {
  try {
    const body = AIRequestSchema.parse(await req.json());
    const result = await orchestrate({
      resumeText: body.resumeText,
      jobText: body.jobText,
    });

    const validated = AnalysisResultSchema.parse(result);
    return NextResponse.json(validated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Validation failed", details: error.flatten() },
        { status: 400 }
      );
    }

    const message = toUserFacingMessage(error, "Analysis failed");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    service: "AI Hiring Intelligence System (Local)",
    version: "1.0.0",
    endpoints: {
      analyze: "POST /api/ai",
      analyzeStream: "POST /api/ai/stream",
    },
  });
}
