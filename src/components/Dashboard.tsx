import { useState } from 'react';
import {
  RotateCcw,
  ScanText,
  Cloud,
  Check,
  Loader2,
  Database,
  AlertCircle,
  Sparkles,
  Download,
  CheckCircle2,
  XCircle,
  ArrowRightLeft,
  FileText,
  UserCheck
} from 'lucide-react';
import type { AnalysisResult } from '../lib/types';
import { MatchScoreGauge } from './MatchScoreGauge';
import { KeywordAnalysis } from './KeywordAnalysis';
import { Recommendations } from './Recommendations';
import { saveAnalysisReport, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';

interface DashboardProps {
  result: AnalysisResult;
  fileName?: string;
  file?: File | null;
  jobDescription?: string;
  onReset: () => void;
  onOpenSupabaseConfig?: () => void;
}

export function Dashboard({
  result,
  fileName = 'Resume.pdf',
  file,
  jobDescription = '',
  onReset,
  onOpenSupabaseConfig,
}: DashboardProps) {
  const { user } = useAuth();
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const handleSaveToSupabase = async () => {
    if (!isSupabaseConfigured()) {
      onOpenSupabaseConfig?.();
      return;
    }

    setSaveStatus('saving');
    setErrorMessage(null);

    const { error } = await saveAnalysisReport({
      fileName,
      fileSize: file?.size || 0,
      file,
      jobDescription: jobDescription || 'Standard Analysis',
      result,
      userId: user?.id || null,
    });

    if (error) {
      setSaveStatus('error');
      setErrorMessage(error);
    } else {
      setSaveStatus('saved');
    }
  };

  const downloadFile = async (type: 'docx' | 'pdf') => {
    if (!result.improvedResume) return;

    if (type === 'docx') setExportingDocx(true);
    else setExportingPdf(true);

    try {
      const response = await fetch(`/api/export/${type}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          improved_resume: result.improvedResume,
          file_name: fileName.replace(/\.[^/.]+$/, ''),
        }),
      });

      if (!response.ok) throw new Error(`Export failed with status ${response.status}`);

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Optimized_${fileName.replace(/\.[^/.]+$/, '')}.${type}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(`Failed to export ${type}:`, err);
      alert(`Could not generate ${type.toUpperCase()} file. Ensure backend is running.`);
    } finally {
      if (type === 'docx') setExportingDocx(false);
      else setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ScanText className="h-5 w-5 text-sky-400" />
          <h2 className="text-xl font-bold text-white">ATS Analysis Results</h2>
          <span className="text-xs text-slate-500 font-mono">({fileName})</span>

          {result.predictedCategory && (
            <div className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
              <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse" />
              <span>ML Category: {result.predictedCategory}</span>
              {result.categoryConfidence ? (
                <span className="opacity-75">({result.categoryConfidence}%)</span>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Save to Supabase */}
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
                Saving to Supabase...
              </>
            ) : saveStatus === 'saved' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Saved to Supabase
              </>
            ) : (
              <>
                <Database className="h-3.5 w-3.5 text-emerald-400" />
                Save to Supabase
              </>
            )}
          </button>

          <button onClick={onReset} className="btn-ghost text-sm py-2">
            <RotateCcw className="h-4 w-4" />
            New Analysis
          </button>
        </div>
      </div>

      {saveStatus === 'error' && errorMessage && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
          <div>
            <p className="font-semibold">Failed to save to Supabase:</p>
            <p className="opacity-90">{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Main Grid: Gauge & Keywords */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <MatchScoreGauge result={result} />
        </div>
        <div className="lg:col-span-2 space-y-5">
          <KeywordAnalysis found={result.foundKeywords} missing={result.missingKeywords} />
          <Recommendations recommendations={result.recommendations} />
        </div>
      </div>

      {/* Profile Summary & Strengths/Weaknesses */}
      {(result.profileSummary || (result.strengths && result.strengths.length > 0)) && (
        <div className="grid gap-5 md:grid-cols-2">
          {/* Strengths */}
          <div className="glass-card p-5 border border-emerald-500/20 bg-emerald-950/10">
            <div className="mb-3 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              <h3 className="font-bold text-white">Key Strengths</h3>
            </div>
            <ul className="space-y-2">
              {(result.strengths || ['Solid alignment with technical core requirements.']).map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                  <span className="text-emerald-400 font-bold">•</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Weaknesses */}
          <div className="glass-card p-5 border border-amber-500/20 bg-amber-950/10">
            <div className="mb-3 flex items-center gap-2">
              <XCircle className="h-5 w-5 text-amber-400" />
              <h3 className="font-bold text-white">Areas to Improve</h3>
            </div>
            <ul className="space-y-2">
              {(result.weaknesses || ['Could strengthen quantifiable metrics and outcomes.']).map((w, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                  <span className="text-amber-400 font-bold">•</span>
                  <span>{w}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Alternative Words Suggestions */}
      {result.alternativeWords && Object.keys(result.alternativeWords).length > 0 && (
        <div className="glass-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <ArrowRightLeft className="h-5 w-5 text-sky-400" />
            <h3 className="font-bold text-white">Suggested Alternative Action Verbs</h3>
            <span className="text-xs text-slate-500">(Enhance ATS impact)</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(result.alternativeWords).map(([word, alt]) => (
              <div key={word} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <p className="text-xs text-slate-500 line-through">{word}</p>
                <p className="text-sm font-semibold text-emerald-400 mt-1">{alt}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* AI Profile Summary */}
      {result.profileSummary && (
        <div className="glass-card p-5 border border-sky-500/20 bg-sky-950/10">
          <div className="mb-2 flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-sky-400" />
            <h3 className="font-bold text-white">Targeted Profile Summary</h3>
          </div>
          <p className="text-sm leading-relaxed text-slate-300">{result.profileSummary}</p>
        </div>
      )}

      {/* Improved ATS Resume & Download Actions */}
      {result.improvedResume && (
        <div className="glass-card p-5 border border-purple-500/20 bg-purple-950/10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-purple-400" />
              <h3 className="font-bold text-white">ATS-Optimized Improved Resume</h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => downloadFile('docx')}
                disabled={exportingDocx}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
              >
                {exportingDocx ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5 text-sky-400" />}
                Download DOCX (.docx)
              </button>
              <button
                onClick={() => downloadFile('pdf')}
                disabled={exportingPdf}
                className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition"
              >
                {exportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5 text-purple-400" />}
                Download PDF (.pdf)
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 font-mono text-xs text-slate-300 whitespace-pre-wrap max-h-96 overflow-y-auto leading-relaxed">
            {result.improvedResume}
          </div>
        </div>
      )}

      {/* Footer Stats */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex gap-6">
          <div>
            <p className="text-xs text-slate-500">Resume Words</p>
            <p className="text-lg font-bold text-slate-200">{result.resumeWordCount}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Job Description Words</p>
            <p className="text-lg font-bold text-slate-200">{result.jdWordCount}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Keywords Found</p>
            <p className="text-lg font-bold text-emerald-400">{result.foundKeywords.length}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Missing</p>
            <p className="text-lg font-bold text-red-400">{result.missingKeywords.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Cloud className="h-3.5 w-3.5 text-emerald-400" />
          <span>Powered by ats.py Python Backend & PostgreSQL</span>
        </div>
      </div>
    </div>
  );
}
