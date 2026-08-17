export interface KeywordMatch {
  term: string;
  present: boolean;
  count: number;
  weight: number;
}

export interface AnalysisResult {
  score: number;
  semanticScore: number;
  keywordScore: number;
  foundKeywords: KeywordMatch[];
  missingKeywords: KeywordMatch[];
  recommendations: string[];
  resumeWordCount: number;
  jdWordCount: number;
  strengths?: string[];
  weaknesses?: string[];
  alternativeWords?: Record<string, string>;
  improvedResume?: string;
  profileSummary?: string;
  predictedCategory?: string;
  categoryConfidence?: number;
}

export type AnalysisStatus = 'idle' | 'extracting' | 'loading-model' | 'analyzing' | 'done' | 'error';

export interface AnalysisState {
  status: AnalysisStatus;
  result: AnalysisResult | null;
  error: string | null;
  progress: number;
}

export interface CandidateResult {
  id: string;
  fileName: string;
  fileSize: number;
  score: number;
  keywordScore: number;
  semanticScore: number;
  foundCount: number;
  missingCount: number;
  wordCount: number;
  foundKeywords: KeywordMatch[];
  missingKeywords: KeywordMatch[];
  recommendations: string[];
  strengths?: string[];
  weaknesses?: string[];
  alternativeWords?: Record<string, string>;
  improvedResume?: string;
  profileSummary?: string;
  predictedCategory?: string;
  categoryConfidence?: number;
  status: 'queued' | 'processing' | 'done' | 'error';
  error?: string;
}

export type BulkStatus = 'idle' | 'processing' | 'done';

export interface BulkState {
  status: BulkStatus;
  candidates: CandidateResult[];
  current: number;
  total: number;
}
