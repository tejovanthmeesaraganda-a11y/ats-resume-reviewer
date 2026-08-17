import { Loader2, Brain, FileSearch, Sparkles } from 'lucide-react';
import type { AnalysisState } from '../lib/types';

interface AnalysisLoaderProps {
  state: AnalysisState;
}

const STAGE_INFO: Record<string, { icon: typeof FileSearch; label: string; sublabel: string }> = {
  extracting: { icon: FileSearch, label: 'Extracting text from your resume', sublabel: 'Parsing PDF on your device...' },
  'loading-model': { icon: Brain, label: 'Loading AI model', sublabel: 'Downloading MiniLM model (first run only)...' },
  analyzing: { icon: Sparkles, label: 'Analyzing match', sublabel: 'Computing semantic similarity & keywords...' },
};

export function AnalysisLoader({ state }: AnalysisLoaderProps) {
  const stage = STAGE_INFO[state.status];
  if (!stage) return null;

  const Icon = stage.icon;
  const progress = state.progress;

  return (
    <div className="glass-card flex flex-col items-center justify-center p-12 animate-fade-up">
      <div className="relative mb-6">
        <div className="absolute inset-0 rounded-2xl bg-sky-500/20 pulse-ring" />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500/20 to-blue-600/20 ring-1 ring-sky-500/30">
          <Icon className="h-10 w-10 text-sky-400 animate-float" />
        </div>
      </div>
      <h3 className="mb-1 text-lg font-bold text-white">{stage.label}</h3>
      <p className="mb-6 text-sm text-slate-500">{stage.sublabel}</p>
      <div className="w-full max-w-xs">
        <div className="h-2 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-500 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>{progress}%</span>
        </div>
      </div>
    </div>
  );
}
