import type { Metadata } from "next";
import Link from "next/link";

import { JobScreenshotImport } from "@/components/jobs/JobScreenshotImport";

export const metadata: Metadata = {
  title: "截图导入岗位",
};

export default function JobImportPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Link
        href="/jobs"
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
      >
        ← 返回岗位收藏
      </Link>
      <div className="mb-8 mt-5">
        <h1 className="text-3xl font-bold tracking-tight text-slate-950">
          截图导入岗位
        </h1>
        <p className="mt-3 text-slate-600">
          上传招聘岗位截图，由 AI 提取信息并生成一份可编辑草稿。
        </p>
      </div>
      <JobScreenshotImport />
    </div>
  );
}
