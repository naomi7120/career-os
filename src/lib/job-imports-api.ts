import { upload } from "@vercel/blob/client";

import {
  JOB_IMPORT_MAX_FILE_SIZE,
  isAcceptedJobImageType,
} from "@/lib/job-import-validation";
import type {
  JobImportConfirmInput,
  JobImportExtractResult,
  JobImageImportResult,
  JobImportUploadResult,
} from "@/types/job-import";
import type { Job } from "@/types/job";

const VERCEL_UPLOAD_MAX_FILE_SIZE = 4.5 * 1024 * 1024;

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

  if (
    file.size > JOB_IMPORT_MAX_FILE_SIZE ||
    file.size > VERCEL_UPLOAD_MAX_FILE_SIZE
  ) {
    throw new Error("岗位截图不能超过 4.5MB");
  }
}

type JobImageImportCallbacks = {
  onUploadProgress?: (percentage: number) => void;
  onUploadComplete?: () => void;
};

type JobImageImportApiSuccess = {
  success: true;
  imageUrl: string;
  extracted: JobImageImportResult["extracted"];
};

export function importJobImage(
  file: File,
  callbacks: JobImageImportCallbacks = {},
): Promise<JobImageImportResult> {
  validateJobScreenshot(file);
  const formData = new FormData();
  formData.set("image", file);

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/jobs/import/image");
    request.responseType = "json";

    request.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        callbacks.onUploadProgress?.((event.loaded / event.total) * 100);
      }
    });
    request.upload.addEventListener("load", () => {
      callbacks.onUploadProgress?.(100);
      callbacks.onUploadComplete?.();
    });
    request.addEventListener("error", () => {
      reject(new Error("网络请求失败，请检查连接后重试"));
    });
    request.addEventListener("load", () => {
      const payload = request.response as
        | JobImageImportApiSuccess
        | ApiFailure
        | null;

      if (
        request.status < 200 ||
        request.status >= 300 ||
        !payload ||
        payload.success === false
      ) {
        reject(
          new Error(
            payload?.success === false
              ? payload.error
              : `请求失败（HTTP ${request.status}）`,
          ),
        );
        return;
      }

      resolve({
        imageUrl: payload.imageUrl,
        extracted: payload.extracted,
      });
    });

    request.send(formData);
  });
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
