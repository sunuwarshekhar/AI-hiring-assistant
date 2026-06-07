import { z } from "zod";
import { chatJSON } from "@/lib/llm/model";
import { SYSTEM_PROMPT } from "@/lib/prompts/system";
import { registerTool } from "@/lib/tools/registry";
import { sanitizeImprovementRaw } from "@/lib/validation/coerce";
import {
  ImprovementSchema,
  JobSchema,
  MatchScoreSchema,
  ResumeSchema,
  type Improvement,
} from "@/types/ai";

const SuggestImprovementsArgs = z.object({
  resume: ResumeSchema,
  job: JobSchema,
  score: MatchScoreSchema,
});

export async function suggestImprovements(
  resume: z.infer<typeof ResumeSchema>,
  job: z.infer<typeof JobSchema>,
  score: z.infer<typeof MatchScoreSchema>
): Promise<Improvement> {
  const raw = await chatJSON<unknown>(
    [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `Analyze skill gaps and suggest improvements. Return JSON with EXACT types:
- missingSkills: string[] (skill names only, not objects)
- suggestions: string[] (plain text, not objects)
- trainingResources: string[] or omit (course/resource names as strings, not objects)
- gapAnalysis: single string (not an array)

Resume:
${JSON.stringify(resume, null, 2)}

Job:
${JSON.stringify(job, null, 2)}

Score:
${JSON.stringify(score, null, 2)}`,
      },
    ],
    { jsonMode: true }
  );

  return ImprovementSchema.parse(sanitizeImprovementRaw(raw));
}

registerTool({
  name: "suggest_improvements",
  description: "Generate skill gap analysis and improvement suggestions",
  argsSchema: SuggestImprovementsArgs,
  execute: async (args) => {
    const parsed = SuggestImprovementsArgs.parse(args);
    return suggestImprovements(parsed.resume, parsed.job, parsed.score);
  },
});
