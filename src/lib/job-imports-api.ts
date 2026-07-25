import { upload } from "@vercel/blob/client";

import {
  JOB_IMPORT_MAX_FILE_SIZE,
  isAcceptedJobImageType,
} from "@/lib/job-import-validation";
import type {
  JobImportConfirmInput,
  JobImportExtractResult,
  JobImportUploadResult,
} from "@/types/job-import";
import type { Job } from "@/types/job";

type ApiSuccess<T> = {
  success: true;
  data: T;
};

type ApiFailure = {
  success: false;
  error: string;
};

type UploadModeResult = {
  uploadMode: "direct" | "server";
};

async function requestJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(input, init);
  } catch {
    throw new Error("网络请求失败，请检查连接后重试");
  }

  let payload: ApiSuccess<T> | ApiFailure;

  try {
    payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  } catch {
    throw new Error(`服务器返回了无法解析的响应（HTTP ${response.status}）`);
  }

  if (!response.ok || payload.success === false) {
    throw new Error(
      payload.success === false
        ? payload.error
        : `请求失败（HTTP ${response.status}）`,
    );
  }

  return payload.data;
}

export function validateJobScreenshot(file: File) {
  if (!isAcceptedJobImageType(file.type)) {
    throw new Error("仅支持 PNG、JPEG 和 WebP 格式的岗位截图");
  }

  if (file.size === 0) {
    throw new Error("上传的截图不能为空");
  }

  if (file.size > JOB_IMPORT_MAX_FILE_SIZE) {
    throw new Error("岗位截图不能超过 10MB");
  }
}

export async function uploadJobScreenshot(
  file: File,
  onProgress?: (percentage: number) => void,
) {
  validateJobScreenshot(file);
  const { uploadMode } = await requestJson<UploadModeResult>(
    "/api/job-imports/upload",
    { cache: "no-store" },
  );

  if (uploadMode === "direct") {
    const extension =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
          ? "webp"
          : "jpg";
    const blob = await upload(
      `job-screenshots/${crypto.randomUUID()}.${extension}`,
      file,
      {
        access: "public",
        contentType: file.type,
        handleUploadUrl: "/api/job-imports/upload?mode=client",
        onUploadProgress: ({ percentage }) => onProgress?.(percentage),
      },
    );

    return requestJson<JobImportUploadResult>(
      "/api/job-imports/upload?mode=register",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: blob.url,
          fileName: file.name,
        }),
      },
    );
  }

  const formData = new FormData();
  formData.set("file", file);
  onProgress?.(10);
  const result = await requestJson<JobImportUploadResult>(
    "/api/job-imports/upload",
    {
      method: "POST",
      body: formData,
    },
  );
  onProgress?.(100);

  return result;
}

export function extractJobScreenshot(taskId: string) {
  return requestJson<JobImportExtractResult>("/api/job-imports/extract", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ taskId }),
  });
}

export function confirmJobImport(
  taskId: string,
  draft: JobImportConfirmInput,
) {
  return requestJson<Job>("/api/job-imports/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ taskId, draft }),
  });
}
