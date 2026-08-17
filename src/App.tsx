import { useState } from 'react';
import {
  ScanText,
  Zap,
  ShieldCheck,
  Cpu,
  ArrowRight,
  AlertCircle,
  FileSearch,
  Users,
  FileCheck2,
} from 'lucide-react';
import { UploadZone } from './components/UploadZone';
import { BulkUploadZone } from './components/BulkUploadZone';
import { JobDescriptionInput } from './components/JobDescriptionInput';
import { AnalysisLoader } from './components/AnalysisLoader';
import { Dashboard } from './components/Dashboard';
import { BulkResultsTable } from './components/BulkResultsTable';
import { CandidateDetailModal } from './components/CandidateDetailModal';
import { SupabaseStatusBadge } from './components/SupabaseStatusBadge';
import { SupabaseModal } from './components/SupabaseModal';
import { HistoryModal } from './components/HistoryModal';
import { AuthProvider } from './lib/AuthContext';
import { useAnalysis } from './lib/useAnalysis';
import { useBulkAnalysis } from './lib/useBulkAnalysis';
import type { CandidateResult, AnalysisResult } from './lib/types';
import type { DbAnalysisReport } from './lib/supabase';

type Mode = 'single' | 'bulk';

function MainApp() {
  const [mode, setMode] = useState<Mode>('single');
  const [file, setFile] = useState<File | null>(null);
  const [bulkFiles, setBulkFiles] = useState<File[]>([]);
  const [jobDescription, setJobDescription] = useState('');
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateResult | null>(null);
  const [selectedRank, setSelectedRank] = useState(0);

  // Modals state
  const [supabaseModalOpen, setSupabaseModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [customResult, setCustomResult] = useState<{ result: AnalysisResult; fileName: string } | null>(null);

  const { state, analyze, reset } = useAnalysis();
  const { state: bulkState, runBulk, reset: resetBulk } = useBulkAnalysis();

  const isWorking = ['extracting', 'loading-model', 'analyzing'].includes(state.status);
  const isBulkProcessing = bulkState.status === 'processing';

  const canAnalyze =
    mode === 'single'
      ? file !== null && jobDescription.trim().length > 20 && !isWorking
      : bulkFiles.length > 0 && jobDescription.trim().length > 20 && !isBulkProcessing;

  const handleAnalyze = () => {
    setCustomResult(null);
    if (mode === 'single' && file) {
      analyze(file, jobDescription);
    } else if (mode === 'bulk' && bulkFiles.length > 0) {
      runBulk(bulkFiles, jobDescription);
    }
  };

  const handleReset = () => {
    setFile(null);
    setJobDescription('');
    setCustomResult(null);
    reset();
  };

  const handleBulkReset = () => {
    setBulkFiles([]);
    setJobDescription('');
    resetBulk();
  };

  const switchMode = (newMode: Mode) => {
    setMode(newMode);
    setFile(null);
    setBulkFiles([]);
    setJobDescription('');
    setCustomResult(null);
    reset();
    resetBulk();
  };

  const handleSelectCandidate = (candidate: CandidateResult) => {
    const sorted = [...bulkState.candidates.filter((c) => c.status === 'done')].sort((a, b) => b.score - a.score);
    const rank = sorted.findIndex((c) => c.id === candidate.id) + 1;
    setSelectedCandidate(candidate);
    setSelectedRank(rank);
  };

  const handleRestoreAnalysis = (report: DbAnalysisReport, result: AnalysisResult) => {
    setMode('single');
    setCustomResult({ result, fileName: report.file_name });
    setJobDescription(report.job_description);
  };

  const activeSingleResult = customResult ? customResult.result : state.result;
  const activeFileName = customResult ? customResult.fileName : file?.name || 'Resume.pdf';

  const showSingleResults = mode === 'single' && (Boolean(customResult) || (state.status === 'done' && Boolean(state.result)));
  const showBulkResults =
    mode === 'bulk' &&
    (bulkState.status === 'processing' || bulkState.status === 'done') &&
    bulkState.candidates.length > 0;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-sky-600/10 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-emerald-600/10 blur-3xl" />
      </div>

      <div className="relative flex min-h-screen flex-col">
        {/* Header */}
        <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/75 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 shadow-lg shadow-blue-600/30">
                <ScanText className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-base font-bold text-white leading-tight">Resume Lens</h1>
                <p className="text-xs text-slate-400">AI ATS Analyzer with Supabase</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden lg:flex items-center gap-3">
                <Badge icon={<ShieldCheck className="h-3.5 w-3.5" />} text="Private AI" />
                <Badge icon={<Cpu className="h-3.5 w-3.5" />} text="On-Device NLP" />
                <Badge icon={<Zap className="h-3.5 w-3.5" />} text="PostgreSQL DB" />
              </div>

              {/* Supabase Status & History controls */}
              <SupabaseStatusBadge
                onOpenSettings={() => setSupabaseModalOpen(true)}
                onOpenHistory={() => setHistoryModalOpen(true)}
              />
            </div>
          </div>
        </header>

        {/* Main content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8">
          {showSingleResults && activeSingleResult ? (
            <Dashboard
              result={activeSingleResult}
              fileName={activeFileName}
              file={file}
              jobDescription={jobDescription}
              onReset={handleReset}
              onOpenSupabaseConfig={() => setSupabaseModalOpen(true)}
            />
          ) : showBulkResults ? (
            <BulkResultsTable
              candidates={bulkState.candidates}
              jobDescription={jobDescription}
              files={bulkFiles}
              onSelectCandidate={handleSelectCandidate}
              onReset={handleBulkReset}
              isProcessing={isBulkProcessing}
              onOpenSupabaseConfig={() => setSupabaseModalOpen(true)}
            />
          ) : (
            <div className="space-y-6">
              {/* Mode toggle */}
              <div className="flex justify-center">
                <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900/60 p-1">
                  <ModeButton
                    active={mode === 'single'}
                    onClick={() => switchMode('single')}
                    icon={<FileCheck2 className="h-4 w-4" />}
                    label="Single Resume"
                  />
                  <ModeButton
                    active={mode === 'bulk'}
                    onClick={() => switchMode('bulk')}
                    icon={<Users className="h-4 w-4" />}
                    label="Bulk Screening"
                  />
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {/* Left column: Input */}
                <div className="space-y-6">
                  <div className="glass-card p-6">
                    <div className="mb-5 flex items-center gap-2">
                      <StepBadge n={1} active />
                      <h2 className="text-lg font-bold text-white">
                        {mode === 'single' ? 'Upload Resume & Job Description' : 'Upload Resumes & Job Preferences'}
                      </h2>
                    </div>
                    <div className="space-y-5">
                      {mode === 'single' ? (
                        <UploadZone file={file} onFileSelected={setFile} disabled={isWorking} />
                      ) : (
                        <BulkUploadZone
                          files={bulkFiles}
                          onFilesSelected={setBulkFiles}
                          onFileRemove={(i) => setBulkFiles(bulkFiles.filter((_, idx) => idx !== i))}
                          onClear={() => setBulkFiles([])}
                          disabled={isBulkProcessing}
                        />
                      )}
                      <JobDescriptionInput
                        value={jobDescription}
                        onChange={setJobDescription}
                        disabled={isWorking || isBulkProcessing}
                      />
                    </div>
                  </div>

                  <button
                    onClick={handleAnalyze}
                    disabled={!canAnalyze}
                    className="btn-primary w-full text-base"
                  >
                    {mode === 'single' ? 'Analyze Match' : `Screen ${bulkFiles.length} Resume${bulkFiles.length !== 1 ? 's' : ''}`}
                    <ArrowRight className="h-5 w-5" />
                  </button>

                  {state.status === 'error' && state.error && mode === 'single' && (
                    <div className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 animate-fade-up">
                      <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
                      <p className="text-sm text-red-300">{state.error}</p>
                    </div>
                  )}

                  {/* Feature info */}
                  <div className="glass-card p-5">
                    <h3 className="mb-3 text-sm font-semibold text-slate-300">
                      {mode === 'single' ? 'How it works' : 'How bulk screening works'}
                    </h3>
                    <div className="space-y-3">
                      <FeatureRow
                        icon={<FileSearch className="h-4 w-4 text-sky-400" />}
                        title="PDF text extraction"
                        desc="pdfjs-dist parses your resume in-browser"
                      />
                      <FeatureRow
                        icon={<Cpu className="h-4 w-4 text-sky-400" />}
                        title={mode === 'single' ? 'Semantic AI matching' : 'Keyword scoring'}
                        desc={mode === 'single' ? 'all-MiniLM-L6-v2 runs in a Web Worker' : 'Each resume scored against your preferences'}
                      />
                      <FeatureRow
                        icon={<ShieldCheck className="h-4 w-4 text-emerald-400" />}
                        title="Supabase Cloud Archiving"
                        desc="Save screening reports and PDF resumes directly to your PostgreSQL database"
                      />
                    </div>
                  </div>
                </div>

                {/* Right column: Results / Loader / Placeholder */}
                <div className="space-y-6">
                  <div className="mb-1 flex items-center gap-2">
                    <StepBadge n={2} active={isWorking || isBulkProcessing || state.status === 'done'} />
                    <h2 className="text-lg font-bold text-white">
                      {mode === 'single' ? 'Analytics Dashboard' : 'Screening Results'}
                    </h2>
                  </div>

                  {mode === 'single' && isWorking ? (
                    <AnalysisLoader state={state} />
                  ) : mode === 'single' && state.status === 'error' ? (
                    <PlaceholderCard title="Analysis Failed" message="Fix the error on the left and try again." />
                  ) : mode === 'bulk' && isBulkProcessing ? (
                    <BulkProgressCard current={bulkState.current + 1} total={bulkState.total} candidates={bulkState.candidates} />
                  ) : (
                    <PlaceholderCard
                      title={mode === 'single' ? 'Results will appear here' : 'Ranked candidates will appear here'}
                      message={
                        mode === 'single'
                          ? 'Upload your resume, paste a job description, and click Analyze Match to see your score, keyword breakdown, and tailored recommendations.'
                          : 'Upload multiple resumes, paste your job preferences, and click Screen Resumes. Candidates will be ranked by match score with keyword breakdowns.'
                      }
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        <footer className="border-t border-slate-900/60 py-6 text-center text-xs text-slate-500">
          Resume Lens · Powered by on-device NLP and Supabase (PostgreSQL & Storage)
        </footer>
      </div>

      {/* Candidate details modal */}
      {selectedCandidate && (
        <CandidateDetailModal
          candidate={selectedCandidate}
          rank={selectedRank}
          onClose={() => setSelectedCandidate(null)}
        />
      )}

      {/* Supabase Configuration & Auth Modal */}
      <SupabaseModal
        isOpen={supabaseModalOpen}
        onClose={() => setSupabaseModalOpen(false)}
      />

      {/* Supabase Saved History Modal */}
      <HistoryModal
        isOpen={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        onRestoreAnalysis={handleRestoreAnalysis}
        onOpenSupabaseConfig={() => setSupabaseModalOpen(true)}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}

function ModeButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 ${
        active
          ? 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-blue-600/20'
          : 'text-slate-400 hover:text-slate-200'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function BulkProgressCard({ current, total, candidates }: { current: number; total: number; candidates: CandidateResult[] }) {
  const progress = total > 0 ? Math.round((current / total) * 100) : 0;
  const currentCandidate = candidates.find((c) => c.status === 'processing');

  return (
    <div className="glass-card flex flex-col items-center justify-center p-12 animate-fade-up">
      <div className="relative mb-6">
        <div className="absolute inset-0 rounded-2xl bg-sky-500/20 pulse-ring" />
        <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500/20 to-blue-600/20 ring-1 ring-sky-500/30">
          <Users className="h-10 w-10 text-sky-400 animate-float" />
        </div>
      </div>
      <h3 className="mb-1 text-lg font-bold text-white">Screening Resumes...</h3>
      <p className="mb-6 max-w-xs truncate text-sm text-slate-500">
        {currentCandidate ? `Analyzing: ${currentCandidate.fileName}` : 'Processing...'}
      </p>
      <div className="w-full max-w-xs">
        <div className="h-2 overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-500 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="mt-2 text-center text-xs text-slate-500">
          {current} of {total} ({progress}%)
        </div>
      </div>
    </div>
  );
}

function Badge({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-1.5 text-xs font-medium text-slate-400">
      {icon}
      <span>{text}</span>
    </div>
  );
}

function StepBadge({ n, active }: { n: number; active: boolean }) {
  return (
    <div
      className={`flex h-7 w-7 items-center justify-center rounded-lg text-sm font-bold transition-colors ${
        active
          ? 'bg-gradient-to-br from-sky-500 to-blue-600 text-white'
          : 'bg-slate-800 text-slate-500'
      }`}
    >
      {n}
    </div>
  );
}

function FeatureRow({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-800/80">
        {icon}
      </div>
      <div>
        <p className="text-sm font-medium text-slate-300">{title}</p>
        <p className="text-xs text-slate-500">{desc}</p>
      </div>
    </div>
  );
}

function PlaceholderCard({ title, message }: { title: string; message: string }) {
  return (
    <div className="glass-card flex flex-col items-center justify-center p-12 text-center" style={{ minHeight: '400px' }}>
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800/60 ring-1 ring-slate-700/50">
        <ScanText className="h-8 w-8 text-slate-600" />
      </div>
      <h3 className="mb-2 text-base font-semibold text-slate-300">{title}</h3>
      <p className="max-w-sm text-sm text-slate-500">{message}</p>
    </div>
  );
}
