import { CheckCircle2, XCircle, Tag } from 'lucide-react';
import type { KeywordMatch } from '../lib/types';

interface KeywordAnalysisProps {
  found: KeywordMatch[];
  missing: KeywordMatch[];
}

export function KeywordAnalysis({ found, missing }: KeywordAnalysisProps) {
  const sortedFound = [...found].sort((a, b) => b.weight - a.weight || b.count - a.count);
  const sortedMissing = [...missing].sort((a, b) => b.weight - a.weight);

  return (
    <div className="grid gap-4 md:grid-cols-2 animate-fade-up">
      <div className="glass-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-500/30">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <h3 className="font-bold text-white">Keywords Found</h3>
            <p className="text-xs text-slate-500">{sortedFound.length} matching terms</p>
          </div>
        </div>
        {sortedFound.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-600">No matching keywords detected.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {sortedFound.map((kw) => (
              <span
                key={kw.term}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-sm text-emerald-300 transition-all hover:bg-emerald-500/15"
              >
                {kw.weight > 1 && <Tag className="h-3 w-3 text-emerald-500" />}
                {kw.term}
                {kw.count > 1 && (
                  <span className="rounded bg-emerald-500/20 px-1 text-xs text-emerald-400">
                    {kw.count}×
                  </span>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="glass-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-red-500/15 ring-1 ring-red-500/30">
            <XCircle className="h-5 w-5 text-red-400" />
          </div>
          <div>
            <h3 className="font-bold text-white">Missing Keywords</h3>
            <p className="text-xs text-slate-500">{sortedMissing.length} terms to add</p>
          </div>
        </div>
        {sortedMissing.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-600">
            All key terms are covered — great job!
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {sortedMissing.map((kw) => (
              <span
                key={kw.term}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-sm text-red-300 transition-all hover:bg-red-500/15"
              >
                {kw.weight > 1 && <Tag className="h-3 w-3 text-red-500" />}
                {kw.term}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
