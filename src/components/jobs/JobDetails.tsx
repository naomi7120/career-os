"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { JobAnalysisPanel } from "@/components/jobs/JobAnalysisPanel";
import { JobForm } from "@/components/jobs/JobForm";
import { analyzeJob, deleteJob, getJob } from "@/lib/jobs-api";
import { parseStoredJobAnalysis } from "@/types/job-analysis";
import type { Job, JobJson } from "@/types/job";

type JobDetailsProps = {
  id: string;
  initialEdit?: boolean;
};

function collectTextValues(value: JobJson | string | null): string[] {
  if (value === null) {
    return [];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => collectTextValues(item));
  }

  if (typeof value === "object") {
    return Object.values(value).flatMap((item) => collectTextValues(item));
  }

  return [String(value)];
}

function splitContentItems(
  value: JobJson | string | null,
  splitByComma = false,
) {
  const separator = splitByComma
    ? /[\n\r。！？；;、，,]+/
    : /[\n\r。！？；;]+/;

  return collectTextValues(value)
    .flatMap((item) => item.split(separator))
    .map((item) => item.trim())
    .filter(Boolean);
}

type ContentListProps = {
  value: JobJson | string | null;
  splitByComma?: boolean;
};

function ContentList({ value, splitByComma = false }: ContentListProps) {
  const items = splitContentItems(value, splitByComma);

  if (items.length === 0) {
    return <p className="mt-3 text-sm text-slate-500">未填写</p>;
  }

  return (
    <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-7 text-slate-700 marker:font-semibold marker:text-slate-500">
      {items.map((item, index) => (
        <li key={`${index}-${item}`}>{item}</li>
      ))}
    </ol>
  );
}

function formatDate(value: string | null) {
  if (!value) {
    return "未填写";
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export function JobDetails({ id, initialEdit = false }: JobDetailsProps) {
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(initialEdit);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  async function loadJob() {
    setIsLoading(true);
    setError(null);

    try {
      setJob(await getJob(id));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "岗位详情加载失败，请稍后重试",
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isCancelled = false;

    getJob(id)
      .then((data) => {
        if (!isCancelled) {
          setJob(data);
        }
      })
      .catch((requestError: unknown) => {
        if (!isCancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "岗位详情加载失败，请稍后重试",
          );
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsLoading(false);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [id]);

  async function handleDelete() {
    if (
      !job ||
      isDeleting ||
      !window.confirm(`确定删除“${job.companyName} - ${job.title}”吗？`)
    ) {
      return;
    }

    setIsDeleting(true);
    setError(null);

    try {
      await deleteJob(job.id);
      router.push("/jobs");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "删除岗位失败，请稍后重试",
      );
      setIsDeleting(false);
    }
  }

  async function handleAnalyze() {
    if (!job || isAnalyzing) {
      return;
    }

    const hasExistingAnalysis = parseStoredJobAnalysis(job.aiAnalysis) !== null;

    if (
      hasExistingAnalysis &&
      !window.confirm("确定重新分析这个岗位吗？现有分析结果将被替换。")
    ) {
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const result = await analyzeJob(job.id, hasExistingAnalysis);
      setJob(result.job);
    } catch (requestError) {
      setAnalysisError(
        requestError instanceof Error
          ? requestError.message
          : "岗位分析失败，请稍后重试",
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  if (isLoading) {
    return (
      <div
        role="status"
        className="mx-auto h-96 max-w-3xl animate-pulse rounded-2xl border border-slate-200 bg-white"
        aria-label="正在加载岗位详情"
      />
    );
  }

  if (error && !job) {
    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center">
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
        <button
          type="button"
          onClick={() => void loadJob()}
          className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          重新加载
        </button>
      </div>
    );
  }

  if (!job) {
    return null;
  }

  const analysis = parseStoredJobAnalysis(job.aiAnalysis);

  if (isEditing) {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">
            编辑岗位
          </h1>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            className="text-sm font-medium text-slate-600 hover:text-slate-950"
          >
            返回详情
          </button>
        </div>
        <JobForm
          job={job}
          onCancel={() => setIsEditing(false)}
          onSuccess={(updatedJob) => {
            setJob(updatedJob);
            setIsEditing(false);
            router.replace(`/jobs/${updatedJob.id}`);
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/jobs"
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
      >
        ← 返回岗位收藏
      </Link>

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <article className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 border-b border-slate-100 pb-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="font-medium text-slate-500">{job.companyName}</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
              {job.title}
            </h1>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              编辑
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => void handleDelete()}
              className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
            >
              {isDeleting ? "删除中…" : "删除"}
            </button>
          </div>
        </div>

        <dl className="grid gap-5 border-b border-slate-100 py-6 sm:grid-cols-3">
          <div>
            <dt className="text-sm text-slate-500">工作地点</dt>
            <dd className="mt-1 font-medium text-slate-950">
              {job.location || "未填写"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">薪资</dt>
            <dd className="mt-1 font-medium text-slate-950">
              {job.salaryRaw || "面议"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">招聘平台</dt>
            <dd className="mt-1 font-medium text-slate-950">
              {job.platform || "未填写"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">工作类型</dt>
            <dd className="mt-1 font-medium text-slate-950">
              {job.employmentType || "未填写"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">经验要求</dt>
            <dd className="mt-1 font-medium text-slate-950">
              {job.experienceRequirement || "未填写"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">学历要求</dt>
            <dd className="mt-1 font-medium text-slate-950">
              {job.educationRequirement || "未填写"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">截止日期</dt>
            <dd className="mt-1 font-medium text-slate-950">
              {formatDate(job.deadlineAt)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">投递日期</dt>
            <dd className="mt-1 font-medium text-slate-950">
              {formatDate(job.appliedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-slate-500">岗位链接</dt>
            <dd className="mt-1 font-medium text-slate-950">
              {job.sourceUrl ? (
                <a
                  href={job.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  打开原始岗位
                </a>
              ) : (
                "未填写"
              )}
            </dd>
          </div>
        </dl>

        <section className="border-b border-slate-100 py-6">
          <h2 className="text-lg font-semibold text-slate-950">岗位描述</h2>
          <ContentList value={job.description} />
        </section>

        <div className="grid gap-6 border-b border-slate-100 py-6 sm:grid-cols-2">
          <section>
            <h2 className="text-lg font-semibold text-slate-950">岗位要求</h2>
            <ContentList value={job.requirements} />
          </section>
          <section>
            <h2 className="text-lg font-semibold text-slate-950">福利</h2>
            <ContentList value={job.benefits} splitByComma />
          </section>
        </div>

        <JobAnalysisPanel
          analysis={analysis}
          isAnalyzing={isAnalyzing}
          error={analysisError}
          onAnalyze={() => void handleAnalyze()}
        />

        <section className="pt-6">
          <h2 className="text-lg font-semibold text-slate-950">备注</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">
            {job.notes || "未填写"}
          </p>
        </section>
      </article>
    </div>
  );
}
