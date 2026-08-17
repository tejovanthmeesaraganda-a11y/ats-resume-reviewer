import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Loader2,
  AlertCircle,
  ChevronRight,
  Download,
  Trophy,
  Users,
  Database,
  Check,
} from 'lucide-react';
import type { CandidateResult } from '../lib/types';
import { saveScreeningSession, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';

interface BulkResultsTableProps {
  candidates: CandidateResult[];
  jobDescription?: string;
  files?: File[];
  onSelectCandidate: (candidate: CandidateResult) => void;
  onReset: () => void;
  isProcessing: boolean;
  onOpenSupabaseConfig?: () => void;
}

function getScoreColor(score: number): string {
  if (score >= 75) return 'text-emerald-400';
  if (score >= 50) return 'text-amber-400';
  return 'text-red-400';
}

function getScoreBg(score: number): string {
  if (score >= 75) return 'bg-emerald-500/15 border-emerald-500/30';
  if (score >= 50) return 'bg-amber-500/15 border-amber-500/30';
  return 'bg-red-500/15 border-red-500/30';
}

export function BulkResultsTable({
  candidates,
  jobDescription = '',
  files = [],
  onSelectCandidate,
  onReset,
  isProcessing,
  onOpenSupabaseConfig,
}: BulkResultsTableProps) {
  const { user } = useAuth();
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const doneCandidates = candidates.filter((c) => c.status === 'done');
  const sorted = [...doneCandidates].sort((a, b) => b.score - a.score);
  const errorCount = candidates.filter((c) => c.status === 'error').length;
  const processingCount = candidates.filter((c) => c.status === 'processing' || c.status === 'queued').length;

  const handleSaveToSupabase = async () => {
    if (!isSupabaseConfigured()) {
      onOpenSupabaseConfig?.();
      return;
    }

    setSaveStatus('saving');
    setErrorMessage(null);

    const { error } = await saveScreeningSession({
      title: `Screening Batch (${candidates.length} Resumes)`,
      jobDescription: jobDescription || 'Bulk Candidate Screening',
      candidates,
      files,
      userId: user?.id || null,
    });

    if (error) {
      setSaveStatus('error');
      setErrorMessage(error);
    } else {
      setSaveStatus('saved');
    }
  };

  const handleExport = () => {
    const rows = [
      ['Rank', 'File', 'Score', 'Keywords Found', 'Keywords Missing', 'Word Count'],
      ...sorted.map((c, i) => [
        String(i + 1),
        c.fileName,
        String(c.score),
        String(c.foundCount),
        String(c.missingCount),
        String(c.wordCount),
      ]),
    ];
    const csv = rows.map((r) => r.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'resume-screening-results.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-sky-400" />
          <h2 className="text-xl font-bold text-white">Screening Results</h2>
          {doneCandidates.length > 0 && !isProcessing && (
            <span className="rounded-lg bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-400">
              {doneCandidates.length} candidates
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {doneCandidates.length > 0 && !isProcessing && (
            <>
              {/* Save Session to Supabase */}
              <button
                onClick={handleSaveToSupabase}
                disabled={saveStatus === 'saving' || saveStatus === 'saved'}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all shadow-sm ${
                  saveStatus === 'saved'
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : saveStatus === 'error'
                    ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                    : 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {saveStatus === 'saving' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-400" />
                    Saving Session...
                  </>
                ) : saveStatus === 'saved' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Saved to Supabase
                  </>
                ) : (
                  <>
                    <Database className="h-3.5 w-3.5 text-emerald-400" />
                    Save Session to Supabase
                  </>
                )}
              </button>

              <button onClick={handleExport} className="btn-ghost text-sm py-2">
                <Download className="h-4 w-4" />
                Export CSV
              </button>
            </>
          )}

          <button onClick={onReset} className="btn-ghost text-sm py-2">
            New Screening
          </button>
        </div>
      </div>

      {saveStatus === 'error' && errorMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
          <div>
            <p className="font-semibold">Failed to save session to Supabase:</p>
            <p className="opacity-90">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryCard
          label="Top Score"
          value={sorted[0] ? `${sorted[0].score}%` : '—'}
          icon={<Trophy className="h-4 w-4 text-amber-400" />}
        />
        <SummaryCard
          label="Completed"
          value={`${doneCandidates.length}/${candidates.length}`}
          icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />}
        />
        <SummaryCard
          label="Processing"
          value={String(processingCount)}
          icon={<Loader2 className="h-4 w-4 text-sky-400 animate-spin" />}
        />
        <SummaryCard
          label="Errors"
          value={String(errorCount)}
          icon={<AlertCircle className="h-4 w-4 text-red-400" />}
        />
      </div>

      {/* Results table */}
      <div className="glass-card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 text-left text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-medium">Rank</th>
                <th className="px-4 py-3 font-medium">Candidate</th>
                <th className="px-4 py-3 font-medium">Match Score</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Keywords</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Words</th>
                <th className="px-4 py-3 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((candidate, idx) => {
                const rank = sorted.findIndex((c) => c.id === candidate.id);
                return (
                  <tr
                    key={candidate.id}
                    className={`border-b border-slate-800/50 transition-colors hover:bg-slate-800/30 ${
                      candidate.status === 'done' ? 'cursor-pointer' : ''
                    }`}
                    onClick={() => candidate.status === 'done' && onSelectCandidate(sorted[rank])}
                  >
                    <td className="px-4 py-3">
                      {candidate.status === 'done' ? (
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${getScoreBg(
                            candidate.score
                          )} border`}
                        >
                          {rank + 1}
                        </span>
                      ) : (
                        <span className="text-slate-700">{idx + 1}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-slate-200">{candidate.fileName}</p>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span>{(candidate.fileSize / 1024).toFixed(1)} KB</span>
                            {candidate.predictedCategory && (
                              <span className="rounded bg-sky-500/10 border border-sky-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-sky-400">
                                {candidate.predictedCategory}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {candidate.status === 'done' ? (
                        <span className={`text-lg font-bold ${getScoreColor(candidate.score)}`}>
                          {candidate.score}%
                        </span>
                      ) : candidate.status === 'processing' ? (
                        <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
                      ) : candidate.status === 'error' ? (
                        <span className="flex items-center gap-1 text-xs text-red-400">
                          <XCircle className="h-4 w-4" />
                          Failed
                        </span>
                      ) : (
                        <span className="text-xs text-slate-600">Queued</span>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 sm:table-cell">
                      {candidate.status === 'done' && (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {candidate.foundCount}
                          </span>
                          <span className="flex items-center gap-1 text-red-400">
                            <XCircle className="h-3.5 w-3.5" />
                            {candidate.missingCount}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="hidden px-4 py-3 text-slate-400 md:table-cell">
                      {candidate.status === 'done' ? candidate.wordCount : '—'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {candidate.status === 'done' && (
                        <ChevronRight className="ml-auto h-4 w-4 text-slate-600" />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="glass-card p-4">
      <div className="mb-1 flex items-center gap-2 text-xs text-slate-500">
        {icon}
        <span>{label}</span>
      </div>
      <p className="text-xl font-bold text-white">{value}</p>
    </div>
  );
}
