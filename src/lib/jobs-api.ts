import type { CreateJobInput, Job, UpdateJobInput } from "@/types/job";
import type { AnalyzeJobResult } from "@/types/job-analysis";

type JobsQuery = {
  status?: string;
  priority?: string;
  platform?: string;
  keyword?: string;
};

type ApiSuccess<T> = {
  success: true;
  data: T;
};

type DeleteSuccess = {
  success: true;
};

type ApiFailure = {
  success: false;
  error: string;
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

  let payload: ApiSuccess<T> | DeleteSuccess | ApiFailure;

  try {
    payload = (await response.json()) as
      | ApiSuccess<T>
      | DeleteSuccess
      | ApiFailure;
  } catch {
    throw new Error(`服务器返回了无法解析的响应（HTTP ${response.status}）`);
  }

  if (!response.ok || payload.success === false) {
    const message =
      "error" in payload && typeof payload.error === "string"
        ? payload.error
        : `请求失败（HTTP ${response.status}）`;

    throw new Error(message);
  }

  return ("data" in payload ? payload.data : undefined) as T;
}

export function getJobs(query: JobsQuery = {}) {
  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      searchParams.set(key, value);
    }
  }

  const queryString = searchParams.toString();

  return requestJson<Job[]>(`/api/jobs${queryString ? `?${queryString}` : ""}`, {
    cache: "no-store",
  });
}

export function getJob(id: string) {
  return requestJson<Job>(`/api/jobs/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
}

export function createJob(input: CreateJobInput) {
  return requestJson<Job>("/api/jobs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function updateJob(id: string, input: UpdateJobInput) {
  return requestJson<Job>(`/api/jobs/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}

export function analyzeJob(id: string, force = false) {
  return requestJson<AnalyzeJobResult>(
    `/api/jobs/${encodeURIComponent(id)}/analyze`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ force }),
    },
  );
}

export async function deleteJob(id: string) {
  await requestJson<void>(`/api/jobs/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}
