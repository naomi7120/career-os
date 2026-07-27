import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import { jobs } from "@/db/schema";
import {
  isValidUuid,
  JobValidationError,
  parseJobUpdateInput,
} from "@/lib/job-validation";

type JobRouteContext = {
  params: Promise<{ id: string }>;
};

function errorResponse(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

const analysisSourceFields = new Set([
  "title",
  "companyName",
  "platform",
  "location",
  "employmentType",
  "salaryRaw",
  "experienceRequirement",
  "educationRequirement",
  "description",
  "requirements",
  "benefits",
]);

async function getValidatedId(context: JobRouteContext) {
  const { id } = await context.params;

  if (!isValidUuid(id)) {
    throw new JobValidationError("岗位 ID 必须是有效 UUID");
  }

  return id;
}

export async function GET(
  _request: NextRequest,
  context: JobRouteContext,
) {
  try {
    const id = await getValidatedId(context);
    const [job] = await db.select().from(jobs).where(eq(jobs.id, id)).limit(1);

    if (!job) {
      return errorResponse("岗位不存在", 404);
    }

    return NextResponse.json({ success: true, data: job });
  } catch (error) {
    if (error instanceof JobValidationError) {
      return errorResponse(error.message, 400);
    }

    console.error("Failed to query job:", error);
    return errorResponse("查询岗位失败", 500);
  }
}

export async function PATCH(
  request: NextRequest,
  context: JobRouteContext,
) {
  try {
    const id = await getValidatedId(context);
    const body: unknown = await request.json();
    const input = parseJobUpdateInput(body);
    const shouldInvalidateAnalysis = Object.keys(input).some((field) =>
      analysisSourceFields.has(field),
    );
    const [updatedJob] = await db
      .update(jobs)
      .set({
        ...input,
        ...(shouldInvalidateAnalysis
          ? { aiSummary: null, aiAnalysis: null }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(jobs.id, id))
      .returning();

    if (!updatedJob) {
      return errorResponse("岗位不存在", 404);
    }

    return NextResponse.json({ success: true, data: updatedJob });
  } catch (error) {
    if (error instanceof JobValidationError || error instanceof SyntaxError) {
      const message =
        error instanceof JobValidationError
          ? error.message
          : "请求体必须是合法 JSON";

      return errorResponse(message, 400);
    }

    console.error("Failed to update job:", error);
    return errorResponse("更新岗位失败", 500);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: JobRouteContext,
) {
  try {
    const id = await getValidatedId(context);
    const [deletedJob] = await db
      .delete(jobs)
      .where(eq(jobs.id, id))
      .returning({ id: jobs.id });

    if (!deletedJob) {
      return errorResponse("岗位不存在", 404);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof JobValidationError) {
      return errorResponse(error.message, 400);
    }

    console.error("Failed to delete job:", error);
    return errorResponse("删除岗位失败", 500);
  }
}
