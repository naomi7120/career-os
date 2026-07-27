export const JOB_ANALYSIS_VERSION = 1 as const;

export const JOB_ROLE_LEVELS = [
  "internship",
  "entry",
  "mid",
  "senior",
  "lead",
  "unknown",
] as const;

export const JOB_COMPANY_TYPES = [
  "large_tech",
  "state_owned",
  "financial",
  "multinational",
  "private",
  "startup",
  "unknown",
] as const;

export type JobRoleLevel = (typeof JOB_ROLE_LEVELS)[number];
export type JobCompanyType = (typeof JOB_COMPANY_TYPES)[number];

export type JobAnalysisEvidence = {
  claim: string;
  quote: string;
};

export type JobAnalysis = {
  version: typeof JOB_ANALYSIS_VERSION;
  analyzedAt: string;
  summary: string;
  roleProfile: {
    category: string;
    subcategory: string;
    level: JobRoleLevel;
    companyType: JobCompanyType;
  };
  coreResponsibilities: string[];
  mustHaves: string[];
  niceToHaves: string[];
  skills: string[];
  keywords: string[];
  successMetrics: string[];
  difficulty: {
    score: number;
    reasons: string[];
  };
  interviewFocus: string[];
  warnings: string[];
  evidence: JobAnalysisEvidence[];
  confidence: number;
};

export type AnalyzeJobResult = {
  job: Job;
  analysis: JobAnalysis;
  cached: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function parseStoredJobAnalysis(value: unknown): JobAnalysis | null {
  if (!isRecord(value)) {
    return null;
  }

  const roleProfile = value.roleProfile;
  const difficulty = value.difficulty;
  const evidence = value.evidence;

  if (
    value.version !== JOB_ANALYSIS_VERSION ||
    typeof value.analyzedAt !== "string" ||
    typeof value.summary !== "string" ||
    typeof value.confidence !== "number" ||
    !isRecord(roleProfile) ||
    typeof roleProfile.category !== "string" ||
    typeof roleProfile.subcategory !== "string" ||
    !JOB_ROLE_LEVELS.some((level) => level === roleProfile.level) ||
    !JOB_COMPANY_TYPES.some(
      (companyType) => companyType === roleProfile.companyType,
    ) ||
    !isStringArray(value.coreResponsibilities) ||
    !isStringArray(value.mustHaves) ||
    !isStringArray(value.niceToHaves) ||
    !isStringArray(value.skills) ||
    !isStringArray(value.keywords) ||
    !isStringArray(value.successMetrics) ||
    !isRecord(difficulty) ||
    typeof difficulty.score !== "number" ||
    !isStringArray(difficulty.reasons) ||
    !isStringArray(value.interviewFocus) ||
    !isStringArray(value.warnings) ||
    !Array.isArray(evidence) ||
    !evidence.every(
      (item) =>
        isRecord(item) &&
        typeof item.claim === "string" &&
        typeof item.quote === "string",
    )
  ) {
    return null;
  }

  return value as JobAnalysis;
}
import type { Job } from "@/types/job";
