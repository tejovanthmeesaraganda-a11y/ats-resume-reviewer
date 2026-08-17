import { useState, useEffect } from 'react';
import {
  X,
  History,
  Trash2,
  Download,
  ExternalLink,
  RotateCcw,
  Users,
  FileCheck2,
  RefreshCw,
  AlertCircle,
  Trophy,
  Calendar,
  FileText,
  Eye,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  fetchAnalysisReports,
  deleteAnalysisReport,
  fetchScreeningSessions,
  fetchScreeningCandidates,
  deleteScreeningSession,
  getResumePublicUrl,
  isSupabaseConfigured,
  DbAnalysisReport,
  DbScreeningSession,
  DbScreeningCandidate,
} from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';
import type { AnalysisResult } from '../lib/types';

interface HistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestoreAnalysis?: (report: DbAnalysisReport, result: AnalysisResult) => void;
  onOpenSupabaseConfig?: () => void;
}

export function HistoryModal({
  isOpen,
  onClose,
  onRestoreAnalysis,
  onOpenSupabaseConfig,
}: HistoryModalProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'single' | 'bulk'>('single');
  const [loading, setLoading] = useState(false);
  const [singleReports, setSingleReports] = useState<DbAnalysisReport[]>([]);
  const [bulkSessions, setBulkSessions] = useState<DbScreeningSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<DbScreeningSession | null>(null);
  const [sessionCandidates, setSessionCandidates] = useState<DbScreeningCandidate[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    if (!isSupabaseConfigured()) return;
    setLoading(true);
    setError(null);

    try {
      const [singleRes, bulkRes] = await Promise.all([
        fetchAnalysisReports(user?.id),
        fetchScreeningSessions(user?.id),
      ]);

      if (singleRes.error) {
        setError(singleRes.error);
      } else {
        setSingleReports(singleRes.data);
      }

      if (bulkRes.error) {
        setError(bulkRes.error);
      } else {
        setBulkSessions(bulkRes.data);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
      setSelectedSession(null);
    }
  }, [isOpen, user]);

  const handleDeleteSingle = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this analysis report?')) return;
    const { success, error } = await deleteAnalysisReport(id);
    if (success) {
      setSingleReports((prev) => prev.filter((r) => r.id !== id));
    } else {
      alert(`Delete failed: ${error}`);
    }
  };

  const handleDeleteBulk = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this screening session?')) return;
    const { success, error } = await deleteScreeningSession(id);
    if (success) {
      setBulkSessions((prev) => prev.filter((s) => s.id !== id));
      if (selectedSession?.id === id) {
        setSelectedSession(null);
      }
    } else {
      alert(`Delete failed: ${error}`);
    }
  };

  const handleSelectSession = async (session: DbScreeningSession) => {
    setSelectedSession(session);
    setLoadingCandidates(true);
    const { data, error } = await fetchScreeningCandidates(session.id);
    setLoadingCandidates(false);
    if (!error) {
      setSessionCandidates(data);
    }
  };

  const handleRestore = (report: DbAnalysisReport) => {
    if (!onRestoreAnalysis) return;
    const result: AnalysisResult = {
      score: report.score,
      semanticScore: report.semantic_score,
      keywordScore: report.keyword_score,
      foundKeywords: report.found_keywords || [],
      missingKeywords: report.missing_keywords || [],
      recommendations: report.recommendations || [],
      resumeWordCount: report.resume_word_count,
      jdWordCount: report.jd_word_count,
    };
    onRestoreAnalysis(report, result);
    onClose();
  };

  const handleExportSessionCsv = (session: DbScreeningSession, candidates: DbScreeningCandidate[]) => {
    const rows = [
      ['Rank', 'File', 'Score', 'Keywords Found', 'Keywords Missing', 'Word Count'],
      ...candidates.map((c, i) => [
        String(i + 1),
        c.file_name,
        String(c.score),
        String(c.found_count),
        String(c.missing_count),
        String(c.word_count),
      ]),
    ];
    const csv = rows.map((r) => r.map((cell) => `"${cell}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${session.title.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const isConfig = isSupabaseConfigured();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm animate-fade-up"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/10 text-sky-400 border border-sky-500/20">
              <History className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Saved Supabase History
              </h2>
              <p className="text-xs text-slate-400">
                {user ? `Records for ${user.email}` : 'Database Records'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isConfig && (
              <button
                onClick={loadData}
                disabled={loading}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors disabled:opacity-50"
                title="Refresh"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tab Selection */}
        {isConfig && (
          <div className="flex border-b border-slate-800/80 bg-slate-950/40 px-6">
            <button
              onClick={() => {
                setTab('single');
                setSelectedSession(null);
              }}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                tab === 'single'
                  ? 'border-sky-500 text-sky-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileCheck2 className="h-4 w-4" />
              Single Analyses ({singleReports.length})
            </button>
            <button
              onClick={() => {
                setTab('bulk');
                setSelectedSession(null);
              }}
              className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                tab === 'bulk'
                  ? 'border-sky-500 text-sky-400'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Users className="h-4 w-4" />
              Bulk Screenings ({bulkSessions.length})
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {!isConfig ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-center">
              <AlertCircle className="mx-auto h-8 w-8 text-amber-400 mb-2" />
              <h3 className="text-base font-bold text-amber-300">Supabase Not Connected</h3>
              <p className="text-xs text-amber-400/80 mt-1 max-w-md mx-auto">
                Connect your Supabase project to automatically save and retrieve your resume screening history and PDF archives.
              </p>
              <button
                onClick={() => {
                  onClose();
                  onOpenSupabaseConfig?.();
                }}
                className="mt-4 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                Configure Supabase
              </button>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-slate-400">
              <RefreshCw className="h-8 w-8 animate-spin text-sky-400 mb-3" />
              <p className="text-sm">Fetching history from Supabase...</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
              <p>{error}</p>
            </div>
          ) : tab === 'single' ? (
            /* SINGLE REPORTS LIST */
            singleReports.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500">
                <FileCheck2 className="h-12 w-12 text-slate-700 mb-2" />
                <p className="text-base font-semibold text-slate-300">No saved analyses yet</p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Run a single resume analysis and click &quot;Save to Supabase&quot; to archive it here.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {singleReports.map((report) => {
                  const dateStr = new Date(report.created_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  const resumeUrl = report.storage_path ? getResumePublicUrl(report.storage_path) : null;

                  return (
                    <div
                      key={report.id}
                      className="glass-card flex flex-col gap-4 p-4 transition-all hover:border-slate-700 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-start gap-4">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-bold text-base ${
                            report.score >= 75
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : report.score >= 50
                              ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                              : 'bg-red-500/20 text-red-400 border border-red-500/30'
                          }`}
                        >
                          {report.score}%
                        </div>
                        <div>
                          <h4 className="font-bold text-white text-sm">{report.file_name}</h4>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3.5 w-3.5 text-slate-500" />
                              {dateStr}
                            </span>
                            <span>•</span>
                            <span>{report.resume_word_count} words</span>
                            <span>•</span>
                            <span className="text-emerald-400 font-medium">
                              {report.found_keywords?.length || 0} found
                            </span>
                            <span>•</span>
                            <span className="text-red-400 font-medium">
                              {report.missing_keywords?.length || 0} missing
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        {resumeUrl && (
                          <a
                            href={resumeUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 transition-colors"
                            title="Download PDF"
                          >
                            <Download className="h-3.5 w-3.5" />
                            PDF
                          </a>
                        )}
                        <button
                          onClick={() => handleRestore(report)}
                          className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500 transition-colors"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          View Result
                        </button>
                        <button
                          onClick={(e) => handleDeleteSingle(report.id, e)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-500/20 hover:text-red-400 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : selectedSession ? (
            /* BULK SESSION CANDIDATES DRILL-DOWN */
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <button
                    onClick={() => setSelectedSession(null)}
                    className="text-xs text-sky-400 hover:underline mb-1 flex items-center gap-1"
                  >
                    ← Back to Sessions
                  </button>
                  <h3 className="text-base font-bold text-white">{selectedSession.title}</h3>
                  <p className="text-xs text-slate-400">
                    {sessionCandidates.length} candidates · Top score: {selectedSession.top_score}%
                  </p>
                </div>
                <button
                  onClick={() => handleExportSessionCsv(selectedSession, sessionCandidates)}
                  className="btn-ghost text-xs py-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>

              {loadingCandidates ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  <RefreshCw className="h-6 w-6 animate-spin mx-auto mb-2 text-sky-400" />
                  Loading candidate records...
                </div>
              ) : (
                <div className="glass-card overflow-hidden p-0">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3 font-medium">Rank</th>
                        <th className="px-4 py-3 font-medium">Candidate</th>
                        <th className="px-4 py-3 font-medium">Score</th>
                        <th className="px-4 py-3 font-medium">Keywords</th>
                        <th className="px-4 py-3 font-medium text-right">Resume</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {sessionCandidates.map((c, i) => {
                        const pdfUrl = c.storage_path ? getResumePublicUrl(c.storage_path) : null;
                        return (
                          <tr key={c.id} className="hover:bg-slate-800/30">
                            <td className="px-4 py-3 font-bold text-slate-400 text-xs">#{i + 1}</td>
                            <td className="px-4 py-3 font-medium text-white text-xs">{c.file_name}</td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-block px-2 py-0.5 text-xs font-bold rounded-md ${
                                  c.score >= 75
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : c.score >= 50
                                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                    : 'bg-red-500/20 text-red-400 border border-red-500/30'
                                }`}
                              >
                                {c.score}%
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-400">
                              <span className="text-emerald-400 font-medium">{c.found_count}</span> /{' '}
                              <span className="text-red-400 font-medium">{c.missing_count}</span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              {pdfUrl ? (
                                <a
                                  href={pdfUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline"
                                >
                                  <Download className="h-3 w-3" />
                                  PDF
                                </a>
                              ) : (
                                <span className="text-xs text-slate-600">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            /* BULK SESSIONS LIST */
            bulkSessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500">
                <Users className="h-12 w-12 text-slate-700 mb-2" />
                <p className="text-base font-semibold text-slate-300">No bulk screening sessions saved</p>
                <p className="text-xs text-slate-500 mt-1 max-w-xs">
                  Run a bulk screening and click &quot;Save Session to Supabase&quot; to archive candidate rankings.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {bulkSessions.map((session) => {
                  const dateStr = new Date(session.created_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={session.id}
                      className="glass-card flex flex-col gap-4 p-4 transition-all hover:border-slate-700 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-bold text-white text-sm">{session.title}</h4>
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                            {session.candidate_count} candidates
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-500" />
                            {dateStr}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-amber-400 font-medium">
                            <Trophy className="h-3.5 w-3.5" />
                            Top Score: {session.top_score}%
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          onClick={() => handleSelectSession(session)}
                          className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500 transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Candidates
                        </button>
                        <button
                          onClick={(e) => handleDeleteBulk(session.id, e)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-red-500/20 hover:text-red-400 transition-colors"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
