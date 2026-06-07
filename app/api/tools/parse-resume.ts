import { z } from "zod";
import { chatJSON } from "@/lib/llm/model";
import { EXTRACTION_PROMPT, SYSTEM_PROMPT } from "@/lib/prompts/system";
import { registerTool } from "@/lib/tools/registry";
import { sanitizeResumeRaw } from "@/lib/validation/coerce";
import { ResumeSchema, type Resume } from "@/types/ai";

const ParseResumeArgs = z.object({
  resumeText: z.string().min(1),
});

export async function parseResume(resumeText: string): Promise<Resume> {
  const raw = await chatJSON<unknown>(
    [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "system", content: EXTRACTION_PROMPT },
      {
        role: "user",
        content: `Extract resume data as JSON with EXACT types:
- name, email, phone, summary: string or omit (never null)
- skills: array of { name: string, level?: "beginner"|"intermediate"|"advanced"|"expert", years?: number }
  Omit level/years if unknown — never set them to null
- experience: array of { company: string, title: string, duration?: string, highlights?: string[] }
- education: array of { institution: string, degree?: string, field?: string, year?: string }

Resume:
${resumeText}`,
      },
    ],
    { jsonMode: true }
  );

  return ResumeSchema.parse({
    ...sanitizeResumeRaw(raw) as Record<string, unknown>,
    rawText: resumeText,
  });
}

registerTool({
  name: "parse_resume",
  description: "Extract structured candidate data from raw resume text",
  argsSchema: ParseResumeArgs,
  execute: async (args) => parseResume(args.resumeText),
});
