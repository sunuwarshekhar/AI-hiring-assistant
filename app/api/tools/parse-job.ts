import { z } from "zod";
import { chatJSON } from "@/lib/llm/model";
import { EXTRACTION_PROMPT, SYSTEM_PROMPT } from "@/lib/prompts/system";
import { registerTool } from "@/lib/tools/registry";
import { sanitizeJobRaw } from "@/lib/validation/coerce";
import { JobSchema, type Job } from "@/types/ai";

const ParseJobArgs = z.object({
  jobText: z.string().min(1),
});

export async function parseJob(jobText: string): Promise<Job> {
  const raw = await chatJSON<unknown>(
    [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "system", content: EXTRACTION_PROMPT },
      {
        role: "user",
        content: `Extract job description data as JSON with EXACT types:
- title: string (required)
- company: string or omit if unknown (never null)
- description: string (required)
- requiredSkills: string[]
- preferredSkills: string[]
- experienceYears: number or omit (never a string)
- education: single string summary or omit (never an object, never null)

Job Description:
${jobText}`,
      },
    ],
    { jsonMode: true },
  );

  return JobSchema.parse(sanitizeJobRaw(raw));
}

registerTool({
  name: "parse_job",
  description: "Extract structured data from a job description",
  argsSchema: ParseJobArgs,
  execute: async (args) => parseJob(args.jobText),
});
