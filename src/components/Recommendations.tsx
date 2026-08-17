import { Lightbulb } from 'lucide-react';

interface RecommendationsProps {
  recommendations: string[];
}

export function Recommendations({ recommendations }: RecommendationsProps) {
  return (
    <div className="glass-card p-6 animate-fade-up">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 ring-1 ring-amber-500/30">
          <Lightbulb className="h-5 w-5 text-amber-400" />
        </div>
        <div>
          <h3 className="font-bold text-white">Actionable Recommendations</h3>
          <p className="text-xs text-slate-500">Tailored suggestions to improve your match</p>
        </div>
      </div>
      <div className="space-y-3">
        {recommendations.map((rec, idx) => (
          <div
            key={idx}
            className="flex gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-4 transition-colors hover:border-slate-700"
          >
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-bold text-amber-400">
              {idx + 1}
            </div>
            <p className="text-sm leading-relaxed text-slate-300">{rec}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

