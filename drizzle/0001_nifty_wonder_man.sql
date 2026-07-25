CREATE TYPE "public"."job_asset_type" AS ENUM('webpage_screenshot', 'uploaded_screenshot', 'company_logo', 'jd_pdf');--> statement-breakpoint
CREATE TYPE "public"."job_priority" AS ENUM('low', 'medium', 'high');--> statement-breakpoint
CREATE TYPE "public"."job_processing_task_status" AS ENUM('pending', 'processing', 'completed', 'failed');--> statement-breakpoint
CREATE TYPE "public"."job_processing_task_type" AS ENUM('fetch_page', 'generate_screenshot', 'extract_job', 'analyze_match', 'generate_summary');--> statement-breakpoint
CREATE TYPE "public"."job_source_type" AS ENUM('manual', 'url', 'screenshot', 'extension', 'import');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('saved', 'interested', 'preparing', 'applied', 'interviewing', 'offer', 'rejected', 'archived');--> statement-breakpoint
CREATE TABLE "job_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"jobId" uuid NOT NULL,
	"assetType" "job_asset_type" NOT NULL,
	"fileUrl" text NOT NULL,
	"fileName" varchar(255),
	"mimeType" varchar(255),
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_processing_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"jobId" uuid NOT NULL,
	"taskType" "job_processing_task_type" NOT NULL,
	"status" "job_processing_task_status" DEFAULT 'pending' NOT NULL,
	"inputData" jsonb,
	"outputData" jsonb,
	"errorMessage" text,
	"retryCount" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"startedAt" timestamp with time zone,
	"completedAt" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(255) NOT NULL,
	"companyName" varchar(255) NOT NULL,
	"platform" varchar(100),
	"sourceUrl" text,
	"sourceType" "job_source_type" DEFAULT 'manual' NOT NULL,
	"location" varchar(255),
	"employmentType" varchar(100),
	"salaryRaw" varchar(255),
	"salaryMin" integer,
	"salaryMax" integer,
	"salaryMonths" integer,
	"experienceRequirement" text,
	"educationRequirement" text,
	"description" text,
	"requirements" jsonb,
	"benefits" jsonb,
	"status" "job_status" DEFAULT 'saved' NOT NULL,
	"priority" "job_priority" DEFAULT 'medium' NOT NULL,
	"notes" text,
	"deadlineAt" timestamp with time zone,
	"appliedAt" timestamp with time zone,
	"aiSummary" text,
	"aiAnalysis" jsonb,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP TABLE "test" CASCADE;--> statement-breakpoint
ALTER TABLE "job_assets" ADD CONSTRAINT "job_assets_jobId_jobs_id_fk" FOREIGN KEY ("jobId") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_processing_tasks" ADD CONSTRAINT "job_processing_tasks_jobId_jobs_id_fk" FOREIGN KEY ("jobId") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;