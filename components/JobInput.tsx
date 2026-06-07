"use client";

interface JobInputProps {
  value: string;
  onChange: (text: string) => void;
}

export default function JobInput({ value, onChange }: JobInputProps) {
  return (
    <div className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Job Description
      </label>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste the full job description including required skills, experience, and qualifications..."
        rows={12}
        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}
