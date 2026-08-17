import { useState, useEffect } from 'react';
import {
  X,
  Database,
  Key,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  ExternalLink,
  LogIn,
  UserPlus,
  Mail,
  Lock,
  LogOut,
  RefreshCw,
  HardDrive,
  Code2,
  Sparkles,
} from 'lucide-react';
import {
  getSupabaseConfig,
  saveCustomSupabaseConfig,
  clearCustomSupabaseConfig,
  testSupabaseConnection,
} from '../lib/supabase';
import { useAuth } from '../lib/AuthContext';

interface SupabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'config' | 'auth' | 'sql' | 'features';
}

const SQL_SCHEMA = `-- Supabase Schema for Resume Lens
-- Run this in your Supabase SQL Editor: https://app.supabase.com/project/_/sql

-- 1. Create storage bucket for resumes
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('resumes', 'resumes', true, 10485760, ARRAY['application/pdf', 'text/plain'])
ON CONFLICT (id) DO NOTHING;

-- Bucket policies
CREATE POLICY "Public Resumes Access" ON storage.objects FOR SELECT USING (bucket_id = 'resumes');
CREATE POLICY "Public Resumes Insert" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'resumes');
CREATE POLICY "Public Resumes Delete" ON storage.objects FOR DELETE USING (bucket_id = 'resumes');

-- 2. Analysis Reports Table (Single Resume Analyses)
CREATE TABLE IF NOT EXISTS public.analysis_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  storage_path TEXT,
  job_title TEXT,
  job_description TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  semantic_score INTEGER NOT NULL DEFAULT 0,
  keyword_score INTEGER NOT NULL DEFAULT 0,
  resume_word_count INTEGER NOT NULL DEFAULT 0,
  jd_word_count INTEGER NOT NULL DEFAULT 0,
  found_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.analysis_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all select" ON public.analysis_reports FOR SELECT USING (true);
CREATE POLICY "Allow all insert" ON public.analysis_reports FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow all delete" ON public.analysis_reports FOR DELETE USING (true);

-- 3. Bulk Screening Sessions & Candidates
CREATE TABLE IF NOT EXISTS public.screening_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Bulk Resume Screening',
  job_description TEXT NOT NULL,
  candidate_count INTEGER NOT NULL DEFAULT 0,
  top_score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.screening_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all select sessions" ON public.screening_sessions FOR SELECT USING (true);
CREATE POLICY "Allow all insert sessions" ON public.screening_sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow all delete sessions" ON public.screening_sessions FOR DELETE USING (true);

CREATE TABLE IF NOT EXISTS public.screening_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.screening_sessions(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_size BIGINT NOT NULL DEFAULT 0,
  storage_path TEXT,
  score INTEGER NOT NULL DEFAULT 0,
  keyword_score INTEGER NOT NULL DEFAULT 0,
  semantic_score INTEGER NOT NULL DEFAULT 0,
  found_count INTEGER NOT NULL DEFAULT 0,
  missing_count INTEGER NOT NULL DEFAULT 0,
  word_count INTEGER NOT NULL DEFAULT 0,
  found_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  missing_keywords JSONB NOT NULL DEFAULT '[]'::jsonb,
  recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'done',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.screening_candidates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow all select candidates" ON public.screening_candidates FOR SELECT USING (true);
CREATE POLICY "Allow all insert candidates" ON public.screening_candidates FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow all delete candidates" ON public.screening_candidates FOR DELETE USING (true);`;

export function SupabaseModal({ isOpen, onClose, initialTab = 'config' }: SupabaseModalProps) {
  const [activeTab, setActiveTab] = useState<'config' | 'auth' | 'sql' | 'features'>(initialTab);
  const { user, signInWithPassword, signUp, signOut, refreshAuth } = useAuth();

  // Config state
  const [urlInput, setUrlInput] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Auth state
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authMessage, setAuthMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Copy state
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const config = getSupabaseConfig();
      setUrlInput(config.url);
      setKeyInput(config.key);
      setTestResult(null);
      setAuthMessage(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    saveCustomSupabaseConfig(urlInput, keyInput);
    refreshAuth();
    setIsTesting(true);
    const result = await testSupabaseConnection();
    setIsTesting(false);
    setTestResult(result);
  };

  const handleClearConfig = () => {
    clearCustomSupabaseConfig();
    setUrlInput('');
    setKeyInput('');
    setTestResult(null);
    refreshAuth();
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    const result = await testSupabaseConnection();
    setIsTesting(false);
    setTestResult(result);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthMessage(null);

    if (authMode === 'signin') {
      const res = await signInWithPassword(email, password);
      setAuthLoading(false);
      if (res.error) {
        setAuthMessage({ type: 'error', text: res.error });
      } else {
        setAuthMessage({ type: 'success', text: 'Signed in successfully!' });
      }
    } else {
      const res = await signUp(email, password);
      setAuthLoading(false);
      if (res.error) {
        setAuthMessage({ type: 'error', text: res.error });
      } else {
        setAuthMessage({
          type: 'success',
          text: res.message || 'Account created successfully! You are now signed in.',
        });
      }
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(SQL_SCHEMA);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  const config = getSupabaseConfig();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm animate-fade-up"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800/80 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Supabase Integration
                {config.isConfigured && (
                  <span className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Connected
                  </span>
                )}
              </h2>
              <p className="text-xs text-slate-400">PostgreSQL Database, Storage & Authentication</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-800/80 bg-slate-950/40 px-6">
          <button
            onClick={() => setActiveTab('config')}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'config'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Key className="h-4 w-4" />
            Configuration
          </button>
          <button
            onClick={() => setActiveTab('auth')}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'auth'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Auth ({user ? 'Logged in' : 'Guest'})
          </button>
          <button
            onClick={() => setActiveTab('sql')}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'sql'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Code2 className="h-4 w-4" />
            SQL Schema
          </button>
          <button
            onClick={() => setActiveTab('features')}
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === 'features'
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <HardDrive className="h-4 w-4" />
            Features
          </button>
        </div>

        {/* Tab Contents */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: CONFIG */}
          {activeTab === 'config' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4 text-xs text-slate-400 space-y-2">
                <div className="flex items-center gap-2 text-slate-200 font-semibold">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  Connect your Supabase Project
                </div>
                <p>
                  You can set your project URL and public Anon key here or in your <code className="text-emerald-400">.env</code> file (<code className="text-slate-300">VITE_SUPABASE_URL</code> and <code className="text-slate-300">VITE_SUPABASE_ANON_KEY</code>).
                </p>
                <div className="pt-1">
                  <a
                    href="https://app.supabase.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:underline font-medium"
                  >
                    Open Supabase Dashboard
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              <form onSubmit={handleSaveConfig} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Supabase Project URL
                  </label>
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://xyzcompany.supabase.co"
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Anon Public API Key
                  </label>
                  <input
                    type="password"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    className="w-full rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-sm font-mono text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    required
                  />
                </div>

                {testResult && (
                  <div
                    className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                      testResult.success
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                        : 'border-red-500/30 bg-red-500/10 text-red-300'
                    }`}
                  >
                    {testResult.success ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                    )}
                    <div>
                      <p className="font-semibold">{testResult.success ? 'Connected!' : 'Connection issue'}</p>
                      <p className="mt-0.5 opacity-90">{testResult.message}</p>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isTesting}
                    className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {isTesting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    Save & Test Connection
                  </button>

                  {config.isConfigured && (
                    <button
                      type="button"
                      onClick={handleTestConnection}
                      disabled={isTesting}
                      className="rounded-xl border border-slate-800 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 transition-colors disabled:opacity-50"
                    >
                      {isTesting ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Re-test'}
                    </button>
                  )}

                  {config.isCustom && (
                    <button
                      type="button"
                      onClick={handleClearConfig}
                      className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm font-semibold text-red-400 hover:bg-red-500/20 transition-colors"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </form>
            </div>
          )}

          {/* TAB 2: AUTH */}
          {activeTab === 'auth' && (
            <div className="space-y-5">
              {!config.isConfigured ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-center">
                  <AlertCircle className="mx-auto h-6 w-6 text-amber-400 mb-2" />
                  <p className="text-sm font-semibold text-amber-300">Supabase Not Connected</p>
                  <p className="text-xs text-amber-400/80 mt-1">
                    Please configure your Supabase Project URL and Anon Key in the Configuration tab first.
                  </p>
                  <button
                    onClick={() => setActiveTab('config')}
                    className="mt-3 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30 transition-colors"
                  >
                    Go to Configuration
                  </button>
                </div>
              ) : user ? (
                <div className="rounded-2xl border border-slate-800 bg-slate-950/60 p-6 text-center space-y-4">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    <ShieldCheck className="h-8 w-8" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Authenticated with Supabase</h3>
                    <p className="text-sm text-emerald-400 font-mono mt-1">{user.email}</p>
                    <p className="text-xs text-slate-500 mt-1">User ID: {user.id}</p>
                  </div>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    All your single analyses and bulk screening batches will be securely saved under your Supabase user account.
                  </p>
                  <button
                    onClick={() => signOut()}
                    className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-5 py-2.5 text-sm font-semibold text-red-400 hover:bg-red-500/20 transition-colors"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1">
                    <button
                      onClick={() => setAuthMode('signin')}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                        authMode === 'signin'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      onClick={() => setAuthMode('signup')}
                      className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
                        authMode === 'signup'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Create Account
                    </button>
                  </div>

                  <form onSubmit={handleAuthSubmit} className="space-y-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="recruiter@example.com"
                          className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-10 pr-4 py-2.5 text-sm text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          required
                          minLength={6}
                        />
                      </div>
                    </div>

                    {authMessage && (
                      <div
                        className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                          authMessage.type === 'success'
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-red-500/30 bg-red-500/10 text-red-300'
                        }`}
                      >
                        {authMessage.type === 'success' ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                        ) : (
                          <AlertCircle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" />
                        )}
                        <p>{authMessage.text}</p>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={authLoading}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-500/20 hover:opacity-90 transition-opacity disabled:opacity-50"
                    >
                      {authLoading ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : authMode === 'signin' ? (
                        <LogIn className="h-4 w-4" />
                      ) : (
                        <UserPlus className="h-4 w-4" />
                      )}
                      {authMode === 'signin' ? 'Sign In with Supabase' : 'Create Supabase Account'}
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SQL SCHEMA */}
          {activeTab === 'sql' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">Database Migration & Storage Setup</h3>
                  <p className="text-xs text-slate-400">
                    Paste this into your Supabase Dashboard SQL Editor to set up tables and storage buckets.
                  </p>
                </div>
                <button
                  onClick={handleCopySql}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 transition-colors"
                >
                  {copiedSql ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy SQL
                    </>
                  )}
                </button>
              </div>

              <div className="relative rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-300 overflow-x-auto max-h-72">
                <pre>{SQL_SCHEMA}</pre>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/40 p-3 text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Tip:</span> You can also find this file in{' '}
                <code className="text-emerald-400">supabase/schema.sql</code> inside your project directory.
              </div>
            </div>
          )}

          {/* TAB 4: FEATURES */}
          {activeTab === 'features' && (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                    <Database className="h-4 w-4" />
                    PostgreSQL Tables
                  </div>
                  <p className="text-xs text-slate-400">
                    Stores analyses, keyword breakdowns, candidate rankings, and JD scores with fast indexing.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-sky-400 font-bold text-sm">
                    <HardDrive className="h-4 w-4" />
                    Supabase Storage
                  </div>
                  <p className="text-xs text-slate-400">
                    PDF resumes are uploaded to the <code className="text-slate-300">resumes</code> bucket with preview and download links.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-indigo-400 font-bold text-sm">
                    <ShieldCheck className="h-4 w-4" />
                    Row-Level Security (RLS)
                  </div>
                  <p className="text-xs text-slate-400">
                    Security policies ensure candidate data is protected and scoped per authenticated recruiter.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
                  <div className="flex items-center gap-2 text-teal-400 font-bold text-sm">
                    <Sparkles className="h-4 w-4" />
                    Real-time History
                  </div>
                  <p className="text-xs text-slate-400">
                    Revisit any past resume evaluation or bulk batch anytime from the Saved History modal.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
