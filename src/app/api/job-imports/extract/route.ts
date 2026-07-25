import { and, eq, inArray, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import { jobProcessingTasks } from "@/db/schema";
import { extractJobFromImage, JobExtractorError } from "@/lib/ai/job-extractor";
import {
  JobImportValidationError,
  parseJobImportDraft,
  parseTaskInputData,
} from "@/lib/job-import-validation";
import { isValidUuid } from "@/lib/job-validation";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_RETRY_COUNT = 3;

function errorResponse(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

function readTaskId(value: unknown) {
  if (
    typeof value !== "object" ||
    value === null ||
    Array.isArray(value) ||
    typeof Reflect.get(value, "taskId") !== "string"
  ) {
    throw new JobImportValidationError("taskId 为必填字段");
  }

  const taskId = Reflect.get(value, "taskId") as string;

  if (!isValidUuid(taskId)) {
    throw new JobImportValidationError("taskId 必须是有效 UUID");
  }

  return taskId;
}

export async function POST(request: NextRequest) {
  let taskId: string | null = null;

  try {
    const body: unknown = await request.json();
    taskId = readTaskId(body);
    const [task] = await db
      .select()
      .from(jobProcessingTasks)
      .where(eq(jobProcessingTasks.id, taskId))
      .limit(1);

    if (!task || task.taskType !== "extract_job") {
      return errorResponse("岗位识别任务不存在", 404);
    }

    if (task.status === "completed") {
      const draft = parseJobImportDraft(task.outputData);

      return NextResponse.json({
        success: true,
        data: { taskId, draft },
      });
    }

    if (task.status === "processing") {
      return errorResponse("岗位截图正在识别中，请勿重复提交", 409);
    }

    if (task.retryCount >= MAX_RETRY_COUNT) {
      return errorResponse("该任务已达到最大重试次数，请重新上传截图", 409);
    }

    const [claimedTask] = await db
      .update(jobProcessingTasks)
      .set({
        status: "processing",
        startedAt: new Date(),
        completedAt: null,
        errorMessage: null,
      })
      .where(
        and(
          eq(jobProcessingTasks.id, taskId),
          inArray(jobProcessingTasks.status, ["pending", "failed"]),
        ),
      )
      .returning();

    if (!claimedTask) {
      return errorResponse("岗位截图正在识别中，请勿重复提交", 409);
    }

    const { imageUrl } = parseTaskInputData(claimedTask.inputData);
    const draft = await extractJobFromImage(imageUrl);

    await db
      .update(jobProcessingTasks)
      .set({
        status: "completed",
        outputData: draft,
        completedAt: new Date(),
        errorMessage: null,
      })
      .where(eq(jobProcessingTasks.id, taskId));

    return NextResponse.json({
      success: true,
      data: { taskId, draft },
    });
  } catch (error) {
    const message =
      error instanceof JobExtractorError ||
      error instanceof JobImportValidationError
        ? error.message
        : "岗位截图识别失败";

    if (taskId) {
      try {
        await db
          .update(jobProcessingTasks)
          .set({
            status: "failed",
            errorMessage: message,
            retryCount: sql`${jobProcessingTasks.retryCount} + 1`,
          })
          .where(eq(jobProcessingTasks.id, taskId));
      } catch (updateError) {
        console.error("Failed to mark extraction task as failed:", updateError);
      }
    }

    if (
      error instanceof JobImportValidationError ||
      error instanceof SyntaxError
    ) {
      return errorResponse(message, 400);
    }

    if (error instanceof JobExtractorError) {
      return errorResponse(message, 502);
    }

    console.error("Failed to extract job screenshot:", error);
    return errorResponse(message, 500);
  }
}
