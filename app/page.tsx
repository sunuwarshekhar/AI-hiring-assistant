"use client";

import { toUserFacingMessage } from "@/lib/llm/rateLimit";
import { useState } from "react";
import ResumeUploader from "@/components/ResumeUploader";
import JobInput from "@/components/JobInput";
import ResultsPanel, { type AnalysisProgress } from "@/components/ResultsPanel";
import type { AnalysisResult } from "@/types/ai";
import { streamAnalysis } from "@/lib/stream/client";

export default function Home() {
  const [resumeText, setResumeText] = useState("");
  const [jobText, setJobText] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);

  async function handleAnalyze() {
    setLoading(true);
    setError(null);
    setResult(null);
    setProgress({ steps: [], partialScore: null });

    try {
      await streamAnalysis(resumeText, jobText, {
        onStep: (step, label) => {
          setProgress((prev) => ({
            steps: [...(prev?.steps ?? []), { step, label }],
            partialScore: prev?.partialScore ?? null,
          }));
        },
        onScore: (score) => {
          setProgress((prev) => ({
            steps: prev?.steps ?? [],
            partialScore: score,
          }));
        },
        onDone: (analysis) => {
          setResult(analysis);
          setProgress(null);
          setError(null);
        },
      });
    } catch (err) {
      setError(toUserFacingMessage(err, "Something went wrong. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50">
      <div className="max-w-7xl mx-auto px-4 py-10">
        <header className="mb-10 text-center">
          <h1 className="text-3xl font-bold text-slate-900">
            AI Hiring Intelligence System
          </h1>
          <p className="text-slate-500 mt-2">AI-powered hiring analysis</p>
        </header>

        <div className="grid lg:grid-cols-2 gap-8">
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <ResumeUploader value={resumeText} onChange={setResumeText} />
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <JobInput value={jobText} onChange={setJobText} />
            </div>
            <button
              onClick={handleAnalyze}
              disabled={
                loading || resumeText.length < 10 || jobText.length < 10
              }
              className="w-full py-3 px-6 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? "Analyzing..." : "Analyze match"}
            </button>
          </div>

          <ResultsPanel
            result={result}
            loading={loading}
            error={error}
            progress={progress}
          />
        </div>
      </div>
    </main>
  );
}
