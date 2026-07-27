import Link from "next/link";

import { parseStoredJobAnalysis } from "@/types/job-analysis";
import type { Job, JobPriority, JobStatus } from "@/types/job";

const statusLabels: Record<JobStatus, string> = {
  saved: "已收藏",
  interested: "感兴趣",
  preparing: "准备中",
  applied: "已投递",
  interviewing: "面试中",
  offer: "已获 Offer",
  rejected: "未通过",
  archived: "已归档",
};

const priorityLabels: Record<JobPriority, string> = {
  low: "低优先级",
  medium: "中优先级",
  high: "高优先级",
};

type JobCardProps = {
  job: Job;
  isDeleting?: boolean;
  onDelete: (job: Job) => void;
};

export function JobCard({
  job,
  isDeleting = false,
  onDelete,
}: JobCardProps) {
  const hasAnalysis = parseStoredJobAnalysis(job.aiAnalysis) !== null;

  return (
    <article className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{job.companyName}</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-950">
            {job.title}
          </h2>
        </div>
        <span className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
          {statusLabels[job.status]}
        </span>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-slate-500">工作地点</dt>
          <dd className="mt-1 font-medium text-slate-900">
            {job.location || "未填写"}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">薪资</dt>
          <dd className="mt-1 font-medium text-slate-900">
            {job.salaryRaw || "面议"}
          </dd>
        </div>
      </dl>

      <p className="mt-5 line-clamp-3 min-h-18 text-sm leading-6 text-slate-600">
        {job.description || "暂未填写岗位描述。"}
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span>{job.platform || "手动添加"}</span>
        <span aria-hidden="true">·</span>
        <span>{priorityLabels[job.priority]}</span>
        <span aria-hidden="true">·</span>
        <span
          className={hasAnalysis ? "text-emerald-600" : "text-amber-600"}
        >
          {hasAnalysis ? "已分析" : "待分析"}
        </span>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-5">
        <Link
          href={`/jobs/${job.id}`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-950"
        >
          查看详情
        </Link>
        <Link
          href={`/jobs/${job.id}?edit=1`}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 hover:text-slate-950"
        >
          编辑
        </Link>
        <button
          type="button"
          disabled={isDeleting}
          onClick={() => onDelete(job)}
          className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:border-red-300 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isDeleting ? "删除中…" : "删除"}
        </button>
      </div>
    </article>
  );
}
