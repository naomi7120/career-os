"use client";

import type {
  JobAnalysis,
  JobCompanyType,
  JobPreparationPriority,
  JobRiskLevel,
  JobRoleLevel,
} from "@/types/job-analysis";

const roleLevelLabels: Record<JobRoleLevel, string> = {
  internship: "实习岗位",
  entry: "初级岗位",
  mid: "中级岗位",
  senior: "高级岗位",
  lead: "负责人岗位",
  unknown: "级别待确认",
};

const companyTypeLabels: Record<JobCompanyType, string> = {
  large_tech: "互联网/科技大厂",
  state_owned: "国企/央企",
  financial: "银行/金融机构",
  multinational: "外企/跨国公司",
  private: "民营企业",
  startup: "创业公司",
  unknown: "企业性质待确认",
};

const priorityLabels: Record<JobPreparationPriority, string> = {
  high: "优先准备",
  medium: "建议准备",
  low: "有余力再准备",
};

const priorityClasses: Record<JobPreparationPriority, string> = {
  high: "bg-red-50 text-red-700",
  medium: "bg-amber-50 text-amber-700",
  low: "bg-slate-100 text-slate-600",
};

const riskLabels: Record<JobRiskLevel, string> = {
  high: "高风险",
  medium: "需关注",
  low: "低风险",
};

const riskClasses: Record<JobRiskLevel, string> = {
  high: "border-red-200 bg-red-50 text-red-800",
  medium: "border-amber-200 bg-amber-50 text-amber-800",
  low: "border-slate-200 bg-slate-50 text-slate-700",
};

type JobAnalysisPanelProps = {
  analysis: JobAnalysis | null;
  isAnalyzing: boolean;
  error: string | null;
  onAnalyze: () => void;
};

type ReportSectionProps = {
  number: string;
  title: string;
  description?: string;
  children: React.ReactNode;
};

function ReportSection({
  number,
  title,
  description,
  children,
}: ReportSectionProps) {
  return (
    <section className="border-t border-slate-200 pt-8">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-950 text-xs font-bold text-white">
          {number}
        </span>
        <div>
          <h3 className="text-xl font-semibold text-slate-950">{title}</h3>
          {description && (
            <p className="mt-1 text-sm leading-6 text-slate-500">
              {description}
            </p>
          )}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Stars({ score, label }: { score: number; label: string }) {
  const safeScore = Math.max(0, Math.min(5, Math.round(score)));

  return (
    <span
      role="img"
      aria-label={`${label}：5 星中 ${safeScore} 星`}
      className="inline-flex gap-0.5 text-xl tracking-wide"
    >
      {Array.from({ length: 5 }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={index < safeScore ? "text-amber-400" : "text-slate-200"}
        >
          ★
        </span>
      ))}
    </span>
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
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="bg-slate-950 px-5 py-6 text-white sm:px-7 sm:py-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold tracking-[0.18em] text-blue-300">
                CAREER OS
              </p>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  analysis
                    ? "bg-emerald-400/15 text-emerald-300"
                    : "bg-amber-400/15 text-amber-300"
                }`}
              >
                {analysis ? "报告已生成" : "等待分析"}
              </span>
            </div>
            <h2 className="mt-3 text-2xl font-bold tracking-tight">
              AI 求职分析报告
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              帮你看懂这份工作、判断机会价值，并形成可执行的投递准备方案。
            </p>
          </div>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onAnalyze}
            className="rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isAnalyzing
              ? "分析中…"
              : analysis
                ? "重新分析"
                : "开始分析"}
          </button>
        </div>

        {analysis && (
          <div className="mt-7 border-t border-white/10 pt-6">
            <p className="text-xs font-semibold tracking-[0.16em] text-slate-400">
              01 · 一句话岗位画像
            </p>
            <p className="mt-3 max-w-3xl text-base leading-8 text-slate-100 sm:text-lg">
              {analysis.jobPortrait}
            </p>
            <div className="mt-5 flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-white/10 px-3 py-1.5">
                {analysis.roleProfile.category}
                {analysis.roleProfile.subcategory
                  ? ` · ${analysis.roleProfile.subcategory}`
                  : ""}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1.5">
                {roleLevelLabels[analysis.roleProfile.level]}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1.5">
                {companyTypeLabels[analysis.roleProfile.companyType]}
              </span>
            </div>
          </div>
        )}
      </div>

      {isAnalyzing && (
        <div
          role="status"
          className="border-b border-blue-100 bg-blue-50 px-5 py-4 text-sm text-blue-700 sm:px-7"
        >
          AI 正在分析机会价值、真实工作和投递策略，通常需要十几秒。
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-blue-100">
            <div className="h-full w-full animate-pulse rounded-full bg-blue-600" />
          </div>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="m-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:m-7"
        >
          {error}
        </p>
      )}

      {!analysis && !isAnalyzing && (
        <div className="px-5 py-12 text-center sm:px-7">
          <p className="font-medium text-slate-800">
            生成一份真正帮助投递决策的岗位报告
          </p>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
            报告将包含推荐指数、真实工作内容、能力权重、竞争判断、准备建议、面试题和风险提醒。
          </p>
          <p className="mt-3 text-xs text-slate-400">
            AI 推断仅供求职决策参考，重要信息请向招聘方确认。
          </p>
        </div>
      )}

      {analysis && (
        <div className="space-y-10 px-5 py-8 sm:px-7 sm:py-10">
          <ReportSection
            number="02"
            title="推荐指数"
            description="衡量这份机会本身的成长与履历价值，尚未包含个人简历匹配。"
          >
            <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
              <div className="rounded-2xl bg-amber-50 p-5">
                <Stars
                  score={analysis.recommendation.score}
                  label="推荐指数"
                />
                <p className="mt-3 text-3xl font-bold text-slate-950">
                  {analysis.recommendation.score}/5
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-700">
                  {analysis.recommendation.verdict}
                </p>
              </div>
              <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-5">
                {analysis.recommendation.reasons.map((item, index) => (
                  <div
                    key={`${item.name}-${index}`}
                    className="grid gap-2 py-4 sm:grid-cols-[120px_120px_1fr] sm:items-center"
                  >
                    <p className="font-medium text-slate-900">{item.name}</p>
                    <Stars score={item.score} label={item.name} />
                    <p className="text-sm leading-6 text-slate-600">
                      {item.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </ReportSection>

          <ReportSection
            number="03"
            title="岗位真实工作内容"
            description="把招聘语言翻译成入职后更可能发生的日常工作。"
          >
            <ol className="grid gap-3 sm:grid-cols-2">
              {analysis.realWork.map((item, index) => (
                <li
                  key={`${item.name}-${index}`}
                  className="flex gap-4 rounded-xl bg-slate-50 p-4"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-slate-500 shadow-sm">
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-slate-950">{item.name}</p>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      {item.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </ReportSection>

          <ReportSection
            number="04"
            title="核心能力权重"
            description="重要程度越高，越可能决定简历筛选和面试结果。"
          >
            <div className="space-y-5">
              {analysis.capabilities.map((item, index) => (
                <div key={`${item.name}-${index}`}>
                  <div className="flex items-center justify-between gap-4">
                    <p className="font-semibold text-slate-900">{item.name}</p>
                    <span className="text-sm font-medium text-slate-500">
                      {item.level}/5
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${item.level * 20}%` }}
                    />
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {item.reason}
                  </p>
                </div>
              ))}
            </div>
          </ReportSection>

          <ReportSection
            number="05"
            title="竞争分析"
            description="竞争指数代表入选门槛，不代表未经验证的投递人数。"
          >
            <div className="rounded-2xl bg-slate-950 p-5 text-white sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm text-slate-400">竞争指数</p>
                  <div className="mt-2">
                    <Stars
                      score={analysis.competition.score}
                      label="竞争指数"
                    />
                  </div>
                </div>
                <p className="max-w-2xl text-sm leading-7 text-slate-200">
                  {analysis.competition.summary}
                </p>
              </div>
              {analysis.competition.reasons.length > 0 && (
                <ul className="mt-5 grid gap-2 border-t border-white/10 pt-5 sm:grid-cols-2">
                  {analysis.competition.reasons.map((reason, index) => (
                    <li
                      key={`${reason}-${index}`}
                      className="flex gap-2 text-sm leading-6 text-slate-300"
                    >
                      <span className="text-blue-300">•</span>
                      {reason}
                    </li>
                  ))}
                </ul>
              )}
              {analysis.competition.keyFilters.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs font-semibold tracking-wider text-slate-400">
                    真正筛人的地方
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {analysis.competition.keyFilters.map((filter) => (
                      <span
                        key={filter}
                        className="rounded-full bg-white/10 px-3 py-1.5 text-xs text-white"
                      >
                        {filter}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ReportSection>

          <ReportSection
            number="06"
            title="提前准备建议"
            description={`建议总准备时间：${analysis.preparation.estimatedTime}`}
          >
            <p className="rounded-xl bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-800">
              {analysis.preparation.strategy}
            </p>
            <div className="mt-4 space-y-3">
              {analysis.preparation.items.map((item, index) => (
                <div
                  key={`${item.name}-${index}`}
                  className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-[1fr_110px] sm:items-start"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-950">{item.name}</p>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${priorityClasses[item.priority]}`}
                      >
                        {priorityLabels[item.priority]}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {item.action}
                    </p>
                  </div>
                  <p className="text-sm font-medium text-slate-500 sm:text-right">
                    {item.estimatedTime}
                  </p>
                </div>
              ))}
            </div>
          </ReportSection>

          <ReportSection
            number="07"
            title="高频面试题"
            description="结合这份岗位的工作场景生成，不是通用八股题。"
          >
            <div className="space-y-3">
              {analysis.interviewQuestions.map((item, index) => (
                <details
                  key={`${item.question}-${index}`}
                  className="group rounded-xl border border-slate-200 bg-white p-4 open:bg-slate-50"
                >
                  <summary className="cursor-pointer list-none pr-6 font-medium leading-6 text-slate-950">
                    <span className="mr-2 text-slate-400">{index + 1}.</span>
                    {item.question}
                  </summary>
                  <div className="mt-4 grid gap-3 border-t border-slate-200 pt-4 text-sm leading-6 sm:grid-cols-2">
                    <div>
                      <p className="font-medium text-slate-800">考察意图</p>
                      <p className="mt-1 text-slate-600">{item.whyAsked}</p>
                    </div>
                    <div>
                      <p className="font-medium text-slate-800">准备提示</p>
                      <p className="mt-1 text-slate-600">
                        {item.preparationTip}
                      </p>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </ReportSection>

          <ReportSection
            number="08"
            title="风险提醒"
            description="明确区分 JD 明示信息与基于岗位特征的合理推断。"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {analysis.risks.map((risk, index) => (
                <div
                  key={`${risk.name}-${index}`}
                  className={`rounded-xl border p-4 ${riskClasses[risk.level]}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{risk.name}</p>
                    <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs font-medium">
                      {riskLabels[risk.level]}
                    </span>
                    <span className="rounded-full bg-white/70 px-2 py-0.5 text-xs">
                      {risk.basis === "explicit" ? "JD 明示" : "AI 推断"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6">{risk.reason}</p>
                </div>
              ))}
            </div>
          </ReportSection>

          <section className="rounded-2xl border border-dashed border-blue-200 bg-blue-50 px-5 py-6">
            <p className="text-xs font-semibold tracking-[0.16em] text-blue-600">
              NEXT
            </p>
            <h3 className="mt-2 text-lg font-semibold text-slate-950">
              与我的简历匹配
            </h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              后续接入简历后，将在这里展示匹配分数、匹配理由和缺失能力。当前报告只评价岗位机会本身。
            </p>
          </section>

          {(analysis.warnings.length > 0 ||
            analysis.evidence.length > 0) && (
            <details className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <summary className="cursor-pointer text-sm font-medium text-slate-700">
                分析说明与依据
              </summary>
              {analysis.warnings.length > 0 && (
                <ul className="mt-4 space-y-2 text-sm leading-6 text-amber-700">
                  {analysis.warnings.map((warning, index) => (
                    <li key={`${warning}-${index}`}>• {warning}</li>
                  ))}
                </ul>
              )}
              {analysis.evidence.length > 0 && (
                <div className="mt-4 space-y-3">
                  {analysis.evidence.map((item, index) => (
                    <blockquote
                      key={`${item.claim}-${index}`}
                      className="border-l-2 border-slate-300 pl-3 text-sm text-slate-600"
                    >
                      <p className="font-medium text-slate-800">{item.claim}</p>
                      <p className="mt-1">“{item.quote}”</p>
                    </blockquote>
                  ))}
                </div>
              )}
            </details>
          )}

          <p className="text-xs text-slate-400">
            分析时间：{formatAnalyzedAt(analysis.analyzedAt)} · 置信度：
            {Math.round(analysis.confidence * 100)}% ·
            AI 推断仅供求职决策参考，重要信息请向招聘方确认。
          </p>
        </div>
      )}
    </section>
  );
}
