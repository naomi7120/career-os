"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { createJob, updateJob } from "@/lib/jobs-api";
import {
  JOB_PRIORITIES,
  JOB_SOURCE_TYPES,
  JOB_STATUSES,
  type CreateJobInput,
  type Job,
  type JobJson,
} from "@/types/job";

const inputClassName =
  "mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const statusLabels = {
  saved: "已收藏",
  interested: "感兴趣",
  preparing: "准备中",
  applied: "已投递",
  interviewing: "面试中",
  offer: "已获 Offer",
  rejected: "未通过",
  archived: "已归档",
} as const;

const priorityLabels = {
  low: "低",
  medium: "中",
  high: "高",
} as const;

const sourceTypeLabels = {
  manual: "手动添加",
  url: "链接导入",
  screenshot: "截图识别",
  extension: "浏览器扩展",
  import: "批量导入",
} as const;

type JobFormProps = {
  job?: Job;
  initialValues?: Partial<CreateJobInput>;
  onSave?: (input: CreateJobInput) => Promise<Job>;
  onSuccess?: (job: Job) => void;
  onCancel?: () => void;
};

function getString(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function getNullableNumber(formData: FormData, name: string) {
  const value = getString(formData, name).trim();
  return value === "" ? null : Number(value);
}

function parseJsonText(value: string): JobJson {
  const trimmedValue = value.trim();

  if (trimmedValue === "") {
    return [];
  }

  try {
    return JSON.parse(trimmedValue) as JobJson;
  } catch {
    return trimmedValue
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);
  }
}

function formatJsonField(value: JobJson) {
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return value.join("\n");
  }

  return value === null ? "" : JSON.stringify(value, null, 2);
}

function formatDate(value: string | null) {
  return value ? value.slice(0, 10) : "";
}

export function JobForm({
  job,
  initialValues,
  onSave,
  onSuccess,
  onCancel,
}: JobFormProps) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const values = job ?? initialValues;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const input: CreateJobInput = {
      title: getString(formData, "title").trim(),
      companyName: getString(formData, "companyName").trim(),
      platform: getString(formData, "platform"),
      sourceUrl: getString(formData, "sourceUrl"),
      sourceType: getString(
        formData,
        "sourceType",
      ) as CreateJobInput["sourceType"],
      location: getString(formData, "location"),
      employmentType: getString(formData, "employmentType"),
      salaryRaw: getString(formData, "salaryRaw"),
      salaryMin: getNullableNumber(formData, "salaryMin"),
      salaryMax: getNullableNumber(formData, "salaryMax"),
      salaryMonths: getNullableNumber(formData, "salaryMonths"),
      experienceRequirement: getString(formData, "experienceRequirement"),
      educationRequirement: getString(formData, "educationRequirement"),
      description: getString(formData, "description"),
      requirements: parseJsonText(getString(formData, "requirements")),
      benefits: parseJsonText(getString(formData, "benefits")),
      status: getString(formData, "status") as CreateJobInput["status"],
      priority: getString(
        formData,
        "priority",
      ) as CreateJobInput["priority"],
      notes: getString(formData, "notes"),
      deadlineAt: getString(formData, "deadlineAt") || null,
      appliedAt: getString(formData, "appliedAt") || null,
      aiSummary: getString(formData, "aiSummary"),
      aiAnalysis: parseJsonText(getString(formData, "aiAnalysis")),
    };

    try {
      const savedJob = onSave
        ? await onSave(input)
        : job
          ? await updateJob(job.id, input)
          : await createJob(input);

      if (!job) {
        form.reset();
      }

      if (onSuccess) {
        onSuccess(savedJob);
      } else {
        router.push("/jobs");
        router.refresh();
      }
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "保存岗位失败，请稍后重试",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">
          岗位名称
          <input
            name="title"
            type="text"
            required
            defaultValue={values?.title}
            placeholder="例如：Java 后端开发工程师"
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          公司名称
          <input
            name="companyName"
            type="text"
            required
            defaultValue={values?.companyName}
            placeholder="例如：测试公司"
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          招聘平台
          <input
            name="platform"
            type="text"
            defaultValue={values?.platform ?? ""}
            placeholder="例如：Boss 直聘"
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          来源类型
          <select
            name="sourceType"
            defaultValue={values?.sourceType ?? "manual"}
            className={inputClassName}
          >
            {JOB_SOURCE_TYPES.map((sourceType) => (
              <option key={sourceType} value={sourceType}>
                {sourceTypeLabels[sourceType]}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium text-slate-700 sm:col-span-2">
          岗位链接
          <input
            name="sourceUrl"
            type="url"
            defaultValue={values?.sourceUrl ?? ""}
            placeholder="https://example.com/jobs/123"
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          工作地点
          <input
            name="location"
            type="text"
            defaultValue={values?.location ?? ""}
            placeholder="例如：上海"
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          工作类型
          <input
            name="employmentType"
            type="text"
            defaultValue={values?.employmentType ?? ""}
            placeholder="例如：全职"
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          原始薪资
          <input
            name="salaryRaw"
            type="text"
            defaultValue={values?.salaryRaw ?? ""}
            placeholder="例如：15K-25K·14薪"
            className={inputClassName}
          />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="text-sm font-medium text-slate-700">
            最低薪资
            <input
              name="salaryMin"
              type="number"
              step="1"
              defaultValue={values?.salaryMin ?? ""}
              className={inputClassName}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            最高薪资
            <input
              name="salaryMax"
              type="number"
              step="1"
              defaultValue={values?.salaryMax ?? ""}
              className={inputClassName}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            薪资月份
            <input
              name="salaryMonths"
              type="number"
              step="1"
              defaultValue={values?.salaryMonths ?? ""}
              className={inputClassName}
            />
          </label>
        </div>

        <label className="text-sm font-medium text-slate-700">
          经验要求
          <input
            name="experienceRequirement"
            type="text"
            defaultValue={values?.experienceRequirement ?? ""}
            placeholder="例如：3-5 年"
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          学历要求
          <input
            name="educationRequirement"
            type="text"
            defaultValue={values?.educationRequirement ?? ""}
            placeholder="例如：本科"
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          状态
          <select
            name="status"
            defaultValue={values?.status ?? "saved"}
            className={inputClassName}
          >
            {JOB_STATUSES.map((status) => (
              <option key={status} value={status}>
                {statusLabels[status]}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium text-slate-700">
          优先级
          <select
            name="priority"
            defaultValue={values?.priority ?? "medium"}
            className={inputClassName}
          >
            {JOB_PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {priorityLabels[priority]}
              </option>
            ))}
          </select>
        </label>

        <label className="text-sm font-medium text-slate-700">
          截止日期
          <input
            name="deadlineAt"
            type="date"
            defaultValue={formatDate(values?.deadlineAt ?? null)}
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          投递日期
          <input
            name="appliedAt"
            type="date"
            defaultValue={formatDate(values?.appliedAt ?? null)}
            className={inputClassName}
          />
        </label>

        <label className="text-sm font-medium text-slate-700 sm:col-span-2">
          岗位描述
          <textarea
            name="description"
            rows={7}
            defaultValue={values?.description ?? ""}
            placeholder="粘贴岗位描述"
            className={`${inputClassName} resize-y`}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          岗位要求
          <textarea
            name="requirements"
            rows={6}
            defaultValue={formatJsonField(values?.requirements ?? [])}
            placeholder={"每行填写一项，或输入合法 JSON"}
            className={`${inputClassName} resize-y`}
          />
        </label>

        <label className="text-sm font-medium text-slate-700">
          福利
          <textarea
            name="benefits"
            rows={6}
            defaultValue={formatJsonField(values?.benefits ?? [])}
            placeholder={"每行填写一项，或输入合法 JSON"}
            className={`${inputClassName} resize-y`}
          />
        </label>

        <label className="text-sm font-medium text-slate-700 sm:col-span-2">
          备注
          <textarea
            name="notes"
            rows={4}
            defaultValue={values?.notes ?? ""}
            placeholder="记录准备事项或跟进信息"
            className={`${inputClassName} resize-y`}
          />
        </label>

        <label className="text-sm font-medium text-slate-700 sm:col-span-2">
          AI 摘要
          <textarea
            name="aiSummary"
            rows={3}
            defaultValue={values?.aiSummary ?? ""}
            placeholder="AI 识别后生成的岗位摘要"
            className={`${inputClassName} resize-y`}
          />
        </label>

        <label className="text-sm font-medium text-slate-700 sm:col-span-2">
          AI 分析
          <textarea
            name="aiAnalysis"
            rows={6}
            defaultValue={formatJsonField(values?.aiAnalysis ?? null)}
            placeholder="合法 JSON"
            className={`${inputClassName} resize-y font-mono`}
          />
        </label>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="mt-8 flex justify-end gap-3">
        {onCancel && (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            取消
          </button>
        )}
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "保存中…" : job ? "保存修改" : "保存岗位"}
        </button>
      </div>
    </form>
  );
}
