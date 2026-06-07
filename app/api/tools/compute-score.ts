import { z } from "zod";
import { chatJSON } from "@/lib/llm/model";
import { SCORING_PROMPT, SYSTEM_PROMPT } from "@/lib/prompts/system";
import { registerTool } from "@/lib/tools/registry";
import { sanitizeScoreRaw } from "@/lib/validation/coerce";
import {
  JobSchema,
  MatchScoreSchema,
  ResumeSchema,
  type MatchScore,
} from "@/types/ai";

const ComputeScoreArgs = z.object({
  resume: ResumeSchema,
  job: JobSchema,
});

export async function computeScore(
  resume: z.infer<typeof ResumeSchema>,
  job: z.infer<typeof JobSchema>,
): Promise<MatchScore> {
  const raw = await chatJSON<unknown>(
    [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "system", content: SCORING_PROMPT },
      {
        role: "user",
        content: `Score this candidate against the job. Return JSON with EXACT types:
- overall, skillMatch, experienceMatch, educationMatch: numbers 0-100 (required)
- matchedSkills: string[] (skill names only, not objects)
- missingSkills: string[] — ONLY skills from the job's requiredSkills/preferredSkills that the candidate lacks
- reasoning: single string (not an array)

Resume:
${JSON.stringify(resume, null, 2)}

Job:
${JSON.stringify(job, null, 2)}`,
      },
    ],
    { jsonMode: true },
  );
  return MatchScoreSchema.parse(sanitizeScoreRaw(raw));
}

registerTool({
  name: "compute_score",
  description: "Compute match score between parsed resume and job",
  argsSchema: ComputeScoreArgs,
  execute: async (args) => {
    const parsed = ComputeScoreArgs.parse(args);
    return computeScore(parsed.resume, parsed.job);
  },
});
