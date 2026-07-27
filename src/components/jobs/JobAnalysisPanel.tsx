"use client";

import type {
  JobAnalysis,
  JobCompanyType,
  JobRoleLevel,
} from "@/types/job-analysis";

const roleLevelLabels: Record<JobRoleLevel, string> = {
  internship: "实习",
  entry: "初级",
  mid: "中级",
  senior: "高级",
  lead: "负责人",
  unknown: "暂未确认",
};

const companyTypeLabels: Record<JobCompanyType, string> = {
  large_tech: "互联网/科技大厂",
  state_owned: "国企/央企",
  financial: "银行/金融机构",
  multinational: "外企/跨国公司",
  private: "民营企业",
  startup: "创业公司",
  unknown: "暂未确认",
};

type JobAnalysisPanelProps = {
  analysis: JobAnalysis | null;
  isAnalyzing: boolean;
  error: string | null;
  onAnalyze: () => void;
};

type AnalysisListProps = {
  title: string;
  items: string[];
  emptyText?: string;
};

function AnalysisList({
  title,
  items,
  emptyText = "JD 中未明确说明",
}: AnalysisListProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="font-semibold text-slate-950">{title}</h3>
      {items.length > 0 ? (
        <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-700">
          {items.map((item) => (
            <li key={item} className="flex gap-2">
              <span className="mt-2 size-1.5 shrink-0 rounded-full bg-slate-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-slate-500">{emptyText}</p>
      )}
    </section>
  );
}

function formatAnalyzedAt(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function JobAnalysisPanel({
  analysis,
  isAnalyzing,
  error,
  onAnalyze,
}: JobAnalysisPanelProps) {
  return (
    <section className="mt-6 rounded-2xl border border-blue-100 bg-blue-50/50 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-semibold text-slate-950">
              AI 岗位分析
            </h2>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                analysis
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {analysis ? "已分析" : "待分析"}
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            提炼岗位要求、能力关键词、难度和面试重点。
          </p>
        </div>
        <button
          type="button"
          disabled={isAnalyzing}
          onClick={onAnalyze}
          className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isAnalyzing
            ? "分析中…"
            : analysis
              ? "重新分析"
              : "开始分析"}
        </button>
      </div>

      {isAnalyzing && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-blue-100 bg-white px-4 py-4 text-sm text-blue-700"
        >
          AI 正在阅读岗位信息，通常需要十几秒，请勿重复提交。
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-blue-100">
            <div className="h-full w-full animate-pulse rounded-full bg-blue-600" />
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {!analysis && !isAnalyzing ? (
        <div className="mt-5 rounded-xl border border-dashed border-blue-200 bg-white px-5 py-8 text-center">
          <p className="text-sm text-slate-600">
            点击“开始分析”，生成这份岗位的结构化画像。
          </p>
          <p className="mt-2 text-xs text-slate-500">
            AI 分析可能有误，关键要求请以原始 JD 为准。
          </p>
        </div>
      ) : null}

      {analysis && (
        <div className="mt-5">
          <div className="rounded-xl border border-blue-100 bg-white p-5">
            <p className="text-sm leading-7 text-slate-700">
              {analysis.summary || "暂无分析摘要。"}
            </p>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-700">
                {analysis.roleProfile.category || "岗位类别待确认"}
                {analysis.roleProfile.subcategory
                  ? ` · ${analysis.roleProfile.subcategory}`
                  : ""}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-700">
                {roleLevelLabels[analysis.roleProfile.level]}
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-700">
                {companyTypeLabels[analysis.roleProfile.companyType]}
              </span>
              <span className="rounded-full bg-slate-900 px-3 py-1.5 text-white">
                难度 {analysis.difficulty.score}/5
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <AnalysisList
              title="核心职责"
              items={analysis.coreResponsibilities}
            />
            <AnalysisList title="必备条件" items={analysis.mustHaves} />
            <AnalysisList title="加分条件" items={analysis.niceToHaves} />
            <AnalysisList title="核心技能" items={analysis.skills} />
            <AnalysisList
              title="业务指标"
              items={analysis.successMetrics}
            />
            <AnalysisList
              title="面试重点"
              items={analysis.interviewFocus}
            />
          </div>

          {analysis.keywords.length > 0 && (
            <section className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="font-semibold text-slate-950">JD 关键词</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {analysis.keywords.map((keyword) => (
                  <span
                    key={keyword}
                    className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700"
                  >
                    {keyword}
                  </span>
                ))}
              </div>
            </section>
          )}

          <div className="mt-4">
            <AnalysisList
              title="难度判断依据"
              items={analysis.difficulty.reasons}
            />
          </div>

          {analysis.warnings.length > 0 && (
            <section className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
              <h3 className="font-semibold text-amber-900">信息风险提示</h3>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-amber-800">
                {analysis.warnings.map((warning) => (
                  <li key={warning}>• {warning}</li>
                ))}
              </ul>
            </section>
          )}

          {analysis.evidence.length > 0 && (
            <details className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
              <summary className="cursor-pointer font-semibold text-slate-950">
                查看分析依据
              </summary>
              <div className="mt-3 space-y-3">
                {analysis.evidence.map((item) => (
                  <blockquote
                    key={`${item.claim}-${item.quote}`}
                    className="border-l-2 border-slate-300 pl-3 text-sm text-slate-600"
                  >
                    <p className="font-medium text-slate-800">{item.claim}</p>
                    <p className="mt-1">“{item.quote}”</p>
                  </blockquote>
                ))}
              </div>
            </details>
          )}

          <p className="mt-4 text-xs text-slate-500">
            分析时间：{formatAnalyzedAt(analysis.analyzedAt)} · 置信度：
            {Math.round(analysis.confidence * 100)}% ·
            AI 分析可能有误，请以原始 JD 为准。
          </p>
        </div>
      )}
    </section>
  );
}
