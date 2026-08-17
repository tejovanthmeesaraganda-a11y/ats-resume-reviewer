import os
import re
import io
import json
import logging
from typing import List, Dict, Any, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel

# PDF Reader
try:
    from pypdf import PdfReader
except ImportError:
    from PyPDF2 import PdfReader

# For DOCX/PDF exports with formatting
from docx import Document
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.style import WD_STYLE_TYPE

from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, ListFlowable, ListItem
from reportlab.lib.enums import TA_CENTER

# ------------------- Logging & Setup -------------------
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("ats-backend")

load_dotenv()

API_KEY = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY") or ""

# Configure Gemini
gemini_client = None
if API_KEY:
    try:
        from google import genai
        gemini_client = genai.Client(api_key=API_KEY)
        logger.info("Google GenAI client initialized successfully.")
    except Exception as e:
        logger.warning(f"Failed to initialize google.genai: {e}. Falling back to google.generativeai...")
        try:
            import google.generativeai as legacy_genai
            legacy_genai.configure(api_key=API_KEY)
            gemini_client = legacy_genai
            logger.info("Legacy google.generativeai initialized successfully.")
        except Exception as e2:
            logger.error(f"Failed to initialize any Gemini client: {e2}")

# ------------------- ML Model Loader (Method 1: Transformer Hybrid) -------------------
import joblib
from scipy.sparse import hstack

ml_model = None
ml_vectorizer = None
sentence_embedder = None

def load_ml_model():
    global ml_model, ml_vectorizer, sentence_embedder
    try:
        model_path = os.path.join(os.path.dirname(__file__), "models", "resume_category_model.joblib")
        vec_path = os.path.join(os.path.dirname(__file__), "models", "tfidf_vectorizer.joblib")
        if os.path.exists(model_path) and os.path.exists(vec_path):
            ml_model = joblib.load(model_path)
            ml_vectorizer = joblib.load(vec_path)
            
            try:
                from sentence_transformers import SentenceTransformer
                sentence_embedder = SentenceTransformer('all-MiniLM-L6-v2')
                logger.info("SentenceTransformer ('all-MiniLM-L6-v2') & 79.28% Hybrid Classifier loaded successfully!")
            except Exception as se_err:
                logger.warning(f"SentenceTransformer load warning: {se_err}")
    except Exception as e:
        logger.warning(f"Could not load ML model: {e}")

load_ml_model()

def predict_resume_category(text: str) -> Dict[str, Any]:
    if not ml_model or not ml_vectorizer or not text:
        return {"category": "GENERAL", "confidence": 0.0}
    try:
        clean = re.sub(r'<[^>]+>', ' ', text)
        clean = re.sub(r'http\S+\s*', ' ', clean)
        clean = re.sub(r'\S+@\S+', ' ', clean)
        clean = re.sub(r'[^\w\s+#.-]', ' ', clean)
        clean = re.sub(r'\s+', ' ', clean).strip()

        tfidf_features = ml_vectorizer.transform([clean.lower()])
        
        if sentence_embedder:
            dense_emb = sentence_embedder.encode([clean], show_progress_bar=False)
            features = hstack([dense_emb, tfidf_features]).tocsr()
        else:
            features = tfidf_features

        probs = ml_model.predict_proba(features)[0]
        max_idx = np.argmax(probs)
        category = ml_model.classes_[max_idx]
        confidence = float(probs[max_idx])
        return {"category": category, "confidence": round(confidence * 100, 1)}
    except Exception as e:
        logger.warning(f"Error predicting resume category: {e}")
        return {"category": "GENERAL", "confidence": 0.0}

import numpy as np

# ------------------- FastAPI App -------------------
app = FastAPI(
    title="ATS Resume Reviewer Backend",
    description="Backend API powered by Gemini AI & ML Classifier for ATS Resume Analysis",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------- Prompt Template -------------------
INPUT_PROMPT = """
You are a Professional Resume Reviewer for ATS (Applicant Tracking Systems).
You will be provided with a Job Description and a Resume.
Your task is to analyze the Resume against the Job Description and provide structured feedback.
Identify weaknesses and strengths of the resume against the job description.
Also provide alternative words/synonyms that can improve ATS alignment.
Provide a match score out of 100 on how well the resume matches the job requirements.
Identify missing keywords from the job description that should be added to the resume.
Provide a well-structured, improved ATS-friendly resume suggestion using bullet points and clear headings.
Provide a compelling profile summary tailored to the target role.

IMPORTANT: You must return ONLY a single valid JSON object without any markdown code blocks, backticks, or extra prose.
JSON Schema:
{{
   "JD Matched Score": "85%",
   "MissingKeywords": ["keyword1", "keyword2", "keyword3"],
   "Strengths": ["strength1", "strength2", "strength3"],
   "Weaknesses": ["weakness1", "weakness2", "weakness3"],
   "AlternativeWords": {{"old_word_1": "improved_synonym_1", "old_word_2": "improved_synonym_2"}},
   "Improved Resume": "Improved resume content with headings and bullet points",
   "Profile Summary": "2-3 sentence executive profile summary"
}}

Job Description:
{jd}

Resume:
{text}
"""

# ------------------- Helpers -------------------
def extract_text_from_pdf_bytes(file_bytes: bytes) -> str:
    """Extract text from PDF byte buffer."""
    try:
        reader = PdfReader(io.BytesIO(file_bytes))
        chunks = []
        for page in reader.pages:
            txt = page.extract_text()
            if txt:
                chunks.append(txt)
        return "\n".join(chunks).strip()
    except Exception as e:
        logger.error(f"Error reading PDF: {e}")
        try:
            return file_bytes.decode("utf-8", errors="ignore").strip()
        except Exception:
            return ""

def _try_json_loads(s: str) -> Optional[Dict[str, Any]]:
    try:
        return json.loads(s)
    except Exception:
        return None

def clean_json_response(response_text: str) -> Optional[Dict[str, Any]]:
    """Extract JSON object from possibly noisy LLM text output."""
    if not response_text:
        return None

    cleaned = re.sub(r"^```(?:json)?\s*", "", response_text.strip(), flags=re.MULTILINE)
    cleaned = re.sub(r"\s*```$", "", cleaned.strip(), flags=re.MULTILINE)

    obj = _try_json_loads(cleaned)
    if obj and isinstance(obj, dict):
        return obj

    first = cleaned.find("{")
    last = cleaned.rfind("}")
    if first != -1 and last != -1 and last > first:
        candidate = cleaned[first:last + 1]
        obj = _try_json_loads(candidate)
        if obj and isinstance(obj, dict):
            return obj

    matches = re.findall(r"\{.*?\}", cleaned, flags=re.DOTALL)
    matches = sorted(matches, key=len, reverse=True)
    for m in matches:
        obj = _try_json_loads(m)
        if obj and isinstance(obj, dict):
            return obj

    return None

def get_gemini_analysis(resume_text: str, jd_text: str) -> Optional[Dict[str, Any]]:
    """Call Google Gemini AI to analyze the resume."""
    global API_KEY, gemini_client
    if not API_KEY:
        API_KEY = os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY") or ""

    if not API_KEY:
        logger.info("No Gemini API key set. Using algorithmic analysis.")
        return None

    prompt = INPUT_PROMPT.format(text=resume_text[:12000], jd=jd_text[:6000])

    try:
        if hasattr(gemini_client, "models"):
            resp = gemini_client.models.generate_content(
                model="gemini-2.0-flash",
                contents=prompt
            )
            raw_text = resp.text
        elif hasattr(gemini_client, "GenerativeModel"):
            model = gemini_client.GenerativeModel("gemini-2.0-flash")
            resp = model.generate_content(prompt)
            raw_text = getattr(resp, "text", "") or ""
        else:
            from google import genai
            gemini_client = genai.Client(api_key=API_KEY)
            resp = gemini_client.models.generate_content(
                model="gemini-2.0-flash",
                contents=prompt
            )
            raw_text = resp.text

        return clean_json_response(raw_text)
    except Exception as e:
        logger.error(f"Error calling Gemini API: {e}")
        return None

# ---------- Algorithmic Fallback Analyzer ----------
COMMON_STOPWORDS = {
    "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are",
    "aren't", "as", "at", "be", "because", "been", "before", "being", "below", "between", "both",
    "but", "by", "can", "can't", "cannot", "could", "couldn't", "did", "didn't", "do", "does",
    "doesn't", "doing", "don't", "down", "during", "each", "few", "for", "from", "further", "had",
    "hadn't", "has", "hasn't", "have", "haven't", "having", "he", "he'd", "he'll", "he's", "her",
    "here", "here's", "hers", "herself", "him", "himself", "his", "how", "how's", "i", "i'd", "i'll",
    "i'm", "i've", "if", "in", "into", "is", "isn't", "it", "it's", "its", "itself", "let's", "me",
    "more", "most", "mustn't", "my", "myself", "no", "nor", "not", "of", "off", "on", "once", "only",
    "or", "other", "ought", "our", "ours", "ourselves", "out", "over", "own", "same", "shan't", "she",
    "she'd", "she'll", "she's", "should", "shouldn't", "so", "some", "such", "than", "that", "that's",
    "the", "their", "theirs", "them", "themselves", "then", "there", "there's", "these", "they", "they'd",
    "they'll", "they're", "they've", "this", "those", "through", "to", "too", "under", "until", "up",
    "very", "was", "wasn't", "we", "we'd", "we'll", "we're", "we've", "were", "weren't", "what", "what's",
    "when", "when's", "where", "where's", "which", "while", "who", "who's", "whom", "why", "why's", "with",
    "won't", "would", "wouldn't", "you", "you'd", "you'll", "you're", "you've", "your", "yours", "yourself",
    "yourselves", "experience", "required", "responsible", "working", "work", "role", "years", "skills",
    "candidate", "team", "strong", "ability", "must", "plus", "including", "across", "proven"
}

def extract_keywords_fallback(text: str) -> List[str]:
    words = re.findall(r"\b[A-Za-z0-9+#.-]{3,30}\b", text.lower())
    freq: Dict[str, int] = {}
    for w in words:
        if w not in COMMON_STOPWORDS and not w.isdigit():
            freq[w] = freq.get(w, 0) + 1
    return sorted(freq.keys(), key=lambda k: freq[k], reverse=True)[:30]

def algorithmic_analysis(resume_text: str, jd_text: str) -> Dict[str, Any]:
    """Resilient fallback when LLM is unavailable."""
    jd_words = extract_keywords_fallback(jd_text)
    resume_lower = resume_text.lower()

    found = []
    missing = []
    for kw in jd_words:
        if re.search(r"\b" + re.escape(kw) + r"\b", resume_lower):
            found.append(kw)
        else:
            missing.append(kw)

    total = len(jd_words) or 1
    score = int(round((len(found) / total) * 100))

    strengths = [
        f"Resume clearly references essential qualifications: {', '.join(found[:4])}." if found else "Resume has good formatting structure.",
        "Detailed background and relevant employment history provided.",
        "Demonstrates solid technical and domain familiarity."
    ]

    weaknesses = [
        f"Missing critical keywords highlighted in job posting: {', '.join(missing[:4])}." if missing else "Could expand on measurable metrics and KPIs.",
        "Quantifiable project impacts and outcomes could be emphasized more prominently.",
        "Align action verbs directly with the responsibilities in the job description."
    ]

    alt_words = {
        "responsible for": "spearheaded / orchestrated",
        "helped": "facilitated / accelerated",
        "worked on": "engineered / executed",
        "managed": "directed / optimized"
    }

    improved = f"""# Professional Profile
Results-oriented professional with demonstrated experience matching target requirements. Proven ability to deliver high-impact results, collaborate effectively across teams, and execute strategic objectives.

# Core Competencies
- {', '.join(found[:8] or ['Cross-functional Collaboration', 'Problem Solving', 'Strategic Execution'])}

# Professional Experience
- Spearheaded core initiatives resulting in measurable improvements in efficiency and project throughput.
- Engineered robust solutions utilizing {', '.join(found[:3] or ['modern standards'])}.
- Collaborated with cross-functional stakeholders to align project milestones with business objectives.

# Education & Certifications
- Relevant Degree / Professional Certifications aligned with target industry requirements.
"""

    return {
        "JD Matched Score": f"{score}%",
        "MissingKeywords": missing[:12],
        "Strengths": strengths,
        "Weaknesses": weaknesses,
        "AlternativeWords": alt_words,
        "Improved Resume": improved,
        "Profile Summary": f"Accomplished professional with proven background relevant to the job requirements. Demonstrated expertise in {', '.join(found[:3]) if found else 'core competencies'} with a focus on delivering scalable results."
    }

def build_analysis_response(analysis: Dict[str, Any], extracted_text: str, job_description: str, file_name: str) -> Dict[str, Any]:
    """Format analysis result dictionary for the frontend."""
    score_raw = analysis.get("JD Matched Score", "70%")
    score_match = re.findall(r"\d+", str(score_raw))
    score = int(score_match[0]) if score_match else 70

    missing_list = analysis.get("MissingKeywords", [])
    strengths_list = analysis.get("Strengths", [])
    weaknesses_list = analysis.get("Weaknesses", [])
    alt_words = analysis.get("AlternativeWords", {})
    improved_resume = analysis.get("Improved Resume", "")
    profile_summary = analysis.get("Profile Summary", "")

    resume_words = len(extracted_text.split())
    jd_words = len(job_description.split())

    found_keywords = []
    missing_keywords = []
    jd_keywords = extract_keywords_fallback(job_description)
    resume_lower = extracted_text.lower()

    for kw in jd_keywords:
        cnt = len(re.findall(r"\b" + re.escape(kw) + r"\b", resume_lower))
        if cnt > 0:
            found_keywords.append({"term": kw, "present": True, "count": cnt, "weight": 2})
        else:
            missing_keywords.append({"term": kw, "present": False, "count": 0, "weight": 2})

    for kw in missing_list:
        kw_str = str(kw).strip().lower()
        if kw_str and not any(k["term"] == kw_str for k in missing_keywords):
            missing_keywords.append({"term": kw_str, "present": False, "count": 0, "weight": 3})

    recs = [str(w) for w in weaknesses_list[:3]] if weaknesses_list else [
        "Tailor experience bullet points directly to key responsibilities.",
        "Quantify results with measurable metrics and business outcomes."
    ]

    keyword_score = min(100, int((len(found_keywords) / (len(found_keywords) + len(missing_keywords) or 1)) * 100))

    # Predict category using trained ML model
    ml_pred = predict_resume_category(extracted_text)

    return {
        "score": score,
        "semanticScore": score,
        "keywordScore": keyword_score,
        "predictedCategory": ml_pred["category"],
        "categoryConfidence": ml_pred["confidence"],
        "fileName": file_name,
        "foundKeywords": found_keywords,
        "missingKeywords": missing_keywords,
        "recommendations": recs,
        "strengths": strengths_list,
        "weaknesses": weaknesses_list,
        "alternativeWords": alt_words,
        "improvedResume": improved_resume,
        "profileSummary": profile_summary,
        "resumeWordCount": resume_words,
        "jdWordCount": jd_words
    }

# ---------- Formatting helpers for exports ----------
_heading_pattern = re.compile(r'^\s*(#{1,6}\s+|[A-Z][A-Za-z &/+-]{2,40}:|[A-Z ]{3,40})\s*$')
_bullet_pattern = re.compile(r'^\s*[-*•]\s+')

def parse_lines_for_formatting(text: str):
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        if _heading_pattern.match(line):
            cleaned = re.sub(r'^#{1,6}\s*', '', line).rstrip(':').strip()
            yield ('heading', cleaned)
        elif _bullet_pattern.match(line):
            cleaned = re.sub(r'^\s*[-*•]\s+', '', line).strip()
            yield ('bullet', cleaned)
        else:
            yield ('para', line)

def create_docx_formatted(resume_text: str) -> bytes:
    doc = Document()
    styles = doc.styles
    if 'ATS Heading' not in [s.name for s in styles]:
        hstyle = styles.add_style('ATS Heading', WD_STYLE_TYPE.PARAGRAPH)
        hstyle.font.bold = True
        hstyle.font.size = Pt(14)
    if 'ATS Body' not in [s.name for s in styles]:
        bstyle = styles.add_style('ATS Body', WD_STYLE_TYPE.PARAGRAPH)
        bstyle.font.size = Pt(11)

    title = doc.add_paragraph("Optimized ATS Resume", style='ATS Heading')
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    doc.add_paragraph("")

    list_buffer = []
    def flush_list():
        for item in list_buffer:
            p = doc.add_paragraph(item, style='List Bullet')
            p.paragraph_format.space_after = Pt(2)
        list_buffer.clear()

    for kind, content in parse_lines_for_formatting(resume_text):
        if kind == 'heading':
            flush_list()
            p = doc.add_paragraph(content, style='ATS Heading')
            p.paragraph_format.space_before = Pt(10)
            p.paragraph_format.space_after = Pt(4)
        elif kind == 'bullet':
            list_buffer.append(content)
        else:
            flush_list()
            p = doc.add_paragraph(content, style='ATS Body')
            p.paragraph_format.space_after = Pt(4)

    flush_list()
    buffer = io.BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    return buffer.getvalue()

def create_pdf_formatted(resume_text: str) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=54, rightMargin=54, topMargin=54, bottomMargin=54,
        title="Optimized ATS Resume"
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle('ATS_Title', parent=styles['Heading1'], alignment=TA_CENTER, spaceAfter=12)
    heading_style = ParagraphStyle('ATS_Heading', parent=styles['Heading2'], spaceBefore=10, spaceAfter=4)
    body_style = ParagraphStyle('ATS_Body', parent=styles['BodyText'], spaceAfter=4)

    flow = [Paragraph("Optimized ATS Resume", title_style), Spacer(1, 6)]

    bullets = []
    def flush_bullets():
        nonlocal bullets
        if bullets:
            flow.append(ListFlowable(
                [ListItem(Paragraph(b, body_style)) for b in bullets],
                bulletType='bullet', start='-'
            ))
            flow.append(Spacer(1, 6))
            bullets = []

    for kind, content in parse_lines_for_formatting(resume_text):
        if kind == 'heading':
            flush_bullets()
            flow.append(Paragraph(content, heading_style))
        elif kind == 'bullet':
            bullets.append(content)
        else:
            flush_bullets()
            flow.append(Paragraph(content, body_style))

    flush_bullets()
    doc.build(flow)
    buffer.seek(0)
    return buffer.getvalue()

# ------------------- Models -------------------
class AnalyzeTextRequest(BaseModel):
    resume_text: str
    job_description: str
    file_name: Optional[str] = "Resume.pdf"
    api_key: Optional[str] = None

class ExportRequest(BaseModel):
    improved_resume: str
    file_name: Optional[str] = "Optimized_Resume"

# ------------------- API Endpoints -------------------
@app.get("/")
@app.get("/api/health")
def health_check():
    key_set = bool(API_KEY or os.getenv("GOOGLE_API_KEY") or os.getenv("GEMINI_API_KEY"))
    return {
        "status": "online",
        "service": "ATS Resume Reviewer Backend",
        "ai_provider": "Google Gemini (gemini-2.0-flash)",
        "gemini_api_key_configured": key_set
    }

@app.post("/api/analyze")
async def analyze_resume_endpoint(
    file: Optional[UploadFile] = File(None),
    resume_text: Optional[str] = Form(None),
    job_description: str = Form(...),
    file_name: Optional[str] = Form(None),
    api_key: Optional[str] = Form(None)
):
    """Analyze a single resume against a job description."""
    if api_key:
        os.environ["GOOGLE_API_KEY"] = api_key

    extracted_text = ""
    resolved_file_name = file_name or "Resume.pdf"

    if file:
        resolved_file_name = file.filename or resolved_file_name
        contents = await file.read()
        extracted_text = extract_text_from_pdf_bytes(contents)
    elif resume_text:
        extracted_text = resume_text

    if not extracted_text or len(extracted_text.strip()) < 20:
        raise HTTPException(status_code=400, detail="Could not extract sufficient text from the resume.")

    if not job_description or len(job_description.strip()) < 10:
        raise HTTPException(status_code=400, detail="Job description must be at least 10 characters.")

    analysis = get_gemini_analysis(extracted_text, job_description)
    if not analysis:
        analysis = algorithmic_analysis(extracted_text, job_description)

    return build_analysis_response(analysis, extracted_text, job_description, resolved_file_name)

@app.post("/api/analyze-json")
async def analyze_resume_json_endpoint(payload: AnalyzeTextRequest):
    """Analyze resume passed as JSON text."""
    if payload.api_key:
        os.environ["GOOGLE_API_KEY"] = payload.api_key

    extracted_text = payload.resume_text
    job_description = payload.job_description

    if not extracted_text or len(extracted_text.strip()) < 20:
        raise HTTPException(status_code=400, detail="Resume text is too short.")

    analysis = get_gemini_analysis(extracted_text, job_description)
    if not analysis:
        analysis = algorithmic_analysis(extracted_text, job_description)

    return build_analysis_response(analysis, extracted_text, job_description, payload.file_name or "Resume.pdf")

@app.post("/api/export/docx")
def export_docx_endpoint(payload: ExportRequest):
    """Export improved resume as DOCX."""
    if not payload.improved_resume:
        raise HTTPException(status_code=400, detail="Improved resume text is required.")
    docx_bytes = create_docx_formatted(payload.improved_resume)
    clean_name = re.sub(r'[^a-zA-Z0-9_-]', '_', payload.file_name or "Optimized_Resume")
    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{clean_name}.docx"'}
    )

@app.post("/api/export/pdf")
def export_pdf_endpoint(payload: ExportRequest):
    """Export improved resume as PDF."""
    if not payload.improved_resume:
        raise HTTPException(status_code=400, detail="Improved resume text is required.")
    pdf_bytes = create_pdf_formatted(payload.improved_resume)
    clean_name = re.sub(r'[^a-zA-Z0-9_-]', '_', payload.file_name or "Optimized_Resume")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{clean_name}.pdf"'}
    )

# ------------------- Serve Frontend (dist/) -------------------
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

dist_dir = os.path.join(os.path.dirname(__file__), "dist")
if os.path.exists(dist_dir):
    assets_dir = os.path.join(dist_dir, "assets")
    if os.path.exists(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")
    
    wasm_dir = os.path.join(dist_dir, "wasm")
    if os.path.exists(wasm_dir):
        app.mount("/wasm", StaticFiles(directory=wasm_dir), name="wasm")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API route not found")
        file_path = os.path.join(dist_dir, full_path)
        if os.path.exists(file_path) and os.path.isfile(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(dist_dir, "index.html"))

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    logger.info(f"Starting ATS Server on http://127.0.0.1:{port}")
    uvicorn.run("ats:app", host="0.0.0.0", port=port, reload=True)