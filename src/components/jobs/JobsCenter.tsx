"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { JobCard } from "@/components/jobs/JobCard";
import { deleteJob, getJobs } from "@/lib/jobs-api";
import type { Job } from "@/types/job";

const preferredCities = ["深圳", "广州"] as const;

function getCityFromLocation(location: string) {
  const normalizedLocation = location.trim();
  const preferredCity = preferredCities.find((city) =>
    normalizedLocation.includes(city),
  );

  if (preferredCity) {
    return preferredCity;
  }

  const municipality = normalizedLocation.match(/^(北京|上海|天津|重庆)/)?.[1];

  if (municipality) {
    return municipality;
  }

  const provinceCity = normalizedLocation.match(/省([^市]+)市/)?.[1];

  if (provinceCity) {
    return provinceCity;
  }

  return normalizedLocation.split(/[·•・|/]/, 1)[0].trim().replace(/市$/, "");
}

export function JobsCenter() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const cityOptions = useMemo(() => {
    const otherLocations = new Set<string>();

    for (const job of jobs) {
      const location = job.location?.trim();

      if (location) {
        const city = getCityFromLocation(location);

        if (
          city &&
          !preferredCities.some((preferredCity) => preferredCity === city)
        ) {
          otherLocations.add(city);
        }
      }
    }

    return [
      ...preferredCities,
      ...Array.from(otherLocations).sort((left, right) =>
        left.localeCompare(right, "zh-CN"),
      ),
    ];
  }, [jobs]);
  const filteredJobs = useMemo(
    () =>
      selectedCity
        ? jobs.filter(
            (job) =>
              job.location &&
              getCityFromLocation(job.location) === selectedCity,
          )
        : jobs,
    [jobs, selectedCity],
  );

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

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="mr-1 text-lg font-semibold text-slate-900">
            已收藏岗位
          </h2>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="按城市筛选岗位"
          >
            {cityOptions.map((city) => {
              const isSelected = selectedCity === city;

              return (
                <button
                  key={city}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedCity(city)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                    isSelected
                      ? "bg-slate-900 text-white"
                      : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                  }`}
                >
                  {city}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={selectedCity === null}
              onClick={() => setSelectedCity(null)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${
                selectedCity === null
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
              }`}
            >
              全部城市
            </button>
          </div>
        </div>
        {!isLoading && (
          <p className="text-sm text-slate-500">
            {selectedCity
              ? `${selectedCity}共 ${filteredJobs.length} 个岗位`
              : `共 ${jobs.length} 个岗位`}
          </p>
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
      ) : filteredJobs.length === 0 && !error ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            {selectedCity}暂无收藏岗位
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            可以切换其他城市，或查看全部已收藏岗位。
          </p>
          <button
            type="button"
            onClick={() => setSelectedCity(null)}
            className="mt-6 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            查看全部城市
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {filteredJobs.map((job) => (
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
