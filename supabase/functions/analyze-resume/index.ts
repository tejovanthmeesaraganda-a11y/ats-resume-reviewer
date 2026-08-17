// Follow this setup guide to integrate the Deno language server with your editor:
// https://deno.land/manual/getting_started/setup_your_environment
// This enables autocomplete, go to definition, etc.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2';

// Configure transformers.js for Deno Edge Functions
env.allowLocalModels = false;
env.allowRemoteModels = true;

const MODEL_NAME = 'Xenova/all-MiniLM-L6-v2';

let extractor: any = null;
let loadPromise: Promise<any> | null = null;

async function getExtractor() {
  if (extractor) return extractor;
  if (loadPromise) return loadPromise;

  loadPromise = pipeline('feature-extraction', MODEL_NAME, {
    quantized: true,
  });

  try {
    extractor = await loadPromise;
    return extractor;
  } catch (err) {
    loadPromise = null;
    throw err;
  }
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { resumeText, jobDescription } = await req.json();

    if (!resumeText || !jobDescription) {
      return new Response(JSON.stringify({ error: 'resumeText and jobDescription are required.' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const ext = await getExtractor();

    const resumeOutput = await ext(resumeText, {
      pooling: 'mean',
      normalize: true,
    });
    const jdOutput = await ext(jobDescription, {
      pooling: 'mean',
      normalize: true,
    });

    const resumeEmbedding = resumeOutput.tolist()[0];
    const jdEmbedding = jdOutput.tolist()[0];

    const similarity = cosineSimilarity(resumeEmbedding, jdEmbedding);
    const semanticScore = Math.round(similarity * 100);

    return new Response(JSON.stringify({ semanticScore }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error during analysis:', error);
    return new Response(JSON.stringify({ error: 'Failed to analyze text.' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
