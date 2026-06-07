import { z } from "zod";
import { chatJSON } from "@/lib/llm/model";
import { REPORT_PROMPT, SYSTEM_PROMPT } from "@/lib/prompts/system";
import { deriveRecommendationFromScore } from "@/lib/scoring/recommendation";
import { registerTool } from "@/lib/tools/registry";
import {
  HiringReportSchema,
  ImprovementSchema,
  JobSchema,
  MatchScoreSchema,
  ResumeSchema,
  type HiringReport,
} from "@/types/ai";

const GenerateReportArgs = z.object({
  resume: ResumeSchema,
  job: JobSchema,
  score: MatchScoreSchema,
  improvements: ImprovementSchema.optional(),
});

function buildCompactReportContext(
  resume: z.infer<typeof ResumeSchema>,
  job: z.infer<typeof JobSchema>,
  score: z.infer<typeof MatchScoreSchema>,
  improvements?: z.infer<typeof ImprovementSchema>
): string {
  const lines = [
    `Candidate: ${resume.name ?? "Unknown"}`,
    resume.summary ? `Summary: ${resume.summary}` : "",
    `Skills: ${resume.skills.map((s) => s.name).join(", ") || "none listed"}`,
    `Experience: ${
      resume.experience.map((e) => `${e.title} at ${e.company}`).join("; ") || "none listed"
    }`,
    `Job: ${job.title}${job.company ? ` at ${job.company}` : ""}`,
    `Required skills: ${job.requiredSkills.join(", ") || "none listed"}`,
    `Score — overall ${score.overall}, skills ${score.skillMatch}, experience ${score.experienceMatch}, education ${score.educationMatch}`,
    `Matched skills: ${score.matchedSkills.join(", ")}`,
    `Missing skills: ${score.missingSkills.join(", ")}`,
    `Reasoning: ${score.reasoning}`,
  ];

  if (improvements) {
    lines.push(`Gap analysis: ${improvements.gapAnalysis}`);
    lines.push(`Suggestions: ${improvements.suggestions.join("; ")}`);
  }

  return lines.filter(Boolean).join("\n");
}

export async function generateReport(
  resume: z.infer<typeof ResumeSchema>,
  job: z.infer<typeof JobSchema>,
  score: z.infer<typeof MatchScoreSchema>,
  improvements?: z.infer<typeof ImprovementSchema>
): Promise<HiringReport> {
  const raw = await chatJSON<unknown>(
    [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "system", content: REPORT_PROMPT },
      {
        role: "user",
        content: `Generate a hiring report. Return JSON with: summary, strengths (string[]), weaknesses (string[]), interviewQuestions? (string[]), nextSteps (string[]). Do not include recommendation or confidence — those are set from the match score.

${buildCompactReportContext(resume, job, score, improvements)}`,
      },
    ],
    { jsonMode: true }
  );

  const narrative = HiringReportSchema.omit({ recommendation: true, confidence: true }).parse(raw);
  const decision = deriveRecommendationFromScore(score.overall);

  return {
    ...narrative,
    ...decision,
  };
}

registerTool({
  name: "generate_report",
  description: "Generate final hiring recommendation report",
  argsSchema: GenerateReportArgs,
  execute: async (args) => {
    const parsed = GenerateReportArgs.parse(args);
    return generateReport(parsed.resume, parsed.job, parsed.score, parsed.improvements);
  },
});
