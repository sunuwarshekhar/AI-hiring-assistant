import { z } from "zod";

/** Treat null / empty string as undefined for optional string fields. */
export function optionalString() {
  return z.preprocess(
    (val) => (val === null || val === undefined || val === "" ? undefined : val),
    z.string().optional()
  );
}

/** Coerce string or numeric LLM output into an optional number. */
export function optionalNumber() {
  return z.preprocess((val) => {
    if (val === null || val === undefined || val === "") return undefined;
    if (typeof val === "string") {
      const parsed = Number(val.replace(/[^0-9.]/g, ""));
      return Number.isFinite(parsed) ? parsed : undefined;
    }
    if (typeof val === "number" && Number.isFinite(val)) return val;
    return undefined;
  }, z.number().optional());
}

/** Coerce string or numeric LLM output into a required number. */
export function requiredNumber(min?: number, max?: number) {
  let schema = z.number();
  if (min !== undefined) schema = schema.min(min);
  if (max !== undefined) schema = schema.max(max);

  return z.preprocess((val) => {
    if (typeof val === "string") {
      const parsed = Number(val.replace(/[^0-9.]/g, ""));
      return Number.isFinite(parsed) ? parsed : val;
    }
    return val;
  }, schema);
}

/** Accept a string or object (LLMs often return structured education). */
export function optionalFlexibleString() {
  return z.preprocess((val) => {
    if (val === null || val === undefined || val === "") return undefined;
    if (typeof val === "object") {
      const obj = val as Record<string, unknown>;
      const parts = [obj.degree, obj.field, obj.level, obj.requirement, obj.description]
        .filter((p) => typeof p === "string" && p.length > 0);
      return parts.length > 0 ? parts.join(", ") : JSON.stringify(val);
    }
    return String(val);
  }, z.string().optional());
}

/** Default empty array when LLM returns null. */
export function stringArray() {
  return z.preprocess(
    (val) => (val === null || val === undefined ? [] : val),
    z.array(z.string()).default([])
  );
}

const ITEM_STRING_KEYS = [
  "name",
  "skill",
  "title",
  "value",
  "label",
  "resource",
  "course",
  "url",
  "link",
  "description",
  "text",
  "suggestion",
];

function toItemString(item: unknown): string | null {
  if (typeof item === "string" && item.trim()) return item.trim();
  if (typeof item === "number" && Number.isFinite(item)) return String(item);
  if (item && typeof item === "object" && !Array.isArray(item)) {
    const o = item as Record<string, unknown>;
    for (const key of ITEM_STRING_KEYS) {
      if (typeof o[key] === "string" && o[key]) return (o[key] as string).trim();
    }
    const parts = ITEM_STRING_KEYS.map((k) => o[k]).filter(
      (v) => typeof v === "string" && v
    ) as string[];
    if (parts.length > 0) return parts.join(" — ");
  }
  return null;
}

function normalizeStringArray(val: unknown): string[] {
  const arr =
    val === null || val === undefined ? [] : Array.isArray(val) ? val : [val];
  return arr.map(toItemString).filter((s): s is string => s !== null);
}

/** String array that accepts LLM objects like { name: "TypeScript" }. */
export function skillStringArray() {
  return z.preprocess(
    (val) => normalizeStringArray(val),
    z.array(z.string()).default([])
  );
}

/** String array accepting objects; used for suggestions, resources, etc. */
export function flexibleStringArray() {
  return z.preprocess(
    (val) => normalizeStringArray(val),
    z.array(z.string()).default([])
  );
}

/** Optional string array; undefined when empty or null. */
export function optionalFlexibleStringArray() {
  return z.preprocess((val) => {
    if (val === null || val === undefined) return undefined;
    const items = normalizeStringArray(val);
    return items.length > 0 ? items : undefined;
  }, z.array(z.string()).optional());
}

/** Required string; joins arrays and stringifies objects. */
export function flexibleString(fallback = "No reasoning provided") {
  return z.preprocess((val) => {
    if (val === null || val === undefined || val === "") return fallback;
    if (Array.isArray(val)) {
      return val.map((v) => (typeof v === "string" ? v : JSON.stringify(v))).join(" ");
    }
    if (typeof val === "object") return JSON.stringify(val);
    return String(val);
  }, z.string().min(1));
}

function extractScoreNumber(val: unknown): number | undefined {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const parsed = Number(val.replace(/[^0-9.]/g, ""));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

/** Required string; falls back when LLM returns null. */
export function requiredString(fallback = "") {
  return z.preprocess(
    (val) => (val === null || val === undefined ? fallback : String(val)),
    z.string().min(1)
  );
}

const LEVEL_ALIASES: Record<string, "beginner" | "intermediate" | "advanced" | "expert"> = {
  beginner: "beginner",
  novice: "beginner",
  junior: "beginner",
  entry: "beginner",
  intermediate: "intermediate",
  mid: "intermediate",
  advanced: "advanced",
  senior: "advanced",
  expert: "expert",
  master: "expert",
};

/** Optional enum; null/invalid values become undefined. */
export function optionalEnum<T extends readonly [string, ...string[]]>(values: T) {
  const allowed = new Set(values as readonly string[]);
  return z.preprocess((val) => {
    if (val === null || val === undefined || val === "") return undefined;
    if (typeof val !== "string") return undefined;
    const normalized = val.toLowerCase().trim().replace(/\s+/g, "_");
    if (allowed.has(normalized)) return normalized;
    return LEVEL_ALIASES[normalized];
  }, z.enum(values).optional());
}

function stripNulls<T extends Record<string, unknown>>(obj: T): T {
  const out = { ...obj };
  for (const key of Object.keys(out)) {
    if (out[key] === null) delete out[key];
  }
  return out;
}

function sanitizeSkillEntry(skill: unknown): Record<string, unknown> | null {
  if (typeof skill === "string" && skill.trim()) {
    return { name: skill.trim() };
  }
  if (!skill || typeof skill !== "object" || Array.isArray(skill)) return null;

  const s = stripNulls({ ...(skill as Record<string, unknown>) });
  if (typeof s.name !== "string" || !s.name.trim()) return null;

  if (typeof s.years === "string") {
    const parsed = Number(s.years.replace(/[^0-9.]/g, ""));
    s.years = Number.isFinite(parsed) ? parsed : undefined;
    if (s.years === undefined) delete s.years;
  }

  return s;
}

/** Normalize raw LLM resume JSON before schema validation. */
export function sanitizeResumeRaw(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;

  const obj = stripNulls({ ...(raw as Record<string, unknown>) });

  if (obj.skills === null) {
    obj.skills = [];
  } else if (Array.isArray(obj.skills)) {
    obj.skills = obj.skills
      .map(sanitizeSkillEntry)
      .filter((s): s is Record<string, unknown> => s !== null);
  }

  if (obj.experience === null) {
    obj.experience = [];
  } else if (Array.isArray(obj.experience)) {
    obj.experience = obj.experience
      .filter((e) => e && typeof e === "object" && !Array.isArray(e))
      .map((e) => stripNulls({ ...(e as Record<string, unknown>) }));
  }

  if (obj.education === null) {
    obj.education = [];
  } else if (Array.isArray(obj.education)) {
    obj.education = obj.education
      .filter((e) => e && typeof e === "object" && !Array.isArray(e))
      .map((e) => stripNulls({ ...(e as Record<string, unknown>) }));
  }

  return obj;
}

/** Normalize raw LLM job JSON before schema validation. */
export function sanitizeJobRaw(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;

  const obj = { ...(raw as Record<string, unknown>) };

  if (obj.company === null) delete obj.company;

  if (typeof obj.experienceYears === "string") {
    const parsed = Number(obj.experienceYears.replace(/[^0-9.]/g, ""));
    obj.experienceYears = Number.isFinite(parsed) ? parsed : undefined;
  }

  if (obj.education !== null && obj.education !== undefined && typeof obj.education === "object") {
    const edu = obj.education as Record<string, unknown>;
    const parts = [edu.degree, edu.field, edu.level, edu.requirement]
      .filter((p) => typeof p === "string" && p.length > 0);
    obj.education = parts.length > 0 ? parts.join(", ") : JSON.stringify(obj.education);
  }

  if (obj.requiredSkills === null) obj.requiredSkills = [];
  if (obj.preferredSkills === null) obj.preferredSkills = [];

  return obj;
}

const SCORE_FIELD_ALIASES: Record<string, string> = {
  overallScore: "overall",
  totalScore: "overall",
  matchScore: "overall",
  total: "overall",
  skill_match: "skillMatch",
  skillsMatch: "skillMatch",
  skills_match: "skillMatch",
  experience_match: "experienceMatch",
  education_match: "educationMatch",
};

/** Normalize raw LLM score JSON before schema validation. */
export function sanitizeScoreRaw(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;

  const obj = { ...(raw as Record<string, unknown>) };

  // Flatten nested scores object: { scores: { overall: 80, ... } }
  if (obj.scores && typeof obj.scores === "object" && !Array.isArray(obj.scores)) {
    Object.assign(obj, obj.scores as Record<string, unknown>);
    delete obj.scores;
  }

  // Apply field name aliases
  for (const [alias, target] of Object.entries(SCORE_FIELD_ALIASES)) {
    if (obj[target] === undefined && obj[alias] !== undefined) {
      obj[target] = obj[alias];
    }
  }

  // Coerce score numbers
  for (const key of ["overall", "skillMatch", "experienceMatch", "educationMatch"]) {
    const num = extractScoreNumber(obj[key]);
    if (num !== undefined) obj[key] = num;
  }

  // Derive overall from sub-scores if missing
  if (obj.overall === undefined) {
    const parts = ["skillMatch", "experienceMatch", "educationMatch"]
      .map((k) => extractScoreNumber(obj[k]))
      .filter((n): n is number => n !== undefined);
    if (parts.length > 0) {
      obj.overall = Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);
    }
  }

  // Normalize skill lists (objects → strings)
  for (const key of ["matchedSkills", "missingSkills"]) {
    obj[key] = normalizeStringArray(obj[key]);
  }

  // reasoning: array → joined string
  if (Array.isArray(obj.reasoning)) {
    obj.reasoning = obj.reasoning
      .map((v) => (typeof v === "string" ? v : JSON.stringify(v)))
      .join(" ");
  }

  return obj;
}

/** Normalize raw LLM improvement JSON before schema validation. */
export function sanitizeImprovementRaw(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;

  const obj = { ...(raw as Record<string, unknown>) };

  for (const key of ["missingSkills", "suggestions", "trainingResources"]) {
    if (obj[key] !== undefined && obj[key] !== null) {
      const items = normalizeStringArray(obj[key]);
      obj[key] = items.length > 0 ? items : key === "trainingResources" ? undefined : [];
    }
  }

  if (Array.isArray(obj.gapAnalysis)) {
    obj.gapAnalysis = obj.gapAnalysis
      .map((v) => (typeof v === "string" ? v : JSON.stringify(v)))
      .join(" ");
  } else if (obj.gapAnalysis && typeof obj.gapAnalysis === "object") {
    obj.gapAnalysis = JSON.stringify(obj.gapAnalysis);
  }

  return obj;
}
