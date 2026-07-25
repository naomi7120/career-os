import {
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const jobSourceTypeEnum = pgEnum("job_source_type", [
  "manual",
  "url",
  "screenshot",
  "extension",
  "import",
]);

export const jobStatusEnum = pgEnum("job_status", [
  "saved",
  "interested",
  "preparing",
  "applied",
  "interviewing",
  "offer",
  "rejected",
  "archived",
]);

export const jobPriorityEnum = pgEnum("job_priority", [
  "low",
  "medium",
  "high",
]);

export const jobAssetTypeEnum = pgEnum("job_asset_type", [
  "webpage_screenshot",
  "uploaded_screenshot",
  "company_logo",
  "jd_pdf",
]);

export const jobProcessingTaskTypeEnum = pgEnum("job_processing_task_type", [
  "fetch_page",
  "generate_screenshot",
  "extract_job",
  "analyze_match",
  "generate_summary",
]);

export const jobProcessingTaskStatusEnum = pgEnum(
  "job_processing_task_status",
  ["pending", "processing", "completed", "failed"],
);

export const jobs = pgTable("jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 255 }).notNull(),
  companyName: varchar("companyName", { length: 255 }).notNull(),
  platform: varchar("platform", { length: 100 }),
  sourceUrl: text("sourceUrl"),
  sourceType: jobSourceTypeEnum("sourceType").default("manual").notNull(),

  location: varchar("location", { length: 255 }),
  employmentType: varchar("employmentType", { length: 100 }),
  salaryRaw: varchar("salaryRaw", { length: 255 }),
  salaryMin: integer("salaryMin"),
  salaryMax: integer("salaryMax"),
  salaryMonths: integer("salaryMonths"),
  experienceRequirement: text("experienceRequirement"),
  educationRequirement: text("educationRequirement"),
  description: text("description"),
  requirements: jsonb("requirements"),
  benefits: jsonb("benefits"),

  status: jobStatusEnum("status").default("saved").notNull(),
  priority: jobPriorityEnum("priority").default("medium").notNull(),
  notes: text("notes"),
  deadlineAt: timestamp("deadlineAt", { withTimezone: true }),
  appliedAt: timestamp("appliedAt", { withTimezone: true }),

  aiSummary: text("aiSummary"),
  aiAnalysis: jsonb("aiAnalysis"),

  createdAt: timestamp("createdAt", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updatedAt", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const jobAssets = pgTable("job_assets", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobId: uuid("jobId")
    .notNull()
    .references(() => jobs.id, { onDelete: "cascade" }),
  assetType: jobAssetTypeEnum("assetType").notNull(),
  fileUrl: text("fileUrl").notNull(),
  fileName: varchar("fileName", { length: 255 }),
  mimeType: varchar("mimeType", { length: 255 }),
  createdAt: timestamp("createdAt", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const jobProcessingTasks = pgTable("job_processing_tasks", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobId: uuid("jobId")
    .notNull()
    .references(() => jobs.id, { onDelete: "cascade" }),
  taskType: jobProcessingTaskTypeEnum("taskType").notNull(),
  status: jobProcessingTaskStatusEnum("status").default("pending").notNull(),
  inputData: jsonb("inputData"),
  outputData: jsonb("outputData"),
  errorMessage: text("errorMessage"),
  retryCount: integer("retryCount").default(0).notNull(),
  createdAt: timestamp("createdAt", { withTimezone: true })
    .defaultNow()
    .notNull(),
  startedAt: timestamp("startedAt", { withTimezone: true }),
  completedAt: timestamp("completedAt", { withTimezone: true }),
});
