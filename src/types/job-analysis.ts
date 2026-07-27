import type { Job } from "@/types/job";

export const JOB_ANALYSIS_VERSION = 2 as const;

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

export const JOB_PREPARATION_PRIORITIES = ["high", "medium", "low"] as const;
export const JOB_RISK_LEVELS = ["high", "medium", "low"] as const;
export const JOB_ANALYSIS_BASIS_TYPES = ["explicit", "inferred"] as const;

export type JobRoleLevel = (typeof JOB_ROLE_LEVELS)[number];
export type JobCompanyType = (typeof JOB_COMPANY_TYPES)[number];
export type JobPreparationPriority =
  (typeof JOB_PREPARATION_PRIORITIES)[number];
export type JobRiskLevel = (typeof JOB_RISK_LEVELS)[number];
export type JobAnalysisBasis = (typeof JOB_ANALYSIS_BASIS_TYPES)[number];

export type JobRecommendationReason = {
  name: string;
  score: number;
  reason: string;
};

export type JobRealWorkItem = {
  name: string;
  description: string;
};

export type JobCapabilityWeight = {
  name: string;
  level: number;
  reason: string;
};

export type JobPreparationItem = {
  name: string;
  priority: JobPreparationPriority;
  action: string;
  estimatedTime: string;
};

export type JobInterviewQuestion = {
  question: string;
  whyAsked: string;
  preparationTip: string;
};

export type JobRisk = {
  name: string;
  level: JobRiskLevel;
  reason: string;
  basis: JobAnalysisBasis;
};

export type JobAnalysisEvidence = {
  claim: string;
  quote: string;
};

export type JobAnalysis = {
  version: typeof JOB_ANALYSIS_VERSION;
  analyzedAt: string;
  jobPortrait: string;
  roleProfile: {
    category: string;
    subcategory: string;
    level: JobRoleLevel;
    companyType: JobCompanyType;
  };
  recommendation: {
    score: number;
    verdict: string;
    reasons: JobRecommendationReason[];
  };
  realWork: JobRealWorkItem[];
  capabilities: JobCapabilityWeight[];
  competition: {
    score: number;
    summary: string;
    reasons: string[];
    keyFilters: string[];
  };
  preparation: {
    estimatedTime: string;
    strategy: string;
    items: JobPreparationItem[];
  };
  interviewQuestions: JobInterviewQuestion[];
  risks: JobRisk[];
  matchScore: number | null;
  matchReasons: string[];
  missingSkills: string[];
  confidence: number;
  warnings: string[];
  evidence: JobAnalysisEvidence[];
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

function isScore(value: unknown) {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 5
  );
}

function isRecommendationReason(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    isScore(value.score) &&
    typeof value.reason === "string"
  );
}

function isRealWorkItem(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.description === "string"
  );
}

function isCapability(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    isScore(value.level) &&
    typeof value.reason === "string"
  );
}

function isPreparationItem(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    JOB_PREPARATION_PRIORITIES.some(
      (priority) => priority === value.priority,
    ) &&
    typeof value.action === "string" &&
    typeof value.estimatedTime === "string"
  );
}

function isInterviewQuestion(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.question === "string" &&
    typeof value.whyAsked === "string" &&
    typeof value.preparationTip === "string"
  );
}

function isRisk(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    JOB_RISK_LEVELS.some((level) => level === value.level) &&
    typeof value.reason === "string" &&
    JOB_ANALYSIS_BASIS_TYPES.some((basis) => basis === value.basis)
  );
}

function isEvidence(value: unknown) {
  return (
    isRecord(value) &&
    typeof value.claim === "string" &&
    typeof value.quote === "string"
  );
}

export function parseStoredJobAnalysis(value: unknown): JobAnalysis | null {
  if (!isRecord(value)) {
    return null;
  }

  const roleProfile = value.roleProfile;
  const recommendation = value.recommendation;
  const competition = value.competition;
  const preparation = value.preparation;

  if (
    value.version !== JOB_ANALYSIS_VERSION ||
    typeof value.analyzedAt !== "string" ||
    typeof value.jobPortrait !== "string" ||
    !isRecord(roleProfile) ||
    typeof roleProfile.category !== "string" ||
    typeof roleProfile.subcategory !== "string" ||
    !JOB_ROLE_LEVELS.some((level) => level === roleProfile.level) ||
    !JOB_COMPANY_TYPES.some(
      (companyType) => companyType === roleProfile.companyType,
    ) ||
    !isRecord(recommendation) ||
    !isScore(recommendation.score) ||
    typeof recommendation.verdict !== "string" ||
    !Array.isArray(recommendation.reasons) ||
    !recommendation.reasons.every(isRecommendationReason) ||
    !Array.isArray(value.realWork) ||
    !value.realWork.every(isRealWorkItem) ||
    !Array.isArray(value.capabilities) ||
    !value.capabilities.every(isCapability) ||
    !isRecord(competition) ||
    !isScore(competition.score) ||
    typeof competition.summary !== "string" ||
    !isStringArray(competition.reasons) ||
    !isStringArray(competition.keyFilters) ||
    !isRecord(preparation) ||
    typeof preparation.estimatedTime !== "string" ||
    typeof preparation.strategy !== "string" ||
    !Array.isArray(preparation.items) ||
    !preparation.items.every(isPreparationItem) ||
    !Array.isArray(value.interviewQuestions) ||
    !value.interviewQuestions.every(isInterviewQuestion) ||
    !Array.isArray(value.risks) ||
    !value.risks.every(isRisk) ||
    (value.matchScore !== null &&
      (typeof value.matchScore !== "number" ||
        value.matchScore < 0 ||
        value.matchScore > 100)) ||
    !isStringArray(value.matchReasons) ||
    !isStringArray(value.missingSkills) ||
    typeof value.confidence !== "number" ||
    value.confidence < 0 ||
    value.confidence > 1 ||
    !isStringArray(value.warnings) ||
    !Array.isArray(value.evidence) ||
    !value.evidence.every(isEvidence)
  ) {
    return null;
  }

  return value as JobAnalysis;
}
