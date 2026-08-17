import { RadialBarChart, RadialBar, PolarAngleAxis } from 'recharts';
import { TrendingUp, Target, Sparkles } from 'lucide-react';
import type { AnalysisResult } from '../lib/types';

interface MatchScoreGaugeProps {
  result: AnalysisResult;
}

function getScoreColor(score: number): { ring: string; text: string; bg: string; label: string } {
  if (score >= 75) return { ring: '#10b981', text: 'text-emerald-400', bg: 'from-emerald-500/20 to-green-600/10', label: 'Strong Match' };
  if (score >= 50) return { ring: '#f59e0b', text: 'text-amber-400', bg: 'from-amber-500/20 to-orange-600/10', label: 'Moderate Match' };
  return { ring: '#ef4444', text: 'text-red-400', bg: 'from-red-500/20 to-rose-600/10', label: 'Needs Improvement' };
}

export function MatchScoreGauge({ result }: MatchScoreGaugeProps) {
  const { score, semanticScore, keywordScore } = result;
  const colors = getScoreColor(score);
  const data = [{ name: 'score', value: score, fill: colors.ring }];

  return (
    <div className={`glass-card relative overflow-hidden p-6 bg-gradient-to-br ${colors.bg} animate-fade-up`}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold text-white">Overall Match Score</h3>
          <p className={`text-sm font-medium ${colors.text}`}>{colors.label}</p>
        </div>
        <Sparkles className={`h-5 w-5 ${colors.text}`} />
      </div>

      <div className="relative flex items-center justify-center">
        <RadialBarChart
          width={220}
          height={220}
          innerRadius="72%"
          outerRadius="100%"
          data={data}
          startAngle={90}
          endAngle={-270}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
          <RadialBar
            background={{ fill: 'rgba(30,41,59,0.5)' }}
            dataKey="value"
            cornerRadius={12}
            fill={colors.ring}
          />
        </RadialBarChart>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`text-5xl font-bold ${colors.text}`}>{score}</span>
          <span className="text-sm font-medium text-slate-400">out of 100</span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="flex items-center gap-2 text-slate-400">
            <Sparkles className="h-4 w-4" />
            <span className="text-xs font-medium">Semantic AI</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-200">{semanticScore}%</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="flex items-center gap-2 text-slate-400">
            <Target className="h-4 w-4" />
            <span className="text-xs font-medium">Keyword Match</span>
          </div>
          <p className="mt-1 text-2xl font-bold text-slate-200">{keywordScore}%</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2 rounded-xl bg-slate-900/40 p-3 text-xs text-slate-400">
        <TrendingUp className="h-4 w-4 shrink-0 text-slate-500" />
        <span>
          Score blends 60% semantic similarity (AI model) and 40% keyword coverage.
        </span>
      </div>
    </div>
  );
}
