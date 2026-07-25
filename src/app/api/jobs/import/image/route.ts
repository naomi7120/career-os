import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import {
  extractJobInfoFromImage,
  VisionServiceError,
} from "@/lib/ai/vision-service";
import {
  JOB_IMPORT_MAX_FILE_SIZE,
  isAcceptedJobImageType,
} from "@/lib/job-import-validation";
import {
  hasTencentCosConfiguration,
  TencentCosStorageProvider,
} from "@/lib/storage/tencent-cos";

export const runtime = "nodejs";
export const maxDuration = 120;

const OPTIMIZED_IMAGE_MAX_WIDTH = 1200;
const OPTIMIZED_IMAGE_QUALITY = 80;
const OPTIMIZED_IMAGE_MIME_TYPE = "image/jpeg";

class ImageImportError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ImageImportError";
  }
}

function errorResponse(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status });
}

function matchesFileSignature(file: Buffer, mimeType: string) {
  if (mimeType === "image/jpeg") {
    return (
      file.byteLength >= 3 &&
      file[0] === 0xff &&
      file[1] === 0xd8 &&
      file[2] === 0xff
    );
  }

  if (mimeType === "image/png") {
    const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

    return (
      file.byteLength >= pngSignature.length &&
      pngSignature.every((byte, index) => file[index] === byte)
    );
  }

  if (mimeType === "image/webp") {
    return (
      file.byteLength >= 12 &&
      file.toString("ascii", 0, 4) === "RIFF" &&
      file.toString("ascii", 8, 12) === "WEBP"
    );
  }

  return false;
}

async function readUploadedImage(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";

  if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
    throw new ImageImportError(
      "请求必须使用 multipart/form-data",
      415,
    );
  }

  const formData = await request.formData();
  const image = formData.get("image");

  if (!(image instanceof File)) {
    throw new ImageImportError(
      '请通过 multipart/form-data 的 "image" 字段上传图片',
      400,
    );
  }

  if (!isAcceptedJobImageType(image.type)) {
    throw new ImageImportError(
      "仅支持 JPG、PNG 和 WebP 格式的岗位截图",
      415,
    );
  }

  if (image.size <= 0) {
    throw new ImageImportError("上传的岗位截图不能为空", 400);
  }

  if (image.size > JOB_IMPORT_MAX_FILE_SIZE) {
    throw new ImageImportError("岗位截图不能超过 10MB", 413);
  }

  const file = Buffer.from(await image.arrayBuffer());

  if (!matchesFileSignature(file, image.type)) {
    throw new ImageImportError("图片内容与声明的文件格式不一致", 415);
  }

  return { file, mimeType: image.type };
}

function getUploadDirectory(date: Date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");

  return `${year}/${month}`;
}

async function optimizeJobImage(file: Buffer) {
  try {
    const { default: sharp } = await import("sharp");
    const optimized = await sharp(file, { failOn: "error" })
      .rotate()
      .flatten({ background: "#ffffff" })
      .resize({
        width: OPTIMIZED_IMAGE_MAX_WIDTH,
        withoutEnlargement: true,
        fit: "inside",
        kernel: sharp.kernel.lanczos3,
      })
      .jpeg({
        quality: OPTIMIZED_IMAGE_QUALITY,
        chromaSubsampling: "4:4:4",
        mozjpeg: true,
      })
      .toBuffer({ resolveWithObject: true });

    console.info("Optimized job screenshot before COS upload:", {
      inputBytes: file.byteLength,
      outputBytes: optimized.data.byteLength,
      width: optimized.info.width,
      height: optimized.info.height,
      format: optimized.info.format,
    });

    return optimized.data;
  } catch (error) {
    console.error("Failed to optimize job screenshot:", error);
    throw new ImageImportError("岗位截图压缩处理失败", 422);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { file } = await readUploadedImage(request);

    if (!hasTencentCosConfiguration()) {
      throw new ImageImportError("腾讯云 COS 配置不完整", 503);
    }

    const optimizedFile = await optimizeJobImage(file);
    const storage = new TencentCosStorageProvider();
    let uploaded: Awaited<ReturnType<typeof storage.upload>>;

    try {
      uploaded = await storage.upload(optimizedFile, {
        fileName: `${randomUUID()}.jpg`,
        mimeType: OPTIMIZED_IMAGE_MIME_TYPE,
        directory: getUploadDirectory(new Date()),
      });
    } catch (error) {
      console.error("Failed to upload job image to Tencent COS:", error);
      throw new ImageImportError("岗位截图上传至腾讯云 COS 失败", 502);
    }

    const extracted = await extractJobInfoFromImage(uploaded.url);

    return NextResponse.json({
      success: true,
      imageUrl: uploaded.url,
      extracted,
    });
  } catch (error) {
    if (error instanceof ImageImportError) {
      return errorResponse(error.message, error.status);
    }

    if (error instanceof VisionServiceError) {
      const status = error.kind === "configuration" ? 503 : 502;

      return errorResponse(error.message, status);
    }

    if (error instanceof SyntaxError) {
      return errorResponse("上传请求格式无效", 400);
    }

    console.error("Failed to import job image:", error);
    return errorResponse("岗位截图识别失败", 500);
  }
}
