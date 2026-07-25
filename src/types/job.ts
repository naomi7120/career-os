export const JOB_STATUSES = [
  "saved",
  "interested",
  "preparing",
  "applied",
  "interviewing",
  "offer",
  "rejected",
  "archived",
] as const;

export const JOB_PRIORITIES = ["low", "medium", "high"] as const;

export const JOB_SOURCE_TYPES = [
  "manual",
  "url",
  "screenshot",
  "extension",
  "import",
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];
export type JobPriority = (typeof JOB_PRIORITIES)[number];
export type JobSourceType = (typeof JOB_SOURCE_TYPES)[number];

export type JobJson =
  | null
  | boolean
  | number
  | string
  | JobJson[]
  | { [key: string]: JobJson };

export type Job = {
  id: string;
  title: string;
  companyName: string;
  platform: string | null;
  sourceUrl: string | null;
  sourceType: JobSourceType;
  location: string | null;
  employmentType: string | null;
  salaryRaw: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryMonths: number | null;
  experienceRequirement: string | null;
  educationRequirement: string | null;
  description: string | null;
  requirements: JobJson;
  benefits: JobJson;
  status: JobStatus;
  priority: JobPriority;
  notes: string | null;
  deadlineAt: string | null;
  appliedAt: string | null;
  aiSummary: string | null;
  aiAnalysis: JobJson;
  createdAt: string;
  updatedAt: string;
};

export type CreateJobInput = {
  title: string;
  companyName: string;
  platform?: string | null;
  sourceUrl?: string | null;
  sourceType?: JobSourceType;
  location?: string | null;
  employmentType?: string | null;
  salaryRaw?: string | null;
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryMonths?: number | null;
  experienceRequirement?: string | null;
  educationRequirement?: string | null;
  description?: string | null;
  requirements?: JobJson;
  benefits?: JobJson;
  status?: JobStatus;
  priority?: JobPriority;
  notes?: string | null;
  deadlineAt?: string | null;
  appliedAt?: string | null;
  aiSummary?: string | null;
  aiAnalysis?: JobJson;
};

export type UpdateJobInput = Partial<CreateJobInput>;
