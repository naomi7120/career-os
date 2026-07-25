import type { JobImportDraft } from "@/types/job-import";

export const JOB_IMPORT_MAX_FILE_SIZE = 10 * 1024 * 1024;
export const JOB_IMPORT_ACCEPTED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export class JobImportValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JobImportValidationError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readString(value: unknown, field: string) {
  if (typeof value !== "string") {
    throw new JobImportValidationError(`AI 返回的 ${field} 必须是字符串`);
  }

  return value;
}

function readNullableInteger(value: unknown, field: string) {
  if (value === null) {
    return null;
  }

  if (!Number.isInteger(value)) {
    throw new JobImportValidationError(
      `AI 返回的 ${field} 必须是整数或 null`,
    );
  }

  return value as number;
}

function readStringArray(value: unknown, field: string) {
  if (
    !Array.isArray(value) ||
    !value.every((item) => typeof item === "string")
  ) {
    throw new JobImportValidationError(
      `AI 返回的 ${field} 必须是字符串数组`,
    );
  }

  return value;
}

export function isAcceptedJobImageType(
  value: string,
): value is (typeof JOB_IMPORT_ACCEPTED_TYPES)[number] {
  return JOB_IMPORT_ACCEPTED_TYPES.some((type) => type === value);
}

export function parseJobImportDraft(value: unknown): JobImportDraft {
  if (!isRecord(value)) {
    throw new JobImportValidationError("AI 返回结果必须是 JSON 对象");
  }

  const aiAnalysis = value.aiAnalysis;

  if (!isRecord(aiAnalysis)) {
    throw new JobImportValidationError("AI 返回的 aiAnalysis 必须是对象");
  }

  const confidence = aiAnalysis.confidence;

  if (
    typeof confidence !== "number" ||
    !Number.isFinite(confidence) ||
    confidence < 0 ||
    confidence > 1
  ) {
    throw new JobImportValidationError(
      "AI 返回的 aiAnalysis.confidence 必须在 0 到 1 之间",
    );
  }

  if (value.sourceType !== "screenshot") {
    throw new JobImportValidationError(
      'AI 返回的 sourceType 必须是 "screenshot"',
    );
  }

  if (value.status !== "saved") {
    throw new JobImportValidationError('AI 返回的 status 必须是 "saved"');
  }

  if (value.priority !== "medium") {
    throw new JobImportValidationError(
      'AI 返回的 priority 必须是 "medium"',
    );
  }

  return {
    title: readString(value.title, "title"),
    companyName: readString(value.companyName, "companyName"),
    platform: readString(value.platform, "platform"),
    sourceType: "screenshot",
    location: readString(value.location, "location"),
    employmentType: readString(value.employmentType, "employmentType"),
    salaryRaw: readString(value.salaryRaw, "salaryRaw"),
    salaryMin: readNullableInteger(value.salaryMin, "salaryMin"),
    salaryMax: readNullableInteger(value.salaryMax, "salaryMax"),
    salaryMonths: readNullableInteger(value.salaryMonths, "salaryMonths"),
    experienceRequirement: readString(
      value.experienceRequirement,
      "experienceRequirement",
    ),
    educationRequirement: readString(
      value.educationRequirement,
      "educationRequirement",
    ),
    description: readString(value.description, "description"),
    requirements: readStringArray(value.requirements, "requirements"),
    benefits: readStringArray(value.benefits, "benefits"),
    status: "saved",
    priority: "medium",
    notes: readString(value.notes, "notes"),
    aiSummary: readString(value.aiSummary, "aiSummary"),
    aiAnalysis: {
      confidence,
      rawText: readString(aiAnalysis.rawText, "aiAnalysis.rawText"),
      warnings: readStringArray(
        aiAnalysis.warnings,
        "aiAnalysis.warnings",
      ),
    },
  };
}

export function parseTaskInputData(value: unknown) {
  if (!isRecord(value)) {
    throw new JobImportValidationError("任务缺少截图信息");
  }

  const { imageUrl, fileName, mimeType } = value;

  if (
    typeof imageUrl !== "string" ||
    !/^https?:\/\//i.test(imageUrl) ||
    typeof fileName !== "string" ||
    fileName === "" ||
    typeof mimeType !== "string" ||
    !isAcceptedJobImageType(mimeType)
  ) {
    throw new JobImportValidationError("任务中的截图信息无效");
  }

  return { imageUrl, fileName, mimeType };
}
