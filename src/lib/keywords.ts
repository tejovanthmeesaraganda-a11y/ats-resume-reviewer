import type { KeywordMatch } from './types';

const STOP_WORDS = new Set<string>([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at',
  'by', 'for', 'with', 'about', 'against', 'between', 'into', 'through',
  'during', 'before', 'after', 'above', 'below', 'to', 'from', 'up', 'down',
  'in', 'out', 'on', 'off', 'over', 'under', 'again', 'further', 'once',
  'here', 'there', 'all', 'any', 'both', 'each', 'few', 'more', 'most',
  'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so',
  'than', 'too', 'very', 'can', 'will', 'just', 'should', 'now', 'is', 'am',
  'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'having',
  'do', 'does', 'did', 'doing', 'would', 'could', 'may', 'might', 'must',
  'shall', 'of', 'as', 'we', 'you', 'they', 'he', 'she', 'it', 'this', 'that',
  'these', 'those', 'i', 'me', 'my', 'our', 'your', 'their', 'his', 'her',
  'its', 'us', 'them', 'what', 'which', 'who', 'whom', 'whose', 'where',
  'why', 'how', 'also', 'across', 'among', 'based', 'including', 'per', 'via',
  'etc', 'able', 'ability', 'job', 'work', 'working', 'role', 'position',
  'team', 'teams', 'company', 'candidate', 'candidates', 'experience',
  'experienced', 'skills', 'skill', 'requirements', 'requirement', 'required',
  'preferred', 'plus', 'strong', 'excellent', 'good', 'great', 'year', 'years',
  'month', 'months', 'resume', 'cv', 'apply', 'please', 'send', 'looking',
  'join', 'help', 'helping', 'use', 'using', 'used', 'new', 'well', 'within',
  'every', 'need', 'needs', 'needed', 'must', 'will', 'you', 'your',
]);

const SYNONYMS: Record<string, string[]> = {
  js: ['javascript'],
  javascript: ['js'],
  ts: ['typescript'],
  typescript: ['ts'],
  'node.js': ['nodejs', 'node'],
  nodejs: ['node', 'node.js'],
  reactjs: ['react'],
  'react.js': ['react'],
  vuejs: ['vue'],
  'vue.js': ['vue'],
  postgres: ['postgresql'],
  postgresql: ['postgres'],
  k8s: ['kubernetes'],
  gcp: ['google cloud'],
  aws: ['amazon web services'],
  ml: ['machine learning'],
  ai: ['artificial intelligence'],
  nlp: ['natural language processing'],
  ui: ['user interface'],
  ux: ['user experience'],
  qa: ['quality assurance'],
  ci: ['continuous integration'],
  cd: ['continuous deployment'],
  devops: ['dev ops'],
  'c++': ['cpp'],
  'c#': ['csharp'],
};

const KEYWORD_BOOST = new Set<string>([
  'python', 'java', 'javascript', 'typescript', 'react', 'vue', 'angular',
  'node', 'nodejs', 'django', 'flask', 'fastapi', 'spring', 'docker',
  'kubernetes', 'aws', 'azure', 'gcp', 'terraform', 'ansible', 'jenkins',
  'graphql', 'rest', 'grpc', 'postgresql', 'mysql', 'mongodb', 'redis',
  'kafka', 'elasticsearch', 'spark', 'hadoop', 'pytorch', 'tensorflow',
  'pandas', 'numpy', 'scikit-learn', 'keras', 'machine', 'learning', 'deep',
  'nlp', 'ai', 'tableau', 'powerbi', 'excel', 'sql', 'nosql', 'git', 'ci',
  'cd', 'agile', 'scrum', 'kanban', 'jira', 'leadership', 'mentoring',
  'architecture', 'microservices', 'distributed', 'scalable', 'cloud',
  'security', 'testing', 'automation', 'analytics', 'etl', 'airflow',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s+#./-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[./-]+|[./-]+$/g, ''))
    .filter((t) => t.length > 0);
}

function extractSignificantTokens(text: string): Map<string, number> {
  const tokens = tokenize(text);
  const freq = new Map<string, number>();

  for (const token of tokens) {
    if (token.length < 2) continue;
    if (STOP_WORDS.has(token)) continue;
    if (/^\d+$/.test(token)) continue;
    freq.set(token, (freq.get(token) ?? 0) + 1);
  }

  return freq;
}

function extractPhrases(text: string, maxLen: number): Map<string, number> {
  const tokens = tokenize(text);
  const phrases = new Map<string, number>();

  for (let n = maxLen; n >= 2; n--) {
    for (let i = 0; i <= tokens.length - n; i++) {
      const slice = tokens.slice(i, i + n);
      if (slice.some((t) => STOP_WORDS.has(t) || t.length < 2 || /^\d+$/.test(t))) {
        continue;
      }
      const phrase = slice.join(' ');
      phrases.set(phrase, (phrases.get(phrase) ?? 0) + 1);
    }
  }

  return phrases;
}

function normalize(term: string): string {
  return term.toLowerCase().replace(/[^a-z0-9+#.]/g, '');
}

function termInText(term: string, text: string, freqMap: Map<string, number>): boolean {
  const norm = normalize(term);
  if (freqMap.has(norm)) return true;

  const synonyms = SYNONYMS[term.toLowerCase()] ?? [];
  for (const syn of synonyms) {
    if (freqMap.has(normalize(syn))) return true;
  }

  const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
  return regex.test(text);
}

function countTerm(term: string, text: string, freqMap: Map<string, number>): number {
  const norm = normalize(term);
  const direct = freqMap.get(norm) ?? 0;
  if (direct > 0) return direct;

  const synonyms = SYNONYMS[term.toLowerCase()] ?? [];
  let count = 0;
  for (const syn of synonyms) {
    count += freqMap.get(normalize(syn)) ?? 0;
  }
  if (count > 0) return count;

  const escaped = term.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = text.toLowerCase().match(new RegExp(escaped, 'g'));
  return matches ? matches.length : 0;
}

export function analyzeKeywords(resumeText: string, jobDescription: string): {
  found: KeywordMatch[];
  missing: KeywordMatch[];
  score: number;
} {
  const resumeFreq = extractSignificantTokens(resumeText);
  const jdFreq = extractSignificantTokens(jobDescription);

  const jdPhrases = extractPhrases(jobDescription, 3);
  const combined = new Map<string, number>();

  for (const [phrase, count] of jdPhrases) {
    combined.set(phrase, count * 3);
  }
  for (const [token, count] of jdFreq) {
    if (count >= 1) {
      combined.set(token, (combined.get(token) ?? 0) + count);
    }
  }

  const sorted = [...combined.entries()]
    .filter(([term]) => !STOP_WORDS.has(term.toLowerCase()))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 40);

  const matches: KeywordMatch[] = sorted.map(([term, freq]) => {
    const present = termInText(term, resumeText, resumeFreq);
    const count = present ? countTerm(term, resumeText, resumeFreq) : 0;
    const weight = KEYWORD_BOOST.has(normalize(term)) ? 2 : 1;
    return { term, present, count, weight };
  });

  const found = matches.filter((m) => m.present);
  const missing = matches.filter((m) => !m.present);

  const totalWeight = matches.reduce((sum, m) => sum + m.weight, 0);
  const foundWeight = found.reduce((sum, m) => sum + m.weight, 0);
  const score = totalWeight > 0 ? Math.round((foundWeight / totalWeight) * 100) : 0;

  return { found, missing, score };
}

export function generateRecommendations(
  missing: KeywordMatch[],
  resumeText: string,
): string[] {
  const recs: string[] = [];
  const topMissing = [...missing]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 6)
    .map((m) => m.term);

  if (topMissing.length > 0) {
    recs.push(
      `Add these keywords to your skills or experience sections: ${topMissing.slice(0, 4).join(', ')}. They appear prominently in the job description but are missing from your resume.`,
    );
  }

  const wordCount = resumeText.split(/\s+/).filter(Boolean).length;
  if (wordCount < 300) {
    recs.push(
      `Your resume text is quite short (${wordCount} words). Expand your experience descriptions with concrete achievements and measurable results to give ATS systems more content to parse.`,
    );
  }

  const hasNumbers = /\d+%|\$\d+|\d+\+/.test(resumeText);
  if (!hasNumbers) {
    recs.push(
      'Quantify your achievements with metrics. Add numbers like "increased revenue by 25%" or "managed a team of 10" to make your impact concrete and measurable.',
    );
  }

  if (topMissing.length > 4) {
    recs.push(
      `Tailor your resume more closely to this role. ${topMissing.length} important terms from the job description are absent. Consider rewriting bullet points to naturally incorporate relevant terminology.`,
    );
  }

  if (recs.length < 2) {
    recs.push(
      'Review the job description requirements section carefully and ensure each core requirement is reflected somewhere in your resume with specific examples.',
    );
  }

  return recs.slice(0, 3);
}

export function getWordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
