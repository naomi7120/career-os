import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import {
  jobAssets,
  jobProcessingTasks,
  jobs,
} from "@/db/schema";
import {
  JobImportValidationError,
  parseTaskInputData,
} from "@/lib/job-import-validation";
import {
  JobValidationError,
  isValidUuid,
  parseJobCreateInput,
} from "@/lib/job-validation";

export const runtime = "nodejs";

class JobImportConfirmError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "JobImportConfirmError";
  }
}

function errorResponse(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

function parseConfirmBody(value: unknown) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new JobImportValidationError("请求体必须是 JSON 对象");
  }

  const taskId = Reflect.get(value, "taskId");
  const draft = Reflect.get(value, "draft");

  if (typeof taskId !== "string" || !isValidUuid(taskId)) {
    throw new JobImportValidationError("taskId 必须是有效 UUID");
  }

  return {
    taskId,
    draft: {
      ...parseJobCreateInput(draft),
      sourceType: "screenshot" as const,
    },
  };
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const { taskId, draft } = parseConfirmBody(body);
    const job = await db.transaction(async (tx) => {
      const [task] = await tx
        .select()
        .from(jobProcessingTasks)
        .where(eq(jobProcessingTasks.id, taskId))
        .for("update")
        .limit(1);

      if (!task || task.taskType !== "extract_job") {
        throw new JobImportConfirmError("岗位识别任务不存在", 404);
      }

      if (task.jobId) {
        const [existingJob] = await tx
          .select()
          .from(jobs)
          .where(eq(jobs.id, task.jobId))
          .limit(1);

        if (!existingJob) {
          throw new JobImportConfirmError("已确认岗位不存在", 409);
        }

        return existingJob;
      }

      if (task.status !== "completed") {
        throw new JobImportConfirmError("任务尚未识别完成，不能确认岗位", 409);
      }

      const { imageUrl, fileName, mimeType } = parseTaskInputData(
        task.inputData,
      );
      const [createdJob] = await tx
        .insert(jobs)
        .values(draft)
        .returning();

      await tx.insert(jobAssets).values({
        jobId: createdJob.id,
        assetType: "uploaded_screenshot",
        fileUrl: imageUrl,
        fileName,
        mimeType,
      });

      await tx
        .update(jobProcessingTasks)
        .set({ jobId: createdJob.id })
        .where(eq(jobProcessingTasks.id, taskId));

      return createdJob;
    });

    return NextResponse.json({ success: true, data: job });
  } catch (error) {
    if (error instanceof JobImportConfirmError) {
      return errorResponse(error.message, error.status);
    }

    if (
      error instanceof JobValidationError ||
      error instanceof JobImportValidationError ||
      error instanceof SyntaxError
    ) {
      return errorResponse(error.message || "请求体格式无效", 400);
    }

    console.error("Failed to confirm imported job:", error);
    return errorResponse("保存截图识别岗位失败", 500);
  }
}
