import { head } from "@vercel/blob";
import {
  handleUpload,
  type HandleUploadBody,
} from "@vercel/blob/client";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { db } from "@/db";
import { jobProcessingTasks } from "@/db/schema";
import {
  JOB_IMPORT_ACCEPTED_TYPES,
  JOB_IMPORT_MAX_FILE_SIZE,
  JobImportValidationError,
  isAcceptedJobImageType,
} from "@/lib/job-import-validation";
import {
  getStorageProvider,
  getStorageProviderType,
} from "@/lib/storage";

export const runtime = "nodejs";

const extensionByMimeType = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;

function errorResponse(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

function useDirectBlobUpload() {
  return getStorageProviderType() === "vercel-blob";
}

function sanitizeDisplayFileName(value: string) {
  const baseName = value.split(/[\\/]/).pop() ?? "job-screenshot";
  const sanitized = baseName
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 255);

  return sanitized || "job-screenshot";
}

function validateFileMetadata(
  mimeType: string,
  size: number,
  fileName: string,
) {
  if (!isAcceptedJobImageType(mimeType)) {
    throw new JobImportValidationError(
      "仅支持 PNG、JPEG 和 WebP 格式的岗位截图",
    );
  }

  if (!Number.isFinite(size) || size <= 0) {
    throw new JobImportValidationError("上传的截图不能为空");
  }

  if (size > JOB_IMPORT_MAX_FILE_SIZE) {
    throw new JobImportValidationError("岗位截图不能超过 10MB");
  }

  return sanitizeDisplayFileName(fileName);
}

async function createPendingTask(input: {
  imageUrl: string;
  fileName: string;
  mimeType: string;
  storageKey: string;
}) {
  const [task] = await db
    .insert(jobProcessingTasks)
    .values({
      taskType: "extract_job",
      status: "pending",
      inputData: input,
    })
    .returning({ id: jobProcessingTasks.id });

  return NextResponse.json({
    success: true,
    data: {
      taskId: task.id,
      imageUrl: input.imageUrl,
    },
  });
}

async function handleServerUpload(request: NextRequest) {
  const formData = await request.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) {
    throw new JobImportValidationError(
      '请通过 multipart/form-data 的 "file" 字段上传一张截图',
    );
  }

  const fileName = validateFileMetadata(file.type, file.size, file.name);
  const extension =
    extensionByMimeType[file.type as keyof typeof extensionByMimeType];
  const storageFileName = `${randomUUID()}.${extension}`;
  const storage = getStorageProvider();
  const uploaded = await storage.upload(
    Buffer.from(await file.arrayBuffer()),
    {
      fileName: storageFileName,
      mimeType: file.type,
      directory: "job-screenshots",
    },
  );
  const imageUrl = uploaded.url.startsWith("/")
    ? new URL(uploaded.url, request.nextUrl.origin).toString()
    : uploaded.url;

  return createPendingTask({
    imageUrl,
    fileName,
    mimeType: file.type,
    storageKey: uploaded.key,
  });
}

async function handleClientBlobRequest(request: NextRequest) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return errorResponse("生产环境尚未配置 Vercel Blob 存储", 503);
  }

  const body = (await request.json()) as HandleUploadBody;
  const response = await handleUpload({
    request,
    body,
    token: process.env.BLOB_READ_WRITE_TOKEN,
    onBeforeGenerateToken: async (pathname) => {
      if (
        !/^job-screenshots\/[a-f0-9-]+\.(png|jpg|webp)$/i.test(pathname)
      ) {
        throw new JobImportValidationError("上传文件路径无效");
      }

      return {
        allowedContentTypes: [...JOB_IMPORT_ACCEPTED_TYPES],
        maximumSizeInBytes: JOB_IMPORT_MAX_FILE_SIZE,
        addRandomSuffix: false,
      };
    },
    onUploadCompleted: async () => undefined,
  });

  return NextResponse.json(response);
}

async function handleBlobRegistration(request: NextRequest) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return errorResponse("生产环境尚未配置 Vercel Blob 存储", 503);
  }

  const body: unknown = await request.json();

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new JobImportValidationError("上传完成信息必须是 JSON 对象");
  }

  const imageUrl = Reflect.get(body, "imageUrl");
  const originalFileName = Reflect.get(body, "fileName");

  if (
    typeof imageUrl !== "string" ||
    !imageUrl.startsWith("https://") ||
    typeof originalFileName !== "string"
  ) {
    throw new JobImportValidationError("上传完成信息无效");
  }

  const metadata = await head(imageUrl, {
    token: process.env.BLOB_READ_WRITE_TOKEN,
  });

  if (!metadata.pathname.startsWith("job-screenshots/")) {
    throw new JobImportValidationError("截图不属于岗位导入存储目录");
  }

  const fileName = validateFileMetadata(
    metadata.contentType,
    metadata.size,
    originalFileName,
  );

  return createPendingTask({
    imageUrl: metadata.url,
    fileName,
    mimeType: metadata.contentType,
    storageKey: metadata.pathname,
  });
}

export function GET() {
  return NextResponse.json({
    success: true,
    data: {
      uploadMode: useDirectBlobUpload() ? "direct" : "server",
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const mode = request.nextUrl.searchParams.get("mode");

    if (mode === "client") {
      return await handleClientBlobRequest(request);
    }

    if (mode === "register") {
      return await handleBlobRegistration(request);
    }

    const contentType = request.headers.get("content-type") ?? "";

    if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
      return errorResponse("上传请求必须使用 multipart/form-data", 415);
    }

    return await handleServerUpload(request);
  } catch (error) {
    if (
      error instanceof JobImportValidationError ||
      error instanceof SyntaxError
    ) {
      return errorResponse(error.message || "上传请求格式无效", 400);
    }

    console.error("Failed to upload job screenshot:", error);
    return errorResponse("岗位截图上传失败", 500);
  }
}
