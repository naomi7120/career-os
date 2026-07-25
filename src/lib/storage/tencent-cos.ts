import COS from "cos-nodejs-sdk-v5";

import type { StorageProvider } from "@/lib/storage";

const DEFAULT_SIGNED_URL_EXPIRES_SECONDS = 10 * 60;
const objectKeyPattern = /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/;

type TencentCosConfig = {
  secretId: string;
  secretKey: string;
  bucket: string;
  region: string;
  directory: string;
};

function requiredEnvironmentVariable(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`腾讯云 COS 缺少环境变量：${name}`);
  }

  return value;
}

function getTencentCosConfig(): TencentCosConfig {
  return {
    secretId: requiredEnvironmentVariable("TENCENT_COS_SECRET_ID"),
    secretKey: requiredEnvironmentVariable("TENCENT_COS_SECRET_KEY"),
    bucket: requiredEnvironmentVariable("TENCENT_COS_BUCKET"),
    region: requiredEnvironmentVariable("TENCENT_COS_REGION"),
    directory: requiredEnvironmentVariable("TENCENT_COS_DIRECTORY"),
  };
}

function normalizeDirectory(value: string) {
  return value.replace(/^\/+|\/+$/g, "");
}

function validateObjectKey(key: string) {
  if (
    !objectKeyPattern.test(key) ||
    key.includes("..") ||
    key.startsWith("/") ||
    key.endsWith("/")
  ) {
    throw new Error("腾讯云 COS 对象路径无效");
  }

  return key;
}

function buildObjectKey(
  rootDirectory: string,
  directory: string | undefined,
  fileName: string,
) {
  const segments = [
    normalizeDirectory(rootDirectory),
    directory ? normalizeDirectory(directory) : "",
    fileName,
  ].filter(Boolean);

  return validateObjectKey(segments.join("/"));
}

export function hasTencentCosConfiguration() {
  return [
    "TENCENT_COS_SECRET_ID",
    "TENCENT_COS_SECRET_KEY",
    "TENCENT_COS_BUCKET",
    "TENCENT_COS_REGION",
    "TENCENT_COS_DIRECTORY",
  ].every((name) => Boolean(process.env[name]?.trim()));
}

export class TencentCosStorageProvider implements StorageProvider {
  private readonly client: COS;
  private readonly config: TencentCosConfig;

  constructor() {
    this.config = getTencentCosConfig();
    this.client = new COS({
      SecretId: this.config.secretId,
      SecretKey: this.config.secretKey,
      Protocol: "https:",
    });
  }

  async upload(
    file: Buffer,
    options: {
      fileName: string;
      mimeType: string;
      directory?: string;
    },
  ) {
    const key = buildObjectKey(
      this.config.directory,
      options.directory,
      options.fileName,
    );

    await this.client.putObject({
      Bucket: this.config.bucket,
      Region: this.config.region,
      Key: key,
      Body: file,
      ContentLength: file.byteLength,
      ContentType: options.mimeType,
      ACL: "private",
    });

    return {
      key,
      url: await this.getSignedUrl(key),
    };
  }

  async getSignedUrl(
    key: string,
    expiresInSeconds = DEFAULT_SIGNED_URL_EXPIRES_SECONDS,
  ) {
    const safeKey = validateObjectKey(key);

    if (
      !Number.isInteger(expiresInSeconds) ||
      expiresInSeconds < 60 ||
      expiresInSeconds > 3600
    ) {
      throw new Error("腾讯云 COS 签名有效期必须在 60 到 3600 秒之间");
    }

    return this.client.getObjectUrl({
      Bucket: this.config.bucket,
      Region: this.config.region,
      Key: safeKey,
      Sign: true,
      Method: "GET",
      Expires: expiresInSeconds,
      Protocol: "https:",
    });
  }
}
