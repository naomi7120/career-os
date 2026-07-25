import {
  jobPriorityEnum,
  jobSourceTypeEnum,
  jobStatusEnum,
  jobs,
} from "@/db/schema";

type JobInsert = typeof jobs.$inferInsert;

export type JobCreateInput = Pick<
  JobInsert,
  "title" | "companyName" | "sourceType" | "status" | "priority"
> &
  Partial<
    Omit<JobInsert, "id" | "createdAt" | "updatedAt" | "title" | "companyName">
  >;

export type JobUpdateInput = Partial<
  Omit<JobInsert, "id" | "createdAt" | "updatedAt">
>;

export class JobValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JobValidationError";
  }
}

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const writableFields = [
  "title",
  "companyName",
  "platform",
  "sourceUrl",
  "sourceType",
  "location",
  "employmentType",
  "salaryRaw",
  "salaryMin",
  "salaryMax",
  "salaryMonths",
  "experienceRequirement",
  "educationRequirement",
  "description",
  "requirements",
  "benefits",
  "status",
  "priority",
  "notes",
  "deadlineAt",
  "appliedAt",
  "aiSummary",
  "aiAnalysis",
] as const;

const writableFieldSet = new Set<string>(writableFields);

const nullableStringFields = [
  "platform",
  "sourceUrl",
  "location",
  "employmentType",
  "salaryRaw",
  "experienceRequirement",
  "educationRequirement",
  "description",
  "notes",
  "aiSummary",
] as const;

const numberFields = ["salaryMin", "salaryMax", "salaryMonths"] as const;
const dateFields = ["deadlineAt", "appliedAt"] as const;
const jsonFields = ["requirements", "benefits", "aiAnalysis"] as const;

type JsonValue =
  | null
  | boolean
  | number
  | string
  | JsonValue[]
  | { [key: string]: JsonValue };

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isJsonValue(value: unknown): value is JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }

  if (typeof value === "number") {
    return Number.isFinite(value);
  }

  if (Array.isArray(value)) {
    return value.every(isJsonValue);
  }

  if (isRecord(value)) {
    return Object.values(value).every(isJsonValue);
  }

  return false;
}

function parseBody(value: unknown) {
  if (!isRecord(value)) {
    throw new JobValidationError("请求体必须是 JSON 对象");
  }

  for (const key of Object.keys(value)) {
    if (!writableFieldSet.has(key)) {
      throw new JobValidationError(`不允许的字段：${key}`);
    }
  }

  return value;
}

function parseRequiredString(value: unknown, field: string) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new JobValidationError(`${field} 为必填字段`);
  }

  return value.trim();
}

function parseNullableString(value: unknown, field: string) {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new JobValidationError(`${field} 必须是字符串或 null`);
  }

  return value;
}

function parseInteger(value: unknown, field: string) {
  if (value === null || value === "") {
    return null;
  }

  if (typeof value !== "number" && typeof value !== "string") {
    throw new JobValidationError(`${field} 必须是数字、数字字符串或 null`);
  }

  if (typeof value === "string" && value.trim() === "") {
    return null;
  }

  const parsedValue = Number(value);

  if (!Number.isFinite(parsedValue) || !Number.isInteger(parsedValue)) {
    throw new JobValidationError(`${field} 必须是有效整数`);
  }

  return parsedValue;
}

function parseDate(value: unknown, field: string) {
  if (value === null || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    throw new JobValidationError(`${field} 必须是日期字符串或 null`);
  }

  const parsedValue = new Date(value);

  if (Number.isNaN(parsedValue.getTime())) {
    throw new JobValidationError(`${field} 不是有效日期`);
  }

  return parsedValue;
}

function parseJson(value: unknown, field: string) {
  if (!isJsonValue(value)) {
    throw new JobValidationError(`${field} 必须是合法 JSON 数据`);
  }

  return value;
}

function parseEnum<T extends string>(
  value: unknown,
  field: string,
  values: readonly T[],
) {
  if (typeof value !== "string" || !values.includes(value as T)) {
    throw new JobValidationError(
      `${field} 必须是以下值之一：${values.join("、")}`,
    );
  }

  return value as T;
}

function assignOptionalFields(
  body: Record<string, unknown>,
  result: Record<string, unknown>,
) {
  for (const field of nullableStringFields) {
    if (Object.hasOwn(body, field)) {
      result[field] = parseNullableString(body[field], field);
    }
  }

  for (const field of numberFields) {
    if (Object.hasOwn(body, field)) {
      result[field] = parseInteger(body[field], field);
    }
  }

  for (const field of dateFields) {
    if (Object.hasOwn(body, field)) {
      result[field] = parseDate(body[field], field);
    }
  }

  for (const field of jsonFields) {
    if (Object.hasOwn(body, field)) {
      result[field] = parseJson(body[field], field);
    }
  }
}

export function isValidUuid(value: string) {
  return uuidPattern.test(value);
}

export function parseStatusFilter(value: string) {
  return parseEnum(value, "status", jobStatusEnum.enumValues);
}

export function parsePriorityFilter(value: string) {
  return parseEnum(value, "priority", jobPriorityEnum.enumValues);
}

export function parseJobCreateInput(value: unknown): JobCreateInput {
  const body = parseBody(value);
  const result: Record<string, unknown> = {
    title: parseRequiredString(body.title, "title"),
    companyName: parseRequiredString(body.companyName, "companyName"),
    sourceType:
      body.sourceType === undefined
        ? "manual"
        : parseEnum(
            body.sourceType,
            "sourceType",
            jobSourceTypeEnum.enumValues,
          ),
    status:
      body.status === undefined
        ? "saved"
        : parseEnum(body.status, "status", jobStatusEnum.enumValues),
    priority:
      body.priority === undefined
        ? "medium"
        : parseEnum(body.priority, "priority", jobPriorityEnum.enumValues),
  };

  assignOptionalFields(body, result);

  return result as JobCreateInput;
}

export function parseJobUpdateInput(value: unknown): JobUpdateInput {
  const body = parseBody(value);

  if (Object.keys(body).length === 0) {
    throw new JobValidationError("至少需要提供一个可更新字段");
  }

  const result: Record<string, unknown> = {};

  if (Object.hasOwn(body, "title")) {
    result.title = parseRequiredString(body.title, "title");
  }

  if (Object.hasOwn(body, "companyName")) {
    result.companyName = parseRequiredString(body.companyName, "companyName");
  }

  if (Object.hasOwn(body, "sourceType")) {
    result.sourceType = parseEnum(
      body.sourceType,
      "sourceType",
      jobSourceTypeEnum.enumValues,
    );
  }

  if (Object.hasOwn(body, "status")) {
    result.status = parseEnum(body.status, "status", jobStatusEnum.enumValues);
  }

  if (Object.hasOwn(body, "priority")) {
    result.priority = parseEnum(
      body.priority,
      "priority",
      jobPriorityEnum.enumValues,
    );
  }

  assignOptionalFields(body, result);

  return result as JobUpdateInput;
}
