import { useCallback, useState } from 'react';
import { extractTextFromFile } from './pdf';
import { analyzeKeywords, generateRecommendations, getWordCount } from './keywords';
import type { AnalysisResult, AnalysisState } from './types';

const initialState: AnalysisState = {
  status: 'idle',
  result: null,
  error: null,
  progress: 0,
};

export function useAnalysis() {
  const [state, setState] = useState<AnalysisState>(initialState);

  const analyze = useCallback(async (file: File, jobDescription: string) => {
    if (!jobDescription.trim()) {
      setState({ ...initialState, status: 'error', error: 'Please paste a job description.' });
      return;
    }

    setState({
      ...initialState,
      status: 'extracting',
      progress: 20,
      error: null,
    });

    try {
      // Step 1: Call Python ATS backend
      setState((prev) => ({ ...prev, status: 'analyzing', progress: 45 }));

      const formData = new FormData();
      formData.append('file', file);
      formData.append('job_description', jobDescription);
      formData.append('file_name', file.name);

      let backendData: any = null;

      try {
        const response = await fetch('/api/analyze', {
          method: 'POST',
          body: formData,
        });

        if (response.ok) {
          backendData = await response.json();
        } else {
          console.warn('Backend API returned status', response.status);
        }
      } catch (backendErr) {
        console.warn('Could not reach /api/analyze directly, attempting fallback...', backendErr);
      }

      if (backendData) {
        const result: AnalysisResult = {
          score: backendData.score,
          semanticScore: backendData.semanticScore || backendData.score,
          keywordScore: backendData.keywordScore || backendData.score,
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
          resumeWordCount: backendData.resumeWordCount || 0,
          jdWordCount: backendData.jdWordCount || 0,
        };

        setState({
          status: 'done',
          result,
          error: null,
          progress: 100,
        });
        return;
      }

      // Fallback: Client-side extraction & keyword analysis
      const resumeText = await extractTextFromFile(file);

      if (!resumeText || resumeText.length < 50) {
        setState({
          ...initialState,
          status: 'error',
          error: 'Could not extract enough text from the file. Please provide a text-based PDF or TXT.',
        });
        return;
      }

      const { found, missing, score: keywordScore } = analyzeKeywords(resumeText, jobDescription);
      const recommendations = generateRecommendations(missing, resumeText);

      const result: AnalysisResult = {
        score: keywordScore,
        semanticScore: keywordScore,
        keywordScore,
        foundKeywords: found,
        missingKeywords: missing,
        recommendations,
        resumeWordCount: getWordCount(resumeText),
        jdWordCount: getWordCount(jobDescription),
      };

      setState({
        status: 'done',
        result,
        error: null,
        progress: 100,
      });
    } catch (err) {
      setState({
        ...initialState,
        status: 'error',
        error: err instanceof Error ? err.message : 'An unexpected error occurred.',
      });
    }
  }, []);

  const reset = useCallback(() => {
    setState(initialState);
  }, []);

  return { state, analyze, reset };
}
