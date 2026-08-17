import { useCallback, useState } from 'react';
import { extractTextFromFile } from './pdf';
import { analyzeKeywords, generateRecommendations, getWordCount } from './keywords';
import type { CandidateResult, BulkState } from './types';

const initialState: BulkState = {
  status: 'idle',
  candidates: [],
  current: 0,
  total: 0,
};

export function useBulkAnalysis() {
  const [state, setState] = useState<BulkState>(initialState);

  const runBulk = useCallback(async (files: File[], jobDescription: string) => {
    if (!jobDescription.trim() || files.length === 0) return;

    const candidates: CandidateResult[] = files.map((file, i) => ({
      id: `${file.name}-${i}`,
      fileName: file.name,
      fileSize: file.size,
      score: 0,
      keywordScore: 0,
      semanticScore: 0,
      foundCount: 0,
      missingCount: 0,
      wordCount: 0,
      foundKeywords: [],
      missingKeywords: [],
      recommendations: [],
      status: 'queued',
    }));

    setState({ status: 'processing', candidates, current: 0, total: files.length });

    for (let i = 0; i < files.length; i++) {
      const currentFile = files[i];

      setState((prev) => ({
        ...prev,
        current: i + 1,
        candidates: prev.candidates.map((c, idx) =>
          idx === i ? { ...c, status: 'processing' } : c,
        ),
      }));

      try {
        let backendData: any = null;

        // Try Python ATS Backend
        try {
          const formData = new FormData();
          formData.append('file', currentFile);
          formData.append('job_description', jobDescription);
          formData.append('file_name', currentFile.name);

          const response = await fetch('/api/analyze', {
            method: 'POST',
            body: formData,
          });

          if (response.ok) {
            backendData = await response.json();
          }
        } catch (apiErr) {
          console.warn('Backend API bulk error, falling back locally', apiErr);
        }

        if (backendData) {
          setState((prev) => ({
            ...prev,
            candidates: prev.candidates.map((c, idx) =>
              idx === i
                ? {
                    ...c,
                    status: 'done',
                    score: backendData.score,
                    keywordScore: backendData.keywordScore || backendData.score,
                    semanticScore: backendData.semanticScore || backendData.score,
                    foundCount: backendData.foundKeywords?.length || 0,
                    missingCount: backendData.missingKeywords?.length || 0,
                    wordCount: backendData.resumeWordCount || 0,
                    foundKeywords: backendData.foundKeywords || [],
                    missingKeywords: backendData.missingKeywords || [],
                    recommendations: backendData.recommendations || [],
                    strengths: backendData.strengths || [],
                    weaknesses: backendData.weaknesses || [],
                    alternativeWords: backendData.alternativeWords || {},
                    improvedResume: backendData.improvedResume || '',
                    profileSummary: backendData.profileSummary || '',
                    predictedCategory: backendData.predictedCategory || 'GENERAL',
                    categoryConfidence: backendData.categoryConfidence || 0,
                  }
                : c,
            ),
          }));
          continue;
        }

        // Local fallback
        const resumeText = await extractTextFromFile(currentFile);

        if (!resumeText || resumeText.length < 50) {
          setState((prev) => ({
            ...prev,
            candidates: prev.candidates.map((c, idx) =>
              idx === i
                ? { ...c, status: 'error', error: 'Not enough text extracted from file.' }
                : c,
            ),
          }));
          continue;
        }

        const { found, missing, score: keywordScore } = analyzeKeywords(
          resumeText,
          jobDescription,
        );
        const recommendations = generateRecommendations(missing, resumeText);
        const wordCount = getWordCount(resumeText);

        setState((prev) => ({
          ...prev,
          candidates: prev.candidates.map((c, idx) =>
            idx === i
              ? {
                  ...c,
                  status: 'done',
                  score: keywordScore,
                  keywordScore,
                  semanticScore: keywordScore,
                  foundCount: found.length,
                  missingCount: missing.length,
                  wordCount,
                  foundKeywords: found,
                  missingKeywords: missing,
                  recommendations,
                }
              : c,
          ),
        }));
      } catch (err) {
        setState((prev) => ({
          ...prev,
          candidates: prev.candidates.map((c, idx) =>
            idx === i
              ? { ...c, status: 'error', error: err instanceof Error ? err.message : 'Analysis failed' }
              : c,
          ),
        }));
      }
    }

    setState((prev) => ({ ...prev, status: 'done', current: prev.total }));
  }, []);

  const reset = useCallback(() => {
    setState(initialState);
  }, []);

  return { state, runBulk, reset };
}
