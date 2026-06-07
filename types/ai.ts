import { z } from "zod";
import {
  flexibleString,
  flexibleStringArray,
  optionalEnum,
  optionalFlexibleString,
  optionalFlexibleStringArray,
  optionalNumber,
  optionalString,
  requiredNumber,
  requiredString,
  skillStringArray,
  stringArray,
} from "@/lib/validation/coerce";

// ─── Level 1: Structured extraction schemas ───────────────────────────────────

export const SkillSchema = z.object({
  name: z.string(),
  level: optionalEnum(["beginner", "intermediate", "advanced", "expert"]),
  years: optionalNumber(),
});

export const ExperienceSchema = z.object({
  company: z.string(),
  title: z.string(),
  duration: optionalString(),
  highlights: stringArray(),
});

export const EducationSchema = z.object({
  institution: z.string(),
  degree: optionalString(),
  field: optionalString(),
  year: optionalString(),
});

export const ResumeSchema = z.object({
  name: optionalString(),
  email: optionalString(),
  phone: optionalString(),
  summary: optionalString(),
  skills: z.preprocess(
    (val) => (val === null || val === undefined ? [] : val),
    z.array(SkillSchema).default([])
  ),
  experience: z.preprocess(
    (val) => (val === null || val === undefined ? [] : val),
    z.array(ExperienceSchema).default([])
  ),
  education: z.preprocess(
    (val) => (val === null || val === undefined ? [] : val),
    z.array(EducationSchema).default([])
  ),
  rawText: optionalString(),
});

export const JobSchema = z.object({
  title: requiredString("Untitled Role"),
  company: optionalString(),
  description: requiredString("No description provided"),
  requiredSkills: stringArray(),
  preferredSkills: stringArray(),
  experienceYears: optionalNumber(),
  education: optionalFlexibleString(),
});

export const MatchScoreSchema = z.object({
  overall: requiredNumber(0, 100),
  skillMatch: requiredNumber(0, 100),
  experienceMatch: requiredNumber(0, 100),
  educationMatch: requiredNumber(0, 100),
  matchedSkills: skillStringArray(),
  missingSkills: skillStringArray(),
  reasoning: flexibleString(),
});

export const ImprovementSchema = z.object({
  missingSkills: skillStringArray(),
  suggestions: flexibleStringArray(),
  trainingResources: optionalFlexibleStringArray(),
  gapAnalysis: flexibleString("No gap analysis provided"),
});

export const HiringReportSchema = z.object({
  recommendation: z.preprocess(
    (val) => (typeof val === "string" ? val.toLowerCase().replace(/\s+/g, "_") : val),
    z.enum(["strong_hire", "hire", "maybe", "no_hire"])
  ),
  confidence: requiredNumber(0, 100),
  summary: z.string(),
  strengths: stringArray(),
  weaknesses: stringArray(),
  interviewQuestions: stringArray().optional(),
  nextSteps: stringArray(),
});

export const AnalysisResultSchema = z.object({
  resume: ResumeSchema,
  job: JobSchema,
  score: MatchScoreSchema,
  improvements: ImprovementSchema.optional(),
  report: HiringReportSchema,
  metadata: z
    .object({
      mode: z.literal("agent"),
      model: z.string(),
      provider: z.string().optional(),
      processingMs: z.number(),
    })
    .optional(),
});

export type Resume = z.infer<typeof ResumeSchema>;
export type Job = z.infer<typeof JobSchema>;
export type MatchScore = z.infer<typeof MatchScoreSchema>;
export type Improvement = z.infer<typeof ImprovementSchema>;
export type HiringReport = z.infer<typeof HiringReportSchema>;
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

const AgentStateSchema = z.object({
  resumeText: z.string(),
  jobText: z.string(),
  resume: ResumeSchema.optional(),
  job: JobSchema.optional(),
  score: MatchScoreSchema.optional(),
  improvements: ImprovementSchema.optional(),
  report: HiringReportSchema.optional(),
  errors: z.array(z.string()).default([]),
  currentStep: z.string().optional(),
});

export type AgentState = z.infer<typeof AgentStateSchema>;
