import type { ExtractedJobInfo } from "@/types/job-import";

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_TIMEOUT_MS = 30_000;
const MAX_RETRY_COUNT = 2;
const RETRY_BASE_DELAY_MS = 500;

export class VisionServiceError extends Error {
  constructor(
    message: string,
    readonly kind: "configuration" | "request" | "response",
    readonly retryable = kind === "response",
  ) {
    super(message);
    this.name = "VisionServiceError";
  }
}

const extractionPrompt = `你是招聘信息解析助手。
请从招聘截图中提取岗位信息，只提取截图中明确出现的内容，不要猜测。
如果 title、companyName、platform、location 或 salaryRaw 无法识别，返回空字符串。
其他无法识别的字段返回 null。
salaryMin 和 salaryMax 仅在能够明确换算为人民币月薪时返回整数，否则返回 null。
requirements 和 benefits 必须返回字符串数组或 null。
只返回合法 JSON，不要输出 Markdown、代码块、解释文字或其他内容。

严格返回以下结构：
{
  "title": "",
  "companyName": "",
  "platform": "",
  "location": "",
  "salaryRaw": "",
  "salaryMin": null,
  "salaryMax": null,
  "experienceRequirement": null,
  "educationRequirement": null,
  "description": null,
  "requirements": null,
  "benefits": null
}`;

function getRequiredEnvironmentVariable(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new VisionServiceError(
      `AI 服务缺少环境变量：${name}`,
      "configuration",
    );
  }

  return value;
}

function getVisionConfig() {
  const provider = getRequiredEnvironmentVariable("AI_PROVIDER");

  if (provider !== "openrouter") {
    throw new VisionServiceError(
      `不支持的 AI Provider：${provider}`,
      "configuration",
    );
  }

  const timeoutValue = Number(process.env.AI_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(timeoutValue) && timeoutValue > 0
      ? Math.min(timeoutValue, MAX_TIMEOUT_MS)
      : DEFAULT_TIMEOUT_MS;

  return {
    apiKey: getRequiredEnvironmentVariable("AI_API_KEY"),
    baseUrl: getRequiredEnvironmentVariable("AI_BASE_URL"),
    model: getRequiredEnvironmentVariable("AI_MODEL"),
    timeoutMs,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readRequiredString(value: unknown, field: string) {
  if (typeof value !== "string") {
    throw new VisionServiceError(
      `AI 返回的 ${field} 必须是字符串`,
      "response",
    );
  }

  return value;
}

function readNullableString(value: unknown, field: string) {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new VisionServiceError(
      `AI 返回的 ${field} 必须是字符串或 null`,
      "response",
    );
  }

  return value;
}

function readNullableInteger(value: unknown, field: string) {
  if (value === null) {
    return null;
  }

  if (!Number.isInteger(value)) {
    throw new VisionServiceError(
      `AI 返回的 ${field} 必须是整数或 null`,
      "response",
    );
  }

  return value as number;
}

function readNullableStringArray(value: unknown, field: string) {
  if (value === null) {
    return null;
  }

  if (
    !Array.isArray(value) ||
    !value.every((item) => typeof item === "string")
  ) {
    throw new VisionServiceError(
      `AI 返回的 ${field} 必须是字符串数组或 null`,
      "response",
    );
  }

  return value;
}

function parseExtractedJobInfo(value: unknown): ExtractedJobInfo {
  if (!isRecord(value)) {
    throw new VisionServiceError("AI 返回结果必须是 JSON 对象", "response");
  }

  return {
    title: readRequiredString(value.title, "title"),
    companyName: readRequiredString(value.companyName, "companyName"),
    platform: readRequiredString(value.platform, "platform"),
    location: readRequiredString(value.location, "location"),
    salaryRaw: readRequiredString(value.salaryRaw, "salaryRaw"),
    salaryMin: readNullableInteger(value.salaryMin, "salaryMin"),
    salaryMax: readNullableInteger(value.salaryMax, "salaryMax"),
    experienceRequirement: readNullableString(
      value.experienceRequirement,
      "experienceRequirement",
    ),
    educationRequirement: readNullableString(
      value.educationRequirement,
      "educationRequirement",
    ),
    description: readNullableString(value.description, "description"),
    requirements: readNullableStringArray(
      value.requirements,
      "requirements",
    ),
    benefits: readNullableStringArray(value.benefits, "benefits"),
  };
}

function readMessageContent(value: unknown) {
  if (!isRecord(value) || !Array.isArray(value.choices)) {
    throw new VisionServiceError("AI 服务返回了无效响应", "response");
  }

  const firstChoice = value.choices[0];

  if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) {
    throw new VisionServiceError("AI 服务未返回识别结果", "response");
  }

  const { content } = firstChoice.message;

  if (typeof content !== "string" || content.trim() === "") {
    throw new VisionServiceError("AI 服务未返回有效 JSON", "response");
  }

  return content.trim();
}

function validateImageUrl(imageUrl: string) {
  let url: URL;

  try {
    url = new URL(imageUrl);
  } catch {
    throw new VisionServiceError("图片 URL 无效", "request", false);
  }

  if (url.protocol !== "https:") {
    throw new VisionServiceError(
      "图片 URL 必须使用 HTTPS",
      "request",
      false,
    );
  }

  return url.toString();
}

type VisionConfig = ReturnType<typeof getVisionConfig>;

async function requestJobInfoFromOpenRouter(
  imageUrl: string,
  config: VisionConfig,
): Promise<ExtractedJobInfo> {
  const { apiKey, baseUrl, model, timeoutMs } = config;
  let endpoint: URL;

  try {
    endpoint = new URL(
      "chat/completions",
      baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`,
    );
  } catch {
    throw new VisionServiceError(
      "AI_BASE_URL 配置无效",
      "configuration",
      false,
    );
  }

  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: extractionPrompt },
              {
                type: "image_url",
                image_url: {
                  url: validateImageUrl(imageUrl),
                  detail: "high",
                },
              },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof VisionServiceError) {
      throw error;
    }

    if (error instanceof Error && error.name === "TimeoutError") {
      throw new VisionServiceError("AI 图片识别超时", "request", true);
    }

    throw new VisionServiceError(
      "无法连接 OpenRouter AI 服务",
      "request",
      true,
    );
  }

  if (!response.ok) {
    const retryable =
      response.status === 408 ||
      response.status === 429 ||
      response.status >= 500;

    throw new VisionServiceError(
      `OpenRouter AI 调用失败（HTTP ${response.status}）`,
      "request",
      retryable,
    );
  }

  let responseBody: unknown;

  try {
    responseBody = await response.json();
  } catch {
    throw new VisionServiceError("AI 服务返回了无法解析的响应", "response");
  }

  const content = readMessageContent(responseBody);
  let extracted: unknown;

  try {
    extracted = JSON.parse(content);
  } catch {
    throw new VisionServiceError("AI 返回内容不是合法 JSON", "response");
  }

  return parseExtractedJobInfo(extracted);
}

function waitBeforeRetry(attempt: number) {
  const delayMs = RETRY_BASE_DELAY_MS * 2 ** attempt;

  return new Promise((resolve) => setTimeout(resolve, delayMs));
}

export async function extractJobInfoFromImage(
  imageUrl: string,
): Promise<ExtractedJobInfo> {
  const config = getVisionConfig();
  const safeImageUrl = validateImageUrl(imageUrl);
  const totalAttempts = MAX_RETRY_COUNT + 1;

  for (let attempt = 0; attempt < totalAttempts; attempt += 1) {
    try {
      return await requestJobInfoFromOpenRouter(safeImageUrl, config);
    } catch (error) {
      if (!(error instanceof VisionServiceError)) {
        throw error;
      }

      const shouldRetry = error.retryable && attempt < MAX_RETRY_COUNT;

      console.error("OpenRouter job image extraction failed:", {
        attempt: attempt + 1,
        totalAttempts,
        model: config.model,
        kind: error.kind,
        error: error.message,
        retrying: shouldRetry,
      });

      if (!shouldRetry) {
        throw error;
      }

      await waitBeforeRetry(attempt);
    }
  }

  throw new VisionServiceError("AI 图片识别失败", "request", false);
}
