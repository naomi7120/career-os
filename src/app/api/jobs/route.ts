import { and, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import { jobs } from "@/db/schema";
import {
  JobValidationError,
  parseJobCreateInput,
  parsePriorityFilter,
  parseStatusFilter,
} from "@/lib/job-validation";

function errorResponse(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get("status");
    const priority = searchParams.get("priority");
    const platform = searchParams.get("platform");
    const keyword = searchParams.get("keyword");
    const filters: SQL[] = [];

    if (status !== null) {
      filters.push(eq(jobs.status, parseStatusFilter(status)));
    }

    if (priority !== null) {
      filters.push(eq(jobs.priority, parsePriorityFilter(priority)));
    }

    if (platform !== null) {
      filters.push(eq(jobs.platform, platform));
    }

    if (keyword !== null && keyword.trim() !== "") {
      const pattern = `%${keyword.trim()}%`;
      const keywordFilter = or(
        ilike(jobs.title, pattern),
        ilike(jobs.companyName, pattern),
        ilike(jobs.location, pattern),
      );

      if (keywordFilter) {
        filters.push(keywordFilter);
      }
    }

    const data = await db
      .select()
      .from(jobs)
      .where(and(...filters))
      .orderBy(desc(jobs.createdAt));

    return NextResponse.json({ success: true, data });
  } catch (error) {
    if (error instanceof JobValidationError) {
      return errorResponse(error.message, 400);
    }

    console.error("Failed to query jobs:", error);
    return errorResponse("查询岗位列表失败", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body: unknown = await request.json();
    const input = parseJobCreateInput(body);
    const [createdJob] = await db.insert(jobs).values(input).returning();

    return NextResponse.json(
      { success: true, data: createdJob },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof JobValidationError || error instanceof SyntaxError) {
      const message =
        error instanceof JobValidationError
          ? error.message
          : "请求体必须是合法 JSON";

      return errorResponse(message, 400);
    }

    console.error("Failed to create job:", error);
    return errorResponse("创建岗位失败", 500);
  }
}
