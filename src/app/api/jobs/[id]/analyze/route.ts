import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import { jobs } from "@/db/schema";
import {
  analyzeJob,
  hasEnoughJobInformation,
  JobAnalysisServiceError,
} from "@/lib/ai/job-analysis-service";
import { isValidUuid } from "@/lib/job-validation";
import { parseStoredJobAnalysis } from "@/types/job-analysis";

export const runtime = "nodejs";
export const maxDuration = 60;

type JobAnalyzeRouteContext = {
  params: Promise<{ id: string }>;
};

class JobAnalyzeRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JobAnalyzeRequestError";
  }
}

function errorResponse(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

async function readForceOption(request: NextRequest) {
  const rawBody = await request.text();

  if (!rawBody) {
    return false;
  }

  let body: unknown;

  try {
    body = JSON.parse(rawBody);
  } catch {
    throw new JobAnalyzeRequestError("请求体必须是合法 JSON");
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new JobAnalyzeRequestError("请求体必须是 JSON 对象");
  }

  const keys = Object.keys(body);

  if (keys.some((key) => key !== "force")) {
    throw new JobAnalyzeRequestError("请求体只允许 force 字段");
  }

  const force = Reflect.get(body, "force");

  if (force !== undefined && typeof force !== "boolean") {
    throw new JobAnalyzeRequestError("force 必须是布尔值");
  }

  return force ?? false;
}

export async function POST(
  request: NextRequest,
  context: JobAnalyzeRouteContext,
) {
  try {
    const { id } = await context.params;

    if (!isValidUuid(id)) {
      return errorResponse("岗位 ID 必须是有效 UUID", 400);
    }

    const force = await readForceOption(request);
    const [job] = await db.select().from(jobs).where(eq(jobs.id, id)).limit(1);

    if (!job) {
      return errorResponse("岗位不存在", 404);
    }

    const cachedAnalysis = parseStoredJobAnalysis(job.aiAnalysis);

    if (cachedAnalysis && !force) {
      return NextResponse.json({
        success: true,
        data: { job, analysis: cachedAnalysis, cached: true },
      });
    }

    if (!hasEnoughJobInformation(job)) {
      return errorResponse(
        "当前 JD 信息不足，请补充岗位描述或岗位要求后再分析",
        400,
      );
    }

    const { analysis, model } = await analyzeJob(job);
    const storedAnalysis = {
      ...analysis,
      model,
    };
    const [updatedJob] = await db
      .update(jobs)
      .set({
        aiSummary: analysis.jobPortrait,
        aiAnalysis: storedAnalysis,
        updatedAt: new Date(),
      })
      .where(eq(jobs.id, id))
      .returning();

    return NextResponse.json({
      success: true,
      data: { job: updatedJob, analysis, cached: false },
    });
  } catch (error) {
    if (error instanceof JobAnalyzeRequestError) {
      return errorResponse(error.message, 400);
    }

    if (error instanceof JobAnalysisServiceError) {
      const status = error.kind === "configuration" ? 503 : 502;

      return errorResponse(error.message, status);
    }

    console.error("Failed to analyze job:", error);
    return errorResponse("岗位分析失败", 500);
  }
}
