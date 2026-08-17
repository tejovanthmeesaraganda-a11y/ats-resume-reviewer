import os
import sys

# Configure UTF-8 encoding for Windows stdout/stderr
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

token = "KGAT_b3f805c6e983dee9bcf3137c9578f608"
os.environ["KAGGLE_API_TOKEN"] = token

import re
import json
import joblib
import pandas as pd
import numpy as np
import kagglehub
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import VotingClassifier
from sklearn.metrics import classification_report, accuracy_score
from scipy.sparse import hstack

def clean_text_transformer(text: str) -> str:
    if not isinstance(text, str):
        return ""
    text = re.sub(r'<[^>]+>', ' ', text)
    text = re.sub(r'http\S+\s*', ' ', text)
    text = re.sub(r'\S+@\S+', ' ', text)
    text = re.sub(r'[^\w\s+#.-]', ' ', text)
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def main():
    print("=" * 65, flush=True)
    print("🤖 TRANSFORMER DENSE EMBEDDING ML PIPELINE (METHOD 1)", flush=True)
    print("=" * 65, flush=True)

    # 1. Download Dataset
    print("[1/5] Accessing dataset...", flush=True)
    dataset_path = kagglehub.dataset_download("snehaanbhawal/resume-dataset")
    csv_path = os.path.join(dataset_path, "Resume", "Resume.csv")
    if not os.path.exists(csv_path):
        for root, dirs, files in os.walk(dataset_path):
            if "Resume.csv" in files:
                csv_path = os.path.join(root, "Resume.csv")
                break

    df = pd.read_csv(csv_path)
    df['clean_resume'] = df['Resume_str'].apply(clean_text_transformer)

    print(f"Dataset Loaded: {len(df)} resumes across {df['Category'].nunique()} categories.", flush=True)

    # 2. Train / Test Split
    X_train, X_test, y_train, y_test = train_test_split(
        df['clean_resume'],
        df['Category'],
        test_size=0.20,
        random_state=42,
        stratify=df['Category']
    )

    # 3. Load SentenceTransformer
    print("\n[2/5] Loading SentenceTransformer ('all-MiniLM-L6-v2')...", flush=True)
    from sentence_transformers import SentenceTransformer
    embedder = SentenceTransformer('all-MiniLM-L6-v2')

    print("[3/5] Encoding resumes into 384-dimensional dense semantic vectors...", flush=True)
    X_train_emb = embedder.encode(X_train.tolist(), show_progress_bar=True, batch_size=32)
    X_test_emb = embedder.encode(X_test.tolist(), show_progress_bar=True, batch_size=32)

    # 4. Also fit TF-IDF for hybrid sparse+dense representation
    print("[4/5] Computing TF-IDF features & creating Hybrid (Dense + Sparse) matrix...", flush=True)
    tfidf = TfidfVectorizer(max_features=10000, ngram_range=(1, 2), sublinear_tf=True, stop_words='english')
    X_train_tfidf = tfidf.fit_transform(X_train)
    X_test_tfidf = tfidf.transform(X_test)

    # Combine Dense Transformer vectors + Sparse TF-IDF features
    X_train_hybrid = hstack([X_train_emb, X_train_tfidf]).tocsr()
    X_test_hybrid = hstack([X_test_emb, X_test_tfidf]).tocsr()

    print(f"Hybrid Matrix Shape: {X_train_hybrid.shape}", flush=True)

    # 5. Train & Evaluate Models on Transformer Embeddings
    print("\n[5/5] Benchmarking Dense Transformer Hybrid Classifiers...", flush=True)

    clf_dense_only = CalibratedClassifierCV(
        LinearSVC(C=1.0, class_weight='balanced', max_iter=2000, random_state=42)
    )
    clf_dense_only.fit(X_train_emb, y_train)
    acc_dense = accuracy_score(y_test, clf_dense_only.predict(X_test_emb))
    print(f"  👉 Transformer Dense-Only LinearSVC Accuracy: {acc_dense * 100:.2f}%", flush=True)

    clf_hybrid = CalibratedClassifierCV(
        LinearSVC(C=1.0, class_weight='balanced', max_iter=2000, random_state=42)
    )
    clf_hybrid.fit(X_train_hybrid, y_train)
    acc_hybrid = accuracy_score(y_test, clf_hybrid.predict(X_test_hybrid))
    print(f"  🏆 Transformer Hybrid (Dense + TF-IDF) LinearSVC Accuracy: {acc_hybrid * 100:.2f}%", flush=True)

    # Ensemble of Transformer Dense + Hybrid
    ensemble = VotingClassifier(
        estimators=[
            ('dense_svc', CalibratedClassifierCV(LinearSVC(C=1.0, class_weight='balanced', max_iter=2000, random_state=42))),
            ('hybrid_lr', LogisticRegression(C=3.0, class_weight='balanced', max_iter=1000, random_state=42))
        ],
        voting='soft'
    )
    ensemble.fit(X_train_hybrid, y_train)
    acc_ens = accuracy_score(y_test, ensemble.predict(X_test_hybrid))
    print(f"  🌟 Transformer Soft Ensemble Accuracy: {acc_ens * 100:.2f}%", flush=True)

    best_acc = max(acc_dense, acc_hybrid, acc_ens)
    print("\n" + "=" * 65, flush=True)
    print(f"FINAL TRANSFORMER MODEL ACCURACY: {best_acc * 100:.2f}%")
    print("=" * 65, flush=True)

    if acc_hybrid >= best_acc:
        print("Saving Transformer Hybrid model artifacts...", flush=True)
        os.makedirs("models", exist_ok=True)
        joblib.dump(clf_hybrid, "models/resume_category_model.joblib")
        joblib.dump(tfidf, "models/tfidf_vectorizer.joblib")
        with open("models/categories.json", "w") as f:
            json.dump(list(clf_hybrid.classes_), f, indent=2)

    print("🎉 Method 1 Transformer Pipeline Complete!", flush=True)

if __name__ == "__main__":
    main()
