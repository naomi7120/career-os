import {
  JOB_IMPORT_MAX_FILE_SIZE,
  JobImportValidationError,
  isAcceptedJobImageType,
  parseJobImportDraft,
} from "@/lib/job-import-validation";
import type { JobImportDraft } from "@/types/job-import";

const DEFAULT_TIMEOUT_MS = 45_000;

export class JobExtractorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "JobExtractorError";
  }
}

const extractionPrompt = `你是 Career OS 的岗位截图信息提取器。

请分析用户提供的岗位截图，并且只输出一个合法 JSON 对象。禁止输出 Markdown、代码块、解释或 JSON 之外的任何文字。

严格规则：
1. 只提取截图中明确出现的信息，禁止猜测公司、薪资、经验、学历或其他内容。
2. 无法确认的字符串使用空字符串，数字使用 null，列表使用空数组。
3. salaryRaw 必须保留截图中的原始薪资文本。
4. salaryMin 和 salaryMax 必须转换为月薪整数，单位为人民币元；无法可靠转换时使用 null。
5. 如果薪资为“20-30K·14薪”，salaryRaw 为“20-30K·14薪”，salaryMin 为 20000，salaryMax 为 30000，salaryMonths 为 14。
6. requirements 和 benefits 必须是字符串数组。
7. aiAnalysis.confidence 必须是 0 到 1 的数字。
8. aiAnalysis.rawText 保存截图中识别到的主要文字。
9. aiAnalysis.warnings 记录模糊、遮挡、截断或无法确认的信息。
10. sourceType 固定为 screenshot，status 固定为 saved，priority 固定为 medium。

必须返回以下完整结构：
{
  "title": "",
  "companyName": "",
  "platform": "",
  "sourceType": "screenshot",
  "location": "",
  "employmentType": "",
  "salaryRaw": "",
  "salaryMin": null,
  "salaryMax": null,
  "salaryMonths": null,
  "experienceRequirement": "",
  "educationRequirement": "",
  "description": "",
  "requirements": [],
  "benefits": [],
  "status": "saved",
  "priority": "medium",
  "notes": "",
  "aiSummary": "",
  "aiAnalysis": {
    "confidence": 0,
    "rawText": "",
    "warnings": []
  }
}`;

function getAiConfig() {
  const apiKey = process.env.AI_API_KEY;
  const baseUrl = process.env.AI_BASE_URL;
  const model = process.env.AI_MODEL;

  if (!apiKey || !baseUrl || !model) {
    throw new JobExtractorError(
      "AI 服务尚未配置，请设置 AI_API_KEY、AI_BASE_URL 和 AI_MODEL",
    );
  }

  const timeoutValue = Number(process.env.AI_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(timeoutValue) && timeoutValue > 0
      ? timeoutValue
      : DEFAULT_TIMEOUT_MS;

  return { apiKey, baseUrl, model, timeoutMs };
}

async function loadImageAsDataUrl(imageUrl: string, timeoutMs: number) {
  let response: Response;

  try {
    response = await fetch(imageUrl, {
      signal: AbortSignal.timeout(Math.min(timeoutMs, 15_000)),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new JobExtractorError("读取岗位截图超时");
    }

    throw new JobExtractorError("无法读取已上传的岗位截图");
  }

  if (!response.ok) {
    throw new JobExtractorError("无法读取已上传的岗位截图");
  }

  const mimeType = response.headers.get("content-type")?.split(";")[0] ?? "";
  const contentLength = Number(response.headers.get("content-length"));

  if (
    !isAcceptedJobImageType(mimeType) ||
    (Number.isFinite(contentLength) &&
      contentLength > JOB_IMPORT_MAX_FILE_SIZE)
  ) {
    throw new JobExtractorError("已上传的截图格式或大小无效");
  }

  const imageBuffer = Buffer.from(await response.arrayBuffer());

  if (
    imageBuffer.byteLength === 0 ||
    imageBuffer.byteLength > JOB_IMPORT_MAX_FILE_SIZE
  ) {
    throw new JobExtractorError("已上传的截图为空或超过 10MB");
  }

  return `data:${mimeType};base64,${imageBuffer.toString("base64")}`;
}

function readModelContent(value: unknown) {
  if (typeof value !== "object" || value === null) {
    throw new JobExtractorError("AI 服务返回了无效响应");
  }

  const choices = Reflect.get(value, "choices");

  if (!Array.isArray(choices) || choices.length === 0) {
    throw new JobExtractorError("AI 服务未返回识别结果");
  }

  const message = Reflect.get(choices[0], "message");
  const content =
    typeof message === "object" && message !== null
      ? Reflect.get(message, "content")
      : undefined;

  if (typeof content !== "string" || content.trim() === "") {
    throw new JobExtractorError("AI 服务未返回有效 JSON");
  }

  return content;
}

export async function extractJobFromImage(
  imageUrl: string,
): Promise<JobImportDraft> {
  const { apiKey, baseUrl, model, timeoutMs } = getAiConfig();
  const imageDataUrl = await loadImageAsDataUrl(imageUrl, timeoutMs);
  const endpoint = new URL(
    "chat/completions",
    baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`,
  );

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
                image_url: { url: imageDataUrl, detail: "high" },
              },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new JobExtractorError("AI 识别超时，请稍后重试");
    }

    throw new JobExtractorError("无法连接 AI 服务，请稍后重试");
  }

  if (!response.ok) {
    throw new JobExtractorError(`AI 服务请求失败（HTTP ${response.status}）`);
  }

  let responseBody: unknown;

  try {
    responseBody = await response.json();
  } catch {
    throw new JobExtractorError("AI 服务返回了无法解析的响应");
  }

  const content = readModelContent(responseBody);
  let draft: unknown;

  try {
    draft = JSON.parse(content);
  } catch {
    throw new JobExtractorError("AI 返回的岗位信息不是合法 JSON");
  }

  try {
    return parseJobImportDraft(draft);
  } catch (error) {
    if (error instanceof JobImportValidationError) {
      throw new JobExtractorError(error.message);
    }

    throw error;
  }
}
