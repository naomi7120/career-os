import { put } from "@vercel/blob";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  hasTencentCosConfiguration,
  TencentCosStorageProvider,
} from "@/lib/storage/tencent-cos";

export interface StorageProvider {
  upload(
    file: Buffer,
    options: {
      fileName: string;
      mimeType: string;
      directory?: string;
    },
  ): Promise<{
    url: string;
    key: string;
  }>;
  getSignedUrl?(key: string, expiresInSeconds?: number): Promise<string>;
}

const localStorageRoot = path.join(process.cwd(), ".local-storage");
const safePathPattern = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;

function buildStorageKey(directory: string | undefined, fileName: string) {
  const key = directory ? `${directory}/${fileName}` : fileName;

  if (
    !safePathPattern.test(key) ||
    key.includes("..") ||
    path.isAbsolute(key)
  ) {
    throw new Error("存储文件名无效");
  }

  return key;
}

class VercelBlobStorageProvider implements StorageProvider {
  async upload(
    file: Buffer,
    options: {
      fileName: string;
      mimeType: string;
      directory?: string;
    },
  ) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new Error("生产环境尚未配置 BLOB_READ_WRITE_TOKEN");
    }

    const key = buildStorageKey(options.directory, options.fileName);
    const blob = await put(key, file, {
      access: "public",
      addRandomSuffix: false,
      contentType: options.mimeType,
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });

    return { url: blob.url, key: blob.pathname };
  }
}

class LocalStorageProvider implements StorageProvider {
  async upload(
    file: Buffer,
    options: {
      fileName: string;
      mimeType: string;
      directory?: string;
    },
  ) {
    if (process.env.VERCEL === "1") {
      throw new Error("Vercel 生产环境不能使用本地临时文件存储");
    }

    const key = buildStorageKey(options.directory, options.fileName);
    const targetPath = path.resolve(localStorageRoot, key);

    if (!targetPath.startsWith(`${localStorageRoot}${path.sep}`)) {
      throw new Error("存储路径无效");
    }

    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, file);

    return {
      url: `/api/job-imports/files/${key}`,
      key,
    };
  }
}

export type StorageProviderType = "tencent-cos" | "vercel-blob" | "local";

export function getStorageProviderType(): StorageProviderType {
  const configuredProvider = process.env.STORAGE_PROVIDER?.trim();

  if (
    configuredProvider === "tencent-cos" ||
    configuredProvider === "vercel-blob" ||
    configuredProvider === "local"
  ) {
    return configuredProvider;
  }

  if (configuredProvider) {
    throw new Error(`不支持的存储类型：${configuredProvider}`);
  }

  if (hasTencentCosConfiguration()) {
    return "tencent-cos";
  }

  return process.env.VERCEL === "1" ? "vercel-blob" : "local";
}

export function getStorageProvider(): StorageProvider {
  const provider = getStorageProviderType();

  if (provider === "tencent-cos") {
    return new TencentCosStorageProvider();
  }

  if (provider === "vercel-blob") {
    return new VercelBlobStorageProvider();
  }

  if (provider === "local") {
    return new LocalStorageProvider();
  }

  return new LocalStorageProvider();
}

export async function readLocalStorageFile(keySegments: string[]) {
  const key = keySegments.join("/");

  if (
    !safePathPattern.test(key) ||
    key.includes("..") ||
    path.isAbsolute(key)
  ) {
    throw new Error("文件路径无效");
  }

  const targetPath = path.resolve(localStorageRoot, key);

  if (!targetPath.startsWith(`${localStorageRoot}${path.sep}`)) {
    throw new Error("文件路径无效");
  }

  return readFile(targetPath);
}
