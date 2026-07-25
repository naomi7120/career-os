"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";

import { JobForm } from "@/components/jobs/JobForm";
import {
  importJobImage,
  validateJobScreenshot,
} from "@/lib/job-imports-api";
import { createJob } from "@/lib/jobs-api";
import type { CreateJobInput } from "@/types/job";

type ImportPhase = "selecting" | "uploading" | "extracting" | "reviewing";

export function JobScreenshotImport() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [draft, setDraft] = useState<CreateJobInput | null>(null);
  const [phase, setPhase] = useState<ImportPhase>("selecting");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const isBusy = phase === "uploading" || phase === "extracting";

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function selectFile(nextFile: File) {
    try {
      validateJobScreenshot(nextFile);

      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }

      setFile(nextFile);
      setPreviewUrl(URL.createObjectURL(nextFile));
      setDraft(null);
      setPhase("selecting");
      setUploadProgress(0);
      setError(null);
    } catch (selectionError) {
      setError(
        selectionError instanceof Error
          ? selectionError.message
          : "请选择有效的岗位截图",
      );
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.target.files?.[0];

    if (nextFile) {
      selectFile(nextFile);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();

    if (isBusy) {
      return;
    }

    const droppedFiles = event.dataTransfer.files;

    if (droppedFiles.length !== 1) {
      setError("每次只能上传一张岗位截图");
      return;
    }

    selectFile(droppedFiles[0]);
  }

  async function runExtraction() {
    if (!file || isBusy) {
      return;
    }

    setError(null);

    try {
      setPhase("uploading");
      setUploadProgress(0);
      const { extracted } = await importJobImage(file, {
        onUploadProgress: setUploadProgress,
        onUploadComplete: () => setPhase("extracting"),
      });
      setDraft({
        ...extracted,
        sourceType: "screenshot",
        employmentType: "",
        salaryMonths: null,
        requirements: extracted.requirements ?? [],
        benefits: extracted.benefits ?? [],
        status: "saved",
        priority: "medium",
        notes: "",
        aiSummary: "",
        aiAnalysis: null,
      });
      setPhase("reviewing");
    } catch (extractionError) {
      setError(
        extractionError instanceof Error
          ? extractionError.message
          : "岗位截图识别失败，请稍后重试",
      );
      setPhase("selecting");
    }
  }

  if (phase === "reviewing" && draft) {
    return (
      <div>
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          AI 识别结果可能有误，请确认后保存。所有字段都可以继续修改。
        </div>
        <JobForm
          initialValues={draft}
          onCancel={() => {
            setDraft(null);
            setPhase("selecting");
          }}
          onSave={createJob}
          onSuccess={(job) => {
            router.push(`/jobs/${job.id}`);
            router.refresh();
          }}
        />
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        onChange={handleInputChange}
      />

      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleDrop}
        className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center transition hover:border-slate-400"
      >
        {previewUrl ? (
          <div>
            <div className="relative mx-auto aspect-[4/3] max-w-xl overflow-hidden rounded-xl bg-slate-200">
              <Image
                src={previewUrl}
                alt="岗位截图预览"
                fill
                unoptimized
                className="object-contain"
              />
            </div>
            <p className="mt-4 truncate text-sm font-medium text-slate-700">
              {file?.name}
            </p>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => inputRef.current?.click()}
              className="mt-3 text-sm font-medium text-blue-600 hover:underline disabled:opacity-60"
            >
              重新选择
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="w-full py-16"
          >
            <span className="block text-lg font-semibold text-slate-900">
              点击选择或拖拽岗位截图
            </span>
            <span className="mt-2 block text-sm text-slate-500">
              支持 PNG、JPEG、WebP，单张最大 4.5MB
            </span>
          </button>
        )}
      </div>

      {isBusy && (
        <div
          role="status"
          className="mt-6 rounded-xl bg-blue-50 px-4 py-4 text-sm text-blue-700"
        >
          <p className="font-medium">
            {phase === "uploading"
              ? `正在上传截图… ${Math.round(uploadProgress)}%`
              : "AI 正在识别岗位信息，请稍候…"}
          </p>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-100">
            <div
              className={`h-full rounded-full bg-blue-600 transition-all ${
                phase === "extracting" ? "animate-pulse" : ""
              }`}
              style={{
                width:
                  phase === "uploading" ? `${uploadProgress}%` : "100%",
              }}
            />
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          disabled={!file || isBusy}
          onClick={() => void runExtraction()}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isBusy ? "识别中…" : "开始识别"}
        </button>
      </div>
    </div>
  );
}
