import type {
  CreateJobInput,
  JobPriority,
  JobSourceType,
  JobStatus,
} from "@/types/job";

export type JobImportAiAnalysis = {
  confidence: number;
  rawText: string;
  warnings: string[];
};

export type JobImportDraft = {
  title: string;
  companyName: string;
  platform: string;
  sourceType: Extract<JobSourceType, "screenshot">;
  location: string;
  employmentType: string;
  salaryRaw: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryMonths: number | null;
  experienceRequirement: string;
  educationRequirement: string;
  description: string;
  requirements: string[];
  benefits: string[];
  status: Extract<JobStatus, "saved">;
  priority: Extract<JobPriority, "medium">;
  notes: string;
  aiSummary: string;
  aiAnalysis: JobImportAiAnalysis;
};

export type JobImportConfirmInput = CreateJobInput;

export type JobImportUploadResult = {
  taskId: string;
  imageUrl: string;
};

export type JobImportExtractResult = {
  taskId: string;
  draft: JobImportDraft;
};
