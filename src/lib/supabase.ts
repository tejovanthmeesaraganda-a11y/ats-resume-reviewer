import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { AnalysisResult, CandidateResult, KeywordMatch } from './types';

// Types for database tables
export interface DbAnalysisReport {
  id: string;
  user_id: string | null;
  file_name: string;
  file_size: number;
  storage_path: string | null;
  job_title: string | null;
  job_description: string;
  score: number;
  semantic_score: number;
  keyword_score: number;
  resume_word_count: number;
  jd_word_count: number;
  found_keywords: KeywordMatch[];
  missing_keywords: KeywordMatch[];
  recommendations: string[];
  created_at: string;
}

export interface DbScreeningSession {
  id: string;
  user_id: string | null;
  title: string;
  job_description: string;
  candidate_count: number;
  top_score: number;
  created_at: string;
}

export interface DbScreeningCandidate {
  id: string;
  session_id: string;
  file_name: string;
  file_size: number;
  storage_path: string | null;
  score: number;
  keyword_score: number;
  semantic_score: number;
  found_count: number;
  missing_count: number;
  word_count: number;
  found_keywords: KeywordMatch[];
  missing_keywords: KeywordMatch[];
  recommendations: string[];
  status: string;
  created_at: string;
}

// LocalStorage Keys for dynamic config
const STORAGE_KEY_URL = 'supabase_url';
const STORAGE_KEY_ANON = 'supabase_anon_key';

let activeClient: SupabaseClient | null = null;
let currentUrl: string = '';
let currentKey: string = '';

export function getSupabaseConfig(): { url: string; key: string; isConfigured: boolean; isCustom: boolean } {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

  const localUrl = typeof window !== 'undefined' ? (localStorage.getItem(STORAGE_KEY_URL) || '').trim() : '';
  const localKey = typeof window !== 'undefined' ? (localStorage.getItem(STORAGE_KEY_ANON) || '').trim() : '';

  const url = localUrl || envUrl;
  const key = localKey || envKey;

  const isConfigured = Boolean(url && key && url.startsWith('http'));
  const isCustom = Boolean(localUrl || localKey);

  return { url, key, isConfigured, isCustom };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig().isConfigured;
}

export function getSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (!config.isConfigured) {
    return null;
  }

  if (activeClient && currentUrl === config.url && currentKey === config.key) {
    return activeClient;
  }

  try {
    activeClient = createClient(config.url, config.key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    currentUrl = config.url;
    currentKey = config.key;
    return activeClient;
  } catch (error) {
    console.error('Failed to initialize Supabase client:', error);
    return null;
  }
}

export function saveCustomSupabaseConfig(url: string, key: string) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_URL, url.trim());
    localStorage.setItem(STORAGE_KEY_ANON, key.trim());
    activeClient = null;
    window.dispatchEvent(new Event('supabase_config_changed'));
  }
}

export function clearCustomSupabaseConfig() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEY_URL);
    localStorage.removeItem(STORAGE_KEY_ANON);
    activeClient = null;
    window.dispatchEvent(new Event('supabase_config_changed'));
  }
}

// Test connectivity to Supabase
export async function testSupabaseConnection(): Promise<{
  success: boolean;
  message: string;
  tablesFound?: boolean;
  storageReady?: boolean;
}> {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, message: 'Supabase is not configured. Please provide URL and Anon Key.' };
  }

  try {
    // 1. Test database query
    const { error: dbError } = await client.from('analysis_reports').select('id').limit(1);

    if (dbError) {
      if (dbError.code === 'PGRST116' || dbError.message.includes('relation') || dbError.message.includes('does not exist')) {
        return {
          success: true,
          tablesFound: false,
          message: 'Connected to Supabase, but schema tables are not created yet. Run the SQL schema from the SQL Setup tab.',
        };
      }
      // If error is 401 or invalid key
      if (dbError.code === 'PGRST301' || dbError.message.includes('JWT') || dbError.message.includes('apikey')) {
        return { success: false, message: `Authentication error: ${dbError.message}` };
      }
    }

    // 2. Test storage bucket
    let storageReady = false;
    try {
      const { data: buckets } = await client.storage.listBuckets();
      storageReady = Boolean(buckets?.some((b) => b.name === 'resumes'));
    } catch {
      storageReady = false;
    }

    return {
      success: true,
      tablesFound: true,
      storageReady,
      message: 'Successfully connected to Supabase!',
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown connection error';
    return { success: false, message: `Connection failed: ${message}` };
  }
}

// Upload a resume PDF to Supabase Storage bucket ('resumes')
export async function uploadResumeFile(
  file: File,
  prefix: string = 'single'
): Promise<{ path: string | null; publicUrl: string | null; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { path: null, publicUrl: null, error: 'Supabase not configured' };

  try {
    const timestamp = Date.now();
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storagePath = `${prefix}/${timestamp}_${cleanFileName}`;

    const { error: uploadError } = await client.storage
      .from('resumes')
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: true,
      });

    if (uploadError) {
      console.warn('Supabase storage upload failed:', uploadError.message);
      return { path: null, publicUrl: null, error: uploadError.message };
    }

    const { data: urlData } = client.storage.from('resumes').getPublicUrl(storagePath);
    return { path: storagePath, publicUrl: urlData.publicUrl };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Upload failed';
    return { path: null, publicUrl: null, error: errorMsg };
  }
}

// Get public URL for resume
export function getResumePublicUrl(storagePath: string): string | null {
  const client = getSupabaseClient();
  if (!client || !storagePath) return null;
  const { data } = client.storage.from('resumes').getPublicUrl(storagePath);
  return data.publicUrl;
}

// Save Single Resume Analysis Report
export async function saveAnalysisReport(params: {
  fileName: string;
  fileSize: number;
  file?: File | null;
  jobTitle?: string;
  jobDescription: string;
  result: AnalysisResult;
  userId?: string | null;
}): Promise<{ data: DbAnalysisReport | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { data: null, error: 'Supabase is not configured' };

  try {
    let storagePath: string | null = null;
    if (params.file) {
      const uploadResult = await uploadResumeFile(params.file, 'single');
      if (uploadResult.path) {
        storagePath = uploadResult.path;
      }
    }

    const payload = {
      user_id: params.userId || null,
      file_name: params.fileName,
      file_size: params.fileSize,
      storage_path: storagePath,
      job_title: params.jobTitle || 'Job Match Analysis',
      job_description: params.jobDescription,
      score: params.result.score,
      semantic_score: params.result.semanticScore,
      keyword_score: params.result.keywordScore,
      resume_word_count: params.result.resumeWordCount,
      jd_word_count: params.result.jdWordCount,
      found_keywords: params.result.foundKeywords,
      missing_keywords: params.result.missingKeywords,
      recommendations: params.result.recommendations,
    };

    const { data, error } = await client
      .from('analysis_reports')
      .insert([payload])
      .select()
      .single();

    if (error) {
      return { data: null, error: error.message };
    }

    return { data: data as DbAnalysisReport, error: null };
  } catch (err: unknown) {
    return { data: null, error: err instanceof Error ? err.message : 'Failed to save analysis' };
  }
}

// Fetch saved single analysis reports
export async function fetchAnalysisReports(userId?: string | null): Promise<{ data: DbAnalysisReport[]; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase not configured' };

  try {
    let query = client
      .from('analysis_reports')
      .select('*')
      .order('created_at', { ascending: false });

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query;
    if (error) return { data: [], error: error.message };
    return { data: (data as DbAnalysisReport[]) || [], error: null };
  } catch (err: unknown) {
    return { data: [], error: err instanceof Error ? err.message : 'Failed to fetch history' };
  }
}

// Delete single analysis report
export async function deleteAnalysisReport(id: string): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase not configured' };

  try {
    const { error } = await client.from('analysis_reports').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    return { success: true, error: null };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete record' };
  }
}

// Save Bulk Screening Session and Candidates
export async function saveScreeningSession(params: {
  title?: string;
  jobDescription: string;
  candidates: CandidateResult[];
  files?: File[];
  userId?: string | null;
}): Promise<{ session: DbScreeningSession | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { session: null, error: 'Supabase is not configured' };

  try {
    const doneCandidates = params.candidates.filter((c) => c.status === 'done');
    const topScore = doneCandidates.length > 0 ? Math.max(...doneCandidates.map((c) => c.score)) : 0;

    // 1. Insert session
    const sessionPayload = {
      user_id: params.userId || null,
      title: params.title || `Screening Session (${params.candidates.length} Resumes)`,
      job_description: params.jobDescription,
      candidate_count: params.candidates.length,
      top_score: topScore,
    };

    const { data: sessionData, error: sessionError } = await client
      .from('screening_sessions')
      .insert([sessionPayload])
      .select()
      .single();

    if (sessionError || !sessionData) {
      return { session: null, error: sessionError?.message || 'Failed to create session' };
    }

    const sessionId = sessionData.id;

    // 2. Upload files if provided (in background/parallel)
    const fileMap = new Map<string, string>();
    if (params.files && params.files.length > 0) {
      await Promise.all(
        params.files.map(async (file) => {
          try {
            const res = await uploadResumeFile(file, `bulk_${sessionId}`);
            if (res.path) {
              fileMap.set(file.name, res.path);
            }
          } catch {
            // non-fatal
          }
        })
      );
    }

    // 3. Insert candidates
    const candidatesPayload = params.candidates.map((c) => ({
      session_id: sessionId,
      file_name: c.fileName,
      file_size: c.fileSize,
      storage_path: fileMap.get(c.fileName) || null,
      score: c.score,
      keyword_score: c.keywordScore,
      semantic_score: c.semanticScore,
      found_count: c.foundCount,
      missing_count: c.missingCount,
      word_count: c.wordCount,
      found_keywords: c.foundKeywords,
      missing_keywords: c.missingKeywords,
      recommendations: c.recommendations,
      status: c.status,
    }));

    const { error: candidatesError } = await client
      .from('screening_candidates')
      .insert(candidatesPayload);

    if (candidatesError) {
      console.warn('Failed to insert candidates records:', candidatesError.message);
    }

    return { session: sessionData as DbScreeningSession, error: null };
  } catch (err: unknown) {
    return { session: null, error: err instanceof Error ? err.message : 'Failed to save screening session' };
  }
}

// Fetch Bulk Screening Sessions
export async function fetchScreeningSessions(userId?: string | null): Promise<{ data: DbScreeningSession[]; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase not configured' };

  try {
    let query = client
      .from('screening_sessions')
      .select('*')
      .order('created_at', { ascending: false });

    if (userId) {
      query = query.eq('user_id', userId);
    }

    const { data, error } = await query;
    if (error) return { data: [], error: error.message };
    return { data: (data as DbScreeningSession[]) || [], error: null };
  } catch (err: unknown) {
    return { data: [], error: err instanceof Error ? err.message : 'Failed to fetch sessions' };
  }
}

// Fetch Candidates for a given Screening Session
export async function fetchScreeningCandidates(sessionId: string): Promise<{ data: DbScreeningCandidate[]; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { data: [], error: 'Supabase not configured' };

  try {
    const { data, error } = await client
      .from('screening_candidates')
      .select('*')
      .eq('session_id', sessionId)
      .order('score', { ascending: false });

    if (error) return { data: [], error: error.message };
    return { data: (data as DbScreeningCandidate[]) || [], error: null };
  } catch (err: unknown) {
    return { data: [], error: err instanceof Error ? err.message : 'Failed to fetch candidates' };
  }
}

// Delete Bulk Screening Session
export async function deleteScreeningSession(id: string): Promise<{ success: boolean; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase not configured' };

  try {
    const { error } = await client.from('screening_sessions').delete().eq('id', id);
    if (error) return { success: false, error: error.message };
    return { success: true, error: null };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : 'Failed to delete session' };
  }
}
