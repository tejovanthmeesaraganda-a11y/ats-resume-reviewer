import { Briefcase, Sparkles } from 'lucide-react';

interface JobDescriptionInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function JobDescriptionInput({ value, onChange, disabled }: JobDescriptionInputProps) {
  const wordCount = value.trim() ? value.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-semibold text-slate-300">Job Description</label>
        <span className={`text-xs ${wordCount > 0 ? 'text-slate-500' : 'text-slate-700'}`}>
          {wordCount} words
        </span>
      </div>
      <div className="relative">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder="Paste the full job description here, including the responsibilities, requirements, and qualifications sections..."
          className="h-64 w-full resize-none rounded-2xl border border-slate-700 bg-slate-900/40 p-4 text-sm text-slate-200 placeholder:text-slate-600 transition-all duration-200 focus:border-sky-500/60 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-50"
        />
        {value.trim() === '' && !disabled && (
          <div className="pointer-events-none absolute bottom-4 right-4 flex items-center gap-1.5 text-xs text-slate-700">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Tip: more detail = better analysis</span>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-600">
        <Briefcase className="h-3.5 w-3.5" />
        <span>Include the full job posting for the most accurate keyword matching</span>
      </div>
    </div>
  );
}
