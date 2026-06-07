"use client";

import { useCallback, useState } from "react";

interface ResumeUploaderProps {
  value: string;
  onChange: (text: string) => void;
}

export default function ResumeUploader({ value, onChange }: ResumeUploaderProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      setLoading(true);

      try {
        if (file.type === "application/pdf") {
          const formData = new FormData();
          formData.append("file", file);
          const res = await fetch("/api/parse-pdf", { method: "POST", body: formData });
          if (!res.ok) throw new Error("PDF parsing failed");
          const data = await res.json();
          onChange(data.text);
        } else {
          const text = await file.text();
          onChange(text);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to read file");
      } finally {
        setLoading(false);
      }
    },
    [onChange]
  );

  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">Resume</label>

      <div
        className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center hover:border-indigo-400 transition-colors cursor-pointer"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file) handleFile(file);
        }}
        onClick={() => document.getElementById("resume-file")?.click()}
      >
        <input
          id="resume-file"
          type="file"
          accept=".pdf,.txt,.md"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
        <p className="text-slate-600">
          {loading ? "Extracting text..." : "Drop PDF or text file, or click to upload"}
        </p>
      </div>

      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Or paste resume text here..."
        rows={10}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
