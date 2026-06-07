"use client";

import type { AnalysisResult, MatchScore } from "@/types/ai";

export interface AnalysisProgress {
  steps: Array<{ step: string; label: string }>;
  partialScore: MatchScore | null;
}

interface ResultsPanelProps {
  result: AnalysisResult | null;
  loading: boolean;
  error: string | null;
  progress?: AnalysisProgress | null;
}

const RECOMMENDATION_COLORS: Record<string, string> = {
  strong_hire: "bg-emerald-100 text-emerald-800",
  hire: "bg-green-100 text-green-800",
  maybe: "bg-amber-100 text-amber-800",
  no_hire: "bg-red-100 text-red-800",
};

export default function ResultsPanel({
  result,
  loading,
  error,
  progress,
}: ResultsPanelProps) {
  if (loading) {
    return (
      <div className="space-y-6">
        <ProgressPanel progress={progress} />
        {progress?.partialScore && (
          <PartialScorePanel score={progress.partialScore} />
        )}
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <p className="text-red-700 font-medium">Analysis Error</p>
          <p className="text-red-600 text-sm mt-1">{error}</p>
          {progress?.partialScore && (
            <p className="text-red-600 text-sm mt-2">
              Match score completed before the error. Wait about a minute, then click Analyze again.
            </p>
          )}
        </div>
        {progress?.partialScore && <PartialScorePanel score={progress.partialScore} />}
      </div>
    );
  }

  if (!result) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center text-slate-500">
        Submit a resume and job description to see analysis results.
      </div>
    );
  }

  const { score, report, improvements, resume, metadata } = result;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Match Score</h2>
          {metadata && (
            <span className="text-xs text-slate-400">
              {metadata.provider ?? "ai"} · {metadata.processingMs}ms
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <ScoreCard label="Overall" value={score.overall} />
          <ScoreCard label="Skills" value={score.skillMatch} />
          <ScoreCard label="Experience" value={score.experienceMatch} />
          <ScoreCard label="Education" value={score.educationMatch} />
        </div>

        <p className="mt-4 text-sm text-slate-600">{score.reasoning}</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-lg font-semibold text-slate-900">Recommendation</h2>
          <span
            className={`px-3 py-1 rounded-full text-xs font-medium uppercase ${
              RECOMMENDATION_COLORS[report.recommendation] ?? "bg-slate-100"
            }`}
          >
            {report.recommendation.replace("_", " ")}
          </span>
          <span className="text-sm text-slate-500">
            {report.confidence}% match confidence
          </span>
        </div>

        <p className="text-slate-700 mb-4">{report.summary}</p>

        <div className="grid md:grid-cols-2 gap-4">
          <ListSection title="Strengths" items={report.strengths} color="text-emerald-700" />
          <ListSection title="Weaknesses" items={report.weaknesses} color="text-red-700" />
        </div>

        {report.nextSteps.length > 0 && (
          <div className="mt-4">
            <h3 className="text-sm font-medium text-slate-700 mb-2">Next Steps</h3>
            <ul className="list-disc list-inside text-sm text-slate-600 space-y-1">
              {report.nextSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Skills Analysis</h2>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <h3 className="text-sm font-medium text-emerald-700 mb-2">Matched</h3>
            <div className="flex flex-wrap gap-2">
              {score.matchedSkills.map((s) => (
                <span key={s} className="px-2 py-1 bg-emerald-50 text-emerald-700 rounded text-xs">
                  {s}
                </span>
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-sm font-medium text-red-700 mb-2">Missing</h3>
            <div className="flex flex-wrap gap-2">
              {score.missingSkills.map((s) => (
                <span key={s} className="px-2 py-1 bg-red-50 text-red-700 rounded text-xs">
                  {s}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {improvements && (
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-2">Improvement Suggestions</h2>
          <p className="text-sm text-slate-600 mb-3">{improvements.gapAnalysis}</p>
          <ul className="list-disc list-inside text-sm text-slate-600 space-y-1">
            {improvements.suggestions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </div>
      )}

      <details className="rounded-xl border border-slate-200 bg-white p-6">
        <summary className="text-sm font-medium text-slate-700 cursor-pointer">
          Structured Candidate JSON
        </summary>
        <pre className="mt-3 text-xs bg-slate-50 p-4 rounded-lg overflow-auto max-h-96">
          {JSON.stringify({ resume, job: result.job, score, report }, null, 2)}
        </pre>
      </details>
    </div>
  );
}

function ProgressPanel({ progress }: { progress?: AnalysisProgress | null }) {
  const steps = progress?.steps ?? [];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Analysis progress</h2>

      {steps.length === 0 ? (
        <div className="flex items-center gap-3 text-slate-500 text-sm">
          <Spinner />
          Starting analysis...
        </div>
      ) : (
        <ul className="space-y-3">
          {steps.map((step) => (
            <li key={step.step} className="flex items-center gap-3 text-sm">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-medium">
                ✓
              </span>
              <span className="text-slate-700">{step.label}</span>
            </li>
          ))}
          <li className="flex items-center gap-3 text-sm text-slate-500">
            <Spinner />
            Running next step...
          </li>
        </ul>
      )}
    </div>
  );
}

function PartialScorePanel({ score }: { score: MatchScore }) {
  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-6">
      <h2 className="text-lg font-semibold text-slate-900 mb-1">Match score ready</h2>
      <p className="text-sm text-slate-500 mb-4">Generating final report...</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <ScoreCard label="Overall" value={score.overall} />
        <ScoreCard label="Skills" value={score.skillMatch} />
        <ScoreCard label="Experience" value={score.experienceMatch} />
        <ScoreCard label="Education" value={score.educationMatch} />
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <span
      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
      aria-hidden
    />
  );
}

function ScoreCard({ label, value }: { label: string; value: number }) {
  const color =
    value >= 70 ? "text-emerald-600" : value >= 50 ? "text-amber-600" : "text-red-600";

  return (
    <div className="text-center p-3 bg-slate-50 rounded-lg">
      <p className="text-xs text-slate-500 uppercase tracking-wide">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}

function ListSection({
  title,
  items,
  color,
}: {
  title: string;
  items: string[];
  color: string;
}) {
  return (
    <div>
      <h3 className={`text-sm font-medium mb-2 ${color}`}>{title}</h3>
      <ul className="list-disc list-inside text-sm text-slate-600 space-y-1">
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
