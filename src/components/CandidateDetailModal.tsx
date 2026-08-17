import { useState } from 'react';
import { X, FileText, Target, CheckCircle2, XCircle, Lightbulb, Sparkles, Download, ArrowRightLeft, UserCheck } from 'lucide-react';
import type { CandidateResult } from '../lib/types';

interface CandidateDetailModalProps {
  candidate: CandidateResult;
  rank: number;
  onClose: () => void;
}

function getScoreColor(score: number): { text: string; ring: string; label: string } {
  if (score >= 75) return { text: 'text-emerald-400', ring: '#10b981', label: 'Strong Match' };
  if (score >= 50) return { text: 'text-amber-400', ring: '#f59e0b', label: 'Moderate Match' };
  return { text: 'text-red-400', ring: '#ef4444', label: 'Needs Improvement' };
}

export function CandidateDetailModal({ candidate, rank, onClose }: CandidateDetailModalProps) {
  const colors = getScoreColor(candidate.score);
  const sortedFound = [...candidate.foundKeywords].sort((a, b) => b.weight - a.weight || b.count - a.count);
  const sortedMissing = [...candidate.missingKeywords].sort((a, b) => b.weight - a.weight);
  const circumference = 2 * Math.PI * 52;
  const dashOffset = circumference - (candidate.score / 100) * circumference;

  const [downloading, setDownloading] = useState(false);

  const handleDownload = async (type: 'docx' | 'pdf') => {
    if (!candidate.improvedResume) return;
    setDownloading(true);
    try {
      const response = await fetch(`/api/export/${type}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          improved_resume: candidate.improvedResume,
          file_name: candidate.fileName.replace(/\.[^/.]+$/, ''),
        }),
      });
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Optimized_${candidate.fileName.replace(/\.[^/.]+$/, '')}.${type}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.URL.revokeObjectURL(url);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-up"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-4 pr-12">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-bold ${colors.text} bg-slate-800 border border-slate-700`}>
            #{rank}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-white">{candidate.fileName}</h2>
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <span>{(candidate.fileSize / 1024).toFixed(1)} KB · {candidate.wordCount} words</span>
              {candidate.predictedCategory && (
                <span className="rounded-full bg-sky-500/10 border border-sky-500/30 px-2.5 py-0.5 text-xs font-semibold text-sky-400">
                  ML: {candidate.predictedCategory}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Score & Stats */}
        <div className="grid gap-4 md:grid-cols-3">
          {/* Score ring */}
          <div className="glass-card flex flex-col items-center justify-center p-5">
            <div className="relative h-32 w-32">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(30,41,59,0.6)" strokeWidth="10" />
                <circle
                  cx="60" cy="60" r="52" fill="none" stroke={colors.ring} strokeWidth="10"
                  strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 0.8s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className={`text-3xl font-bold ${colors.text}`}>{candidate.score}</span>
                <span className="text-xs text-slate-500">out of 100</span>
              </div>
            </div>
            <p className={`mt-2 text-sm font-medium ${colors.text}`}>{colors.label}</p>
          </div>

          {/* Stats */}
          <div className="glass-card grid grid-cols-2 gap-3 p-5 md:col-span-2">
            <StatCard icon={<Target className="h-4 w-4 text-sky-400" />} label="Keyword Match" value={`${candidate.keywordScore}%`} />
            <StatCard icon={<FileText className="h-4 w-4 text-slate-400" />} label="Word Count" value={String(candidate.wordCount)} />
            <StatCard icon={<CheckCircle2 className="h-4 w-4 text-emerald-400" />} label="Found" value={String(candidate.foundCount)} />
            <StatCard icon={<XCircle className="h-4 w-4 text-red-400" />} label="Missing" value={String(candidate.missingCount)} />
          </div>
        </div>

        {/* Strengths & Weaknesses (if available) */}
        {((candidate.strengths && candidate.strengths.length > 0) || (candidate.weaknesses && candidate.weaknesses.length > 0)) && (
          <div className="grid gap-4 md:grid-cols-2">
            {candidate.strengths && candidate.strengths.length > 0 && (
              <div className="glass-card p-4 border border-emerald-500/20 bg-emerald-950/10">
                <div className="mb-2 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <h4 className="font-semibold text-white text-sm">Strengths</h4>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {candidate.strengths.map((s, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-emerald-400">•</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {candidate.weaknesses && candidate.weaknesses.length > 0 && (
              <div className="glass-card p-4 border border-amber-500/20 bg-amber-950/10">
                <div className="mb-2 flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-amber-400" />
                  <h4 className="font-semibold text-white text-sm">Weaknesses</h4>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {candidate.weaknesses.map((w, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <span className="text-amber-400">•</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Keywords */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="glass-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <h3 className="font-bold text-white">Keywords Found</h3>
              <span className="text-xs text-slate-500">({sortedFound.length})</span>
            </div>
            {sortedFound.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-600">No matching keywords.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {sortedFound.map((kw) => (
                  <span key={kw.term} className="inline-flex items-center rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-sm text-emerald-300">
                    {kw.term}
                    {kw.count > 1 && <span className="ml-1 text-xs text-emerald-500">{kw.count}x</span>}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card p-5">
            <div className="mb-3 flex items-center gap-2">
              <XCircle className="h-5 w-5 text-red-400" />
              <h3 className="font-bold text-white">Missing Keywords</h3>
              <span className="text-xs text-slate-500">({sortedMissing.length})</span>
            </div>
            {sortedMissing.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-600">All key terms covered.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {sortedMissing.map((kw) => (
                  <span key={kw.term} className="inline-flex items-center rounded-lg border border-red-500/20 bg-red-500/10 px-2.5 py-1 text-sm text-red-300">
                    {kw.term}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Improved Resume Download (if present) */}
        {candidate.improvedResume && (
          <div className="glass-card p-4 border border-purple-500/20 bg-purple-950/10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-400" />
              <span className="text-sm font-semibold text-white">AI-Optimized ATS Resume Available</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleDownload('docx')}
                disabled={downloading}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5 text-sky-400" />
                DOCX
              </button>
              <button
                onClick={() => handleDownload('pdf')}
                disabled={downloading}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                <FileText className="h-3.5 w-3.5 text-purple-400" />
                PDF
              </button>
            </div>
          </div>
        )}

        {/* Recommendations */}
        <div className="glass-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <Lightbulb className="h-5 w-5 text-amber-400" />
            <h3 className="font-bold text-white">Recommendations</h3>
          </div>
          <div className="space-y-2">
            {candidate.recommendations.map((rec, i) => (
              <div key={i} className="flex gap-3 rounded-xl border border-slate-800 bg-slate-900/40 p-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-xs font-bold text-amber-400">
                  {i + 1}
                </span>
                <p className="text-sm leading-relaxed text-slate-300">{rec}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
      <div className="mb-1 flex items-center gap-2 text-xs text-slate-500">
        {icon}
        <span>{label}</span>
      </div>
      <p className="text-xl font-bold text-slate-200">{value}</p>
    </div>
  );
}
