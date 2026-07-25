"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { JobCard } from "@/components/jobs/JobCard";
import { deleteJob, getJobs } from "@/lib/jobs-api";
import type { Job } from "@/types/job";

export function JobsCenter() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function loadJobs() {
    setIsLoading(true);
    setError(null);

    try {
      setJobs(await getJobs());
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "岗位列表加载失败，请稍后重试",
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let isCancelled = false;

    getJobs()
      .then((data) => {
        if (!isCancelled) {
          setJobs(data);
        }
      })
      .catch((requestError: unknown) => {
        if (!isCancelled) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "岗位列表加载失败，请稍后重试",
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
  }, []);

  async function handleDelete(job: Job) {
    const confirmed = window.confirm(
      `确定删除“${job.companyName} - ${job.title}”吗？此操作无法撤销。`,
    );

    if (!confirmed || deletingId !== null) {
      return;
    }

    setDeletingId(job.id);
    setError(null);

    try {
      await deleteJob(job.id);
      setJobs((currentJobs) =>
        currentJobs.filter((currentJob) => currentJob.id !== job.id),
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "删除岗位失败，请稍后重试",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div>
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            岗位收藏中心
          </h1>
          <p className="mt-3 text-base leading-7 text-slate-600">
            集中管理目标岗位，为后续的职业分析和成长规划做好准备。
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/jobs/import"
            className="inline-flex w-fit items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
          >
            截图导入
          </Link>
          <Link
            href="/jobs/new"
            className="inline-flex w-fit items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700"
          >
            添加岗位
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-8 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void loadJobs()}
            className="w-fit font-medium underline underline-offset-4"
          >
            重新加载
          </button>
        </div>
      )}

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">已收藏岗位</h2>
        {!isLoading && (
          <p className="text-sm text-slate-500">共 {jobs.length} 个岗位</p>
        )}
      </div>

      {isLoading ? (
        <div
          role="status"
          className="mt-4 grid gap-5 md:grid-cols-2"
          aria-label="正在加载岗位"
        >
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white"
            />
          ))}
        </div>
      ) : jobs.length === 0 && !error ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            还没有收藏岗位
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            添加第一个目标岗位，开始管理你的求职进度。
          </p>
          <Link
            href="/jobs/new"
            className="mt-6 inline-flex rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700"
          >
            添加岗位
          </Link>
        </div>
      ) : (
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              isDeleting={deletingId === job.id}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
